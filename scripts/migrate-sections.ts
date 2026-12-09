import "../src/lib/env";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SectionKind } from "@prisma/client";
import { prisma } from "../src/lib/prisma";
import { classifySectionTree } from "../src/lib/pipeline/classify";
import {
  buildSectionTree,
  collectAliases,
  findSectionBySlug,
  toSectionSlug,
  type FlatSection,
  type SectionNode,
} from "../src/lib/sections/tree";

// Fase 9 — Siembra del arbol y migracion de los posts existentes.
// Tras la Fase 10 Category ya no existe: el script solo clasifica los posts
// que todavia no tienen seccion, usando el arbol y la fuente. Idempotente.
//
//   npm run sections:migrate -- --dry-run
//   npm run sections:migrate

type SeedSection = {
  slug: string;
  name: string;
  kind: SectionKind;
  parent?: string | null;
  sortOrder?: number;
  active?: boolean;
  aliases?: string[];
};

function readSeed(file: string): SeedSection[] {
  const data = JSON.parse(readFileSync(file, "utf8")) as SeedSection[];
  if (!Array.isArray(data)) throw new Error(`${file} debe ser un array de secciones`);
  return data;
}

function plainText(html: string): string {
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 5000);
}

async function loadFlatSections(): Promise<FlatSection[]> {
  return prisma.section.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      slug: true,
      name: true,
      kind: true,
      parentId: true,
      aliases: true,
      sortOrder: true,
      active: true,
    },
  });
}

async function seedSections(seed: SeedSection[], dryRun: boolean): Promise<void> {
  const ids = new Map<string, string>();
  // Orden topologico real: una escuela puede tener un sortOrder menor que su
  // facultad, asi que agrupar solo por "tiene padre" no basta para crear
  // primero al padre (tanto en dry-run como en la siembra real).
  const bySlug = new Map(seed.map((item) => [toSectionSlug(item.slug), item]));
  const depthCache = new Map<string, number>();
  const depthOf = (slug: string, seen = new Set<string>()): number => {
    const cached = depthCache.get(slug);
    if (cached !== undefined) return cached;
    const item = bySlug.get(slug);
    if (!item?.parent || seen.has(slug)) return 0;
    seen.add(slug);
    const depth = depthOf(toSectionSlug(item.parent), seen) + 1;
    depthCache.set(slug, depth);
    return depth;
  };
  const ordered = [...seed].sort((a, b) => {
    const depthA = depthOf(toSectionSlug(a.slug));
    const depthB = depthOf(toSectionSlug(b.slug));
    return depthA - depthB || (a.sortOrder ?? 0) - (b.sortOrder ?? 0);
  });

  for (const item of ordered) {
    const slug = toSectionSlug(item.slug);
    const parentSlug = item.parent ? toSectionSlug(item.parent) : null;
    // En dry-run no se escriben las secciones, asi que el padre debe
    // resolverse desde el propio seed (ids ya procesados), no desde la BD.
    const parent = parentSlug
      ? dryRun
        ? ids.has(parentSlug)
          ? { id: ids.get(parentSlug)! }
          : null
        : await prisma.section.findUnique({ where: { slug: parentSlug }, select: { id: true } })
      : null;
    if (parentSlug && !parent) throw new Error(`padre ${parentSlug} no existe para ${slug}`);

    if (!dryRun) {
      const saved = await prisma.section.upsert({
        where: { slug },
        create: {
          slug,
          name: item.name,
          kind: item.kind,
          parentId: parent?.id ?? null,
          aliases: item.aliases ?? [],
          sortOrder: item.sortOrder ?? 0,
          active: item.active ?? true,
        },
        update: {
          name: item.name,
          kind: item.kind,
          parentId: parent?.id ?? null,
          aliases: item.aliases ?? [],
          sortOrder: item.sortOrder ?? 0,
          active: item.active ?? true,
        },
        select: { id: true },
      });
      ids.set(slug, saved.id);
    } else {
      ids.set(slug, `dry-${slug}`);
    }
  }
  console.log(`Arbol: ${ordered.length} secciones ${dryRun ? "(simulado)" : "sincronizadas"}`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const file = args.find((arg) => arg.startsWith("--file="))?.slice(7) ?? "data/sections.json";
  const seed = readSeed(file);

  await seedSections(seed, dryRun);

  const rows = dryRun
    ? seed.map<FlatSection>((item) => ({
        id: item.slug,
        slug: item.slug,
        name: item.name,
        kind: item.kind,
        parentId: item.parent ?? null,
        aliases: item.aliases ?? [],
        sortOrder: item.sortOrder ?? 0,
        active: item.active ?? true,
      }))
    : await loadFlatSections();
  const tree: SectionNode[] = buildSectionTree(rows);
  const aliases = collectAliases(tree);

  const general = findSectionBySlug(tree, "general");
  const varios = findSectionBySlug(tree, "varios");
  if (!general || !varios) throw new Error("Faltan las secciones general o varios");

  const posts = await prisma.post.findMany({
    where: { sectionId: null },
    include: { source: true },
    orderBy: { createdAt: "asc" },
  });

  const lines = ["id,titulo,seccion_nueva,metodo,confianza"];
  const counts = new Map<string, number>();
  let changed = 0;

  for (const post of posts) {
    let target = general;
    let confidence = 0.5;

    const classification = classifySectionTree({
      title: post.title,
      body: plainText(post.bodyHtml),
      tree,
      aliases,
      sourceSectionId: post.source?.defaultSectionId ?? null,
    });
    if (classification) {
      const byId = tree
        .flatMap((root) => collectNodes(root))
        .find((n) => n.id === classification.sectionId);
      if (byId) {
        target = byId;
        confidence = classification.confidence;
      }
    }

    if (!dryRun) {
      await prisma.post.update({
        where: { id: post.id },
        data: {
          sectionId: target.id,
          sectionMethod: "MIGRATION",
          sectionConfidence: confidence,
        },
      });
    }
    changed++;
    counts.set(target.slug, (counts.get(target.slug) ?? 0) + 1);
    lines.push(
      [
        post.id,
        csvCell(post.title),
        target.slug,
        "MIGRATION",
        confidence.toFixed(2),
      ].join(","),
    );
  }

  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const reportPath = join("backups", `migracion-secciones-${stamp}.csv`);
  if (!dryRun) {
    mkdirSync("backups", { recursive: true });
    writeFileSync(reportPath, `${lines.join("\n")}\n`, "utf8");
  }

  console.log(`Posts revisados: ${posts.length}; actualizados: ${changed}`);
  console.log("Distribucion:", Object.fromEntries([...counts.entries()].sort()));
  console.log(dryRun ? "Dry-run: no se escribio la base ni el CSV" : `Reporte: ${reportPath}`);
}

function collectNodes(node: SectionNode): SectionNode[] {
  return [node, ...node.children.flatMap(collectNodes)];
}

function csvCell(value: string): string {
  return `"${value.replace(/"/g, '""')}"`;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
