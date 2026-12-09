import "../src/lib/env";
import { readFileSync } from "node:fs";
import { prisma } from "../src/lib/prisma";

// Fase 10 — Siembra idempotente de temas desde data/topics.json.

type SeedTopic = {
  slug: string;
  name: string;
  description?: string;
  aliases?: string[];
  sortOrder?: number;
  active?: boolean;
};

async function main() {
  const file = process.argv.find((arg) => arg.startsWith("--file="))?.slice(7) ?? "data/topics.json";
  const seed = JSON.parse(readFileSync(file, "utf8")) as SeedTopic[];
  if (!Array.isArray(seed)) throw new Error(`${file} debe ser un array de temas`);

  let created = 0;
  let updated = 0;
  for (const item of seed) {
    const existing = await prisma.topic.findUnique({ where: { slug: item.slug } });
    const data = {
      name: item.name,
      description: item.description ?? null,
      aliases: item.aliases ?? [],
      sortOrder: item.sortOrder ?? 0,
      active: item.active ?? true,
    };
    if (existing) {
      await prisma.topic.update({ where: { id: existing.id }, data });
      updated++;
    } else {
      await prisma.topic.create({ data: { slug: item.slug, ...data } });
      created++;
    }
  }

  console.log(`Temas: ${seed.length} · ${created} creados · ${updated} actualizados`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
