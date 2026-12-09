import { listActiveTopics, type TopicRef } from "./repository";

// Fase 10 — Clasificacion por temas. Un post puede tener varios temas y
// ninguno es obligatorio. Las reglas son alias con frontera de palabra; el
// modelo queda fuera del camino automatico (flag desactivado, ver docs).

export type TopicAssignment = {
  topicId: string;
  method: "RULE";
  confidence: number;
};

export type TopicAlias = { topicId: string; alias: string; weight: number };

export const MAX_TOPICS_PER_POST = 3;

export function normalizeTopicText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function collectTopicAliases(topics: TopicRef[]): TopicAlias[] {
  const entries: TopicAlias[] = [];
  for (const topic of topics) {
    if (!topic.active) continue;
    for (const raw of [topic.name, ...topic.aliases]) {
      const alias = normalizeTopicText(raw);
      if (alias.length >= 3) {
        entries.push({ topicId: topic.id, alias, weight: alias.length });
      }
    }
  }
  return entries.sort((a, b) => b.weight - a.weight);
}

function aliasMatches(text: string, alias: string): boolean {
  const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`).test(text);
}

/** Nucleo puro: recibe temas y aliases; no toca la base de datos. */
export function classifyTopicsTree(input: {
  title: string;
  body: string;
  topics: TopicRef[];
  aliases?: TopicAlias[];
}): TopicAssignment[] {
  const text = normalizeTopicText(`${input.title} ${input.body}`);
  if (!text) return [];

  const aliases = input.aliases ?? collectTopicAliases(input.topics);
  const best = new Map<string, TopicAlias>();
  for (const entry of aliases) {
    if (!aliasMatches(text, entry.alias)) continue;
    const previous = best.get(entry.topicId);
    if (!previous || entry.weight > previous.weight) best.set(entry.topicId, entry);
  }

  return [...best.values()]
    .sort((a, b) => b.weight - a.weight || a.topicId.localeCompare(b.topicId))
    .slice(0, MAX_TOPICS_PER_POST)
    .map((entry) => ({
      topicId: entry.topicId,
      method: "RULE" as const,
      confidence: Math.min(0.9, 0.55 + entry.weight / 300),
    }));
}

/** Version DB: usa los temas activos cacheados. */
export async function classifyTopics(input: {
  title: string;
  body: string;
}): Promise<TopicAssignment[]> {
  const topics = await listActiveTopics();
  return classifyTopicsTree({ ...input, topics });
}
