import type { SectionKind } from "@prisma/client";

// @uwe Fase 9 — Arbol de secciones general / facultad / escuela.
// Modulo puro (sin Prisma ni Next): se usa desde el sitio publico, el admin,
// el clasificador y los scripts de migracion.

export type FlatSection = {
  id: string;
  slug: string;
  name: string;
  kind: SectionKind;
  parentId: string | null;
  aliases: string[];
  sortOrder: number;
  active: boolean;
};

export type SectionNode = FlatSection & { children: SectionNode[] };

export const GENERAL_SLUG = "general";
export const VARIOS_SLUG = "varios";

/** Texto comparable: minusculas, sin tildes y espacios colapsados. */
export function normalizeSectionText(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function toSectionSlug(input: string): string {
  return normalizeSectionText(input).replace(/\s+/g, "-");
}

/** Construye el arbol ordenado. Un nodo huerfano se trata como raiz. */
export function buildSectionTree(rows: FlatSection[]): SectionNode[] {
  const nodes = new Map<string, SectionNode>();
  for (const row of rows) {
    nodes.set(row.id, { ...row, children: [] });
  }

  const roots: SectionNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    if (parent && parent !== node) {
      parent.children.push(node);
    } else {
      roots.push(node);
    }
  }

  const sort = (list: SectionNode[]) => {
    list.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
    list.forEach((node) => sort(node.children));
  };
  sort(roots);
  return roots;
}

export function flattenSectionTree(nodes: SectionNode[]): SectionNode[] {
  const result: SectionNode[] = [];
  const visit = (list: SectionNode[]) => {
    for (const node of list) {
      result.push(node);
      visit(node.children);
    }
  };
  visit(nodes);
  return result;
}

export function findSectionBySlug(
  nodes: SectionNode[],
  slug: string,
): SectionNode | null {
  return flattenSectionTree(nodes).find((node) => node.slug === slug) ?? null;
}

export function findSectionById(
  nodes: SectionNode[],
  id: string,
): SectionNode | null {
  return flattenSectionTree(nodes).find((node) => node.id === id) ?? null;
}

/** Ruta desde la raiz hasta el nodo (incluido), o [] si no existe. */
export function getSectionPath(
  nodes: SectionNode[],
  slugOrId: string,
): SectionNode[] {
  const walk = (list: SectionNode[], trail: SectionNode[]): SectionNode[] => {
    for (const node of list) {
      const next = [...trail, node];
      if (node.slug === slugOrId || node.id === slugOrId) return next;
      const found = walk(node.children, next);
      if (found.length > 0) return found;
    }
    return [];
  };
  return walk(nodes, []);
}

/** El nodo mas especifico primero: escuela, facultad, general. */
export function getSectionBreadcrumb(
  nodes: SectionNode[],
  slugOrId: string,
): SectionNode[] {
  return [...getSectionPath(nodes, slugOrId)].reverse();
}

export function getSectionScopeIds(
  nodes: SectionNode[],
  slugOrId: string,
): string[] {
  const node = findSectionBySlug(nodes, slugOrId) ?? findSectionById(nodes, slugOrId);
  if (!node) return [];
  return flattenSectionTree([node]).map((item) => item.id);
}

export function isDescendantOrSelf(
  nodes: SectionNode[],
  ancestorSlugOrId: string,
  candidateSlugOrId: string,
): boolean {
  const scope = getSectionScopeIds(nodes, ancestorSlugOrId);
  const candidate =
    findSectionBySlug(nodes, candidateSlugOrId) ??
    findSectionById(nodes, candidateSlugOrId);
  return candidate ? scope.includes(candidate.id) : false;
}

/** URL canonica de una seccion segun la taxonomia de la Fase 9. */
export function sectionHref(node: SectionNode, nodes: SectionNode[]): string {
  if (node.kind === "GENERAL") return `/${node.slug}`;
  if (node.kind === "FACULTAD") return `/facultad/${node.slug}`;
  const path = getSectionPath(nodes, node.id);
  const faculty = path.find((item) => item.kind === "FACULTAD");
  return faculty
    ? `/facultad/${faculty.slug}/${node.slug}`
    : `/escuela/${node.slug}`;
}

/** Errores de jerarquia; vacio significa que el arbol es valido. */
export function validateSectionTree(nodes: SectionNode[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();

  for (const node of flattenSectionTree(nodes)) {
    if (seen.has(node.slug)) errors.push(`slug duplicado: ${node.slug}`);
    seen.add(node.slug);
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(node.slug)) {
      errors.push(`slug invalido: ${node.slug}`);
    }

    const path = getSectionPath(nodes, node.id);
    const parent = path.length > 1 ? path[path.length - 2] : null;
    if (node.kind === "GENERAL" && parent) {
      errors.push(`GENERAL ${node.slug} no puede tener padre`);
    }
    if (node.kind === "FACULTAD" && parent?.kind !== "GENERAL") {
      errors.push(`FACULTAD ${node.slug} requiere padre GENERAL`);
    }
    if (node.kind === "ESCUELA" && parent?.kind !== "FACULTAD") {
      errors.push(`ESCUELA ${node.slug} requiere padre FACULTAD`);
    }
  }
  return errors;
}

export type AliasEntry = { sectionId: string; alias: string; weight: number };

/** Aliases normalizados, largos primero, para que gane el mas especifico. */
export function collectAliases(nodes: SectionNode[]): AliasEntry[] {
  const entries: AliasEntry[] = [];
  for (const node of flattenSectionTree(nodes)) {
    if (!node.active) continue;
    const values = [node.name, ...node.aliases];
    for (const raw of values) {
      const alias = normalizeSectionText(raw);
      if (alias.length >= 3) {
        entries.push({ sectionId: node.id, alias, weight: alias.length });
      }
    }
  }
  return entries.sort((a, b) => b.weight - a.weight);
}
