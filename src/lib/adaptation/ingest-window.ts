import { parseSourceDate } from "@/lib/media/image-url";

// @uwe UC-01 / UC-20 — Ventana de ingesta.
// Las corridas programadas solo incorporan noticias publicadas desde el
// 01/09/2026 (hora de Lima). Se puede sobreescribir por fuente con
// config.since o de forma global con INGEST_SINCE. INGEST_SINCE=false la
// desactiva (útil en pruebas y desarrollo).

export const DEFAULT_INGEST_SINCE = "2026-09-01";
const LIMA_OFFSET = "-05:00";

export function resolveIngestSince(source?: {
  config?: unknown;
}): Date | null {
  const config = (source?.config ?? {}) as Record<string, unknown>;
  const configured =
    typeof config.since === "string" && config.since.trim()
      ? config.since.trim()
      : process.env.INGEST_SINCE?.trim() || DEFAULT_INGEST_SINCE;

  if (!configured || ["false", "none", "off", "0"].includes(configured.toLowerCase())) {
    return null;
  }

  const parsed = parseSourceDate(configured);
  if (!parsed) return null;
  // Comparar siempre desde la medianoche de Lima, sin importar la TZ del host.
  const yyyy = parsed.getUTCFullYear();
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getUTCDate()).padStart(2, "0");
  const date = new Date(`${yyyy}-${mm}-${dd}T00:00:00${LIMA_OFFSET}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** true cuando la fecha es posterior al corte o no se pudo determinar. */
export function isWithinIngestWindow(
  publishedAt: string | Date | null | undefined,
  since: Date | null
): boolean {
  if (!since) return true;
  const date = parseSourceDate(publishedAt);
  if (!date) return true;
  return date.getTime() >= since.getTime();
}
