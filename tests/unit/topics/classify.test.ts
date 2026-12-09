import { describe, expect, it } from "vitest";
import {
  MAX_TOPICS_PER_POST,
  classifyTopicsTree,
  collectTopicAliases,
  normalizeTopicText,
} from "@/lib/topics/classify";
import type { TopicRef } from "@/lib/topics/repository";

const topics: TopicRef[] = [
  {
    id: "t-salud",
    slug: "salud",
    name: "Salud",
    description: null,
    aliases: ["salud publica", "medicina"],
    sortOrder: 70,
    active: true,
  },
  {
    id: "t-investigacion",
    slug: "investigacion",
    name: "Investigación",
    description: null,
    aliases: ["ciencia", "laboratorio"],
    sortOrder: 20,
    active: true,
  },
  {
    id: "t-deportes",
    slug: "deportes",
    name: "Deportes",
    description: null,
    aliases: ["futbol", "torneo"],
    sortOrder: 40,
    active: true,
  },
];

describe("normalizeTopicText", () => {
  it("quita tildes, mayusculas y signos, y colapsa espacios", () => {
    expect(normalizeTopicText("  InvestIGACIÓN   científica!!! ")).toBe(
      "investigacion cientifica"
    );
  });
});

describe("collectTopicAliases", () => {
  it("incluye nombre y aliases, ignorando los demasiado cortos", () => {
    const aliases = collectTopicAliases(topics);
    expect(aliases.map((a) => a.alias)).toContain("investigacion");
    expect(aliases.map((a) => a.alias)).toContain("salud publica");
    expect(aliases.every((a) => a.alias.length >= 3)).toBe(true);
    // Ordenado por peso (alias mas especifico primero).
    for (let i = 1; i < aliases.length; i++) {
      expect(aliases[i - 1].weight).toBeGreaterThanOrEqual(aliases[i].weight);
    }
  });

  it("omite temas inactivos", () => {
    const aliases = collectTopicAliases([
      ...topics,
      { ...topics[0], id: "t-off", active: false, name: "Inactivo" },
    ]);
    expect(aliases.some((a) => a.topicId === "t-off")).toBe(false);
  });
});

describe("classifyTopicsTree", () => {
  const aliases = collectTopicAliases(topics);

  it("asigna un tema por coincidencia de alias con frontera de palabra", () => {
    const result = classifyTopicsTree({
      title: "Nuevo laboratorio de la universidad",
      body: "La UNJBG inauguro un laboratorio.",
      topics,
      aliases,
    });
    expect(result.map((a) => a.topicId)).toContain("t-investigacion");
    expect(result[0]?.method).toBe("RULE");
    expect(result[0]?.confidence).toBeGreaterThan(0);
  });

  it("no cuenta coincidencias dentro de otra palabra", () => {
    const result = classifyTopicsTree({
      title: "Deportistas",
      body: "",
      topics,
      aliases,
    });
    expect(result.map((a) => a.topicId)).not.toContain("t-deportes");
  });

  it("devuelve varios temas y respeta el limite", () => {
    const result = classifyTopicsTree({
      title: "Investigacion en salud publica con futbol",
      body: "",
      topics,
      aliases,
    });
    const ids = result.map((a) => a.topicId);
    expect(ids).toContain("t-investigacion");
    expect(ids).toContain("t-salud");
    expect(ids.length).toBeLessThanOrEqual(MAX_TOPICS_PER_POST);
  });

  it("devuelve vacio si no hay texto o no hay coincidencias", () => {
    expect(
      classifyTopicsTree({ title: "", body: "", topics, aliases })
    ).toEqual([]);
    expect(
      classifyTopicsTree({
        title: "Noticia sin palabras clave",
        body: "",
        topics,
        aliases,
      })
    ).toEqual([]);
  });
});
