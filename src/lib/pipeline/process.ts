import { prisma } from "../prisma";
import { sanitizeBody, cleanText } from "./sanitize";
import { classifySection } from "./classify";
import { classifyTopics } from "../topics/classify";
import { processImages, type ProcessedImage } from "../media/image";
import { dedupeImageUrls, parseSourceDate } from "../media/image-url";
import { facebookBodyToHtml } from "./facebook-body";
import {
  publishedAtFor,
  resolvePublicationStatus,
} from "../adaptation/policies";
import { isWithinIngestWindow, resolveIngestSince } from "../adaptation/ingest-window";

// @uwe UC-01 / UC-03 / ADP-C1..C2 — Pipeline RawItem -> Post.
// El estado inicial del Post lo decide la politica de adaptacion
// (autopublish de la fuente o del runner), no una condicion inline.

export type ProcessOptions = {
  autoPublish?: boolean;
};

type RawPayload = {
  title?: unknown;
  body?: unknown;
  images?: unknown;
  publishedAt?: unknown;
};

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

export async function processRawItem(rawItemId: string, options: ProcessOptions = {}) {
  const raw = await prisma.rawItem.findUnique({
    where: { id: rawItemId },
    include: { source: true, post: true },
  });

  if (!raw || raw.status !== "NEW") return null;
  if (raw.post) return raw.post;

  const payload = (raw.payload ?? {}) as RawPayload;
  const title = String(raw.title ?? payload.title ?? "Sin título");
  const body = String(payload.body ?? "");
  // raw.images y payload.images suelen contener las mismas URLs (el runner
  // guarda ambas). Deduplicar aqui evita que una sola foto se procese dos veces.
  const imageList = dedupeImageUrls([
    ...toStringArray(raw.images),
    ...toStringArray(payload.images),
  ]);

  let processedImages: ProcessedImage[] = [];
  if (imageList.length > 0) {
    processedImages = await processImages(imageList);
  }

  // Facebook mezcla metadatos y texto en un solo nodo: separar antes de
  // sanitizar mejora la ficha sin alterar el pipeline de las demas fuentes.
  const normalizedBody =
    raw.source.type === "FACEBOOK" ? facebookBodyToHtml(body) ?? body : body;
  const bodyHtml = sanitizeBody(normalizedBody);
  const bodyText = cleanText(bodyHtml);
  const [classification, topicAssignments] = await Promise.all([
    classifySection({
      title,
      body: bodyText,
      source: raw.source,
    }),
    classifyTopics({ title, body: bodyText }),
  ]);

  const autoPublish = Boolean(options.autoPublish) || raw.source.autopublish;
  // Solo un conflicto real bloquea la autopublicacion. Si todavia no hay
  // arbol de secciones cargado, no hay conflicto: se aplica la politica normal.
  const status = classification?.conflict
    ? "DRAFT"
    : resolvePublicationStatus(autoPublish);
  const now = new Date();
  // Conservar la fecha real de la fuente permite publicar noticias de
  // septiembre en adelante con su fecha original, en vez de "hoy".
  const payloadDate =
    typeof payload.publishedAt === "string" ? payload.publishedAt : null;
  const sourceDate = parseSourceDate(payloadDate);
  const publishedAt =
    status === "PUBLISHED" &&
    sourceDate &&
    isWithinIngestWindow(sourceDate, resolveIngestSince(raw.source))
      ? sourceDate
      : now;

  const post = await prisma.post.create({
    data: {
      rawItemId: raw.id,
      sourceId: raw.sourceId,
      title,
      bodyHtml,
      sectionId: classification?.sectionId ?? null,
      sectionMethod: classification?.method ?? null,
      sectionConfidence: classification?.confidence ?? null,
      imageUrl: processedImages[0]?.imageUrl || null,
      thumbnailUrl: processedImages[0]?.thumbnailUrl || null,
      imageMeta: processedImages.length > 0 ? processedImages : undefined,
      topics: {
        create: topicAssignments.map((item) => ({
          topicId: item.topicId,
          method: item.method,
          confidence: item.confidence,
        })),
      },
      status,
      publishedAt: publishedAtFor(status, publishedAt),
    },
  });

  await prisma.rawItem.update({
    where: { id: raw.id },
    data: { status: "PROCESSED", processedAt: now },
  });

  // Actualizar searchVector
  await prisma.$executeRaw`
    UPDATE "Post"
    SET "searchVector" = 
      setweight(to_tsvector('spanish', coalesce(title,'')), 'A') ||
      setweight(to_tsvector('spanish', coalesce("bodyHtml",'')), 'B')
    WHERE id = ${post.id}
  `;

  return post;
}

export async function processAllNew() {
  const newItems = await prisma.rawItem.findMany({
    where: { status: "NEW", post: { is: null } },
    include: { source: true },
    orderBy: { seenAt: "asc" },
  });

  const results = [];
  for (const item of newItems) {
    try {
      const post = await processRawItem(item.id);
      results.push(post);
    } catch (e) {
      console.error("Error processing", item.id, e);
    }
  }
  return results;
}
