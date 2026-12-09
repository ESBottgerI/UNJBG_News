import { describe, expect, it } from "vitest";
import {
  classifySectionTree,
  type SectionMethod,
} from "@/lib/pipeline/classify";
import {
  buildSectionTree,
  collectAliases,
  type FlatSection,
} from "@/lib/sections/tree";

function row(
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

const tree = buildSectionTree([
  row("general", "GENERAL"),
  row("varios", "GENERAL"),
  row("facultad-de-ingenieria", "FACULTAD", "id-general", ["fain"]),
  row("escuela-de-sistemas", "ESCUELA", "id-facultad-de-ingenieria", ["esis", "sistemas"]),
  row("escuela-de-minas", "ESCUELA", "id-facultad-de-ingenieria", ["esmi"]),
]);
const aliases = collectAliases(tree);

function classify(title: string, sourceSectionId: string | null = null) {
  return classifySectionTree({ title, body: "", tree, aliases, sourceSectionId });
}

const methods: Record<string, SectionMethod> = {
  general: "FALLBACK",
};

describe("clasificador de secciones", () => {
  it("usa el alias mas especifico", () => {
    const result = classify("ESIS realizo una jornada");
    expect(result?.sectionId).toBe("id-escuela-de-sistemas");
    expect(result?.method).toBe("RULE");
    expect(result?.conflict).toBe(false);
  });

  it("normaliza tildes y busca alias con signos de puntuacion", () => {
    const result = classify("La Facultad de Ingeniería informa");
    expect(result?.sectionId).toBe("id-facultad-de-ingenieria");
  });

  it("cae a la seccion de la fuente y luego a general", () => {
    expect(classify("Comunicado sin palabras clave", "id-escuela-de-minas")).toMatchObject({
      sectionId: "id-escuela-de-minas",
      method: "SOURCE",
      conflict: false,
    });
    expect(classify("Comunicado sin palabras clave")).toMatchObject({
      sectionId: "id-general",
      method: "FALLBACK",
    });
    expect(methods.general).toBe("FALLBACK");
  });

  it("marca conflicto cuando la regla contradice la fuente", () => {
    const result = classify("ESIS realizo una jornada", "id-escuela-de-minas");
    expect(result?.conflict).toBe(true);
  });

  it("no marca conflicto si la regla desciende de la fuente", () => {
    const result = classify("ESIS realizo una jornada", "id-facultad-de-ingenieria");
    expect(result?.conflict).toBe(false);
  });

  it("respeta una seccion asignada manualmente", () => {
    const result = classifySectionTree({
      title: "ESIS realizo una jornada",
      body: "",
      tree,
      aliases,
      sourceSectionId: "id-escuela-de-minas",
      currentSectionId: "id-general",
    });
    expect(result).toMatchObject({
      sectionId: "id-general",
      method: "MANUAL",
      conflict: false,
    });
  });
});
