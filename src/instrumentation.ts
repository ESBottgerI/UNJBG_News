import cron from "node-cron";
import { runDueSources } from "./adapters/runner";
import { logger } from "./lib/logger";
import {
  markSchedulerError,
  markSchedulerRun,
} from "./lib/runtime-state";

// @uwe UC-20 — Scheduler de polling.
// Scheduler de adaptadores (Fase 2).
//
// Usa el hook `register` de Next.js (instrumentation.ts): corre una sola vez
// cuando arranca el servidor Node. Las corridas quedan fijadas a las 06:00 y
// 18:00 de America/Lima (cada 12 horas) y procesan todas las fuentes activas,
// sin esperar a que venza pollIntervalMinutes (ese intervalo sigue rigiendo
// las pruebas manuales desde el panel).
//
// Se puede desactivar con ENABLE_ADAPTER_SCHEDULER=false (util en desarrollo
// si no se quiere que el servidor haga los polling solo).

const SCHEDULER_TIMEZONE = process.env.TZ || "America/Lima";

export function register() {
  // Solo el runtime Node del servidor.
  if (process.env.NEXT_RUNTIME && process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  // Durante `next build` no se debe programar nada.
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return;
  }
  if (process.env.ENABLE_ADAPTER_SCHEDULER === "false") {
    return;
  }

  // Evitar duplicar el job cuando dev recarga el server.
  const g = globalThis as { __adapterSchedulerStarted?: boolean };
  if (g.__adapterSchedulerStarted) {
    return;
  }
  g.__adapterSchedulerStarted = true;

  cron.schedule(
    "0 6,18 * * *",
    async () => {
      try {
        const results = await runDueSources(50, { forceDue: true });

        // Estado para /api/health, aunque no haya fuentes pendientes.
        markSchedulerRun({
          sources: results.length,
          newItems: results.reduce((sum, r) => sum + r.newItems, 0),
          duplicates: results.reduce((sum, r) => sum + r.duplicates, 0),
        });

        logger.info("scheduler.poll", {
          sources: results.length,
          newItems: results.reduce((sum, r) => sum + r.newItems, 0),
          duplicates: results.reduce((sum, r) => sum + r.duplicates, 0),
          errors: results.filter((r) => r.error).length,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        markSchedulerError(message);
        logger.error("scheduler.poll.failed", { error: message });
      }
    },
    {
      name: "adapters-poll",
      noOverlap: true,
      timezone: SCHEDULER_TIMEZONE,
    }
  );

  logger.info("scheduler.started", {
    schedule: "0 6,18 * * *",
    timezone: SCHEDULER_TIMEZONE,
  });
}
