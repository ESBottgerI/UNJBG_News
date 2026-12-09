// Normalizacion del texto que llega de Facebook. El muro mezcla en un mismo
// nodo fuente, fecha, compartidos, texto, comentarios y tiempo; aca se separa
// en bloques para que la ficha se lea como noticia y no como volcado de DOM.
//
// Es idempotente: si el HTML ya tiene las clases fb-meta/fb-body/fb-footer
// devuelve null y el caller conserva el contenido existente.

export type FacebookBlock = {
  kind: "meta" | "text" | "footer";
  text: string;
};

const META_PATTERNS: RegExp[] = [
  /Fuente\s*:\s*[^·]{1,120}(?=\s*(?:·|$))/gi,
  /\b\d+(?:\.\d+)?\s*(?:mil\s+)?compartidos?\b/gi,
  /\b\d+(?:\.\d+)?\s*(?:mil\s+)?comentarios?\b/gi,
  /\bhace\s+\d+\s+(?:minut[oa]s?|horas?|d[ií]as?|semanas?|meses?|a[nñ]os?)\b/gi,
  /\b\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}\b/gi,
];

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function htmlToText(html: string): string {
  return normalizeWhitespace(
    html
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(?:p|div|li)>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&")
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'"),
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function parseFacebookBody(bodyHtml: string): FacebookBlock[] | null {
  if (!bodyHtml.trim()) return [];
  if (/class="[^"]*\bfb-(?:meta|body|footer)\b/.test(bodyHtml)) return null;

  const raw = htmlToText(bodyHtml);
  if (!raw) return [];

  const meta: string[] = [];
  let text = raw;
  for (const pattern of META_PATTERNS) {
    text = text.replace(pattern, (match) => {
      const clean = normalizeWhitespace(match);
      if (clean) meta.push(clean);
      return " ";
    });
  }

  const body = normalizeWhitespace(text);
  const comments = meta.filter((item) => /comentarios?/i.test(item));
  const headerMeta = meta.filter((item) => !comments.includes(item));
  const blocks: FacebookBlock[] = [];

  if (headerMeta.length > 0) {
    blocks.push({ kind: "meta", text: headerMeta.join(" · ") });
  }
  if (body) {
    blocks.push({ kind: "text", text: body });
  }
  for (const item of comments) {
    blocks.push({ kind: "footer", text: item });
  }

  return blocks;
}

// Version para el pipeline: guarda HTML sanitizado con bloques etiquetados.
export function facebookBodyToHtml(bodyHtml: string): string | null {
  const blocks = parseFacebookBody(bodyHtml);
  if (!blocks) return null;
  return blocks
    .map((block) => `<p class="fb-${block.kind}">${escapeHtml(block.text)}</p>`)
    .join("");
}
