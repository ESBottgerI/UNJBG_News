import "../src/lib/env";
import { prisma } from "../src/lib/prisma";

// Fase 10 — Aplica la decision editorial de data/varios-policy.json:
// archivar (noindex, fuera de feeds y sitemap) los posts de `varios`.
// No despublica ni redirige: la politica actual no tiene migraciones ni
// despublicaciones, por lo que no se usan 410 ni 308.
//
//   npm run varios:archive -- --dry-run
//   npm run varios:archive
//   npm run varios:archive -- --undo

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const undo = args.includes("--undo");

  const section = await prisma.section.findUnique({ where: { slug: "varios" } });
  if (!section) throw new Error("No existe la seccion 'varios'; corre sections:migrate");

  const where = { sectionId: section.id, archived: undo ? true : false };
  const count = await prisma.post.count({ where });
  if (!dryRun) {
    await prisma.post.updateMany({ where, data: { archived: !undo } });
  }

  console.log(
    `${dryRun ? "Dry-run" : undo ? "Restaurados" : "Archivados"}: ${count} posts de Varios`,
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
