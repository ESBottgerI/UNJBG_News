import { describe, expect, it } from "vitest";
import type { SectionNode } from "@/lib/sections/tree";
import {
  buildSectionTree,
  collectAliases,
  flattenSectionTree,
  getSectionBreadcrumb,
  getSectionPath,
  getSectionScopeIds,
  isDescendantOrSelf,
  normalizeSectionText,
  sectionHref,
  toSectionSlug,
  validateSectionTree,
  type FlatSection,
} from "@/lib/sections/tree";

function node(
  slug: string,
  kind: "GENERAL" | "FACULTAD" | "ESCUELA",
  parentId: string | null = null,
  aliases: string[] = [],
): FlatSection {
  return {
    id: `id-${slug}`,
    slug,
    name: slug.replace(/-/g, " "),
    kind,
    parentId,
    aliases,
    sortOrder: 0,
    active: true,
  };
}

const rows: FlatSection[] = [
  node("general", "GENERAL"),
  node("varios", "GENERAL"),
  node("facultad-de-ingenieria", "FACULTAD", "id-general", ["fain", "ingenieria"]),
  node(
    "escuela-de-ingenieria-en-informatica-y-sistemas",
    "ESCUELA",
    "id-facultad-de-ingenieria",
    ["esis", "sistemas"],
  ),
  node("escuela-de-minas", "ESCUELA", "id-facultad-de-ingenieria", ["esmi"]),
];

describe("arbol de secciones", () => {
  const tree = buildSectionTree(rows);

  it("normaliza texto y slugs sin tildes", () => {
    expect(normalizeSectionText("  Facultad de Ingeniería  ")).toBe(
      "facultad de ingenieria",
    );
    expect(toSectionSlug("Ingeniería en Informática y Sistemas")).toBe(
      "ingenieria-en-informatica-y-sistemas",
    );
  });

  it("construye el arbol y el orden por sortOrder/nombre", () => {
    expect(tree.map((n) => n.slug)).toEqual(["general", "varios"]);
    expect(tree[0].children.map((n) => n.slug)).toEqual([
      "facultad-de-ingenieria",
    ]);
    expect(tree[0].children[0].children).toHaveLength(2);
    expect(flattenSectionTree(tree)).toHaveLength(5);
  });

  it("calcula ruta, breadcrumb y alcance (roll-up)", () => {
    const slug = "escuela-de-ingenieria-en-informatica-y-sistemas";
    expect(getSectionPath(tree, slug).map((n) => n.slug)).toEqual([
      "general",
      "facultad-de-ingenieria",
      slug,
    ]);
    expect(getSectionBreadcrumb(tree, slug)[0].slug).toBe(slug);
    expect(getSectionScopeIds(tree, "facultad-de-ingenieria")).toContain(
      `id-${slug}`,
    );
    expect(isDescendantOrSelf(tree, "general", slug)).toBe(true);
    expect(isDescendantOrSelf(tree, slug, "escuela-de-minas")).toBe(false);
  });

  it("genera URLs canonicas jerarquicas", () => {
    expect(sectionHref(tree[0], tree)).toBe("/general");
    expect(sectionHref(tree[0].children[0], tree)).toBe(
      "/facultad/facultad-de-ingenieria",
    );
    expect(
      sectionHref(tree[0].children[0].children[0], tree),
    ).toBe(
      "/facultad/facultad-de-ingenieria/escuela-de-ingenieria-en-informatica-y-sistemas",
    );
  });

  it("valida la jerarquia", () => {
    expect(validateSectionTree(tree)).toEqual([]);
    const invalid: SectionNode[] = buildSectionTree([
      ...rows,
      node("escuela-huerfana", "ESCUELA", null),
    ]);
    expect(validateSectionTree(invalid)).toContain(
      "ESCUELA escuela-huerfana requiere padre FACULTAD",
    );
  });

  it("ordena los aliases por especificidad", () => {
    const aliases = collectAliases(tree);
    expect(aliases[0].alias).toContain("ingenieria");
    expect(aliases.some((a) => a.alias === "esis")).toBe(true);
  });
});
