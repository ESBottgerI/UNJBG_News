import { describe, expect, it } from "vitest";
import {
  dedupeImageUrls,
  isDecorativeImageUrl,
  normalizeImageUrl,
  parseSourceDate,
} from "@/lib/media/image-url";

describe("normalizeImageUrl", () => {
  it("ignora query, fragmento, mayusculas y barras finales", () => {
    expect(
      normalizeImageUrl("https://Ejemplo.test/Foto.JPG?size=1#top")
    ).toBe("https://ejemplo.test/foto.jpg");
  });

  it("devuelve cadena vacia para valores ausentes", () => {
    expect(normalizeImageUrl(null)).toBe("");
    expect(normalizeImageUrl("   ")).toBe("");
  });
});

describe("isDecorativeImageUrl", () => {
  it("descarta emojis, iconos y pixels de Facebook", () => {
    expect(isDecorativeImageUrl("https://graph.facebook.com/emoji.php?id=1")).toBe(true);
    expect(isDecorativeImageUrl("https://cdn.test/images/emoji/foo.png")).toBe(true);
    expect(isDecorativeImageUrl("https://cdn.test/spacer.gif")).toBe(true);
  });

  it("conserva fotografias normales", () => {
    expect(isDecorativeImageUrl("https://cdn.test/fotos/acto.jpg")).toBe(false);
  });
});

describe("dedupeImageUrls", () => {
  it("conserva el orden y elimina duplicados, decorativos y vacios", () => {
    expect(
      dedupeImageUrls([
        "https://cdn.test/A.jpg?size=1",
        "https://cdn.test/a.jpg",
        "https://graph.facebook.com/emoji.php?id=1",
        "",
        "https://cdn.test/B.png",
      ])
    ).toEqual([
      "https://cdn.test/A.jpg?size=1",
      "https://cdn.test/B.png",
    ]);
  });
});

describe("parseSourceDate", () => {
  it("parsea ISO y fechas en español de la API UNJBG", () => {
    expect(parseSourceDate("2026-09-15T10:00:00Z")?.toISOString()).toBe(
      "2026-09-15T10:00:00.000Z"
    );
    expect(parseSourceDate("15 de septiembre de 2026")?.toISOString()).toBe(
      "2026-09-15T12:00:00.000Z"
    );
    expect(parseSourceDate("2 set 2026")).toBeNull();
  });
});
