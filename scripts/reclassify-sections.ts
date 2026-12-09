import "../src/lib/env";
import { prisma } from "../src/lib/prisma";
import { classifySectionTree } from "../src/lib/pipeline/classify";
import {
  buildSectionTree,
  collectAliases,
  findSectionById,
  isDescendantOrSelf,
  type FlatSection,
  type SectionNode,
} from "../src/lib/sections/tree";

// Fase 9 — Segunda pasada: baja de facultad/general a escuela cuando el
// clasificador encuentra un alias mas especifico. No toca posts MANUAL.
//
//   npm run sections:reclassify -- --dry-run
//   npm run sections:reclassify

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 5000);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const rows: FlatSection[] = await prisma.section.findMany({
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
  const tree: SectionNode[] = buildSectionTree(rows);
  const aliases = collectAliases(tree);

  const posts = await prisma.post.findMany({
    where: { sectionMethod: { not: "MANUAL" }, sectionId: { not: null } },
    include: { source: true },
    orderBy: { createdAt: "asc" },
  });

  let changed = 0;
  for (const post of posts) {
    const classification = classifySectionTree({
      title: post.title,
      body: plainText(post.bodyHtml),
      tree,
      aliases,
      sourceSectionId: post.source?.defaultSectionId ?? null,
      currentSectionId: null,
    });
    if (!classification || classification.method !== "RULE" || !post.sectionId) continue;

    const current = findSectionById(tree, post.sectionId);
    const next = findSectionById(tree, classification.sectionId);
    if (!current || !next) continue;
    if (next.kind !== "ESCUELA") continue;
    if (current.id === next.id) continue;
    if (current.kind === "ESCUELA") continue;
    if (!isDescendantOrSelf(tree, current.id, next.id)) continue;

    if (!dryRun) {
      await prisma.post.update({
        where: { id: post.id },
        data: {
          sectionId: next.id,
          sectionMethod: "RULE",
          sectionConfidence: classification.confidence,
        },
      });
    }
    changed++;
    console.log(`${dryRun ? "~" : "+"} ${post.id}: ${current.slug} -> ${next.slug}`);
  }

  console.log(
    `\n${dryRun ? "Dry-run" : "Reclasificados"}: ${changed} de ${posts.length} posts candidatos`,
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
