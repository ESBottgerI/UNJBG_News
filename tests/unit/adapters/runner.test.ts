import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeSource } from "../../helpers/sources";

// El runner toca Prisma, el pipeline y las alertas: se reemplazan todos para
// probar solo la logica de jitter, pausa y registro de corridas.
vi.mock("@/lib/prisma", () => ({
  prisma: {
    source: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    sourceRun: { create: vi.fn() },
  },
}));
vi.mock("@/lib/ingest", () => ({ ingestItem: vi.fn() }));
vi.mock("@/lib/pipeline/process", () => ({ processRawItem: vi.fn() }));
vi.mock("@/lib/alerts", () => ({ sendAlert: vi.fn(async () => undefined) }));
vi.mock("@/lib/config", () => ({
  envInt: vi.fn((_key: string, fallback: number) => fallback),
}));
vi.mock("@/lib/logger", () => ({
  logger: { info: vi.fn(), error: vi.fn() },
}));
vi.mock("@/adapters/index", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/adapters/index")>();
  return { ...actual, buildAdapter: vi.fn() };
});

import { prisma } from "@/lib/prisma";
import { buildAdapter } from "@/adapters/index";
import { sendAlert } from "@/lib/alerts";
import {
  MAX_JITTER_MS,
  PAUSE_AFTER_FAILURES,
  jitterForSource,
  runAdapterForSource,
  runDueSources,
} from "@/adapters/runner";

// Los clientes de Prisma devuelven thenables tipados; aqui solo interesan los
// mocks, asi que se usa una vista simple para no pelear con esos tipos.
const db = prisma as unknown as {
  source: {
    findUnique: ReturnType<typeof vi.fn>;
    findMany: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  sourceRun: { create: ReturnType<typeof vi.fn> };
};

describe("runDueSources", () => {
  const sources = [makeSource({ id: "source-a" }), makeSource({ id: "source-b" })];

  beforeEach(() => {
    db.source.findMany.mockResolvedValue(sources);
    db.source.findUnique.mockImplementation(async ({ where }: { where: { id: string } }) =>
      sources.find((s) => s.id === where.id) ?? null
    );
    db.source.update.mockResolvedValue(sources[0]);
    db.sourceRun.create.mockResolvedValue({});
    vi.mocked(buildAdapter).mockReturnValue({
      source: sources[0],
      fetchItems: vi.fn().mockResolvedValue([]),
    } as never);
  });

  it("inyecta sleep y aplica un jitter determinista por fuente", async () => {
    const sleep = vi.fn(async (ms: number) => {
      void ms;
    });

    const results = await runDueSources(5, { sleep });

    expect(results).toHaveLength(2);
    expect(sleep).toHaveBeenCalledTimes(2);
    const delays = sleep.mock.calls.map(([ms]) => ms);
    expect(delays).toEqual([
      jitterForSource("source-a"),
      jitterForSource("source-b"),
    ]);
    for (const ms of delays) {
      expect(ms).toBeGreaterThanOrEqual(0);
      expect(ms).toBeLessThanOrEqual(MAX_JITTER_MS);
    }

    // El mismo id siempre produce la misma espera.
    sleep.mockClear();
    await runDueSources(5, { sleep });
    expect(sleep.mock.calls.map(([ms]) => ms)).toEqual(delays);
  });

  it("forceDue incluye fuentes que todavia no vencieron (corridas de 6/18)", async () => {
    const fresh = makeSource({
      id: "source-fresh",
      lastRunAt: new Date(Date.now() + 60_000),
      pollIntervalMinutes: 720,
    });
    db.source.findMany.mockResolvedValue([fresh]);
    db.source.findUnique.mockResolvedValue(fresh);
    const sleep = vi.fn(async (ms: number) => {
      void ms;
    });

    expect(await runDueSources(5, { sleep })).toHaveLength(0);
    expect(await runDueSources(5, { sleep, forceDue: true })).toHaveLength(1);
  });
});

describe("runAdapterForSource (pausa por fallos)", () => {
  it("pausa y avisa al llegar al umbral", async () => {
    const source = makeSource({
      id: "source-fail",
      consecutiveFailures: PAUSE_AFTER_FAILURES - 1,
    });
    db.source.findUnique.mockResolvedValue(source);
    db.source.update.mockResolvedValue(source);
    vi.mocked(buildAdapter).mockReturnValue({
      source,
      fetchItems: vi.fn().mockRejectedValue(new Error("boom")),
    } as never);

    const result = await runAdapterForSource(source.id);

    expect(result).toMatchObject({
      sourceId: source.id,
      fetched: 0,
      newItems: 0,
      duplicates: 0,
      error: "boom",
    });
    expect(prisma.source.update).toHaveBeenCalledWith({
      where: { id: source.id },
      data: expect.objectContaining({
        status: "PAUSED",
        consecutiveFailures: { increment: 1 },
        lastError: expect.stringMatching(
          new RegExp(`pausada tras ${PAUSE_AFTER_FAILURES} fallos`, "i")
        ),
      }),
    });
    expect(prisma.sourceRun.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ sourceId: source.id, status: "ERROR" }),
    });
    expect(sendAlert).toHaveBeenCalledTimes(1);
    expect(sendAlert).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "Fuente con fallos repetidos",
        level: "error",
        sourceId: source.id,
      })
    );
  });

  it("no pausa ni alerta por debajo del umbral", async () => {
    const source = makeSource({ id: "source-soft", consecutiveFailures: 0 });
    db.source.findUnique.mockResolvedValue(source);
    db.source.update.mockResolvedValue(source);
    vi.mocked(buildAdapter).mockReturnValue({
      source,
      fetchItems: vi.fn().mockRejectedValue(new Error("fallo suelto")),
    } as never);

    await runAdapterForSource(source.id);

    expect(prisma.source.update).toHaveBeenCalledWith({
      where: { id: source.id },
      data: expect.not.objectContaining({ status: expect.anything() }),
    });
    expect(sendAlert).not.toHaveBeenCalled();
  });
});
