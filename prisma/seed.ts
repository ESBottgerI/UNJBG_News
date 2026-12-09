import { createHash } from "crypto";
import { readFileSync } from "node:fs";
import { PrismaClient, Prisma } from "@prisma/client";
import type { Source, SourceStatus, SourceType } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

// Datos iniciales:
// - Registry de fuentes (reales: portal UNJBG + redes de la universidad)
// - Usuarios del panel admin
// - Temas por defecto (Fase 10)
// - raw_items de ejemplo para probar la cola de moderacion

const prisma = new PrismaClient();

// Fuentes iniciales. Por fases: WEB/RSS se ingieren en Fase 2; FACEBOOK
// (Fase 3) y WHATSAPP (Fase 4) quedan registrados para los proximos pasos.
type SourceSeed = {
  name: string;
  type: SourceType;
  url?: string | null;
  config: Prisma.InputJsonValue;
  autopublish: boolean;
  pollIntervalMinutes?: number;
  status?: SourceStatus;
};

const sourceSeeds: SourceSeed[] = [
  {
    name: "UNJBG Noticias",
    type: "WEB",
    url: "https://unjbg.edu.pe/0022ba85-8ffb-4e47-2850-08d7986baac7",
    config: {
      adapter: "unjbg",
      sectionId: "0022ba85-8ffb-4e47-2850-08d7986baac7",
    },
    autopublish: true,
    pollIntervalMinutes: 15,
  },
  {
    name: "UNJBG Comunicados",
    type: "WEB",
    url: "https://unjbg.edu.pe/ecbc3691-7440-4c6f-b242-08dc0151b45c",
    config: {
      adapter: "unjbg",
      sectionId: "ecbc3691-7440-4c6f-b242-08dc0151b45c",
    },
    autopublish: true,
    pollIntervalMinutes: 15,
  },
  {
    name: "UNJBG OCIM (Imagen)",
    type: "FACEBOOK",
    url: "https://www.facebook.com/UNJBG.ocim/",
    config: { pageId: "UNJBG.ocim" },
    autopublish: true,
    pollIntervalMinutes: 60,
  },
  {
    name: "UNJBG CU (Centro Universitario)",
    type: "FACEBOOK",
    url: "https://www.facebook.com/UNJBGCU/",
    config: { pageId: "UNJBGCU" },
    autopublish: true,
    pollIntervalMinutes: 60,
  },
  {
    name: "UNJBG Grupo Comunidad",
    type: "FACEBOOK",
    url: "https://facebook.com/groups/2043096719504792/",
    config: { groupId: "2043096719504792", privateGroup: true },
    autopublish: false,
    // Grupo privado: requiere sesion (Fase 4). Pausado para que el scheduler
    // de Fase 3 no intente poll contra el.
    status: "PAUSED",
  },
  {
    name: "Grupo WhatsApp (ejemplo)",
    type: "WHATSAPP",
    // Sin url ni pollIntervalMinutes: WhatsApp es push, el worker escucha el
    // chatId configurado en lugar de consultar por un intervalo.
    config: { chatId: "" },
    autopublish: false,
    // Pausada hasta emparejar el bot (npm run whatsapp:pair) y pegar el jid
    // que imprime `npm run whatsapp:chats` en config.chatId.
    status: "PAUSED",
  },
  {
    name: "Canal WhatsApp (ejemplo)",
    type: "WHATSAPP",
    config: { chatId: "" },
    autopublish: false,
    // Los canales no entregan historial: solo se ven mensajes nuevos a partir
    // del momento en que el bot los recibe.
    status: "PAUSED",
  },
];

// Fase 10: los temas son dato de referencia versionado en data/topics.json.
const topicSeeds = JSON.parse(readFileSync("data/topics.json", "utf8")) as {
  slug: string;
  name: string;
  description?: string;
  aliases?: string[];
  sortOrder?: number;
  active?: boolean;
}[];

const userSeeds: {
  email: string;
  name: string;
  password: string;
  role: "ADMIN" | "EDITOR";
}[] = [
  {
    email: "admin@unjbg.local",
    name: "Admin UNJBG",
    password: "unjbg_dev_admin",
    role: "ADMIN",
  },
  {
    email: "editor@unjbg.local",
    name: "Editor",
    password: "unjbg_dev_editor",
    role: "EDITOR",
  },
];

// raw_items de ejemplo para probar la cola de moderacion (Fase 1).
const sampleRawItems = [
  {
    sourceName: "UNJBG Noticias",
    externalId: "demo-001",
    title: "Inauguran obra de saneamiento en distrito de Tacna",
    body: "Las autoridades inauguraron una nueva etapa de la obra de saneamiento que beneficiara a mas de 3000 vecinos de la zona este de la ciudad.",
  },
  {
    sourceName: "UNJBG Comunicados",
    externalId: "demo-002",
    title: "Suspenden clases por lluvias intensas en la region",
    body: "Las UGEL de la region suspendieron las clases por las lluvias intensas registradas en las ultimas horas. Comunidad atenta a los comunicados oficiales.",
  },
  {
    sourceName: "UNJBG OCIM (Imagen)",
    externalId: "demo-003",
    title: "Universidad anuncia jornada de admision para proximo semestre",
    body: "La casa superior de estudios publico el cronograma del siguiente proceso de admision. Las inscripciones inician la proxima semana.",
  },
];

