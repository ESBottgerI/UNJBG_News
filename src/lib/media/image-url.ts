// Normalizacion y filtrado de URLs de imagen usadas por el pipeline, la ficha
// publica y el script de limpieza. Todo aqui es puro (sin Prisma ni Next) para
// poder reutilizarlo en scripts y componentes.

const MONTHS: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  setiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

/** Clave estable para comparar imagenes aunque cambien query/hash o mayusculas. */
export function normalizeImageUrl(value: string | null | undefined): string {
  if (!value) return "";
  const raw = value.trim();
  if (!raw) return "";
  try {
    const url = new URL(raw, "http://local.invalid");
    url.hash = "";
    url.search = "";
    return `${url.origin}${url.pathname}`.replace(/\/+$/, "").toLowerCase();
  } catch {
    return raw.toLowerCase();
  }
}

/** Emojis, pixels y iconos decorativos que Facebook mezcla con las fotos. */
export function isDecorativeImageUrl(value: string | null | undefined): boolean {
  if (!value) return true;
  return /emoji\.php|\/emoji\/|\/emojis\/|\/icons?\/|spacer|transparent|pixel\.(?:png|gif)/i.test(
    value
  );
}

/** Deduplica URLs conservando el orden de aparicion. */
export function dedupeImageUrls(urls: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const url of urls) {
    if (typeof url !== "string" || !url.trim()) continue;
    if (isDecorativeImageUrl(url)) continue;
    const key = normalizeImageUrl(url);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    result.push(url);
  }
  return result;
}

/** Parsea fechas ISO y el formato español que devuelve la API de la UNJBG. */
export function parseSourceDate(
  value: string | Date | null | undefined
): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string" || !value.trim()) return null;

  const trimmed = value.trim();
  const iso = new Date(trimmed);
  if (!Number.isNaN(iso.getTime())) return iso;

  const match =
    /^(\d{1,2})\s+(?:de\s+)?([a-záéíóú]+)\s+(?:de\s+)?(\d{4})$/i.exec(trimmed);
  if (!match) return null;
  const month = MONTHS[match[2].toLowerCase()];
  if (month === undefined) return null;
  const day = Number(match[1]);
  const year = Number(match[3]);
  if (day < 1 || day > 31) return null;
  return new Date(Date.UTC(year, month, day, 12, 0, 0));
}
