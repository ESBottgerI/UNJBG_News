import "../src/lib/env";
import { prisma } from "../src/lib/prisma";
import { classifyTopicsTree, collectTopicAliases } from "../src/lib/topics/classify";
import { listActiveTopics } from "../src/lib/topics/repository";

// Fase 10 — Asigna temas por regla a los posts que todavia no tienen ninguno.
// Idempotente: los posts con al menos un tema (incluidos los MANUAL) se omiten.
//
//   npm run topics:backfill -- --dry-run
//   npm run topics:backfill

function plainText(html: string): string {
  return html.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().slice(0, 5000);
}

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  const topics = await listActiveTopics();
  if (topics.length === 0) throw new Error("No hay temas activos; corre topics:seed primero");
  const aliases = collectTopicAliases(topics);

  const posts = await prisma.post.findMany({
    where: { topics: { none: {} } },
    select: { id: true, title: true, bodyHtml: true },
    orderBy: { createdAt: "asc" },
  });

  const rows: { postId: string; topicId: string; method: "RULE"; confidence: number }[] = [];
  for (const post of posts) {
    for (const assignment of classifyTopicsTree({
      title: post.title,
      body: plainText(post.bodyHtml),
      topics,
      aliases,
    })) {
      rows.push({ postId: post.id, ...assignment });
    }
  }

  if (!dryRun && rows.length > 0) {
    await prisma.postTopic.createMany({ data: rows, skipDuplicates: true });
  }

  const postsWithTopics = new Set(rows.map((row) => row.postId)).size;
  console.log(
    `${dryRun ? "Dry-run" : "Asignados"}: ${rows.length} temas en ${postsWithTopics} de ${posts.length} posts candidatos`,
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
