import { readFileSync } from "node:fs";
import { PrismaClient, Prisma } from "@prisma/client";
import type { SourceStatus, SourceType } from "@prisma/client";
import { hashPassword } from "../src/lib/auth/password";

// Seed de PRODUCCION.
//
// Crea los temas (Fase 10), las fuentes iniciales y el usuario administrador. No
// crea raw_items de ejemplo ni usuarios con credenciales fijas.
//
// Requiere en el entorno:
//   SEED_ADMIN_EMAIL, SEED_ADMIN_NAME, SEED_ADMIN_PASSWORD
//
// Uso:
//   npx tsx prisma/seed.prod.ts
//   docker compose -f compose.prod.yaml --profile seed run --rm seed

const prisma = new PrismaClient();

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
    // El contenido scrapeado de Facebook conviene moderarlo antes de publicar.
    autopublish: false,
    pollIntervalMinutes: 60,
  },
  {
    name: "UNJBG CU (Centro Universitario)",
    type: "FACEBOOK",
    url: "https://www.facebook.com/UNJBGCU/",
    config: { pageId: "UNJBGCU" },
    autopublish: false,
    pollIntervalMinutes: 60,
  },
  {
    name: "UNJBG Grupo Comunidad",
    type: "FACEBOOK",
    url: "https://facebook.com/groups/2043096719504792/",
    config: { groupId: "2043096719504792", privateGroup: true },
    autopublish: false,
    // Grupo privado: requiere sesion (fuera de alcance). Pausado.
    status: "PAUSED",
  },
  {
    name: "Grupo WhatsApp (ejemplo)",
    type: "WHATSAPP",
    config: { chatId: "" },
    autopublish: false,
    status: "PAUSED",
  },
  {
    name: "Canal WhatsApp (ejemplo)",
    type: "WHATSAPP",
    config: { chatId: "" },
    autopublish: false,
    status: "PAUSED",
  },
];

// Fase 10: mismo conjunto de temas que la migracion y el seed de desarrollo.
const topicSeeds = JSON.parse(readFileSync("data/topics.json", "utf8")) as {
  slug: string;
  name: string;
  description?: string;
  aliases?: string[];
  sortOrder?: number;
  active?: boolean;
}[];

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Falta la variable de entorno ${name}`);
  }
  return value;
}

async function main() {
  const adminEmail = required("SEED_ADMIN_EMAIL");
  const adminName = required("SEED_ADMIN_NAME");
  const adminPassword = required("SEED_ADMIN_PASSWORD");

  if (adminPassword.length < 12) {
    throw new Error("SEED_ADMIN_PASSWORD debe tener al menos 12 caracteres");
  }

  const facebookAutopublish = process.env.SEED_FACEBOOK_AUTOPUBLISH === "true";

  // Fase 9: el arbol de secciones se siembra antes que las fuentes.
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

  for (const source of sourceSeeds) {
    const autopublish =
      source.type === "FACEBOOK" ? facebookAutopublish : source.autopublish;

    await prisma.source.upsert({
      where: {
        name_type: { name: source.name, type: source.type },
      },
      update: {
        url: source.url,
        config: source.config,
        autopublish,
        status: source.status ?? "ACTIVE",
        pollIntervalMinutes: source.pollIntervalMinutes ?? null,
        defaultSectionId: generalId,
      },
      create: {
        name: source.name,
        type: source.type,
        url: source.url,
        config: source.config,
        autopublish,
        status: source.status ?? "ACTIVE",
        pollIntervalMinutes: source.pollIntervalMinutes ?? null,
        defaultSectionId: generalId,
      },
    });
    console.log(`Fuente lista: ${source.name} (${source.type})`);
  }

  const passwordHash = await hashPassword(adminPassword);
  await prisma.user.upsert({
    where: { email: adminEmail },
    update: { name: adminName, passwordHash, role: "ADMIN" },
    create: {
      email: adminEmail,
      name: adminName,
      passwordHash,
      role: "ADMIN",
    },
  });
  console.log(`Admin listo: ${adminEmail}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
