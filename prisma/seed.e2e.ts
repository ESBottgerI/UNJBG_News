import { PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

// Seed exclusivo para la suite E2E (Fase 8.1).
//
// Usa IDs fijos y predecibles (prefijo "e2e-") para que los tests puedan
// navegar a URLs conocidas. Antes de cargar, borra solo los datos de la propia
// suite, de modo que se puede correr varias veces sin acumular basura.
//
// Guard: se niega a correr contra una base que no sea *_e2e.

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!/(_e2e)(\?|$)/i.test(DATABASE_URL)) {
  throw new Error(
    `seed.e2e solo corre contra una base *_e2e (DATABASE_URL=${DATABASE_URL})`
  );
}

const prisma = new PrismaClient();

const E2E = {
  adminEmail: "admin@e2e.test",
  editorEmail: "editor@e2e.test",
  password: "e2e-clave",
  pendingRawId: "e2e-raw-pending",
  discardRawId: "e2e-raw-discard",
  publishedPostId: "e2e-post-unjbg",
  localPostId: "e2e-post-local",
  draftPostId: "e2e-post-draft",
} as const;

async function main() {
  // La base es exclusiva de E2E (el guard de arriba lo garantiza), asi que se
  // vacia completa: evita conflictos con datos de una corrida anterior.
  await prisma.$executeRawUnsafe(
    'TRUNCATE TABLE "Post", "RawItem", "SourceRun", "Source", "Section", "User" RESTART IDENTITY CASCADE'
  );

  const passwordHash = await hashPassword(E2E.password);

  await prisma.user.createMany({
    data: [
      {
        id: "e2e-admin",
        email: E2E.adminEmail,
        name: "Admin E2E",
        role: "ADMIN",
        passwordHash,
      },
      {
        id: "e2e-editor",
        email: E2E.editorEmail,
        name: "Editor E2E",
        role: "EDITOR",
        passwordHash,
      },
    ],
  });

  // Fase 10: los temas ya vienen de la migracion; upsert para usar sus ids.
  const [salud, investigacion] = await Promise.all([
    prisma.topic.upsert({
      where: { slug: "salud" },
      update: {},
      create: { id: "e2e-topic-salud", name: "Salud", slug: "salud" },
    }),
    prisma.topic.upsert({
      where: { slug: "investigacion" },
      update: {},
      create: {
        id: "e2e-topic-investigacion",
        name: "Investigación",
        slug: "investigacion",
      },
    }),
  ]);

  await prisma.section.createMany({
    data: [
      {
        id: "e2e-sec-general",
        slug: "general",
        name: "General",
        kind: "GENERAL",
        aliases: ["unjbg", "universidad"],
        sortOrder: 0,
      },
      {
        id: "e2e-sec-varios",
        slug: "varios",
        name: "Varios",
        kind: "GENERAL",
        aliases: ["varios", "local", "regional"],
        sortOrder: 999,
      },
      {
        id: "e2e-sec-fain",
        slug: "facultad-de-ingenieria",
        name: "Facultad de Ingenieria",
        kind: "FACULTAD",
        parentId: "e2e-sec-general",
        aliases: ["fain", "ingenieria"],
        sortOrder: 10,
      },
      {
        id: "e2e-sec-esis",
        slug: "escuela-de-ingenieria-en-informatica-y-sistemas",
        name: "Escuela de Ingenieria en Informatica y Sistemas",
        kind: "ESCUELA",
        parentId: "e2e-sec-fain",
        aliases: ["esis", "sistemas"],
        sortOrder: 11,
      },
    ],
  });

  await prisma.source.createMany({
    data: [
      {
        id: "e2e-src-autopublish",
        name: "E2E Autopublish",
        type: "WEB",
        url: "https://example.test/autopublish",
        config: { adapter: "unjbg" },
        autopublish: true,
        status: "ACTIVE",
        pollIntervalMinutes: 60,
        defaultSectionId: "e2e-sec-general",
      },
      {
        id: "e2e-src-draft",
        name: "E2E Borradores",
        type: "WEB",
        url: "https://example.test/draft",
        autopublish: false,
        status: "ACTIVE",
        pollIntervalMinutes: 60,
        defaultSectionId: "e2e-sec-general",
      },
    ],
  });

  await prisma.rawItem.createMany({
    data: [
      {
        id: E2E.pendingRawId,
        sourceId: "e2e-src-autopublish",
        externalId: "pending-1",
        status: "NEW",
        title: "Noticia pendiente de aprobacion E2E",
        payload: {
          title: "Noticia pendiente de aprobacion E2E",
          body: "<p>Contenido original pendiente.</p>",
          images: [],
          receivedAt: new Date().toISOString(),
        },
        contentHash: "e2e-hash-pending",
      },
      {
        id: E2E.discardRawId,
        sourceId: "e2e-src-draft",
        externalId: "discard-1",
        status: "NEW",
        title: "Noticia para descartar E2E",
        payload: {
          title: "Noticia para descartar E2E",
          body: "<p>Este item se descarta en el test.</p>",
          images: [],
          receivedAt: new Date().toISOString(),
        },
        contentHash: "e2e-hash-discard",
      },
    ],
  });

  await prisma.post.createMany({
    data: [
      {
        id: E2E.publishedPostId,
        sourceId: "e2e-src-autopublish",
        sectionId: "e2e-sec-general",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.9,
        title: "UNJBG inaugura laboratorio de inteligencia artificial en Tacna",
        bodyHtml:
          "<p>La Universidad Nacional Jorge Basadre Grohmann inauguro un laboratorio de inteligencia artificial.</p>",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-20T10:00:00.000Z"),
        views: 25,
      },
      {
        id: "e2e-post-facultad",
        sourceId: "e2e-src-autopublish",
        sectionId: "e2e-sec-fain",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.9,
        title: "Noticia de prueba de la Facultad de Ingenieria",
        bodyHtml: "<p>Actividad academica de la facultad.</p>",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-16T10:00:00.000Z"),
        views: 4,
      },
      {
        id: E2E.localPostId,
        sourceId: "e2e-src-draft",
        sectionId: "e2e-sec-varios",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.5,
        title: "Vecinos de Pocollay reportan mejora en el servicio de agua",
        bodyHtml: "<p>El servicio de agua potable mejoro en Pocollay.</p>",
        archived: true, // Fase 10: Varios se conserva como archivo.
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-19T10:00:00.000Z"),
        views: 8,
      },
      {
        id: "e2e-post-regional",
        sourceId: "e2e-src-draft",
        sectionId: "e2e-sec-varios",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.5,
        title: "Obras del puerto de Ilo avanzan a buen ritmo",
        bodyHtml: "<p>Las obras del puerto de Ilo continuan.</p>",
        archived: true, // Fase 10: Varios se conserva como archivo.
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-18T10:00:00.000Z"),
        views: 3,
      },
      {
        id: "e2e-post-galeria",
        sourceId: "e2e-src-autopublish",
        sectionId: "e2e-sec-general",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.9,
        title: "Galeria de prueba sin fotos duplicadas",
        bodyHtml: "<p>Dos fotos, una repetida por el pipeline.</p>",
        status: "PUBLISHED",
        publishedAt: new Date("2026-10-17T10:00:00.000Z"),
        views: 2,
        imageUrl: "/media/e2e-foto-a.jpg",
        thumbnailUrl: "/media/e2e-foto-a-thumb.jpg",
        imageMeta: [
          {
            originalUrl: "https://cdn.test/foto-a.jpg",
            imageUrl: "/media/e2e-foto-a.jpg",
            thumbnailUrl: "/media/e2e-foto-a-thumb.jpg",
          },
          {
            originalUrl: "https://cdn.test/foto-a.jpg?size=2",
            imageUrl: "/media/e2e-foto-a-copia.jpg",
            thumbnailUrl: "/media/e2e-foto-a-copia-thumb.jpg",
          },
          {
            originalUrl: "https://cdn.test/foto-b.jpg",
            imageUrl: "/media/e2e-foto-b.jpg",
            thumbnailUrl: "/media/e2e-foto-b-thumb.jpg",
          },
        ],
      },
      ...Array.from({ length: 10 }, (_, index) => ({
        id: `e2e-post-archivo-${String(index + 1).padStart(2, "0")}`,
        sourceId: "e2e-src-autopublish",
        sectionId: "e2e-sec-general",
        sectionMethod: "MIGRATION" as const,
        sectionConfidence: 0.9,
        title: `Noticia de archivo E2E ${String(index + 1).padStart(2, "0")}`,
        bodyHtml: "<p>Noticia de prueba para la paginacion.</p>",
        status: "PUBLISHED" as const,
        publishedAt: new Date(`2026-09-${String(index + 1).padStart(2, "0")}T10:00:00.000Z`),
        views: index + 1,
      })),
      {
        id: E2E.draftPostId,
        sourceId: "e2e-src-draft",
        sectionId: "e2e-sec-general",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.9,
        title: "BORRADOR E2E no debe aparecer en el sitio publico",
        bodyHtml: "<p>Contenido en borrador.</p>",
        status: "DRAFT",
        publishedAt: null,
      },
      {
        id: "e2e-post-rejected",
        sourceId: "e2e-src-draft",
        sectionId: "e2e-sec-varios",
        sectionMethod: "MIGRATION",
        sectionConfidence: 0.5,
        title: "RECHAZADO E2E no debe aparecer en el sitio publico",
        bodyHtml: "<p>Contenido rechazado.</p>",
        status: "REJECTED",
        publishedAt: null,
      },
    ],
  });

  await prisma.postTopic.createMany({
    data: [
      {
        postId: E2E.publishedPostId,
        topicId: investigacion.id,
        method: "RULE",
        confidence: 0.8,
      },
      {
        postId: E2E.publishedPostId,
        topicId: salud.id,
        method: "RULE",
        confidence: 0.7,
      },
    ],
  });

  console.log(
    [
      "seed e2e listo:",
      `  usuarios: ${E2E.adminEmail} / ${E2E.editorEmail} (clave ${E2E.password})`,
      `  posts publicados: ${E2E.publishedPostId}, ${E2E.localPostId}, e2e-post-regional`,
      `  pendientes: ${E2E.pendingRawId}, ${E2E.discardRawId}`,
    ].join("\n")
  );
}

main()
  .catch((error) => {
    console.error("seed e2e fallo:", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