async function main() {
  const createdSources = new Map<string, Source>();

  // Fase 9: arbol general/facultad/escuela desde data/sections.json.
  type SectionSeed = {
    slug: string;
    name: string;
    kind: "GENERAL" | "FACULTAD" | "ESCUELA";
    parent?: string | null;
    sortOrder?: number;
    active?: boolean;
    aliases?: string[];
  };
  const sectionSeeds = JSON.parse(
    readFileSync("data/sections.json", "utf8"),
  ) as SectionSeed[];
  const sectionIds = new Map<string, string>();
  for (const item of [...sectionSeeds].sort((a, b) => {
    const depthA = a.parent ? 1 : 0;
    const depthB = b.parent ? 1 : 0;
    return depthA - depthB || (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  })) {
    const parentId = item.parent ? sectionIds.get(item.parent) ?? null : null;
    if (item.parent && !parentId) {
      throw new Error(`Padre de seccion no encontrado: ${item.parent}`);
    }
    const saved = await prisma.section.upsert({
      where: { slug: item.slug },
      update: {
        name: item.name,
        kind: item.kind,
        parentId,
        aliases: item.aliases ?? [],
        sortOrder: item.sortOrder ?? 0,
        active: item.active ?? true,
      },
      create: {
        slug: item.slug,
        name: item.name,
        kind: item.kind,
        parentId,
        aliases: item.aliases ?? [],
        sortOrder: item.sortOrder ?? 0,
        active: item.active ?? true,
      },
    });
    sectionIds.set(item.slug, saved.id);
  }
  const generalId = sectionIds.get("general");
  if (!generalId) throw new Error("La seccion general no existe en data/sections.json");
  console.log(`Arbol de secciones listo: ${sectionIds.size} nodos`);

  for (const source of sourceSeeds) {
    const saved = await prisma.source.upsert({
      where: {
        name_type: { name: source.name, type: source.type },
      },
      update: {
        url: source.url,
        config: source.config,
        autopublish: source.autopublish,
        status: source.status ?? "ACTIVE",
        pollIntervalMinutes: source.pollIntervalMinutes ?? null,
        defaultSectionId: generalId,
      },
      create: { ...source, defaultSectionId: generalId },
    });
    createdSources.set(saved.name, saved);
    console.log(`Fuente listada: ${saved.name} (${saved.type})`);
  }

  // Quitar fuentes de ejemplo de fases anteriores que quedaron con URLs
  // falsas (ejemplo.com), para que el scheduler no intente poll aca.
  const oldPlaceholders = [
    "DigitalTacna",
    "RSS Gobierno Regional",
    "Noticias del Valle (canal)",
    "Radio Tacna 99.7",
  ];
  const deleted = await prisma.source.deleteMany({
    where: { name: { in: oldPlaceholders } },
  });
  if (deleted.count > 0) {
    console.log(`Fuentes placeholder eliminadas: ${deleted.count}`);
  }

  for (const topic of topicSeeds) {
    await prisma.topic.upsert({
      where: { slug: topic.slug },
      update: {},
      create: {
        slug: topic.slug,
        name: topic.name,
        description: topic.description ?? null,
        aliases: topic.aliases ?? [],
        sortOrder: topic.sortOrder ?? 0,
        active: topic.active ?? true,
      },
    });
    console.log(`Tema listo: ${topic.name}`);
  }

  for (const userSeed of userSeeds) {
    const passwordHash = await hashPassword(userSeed.password);
    await prisma.user.upsert({
      where: { email: userSeed.email },
      update: { name: userSeed.name, passwordHash, role: userSeed.role },
      create: {
        email: userSeed.email,
        name: userSeed.name,
        passwordHash,
        role: userSeed.role,
      },
    });
    console.log(`Usuario listo: ${userSeed.email} (${userSeed.role})`);
  }

  for (const item of sampleRawItems) {
    const source = createdSources.get(item.sourceName);
    if (!source) continue;

    const contentHash = createHash("sha256")
      .update([item.title, item.body, ""].join("\n"))
      .digest("hex");

    await prisma.rawItem.upsert({
      where: {
        sourceId_externalId: {
          sourceId: source.id,
          externalId: item.externalId,
        },
      },
      update: {},
      create: {
        sourceId: source.id,
        externalId: item.externalId,
        title: item.title,
        status: "NEW",
        payload: {
          title: item.title,
          body: item.body,
          images: [],
          receivedAt: new Date().toISOString(),
        },
        images: [],
        contentHash,
      },
    });
    console.log(`Item de ejemplo: ${item.externalId} (${item.sourceName})`);
  }

  console.log("\nCredenciales de desarrollo:");
  for (const userSeed of userSeeds) {
    console.log(`  ${userSeed.email} / ${userSeed.password}`);
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());