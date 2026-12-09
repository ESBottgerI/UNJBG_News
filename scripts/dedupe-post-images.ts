import { Prisma, PrismaClient } from "@prisma/client";
import {
  isDecorativeImageUrl,
  normalizeImageUrl,
} from "../src/lib/media/image-url";

// Limpieza idempotente de imageMeta. No borra archivos ni reescribe bodies:
// solo colapsa entradas que apuntan a la misma URL original y recalcula la
// portada con la primera imagen conservada.

const prisma = new PrismaClient();

type Entry = Record<string, unknown>;

function isEntry(value: unknown): value is Entry {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

async function main() {
  const posts = await prisma.post.findMany({
    select: { id: true, imageUrl: true, thumbnailUrl: true, imageMeta: true },
  });

  let updated = 0;
  let removedEntries = 0;

  for (const post of posts) {
    if (!Array.isArray(post.imageMeta)) continue;
    const seen = new Set<string>();
    const clean: Entry[] = [];

    for (const raw of post.imageMeta) {
      if (!isEntry(raw)) continue;
      const originalUrl =
        typeof raw.originalUrl === "string" ? raw.originalUrl : null;
      const imageUrl = typeof raw.imageUrl === "string" ? raw.imageUrl : null;
      const thumbnailUrl =
        typeof raw.thumbnailUrl === "string" ? raw.thumbnailUrl : null;
      const identity = originalUrl ?? imageUrl ?? thumbnailUrl;
      if (!identity || isDecorativeImageUrl(identity)) continue;
      const key = normalizeImageUrl(identity);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      clean.push(raw);
    }

    removedEntries += post.imageMeta.length - clean.length;
    const first = clean[0] ?? null;
    const nextImageUrl =
      typeof first?.imageUrl === "string" ? first.imageUrl : post.imageUrl;
    const nextThumbnailUrl =
      typeof first?.thumbnailUrl === "string"
        ? first.thumbnailUrl
        : post.thumbnailUrl;
    const nextMeta =
      clean.length > 0
        ? (clean as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull;

    const unchanged =
      JSON.stringify(post.imageMeta) === JSON.stringify(nextMeta) &&
      post.imageUrl === nextImageUrl &&
      post.thumbnailUrl === nextThumbnailUrl;
    if (unchanged) continue;

    await prisma.post.update({
      where: { id: post.id },
      data: {
        imageMeta: nextMeta,
        imageUrl: nextImageUrl,
        thumbnailUrl: nextThumbnailUrl,
      },
    });
    updated++;
  }

  console.log(
    JSON.stringify({ posts: posts.length, updated, removedEntries }, null, 2)
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
