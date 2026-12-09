import { cache } from "react";
import { prisma } from "@/lib/prisma";

// Fase 10 — Repositorio de temas. Los temas son datos editables y no forman
// arbol: se listan activos ordenados por sortOrder.

export type TopicRef = {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  aliases: string[];
  sortOrder: number;
  active: boolean;
};

const topicSelect = {
  id: true,
  slug: true,
  name: true,
  description: true,
  aliases: true,
  sortOrder: true,
  active: true,
} as const;

export const listActiveTopics = cache(async (): Promise<TopicRef[]> => {
  return prisma.topic.findMany({
    where: { active: true },
    select: topicSelect,
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
  });
});

export const getTopicBySlug = cache(
  async (slug: string): Promise<TopicRef | null> => {
    return prisma.topic.findFirst({
      where: { slug, active: true },
      select: topicSelect,
    });
  },
);

/** Temas asignados a una lista de posts, agrupados por post. */
export async function topicsByPostIds(
  postIds: string[],
): Promise<Map<string, TopicRef[]>> {
  const result = new Map<string, TopicRef[]>();
  if (postIds.length === 0) return result;

  const rows = await prisma.postTopic.findMany({
    where: { postId: { in: postIds } },
    select: {
      postId: true,
      topic: { select: topicSelect },
    },
    orderBy: { topic: { sortOrder: "asc" } },
  });

  for (const row of rows) {
    const list = result.get(row.postId) ?? [];
    list.push(row.topic);
    result.set(row.postId, list);
  }
  return result;
}
