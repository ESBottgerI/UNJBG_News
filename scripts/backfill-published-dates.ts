import "../src/lib/env";
import { prisma } from "../src/lib/prisma";
import { parseSourceDate } from "../src/lib/media/image-url";
import { resolveIngestSince, isWithinIngestWindow } from "../src/lib/adaptation/ingest-window";

// Repara el publishedAt de posts publicados antes de que el pipeline
// conservara la fecha de la fuente. Es idempotente: solo toca posts cuya
// fecha guardada difiere de la fecha original del rawItem.

async function main() {
  const since = resolveIngestSince();
  const posts = await prisma.post.findMany({
    where: { status: "PUBLISHED" },
    select: {
      id: true,
      title: true,
      publishedAt: true,
      rawItem: { select: { payload: true } },
    },
  });

  let updated = 0;
  let skipped = 0;
  let outside = 0;

  for (const post of posts) {
    const payload = post.rawItem?.payload as Record<string, unknown> | null;
    const rawDate =
      typeof payload?.publishedAt === "string"
        ? payload.publishedAt
        : typeof payload?.date === "string"
          ? payload.date
          : null;
    const sourceDate = parseSourceDate(rawDate);
    if (!sourceDate || !isWithinIngestWindow(sourceDate, since)) {
      outside++;
      continue;
    }
    if (
      post.publishedAt &&
      post.publishedAt.getTime() === sourceDate.getTime()
    ) {
      skipped++;
      continue;
    }
    await prisma.post.update({
      where: { id: post.id },
      data: { publishedAt: sourceDate },
    });
    updated++;
  }

  console.log(
    JSON.stringify(
      { total: posts.length, updated, unchanged: skipped, outsideWindow: outside },
      null,
      2
    )
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
