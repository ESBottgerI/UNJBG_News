import { createHash } from "crypto";
import type { Source } from "@prisma/client";
import { prisma } from "../lib/prisma";
import { ingestItem } from "../lib/ingest";
import { processRawItem } from "../lib/pipeline/process";
import { sendAlert } from "../lib/alerts";
import { envInt } from "../lib/config";
import { logger } from "../lib/logger";
import { buildAdapter, INGESTIBLE_TYPES, isDue } from "./index";
import { shouldAlertOnFailure } from "../lib/adaptation/policies";
import {
  isWithinIngestWindow,
  resolveIngestSince,
} from "../lib/adaptation/ingest-window";
import type { AdapterRunResult } from "./types";

const INGESTIBLE = new Set<string>(INGESTIBLE_TYPES);
const ALERT_AFTER_FAILURES = envInt("ALERT_AFTER_FAILURES", 3);
// Se pausa la fuente al mismo umbral en que se alerta (3 por defecto).
export const PAUSE_AFTER_FAILURES = ALERT_AFTER_FAILURES;
// Jitter máximo antes de procesar cada fuente (0..30 s).
export const MAX_JITTER_MS = 30_000;
const MAX_ERROR_LENGTH = 2000;

// @uwe UC-01 / UC-10 / UC-11 / UC-20 — Runner de adaptadores.
// Runner de adaptadores: corre el adaptador de una fuente, entrega cada item
// al pipeline de ingesta (que hace dedup) y registra el resultado en la fuente
// (lastRunAt / lastError) y en el historial SourceRun (Fase 7).

export async function runAdapterForSource(
  sourceId: string
): Promise<AdapterRunResult> {
  const startedAt = new Date();
  const source = await prisma.source.findUnique({ where: { id: sourceId } });
  if (!source) {
    throw new Error(`fuente no encontrada: ${sourceId}`);
  }

  if (!INGESTIBLE.has(source.type)) {
    // WhatsApp no se consulta por intervalo: lo escucha el worker (Fase 4).
    const error =
      source.type === "WHATSAPP"
        ? "WHATSAPP no se puede probar desde aca: lo consume el worker (npm run whatsapp:start)"
        : `tipo sin adaptador: ${source.type}`;
    await markSourceError(source, error, startedAt, {});
    return { sourceId, fetched: 0, newItems: 0, duplicates: 0, error };
  }

  const adapter = buildAdapter(source);
  let fetched: Awaited<ReturnType<typeof adapter.fetchItems>>;

  try {
    fetched = await adapter.fetchItems();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await markSourceError(source, message, startedAt, {});
    return { sourceId, fetched: 0, newItems: 0, duplicates: 0, error: message };
  }

  // Ventana de ingesta: solo noticias desde el 01/09/2026 por defecto.
  const since = resolveIngestSince(source);
  fetched = fetched.filter((item) => isWithinIngestWindow(item.publishedAt, since));

  let newItems = 0;
  let duplicates = 0;
  const errors: string[] = [];

  for (const item of fetched) {
    try {
      const result = await ingestItem({
        sourceId,
        externalId: item.externalId,
        title: item.title,
        body: item.body,
        images: item.images,
        publishedAt: item.publishedAt,
      });
      if (result.ok) {
        if (result.duplicate) {
          duplicates++;
        } else {
          newItems++;
          try {
            await processRawItem(result.rawItemId);
          } catch (pipelineError) {
            logger.error("pipeline.item.failed", {
              sourceId,
              rawItemId: result.rawItemId,
              error:
                pipelineError instanceof Error
                  ? pipelineError.message
                  : String(pipelineError),
            });
          }
        }
      } else {
        errors.push(result.error.message);
      }
    } catch (error) {
      errors.push(error instanceof Error ? error.message : String(error));
    }
  }

  await markSourceSuccess(source, startedAt, {
    fetched: fetched.length,
    newItems,
    duplicates,
    itemErrors: errors,
  });

  const result: AdapterRunResult = {
    sourceId,
    fetched: fetched.length,
    newItems,
    duplicates,
  };
  if (errors.length > 0) {
    result.error = errors.join(" | ");
  }
  return result;
}

export type RunnerOptions = {
  // Inyectable para que los tests no dependan de setTimeout real.
  sleep?: (ms: number) => Promise<void>;
  // Las corridas programadas de 6/18 ignoran pollIntervalMinutes.
  forceDue?: boolean;
};

const defaultSleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Jitter determinista por fuente: el mismo id siempre espera lo mismo, entre
// 0 y MAX_JITTER_MS. Así se reparten las corridas sin depender de Math.random.
export function jitterForSource(sourceId: string): number {
  const hash = createHash("sha256").update(sourceId).digest();
  return hash.readUInt32BE(0) % (MAX_JITTER_MS + 1);
}

