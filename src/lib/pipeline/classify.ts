import type { SectionKind } from "@prisma/client";
import { getSectionAliases, getSectionTree } from "@/lib/sections/repository";
import {
  collectAliases,
  findSectionById,
  GENERAL_SLUG,
  isDescendantOrSelf,
  normalizeSectionText,
  type AliasEntry,
  type SectionNode,
} from "@/lib/sections/tree";

// @uwe Fase 9 — Clasificacion automatica por seccion (reemplaza a categorize).
// Prioridad: MANUAL > SOURCE > RULE > FALLBACK. El conflicto se
// usa en process.ts para no publicar solo cuando la regla contradice la fuente.

export type SectionMethod = "MANUAL" | "SOURCE" | "RULE" | "FALLBACK";

export type Classification = {
  sectionId: string;
  method: SectionMethod;
  confidence: number;
  /** La regla encontro una rama distinta a la seccion por defecto de la fuente. */
  conflict: boolean;
};

type CoreInput = {
  title: string;
  body: string;
  tree: SectionNode[];
  aliases?: AliasEntry[];
  sourceSectionId?: string | null;
  currentSectionId?: string | null;
};

const KIND_DEPTH: Record<SectionKind, number> = {
  GENERAL: 0,
  FACULTAD: 1,
  ESCUELA: 2,
};

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function aliasMatches(text: string, alias: string): boolean {
  const pattern = new RegExp(`(?:^|[^a-z0-9])${escapeRegExp(alias)}(?:$|[^a-z0-9])`);
  return pattern.test(text);
}

function generalSectionId(tree: SectionNode[]): string | null {
  const general =
    tree.find((node) => node.slug === GENERAL_SLUG && node.kind === "GENERAL") ??
    tree.find((node) => node.kind === "GENERAL" && node.slug !== "varios");
  return general?.id ?? null;
}

/** Nucleo puro: recibe el arbol y no toca la base de datos. */
export function classifySectionTree(input: CoreInput): Classification | null {
  const { tree } = input;
  const fallbackId = generalSectionId(tree);
  if (!fallbackId) return null;

  if (input.currentSectionId) {
    const current = findSectionById(tree, input.currentSectionId);
    if (current) {
      return {
        sectionId: current.id,
        method: "MANUAL",
        confidence: 1,
        conflict: false,
      };
    }
  }

  const kindById = new Map(tree.flatMap((root) => flattenKinds(root)));
  const text = normalizeSectionText(`${input.title} ${input.body}`);
  const aliases = (input.aliases ?? collectAliases(tree)).filter(
    (entry) => kindById.get(entry.sectionId) !== "GENERAL",
  );

  let best: { sectionId: string; weight: number; depth: number } | null = null;
  for (const entry of aliases) {
    if (!aliasMatches(text, entry.alias)) continue;
    const depth = KIND_DEPTH[kindById.get(entry.sectionId) ?? "GENERAL"];
    if (
      !best ||
      entry.weight > best.weight ||
      (entry.weight === best.weight && depth > best.depth)
    ) {
      best = { sectionId: entry.sectionId, weight: entry.weight, depth };
    }
  }

  const sourceId = input.sourceSectionId && findSectionById(tree, input.sourceSectionId)
    ? input.sourceSectionId
    : null;

  const chosen = best
    ? {
        sectionId: best.sectionId,
        method: "RULE" as const,
        confidence: Math.min(0.8, 0.6 + best.weight / 400),
      }
    : sourceId
      ? { sectionId: sourceId, method: "SOURCE" as const, confidence: 0.9 }
      : { sectionId: fallbackId, method: "FALLBACK" as const, confidence: 0.3 };

  const conflict = Boolean(
    sourceId &&
      chosen.sectionId !== sourceId &&
      !isDescendantOrSelf(tree, sourceId, chosen.sectionId) &&
      !isDescendantOrSelf(tree, chosen.sectionId, sourceId),
  );

  return { ...chosen, conflict };
}

function flattenKinds(node: SectionNode): [string, SectionKind][] {
  return [
    [node.id, node.kind],
    ...node.children.flatMap(flattenKinds),
  ];
}

/** Version DB: usa el arbol y los aliases cacheados. */
export async function classifySection(input: {
  title: string;
  body: string;
  source: { defaultSectionId?: string | null };
  currentSectionId?: string | null;
}): Promise<Classification | null> {
  const [tree, aliases] = await Promise.all([
    getSectionTree(),
    getSectionAliases(),
  ]);
  return classifySectionTree({
    title: input.title,
    body: input.body,
    tree,
    aliases,
    sourceSectionId: input.source.defaultSectionId ?? null,
    currentSectionId: input.currentSectionId ?? null,
  });
}
