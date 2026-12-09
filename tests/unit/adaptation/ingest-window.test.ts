import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DEFAULT_INGEST_SINCE,
  isWithinIngestWindow,
  resolveIngestSince,
} from "@/lib/adaptation/ingest-window";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("resolveIngestSince", () => {
  it("usa el corte por defecto del 1 de septiembre de 2026 en hora Lima", () => {
    vi.stubEnv("INGEST_SINCE", "");
    expect(resolveIngestSince()?.toISOString()).toBe(
      `${DEFAULT_INGEST_SINCE}T05:00:00.000Z`
    );
  });

  it("permite overriding por fuente", () => {
    vi.stubEnv("INGEST_SINCE", "");
    expect(
      resolveIngestSince({ config: { since: "2026-10-01" } })?.toISOString()
    ).toBe("2026-10-01T05:00:00.000Z");
  });

  it("INGEST_SINCE=false desactiva la ventana", () => {
    vi.stubEnv("INGEST_SINCE", "false");
    expect(resolveIngestSince()).toBeNull();
  });
});

describe("isWithinIngestWindow", () => {
  const since = new Date("2026-09-01T05:00:00.000Z");

  it("acepta noticias desde el corte y descarta las anteriores", () => {
    expect(isWithinIngestWindow("2026-09-01T05:00:00Z", since)).toBe(true);
    expect(isWithinIngestWindow("2026-08-31T23:59:00Z", since)).toBe(false);
  });

  it("acepta fechas en español y fechas desconocidas", () => {
    expect(isWithinIngestWindow("15 de septiembre de 2026", since)).toBe(true);
    expect(isWithinIngestWindow("no disponible", since)).toBe(true);
    expect(isWithinIngestWindow(null, null)).toBe(true);
  });
});