// Corre las fuentes WEB/RSS activas que les toque (según pollIntervalMinutes).
// El scheduler (instrumentation.ts) llama a esto cada minuto.
export async function runDueSources(
  maxSources = 5,
  options: RunnerOptions = {}
): Promise<AdapterRunResult[]> {
  const sleep = options.sleep ?? defaultSleep;
  const sources = await prisma.source.findMany({
    where: {
      status: "ACTIVE",
      type: { in: INGESTIBLE_TYPES },
    },
  });

  const due = sources
    .filter((s) => options.forceDue || isDue(s))
    .slice(0, maxSources);

  const results: AdapterRunResult[] = [];
  for (const source of due) {
    // Reparte la carga: cada fuente entra en un momento distinto del minuto.
    await sleep(jitterForSource(source.id));
    results.push(await runAdapterForSource(source.id));
  }
  return results;
}

type RunCounts = {
  fetched?: number;
  newItems?: number;
  duplicates?: number;
  itemErrors?: string[];
};

async function markSourceSuccess(
  source: Source,
  startedAt: Date,
  counts: RunCounts
): Promise<void> {
  const finishedAt = new Date();
  const durationMs = finishedAt.getTime() - startedAt.getTime();
  const itemErrors = counts.itemErrors ?? [];
  const error = itemErrors.length > 0 ? truncate(itemErrors.join(" | ")) : null;

  await prisma.source.update({
    where: { id: source.id },
    data: {
      lastRunAt: finishedAt,
      lastSuccessAt: finishedAt,
      lastDurationMs: durationMs,
      lastError: error,
      consecutiveFailures: 0,
    },
  });

  await prisma.sourceRun.create({
    data: {
      sourceId: source.id,
      status: "OK",
      fetched: counts.fetched ?? 0,
      newItems: counts.newItems ?? 0,
      duplicates: counts.duplicates ?? 0,
      durationMs,
      error,
      startedAt,
      finishedAt,
    },
  });

  logger.info("adapter.run.ok", {
    sourceId: source.id,
    sourceName: source.name,
    sourceType: source.type,
    durationMs,
    fetched: counts.fetched ?? 0,
    newItems: counts.newItems ?? 0,
    duplicates: counts.duplicates ?? 0,
    itemErrors: itemErrors.length,
  });

  // Aviso de recuperacion: solo si venia de una racha de fallos alertada.
  if (source.consecutiveFailures >= ALERT_AFTER_FAILURES) {
    void sendAlert({
      title: "Fuente recuperada",
      message: `${source.name} (${source.type}) volvio a responder despues de ${source.consecutiveFailures} fallos.`,
      sourceId: source.id,
      level: "info",
    });
  }
}

async function markSourceError(
  source: Source,
  message: string,
  startedAt: Date,
  counts: RunCounts
): Promise<void> {
  const finishedAt = new Date();
  const durationMs = finishedAt.getTime() - startedAt.getTime();
  const safeMessage = truncate(message);
  const nextFailures = source.consecutiveFailures + 1;
  const paused = nextFailures >= PAUSE_AFTER_FAILURES;
  // El ultimo error conserva el motivo y anade por que dejo de correrse.
  const storedError = paused
    ? truncate(
        `${safeMessage} (fuente pausada tras ${nextFailures} fallos consecutivos)`
      )
    : safeMessage;

  await prisma.source.update({
    where: { id: source.id },
    data: {
      lastRunAt: finishedAt,
      lastDurationMs: durationMs,
      lastError: storedError,
      consecutiveFailures: { increment: 1 },
      ...(paused ? { status: "PAUSED" as const } : {}),
    },
  });

  await prisma.sourceRun.create({
    data: {
      sourceId: source.id,
      status: "ERROR",
      fetched: counts.fetched ?? 0,
      newItems: counts.newItems ?? 0,
      duplicates: counts.duplicates ?? 0,
      durationMs,
      error: safeMessage,
      startedAt,
      finishedAt,
    },
  });

  logger.error("adapter.run.error", {
    sourceId: source.id,
    sourceName: source.name,
    sourceType: source.type,
    durationMs,
    consecutiveFailures: nextFailures,
    error: safeMessage,
  });

  // Alerta solo al cruzar el umbral (evita un mensaje por cada fallo seguido).
  // Si ademas se pauso la fuente, el mismo aviso lo menciona.
  if (shouldAlertOnFailure(nextFailures, ALERT_AFTER_FAILURES)) {
    void sendAlert({
      title: "Fuente con fallos repetidos",
      message: paused
        ? `${source.name} (${source.type}) fue pausada tras ${nextFailures} fallos consecutivos. Ultimo error: ${safeMessage}`
        : `${source.name} (${source.type}) fallo ${ALERT_AFTER_FAILURES} veces seguidas. Ultimo error: ${safeMessage}`,
      sourceId: source.id,
      level: "error",
    });
  }
}

function truncate(value: string): string {
  return value.length > MAX_ERROR_LENGTH
    ? `${value.slice(0, MAX_ERROR_LENGTH)}...`
    : value;
}
