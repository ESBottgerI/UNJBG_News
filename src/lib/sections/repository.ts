import { prisma } from "@/lib/prisma";
import {
  buildSectionTree,
  collectAliases,
  type AliasEntry,
  type FlatSection,
  type SectionNode,
} from "./tree";

// Cache en memoria (el arbol tiene menos de 100 nodos). Se invalida al editar
// secciones desde el admin y se puede recargar explicitamente desde un script.
const CACHE_TTL_MS = 60_000;
const cache = new Map<string, { at: number; nodes: SectionNode[] }>();

export async function getSectionTree(
  options: { includeInactive?: boolean } = {},
): Promise<SectionNode[]> {
  const includeInactive = options.includeInactive === true;
  const key = includeInactive ? "all" : "active";
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.nodes;

  const rows: FlatSection[] = await prisma.section.findMany({
    where: includeInactive ? undefined : { active: true },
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

  const nodes = buildSectionTree(rows);
  cache.set(key, { at: Date.now(), nodes });
  return nodes;
}

export function invalidateSectionCache(): void {
  cache.clear();
}

export async function getSectionAliases(): Promise<AliasEntry[]> {
  return collectAliases(await getSectionTree());
}

export async function getSectionOptions(): Promise<
  { id: string; slug: string; name: string; kind: string; label: string }[]
> {
  const nodes = await getSectionTree();
  const options: { id: string; slug: string; name: string; kind: string; label: string }[] = [];
  const visit = (list: SectionNode[], depth: number) => {
    for (const node of list) {
      options.push({
        id: node.id,
        slug: node.slug,
        name: node.name,
        kind: node.kind,
        label: `${"\u00a0".repeat(depth * 2)}${node.name}`,
      });
      visit(node.children, depth + 1);
    }
  };
  visit(nodes, 0);
  return options;
}
