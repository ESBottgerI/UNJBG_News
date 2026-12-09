import * as cheerio from "cheerio";
import type { Source } from "@prisma/client";
import type { FetchedItem, NewsAdapter } from "./types";
import { fetchText, fetchWithRetry, sleep } from "./utils/http";

// Adaptadores WEB genericos para sitios de noticias clasicos:
// 1. SitemapWebAdapter: lee el sitemap.xml de la fuente (o el path indicado en
//    config) y extrae titulo/cuerpo/imagen de Open Graph y JSON-LD.
// 2. HtmlWebAdapter (config.adapter === "html"): recorre un listado HTML con
//    selectores CSS configurables por fuente.
//
// Funciona para la mayoria de medios que publican sitemap o un listado HTML
// renderizado en servidor; si un sitio renderiza todo por JavaScript (SPA) se
// necesitara un adaptador propio (como el de la UNJBG) o Playwright (Fase 3).

const MAX_DEFAULT_ITEMS = 20;

export class SitemapWebAdapter implements NewsAdapter {
  readonly source: Source;

  constructor(source: Source) {
    this.source = source;
  }

  private get config(): Record<string, unknown> {
    return (this.source.config ?? {}) as Record<string, unknown>;
  }

  async fetchItems(): Promise<FetchedItem[]> {
    if (!this.source.url) {
      throw new Error("fuente web sin url");
    }

    const sitemapUrl = this.buildSitemapUrl(this.source.url);
    const locs = await this.collectUrls(sitemapUrl);

    const maxItems =
      typeof this.config.maxItems === "number"
        ? this.config.maxItems
        : MAX_DEFAULT_ITEMS;

    // Pausa configurable entre articulos (Fase 7): evita rafagas contra el
    // mismo sitio. Se define por fuente en config.requestDelayMs.
    const requestDelayMs =
      typeof this.config.requestDelayMs === "number"
        ? Math.max(0, this.config.requestDelayMs)
        : 0;

    const items: FetchedItem[] = [];
    for (const url of locs.slice(0, maxItems)) {
      try {
        items.push(await this.extractArticle(url));
      } catch {
        // Una pagina que falle no aborta el resto del sitemap.
      }
      if (requestDelayMs > 0) {
        await sleep(requestDelayMs);
      }
    }

    // Filtrar items que no lograron sacar siquiera un titulo.
    return items.filter((i) => i.title);
  }

  private buildSitemapUrl(baseUrl: string): string {
    const configPath =
      typeof this.config.sitemapPath === "string"
        ? this.config.sitemapPath
        : "/sitemap.xml";
    return new URL(configPath, baseUrl).toString();
  }

  // Devuelve las URLs del sitemap, soportando <urlset> y <sitemapindex>
  // (sitemap de sitemaps, un nivel de profundidad).
  private async collectUrls(sitemapUrl: string): Promise<string[]> {
    const robotsXml = await fetchText(sitemapUrl);
    const $ = cheerio.load(robotsXml, { xmlMode: true });

    const direct: string[] = [];
    $("urlset > url > loc").each((_, el) => {
      const href = $(el).text().trim();
      if (href) direct.push(href);
    });

    if (direct.length > 0) {
      return direct;
    }

    // sitemapindex
    const childUrls: string[] = [];
    $("sitemapindex > sitemap > loc").each((_, el) => {
      const href = $(el).text().trim();
      if (href) childUrls.push(href);
    });

    const all: string[] = [];
    for (const child of childUrls) {
      try {
        const childXml = await fetchText(child);
        const $child = cheerio.load(childXml, { xmlMode: true });
        $child("urlset > url > loc").each((_, el) => {
          const href = $child(el).text().trim();
          if (href) all.push(href);
        });
      } catch {
        // Sitemap hijo que falle no aborta el resto.
      }
    }
    return all;
  }

  private async extractArticle(url: string): Promise<FetchedItem> {
    const html = await fetchWithRetry(url, { timeoutMs: 20_000 }).then((r) =>
      r.text()
    );
    const $ = cheerio.load(html);

    const ldJson = this.parseJsonLd($);

    const ogTitle = $('meta[property="og:title"]').attr("content")?.trim();
    const ogDescription = $('meta[property="og:description"]')
      .attr("content")
      ?.trim();
    const ogImage = $('meta[property="og:image"]').attr("content")?.trim();
    const twitterImage = $('meta[name="twitter:image"]').attr("content")?.trim();
    const metaDescription = $('meta[name="description"]').attr("content")?.trim();
    const h1 = $("h1").first().text().trim();

    const title = ogTitle || ldJson.headline || h1 || url;
    const body =
      ogDescription || ldJson.description || metaDescription || "";
    const image = ogImage || twitterImage || ldJson.image;

    return {
      externalId: url,
      title,
      body,
      images: image ? [image] : [],
      publishedAt: ldJson.datePublished ?? undefined,
    };
  }

  private parseJsonLd(
    $: cheerio.CheerioAPI
  ): { headline?: string; description?: string; image?: string; datePublished?: string } {
    const result: {
      headline?: string;
      description?: string;
      image?: string;
      datePublished?: string;
    } = {};

    $('script[type="application/ld+json"]').each((_, el) => {
      const raw = $(el).contents().text();
      if (!raw) return;
      try {
        const data = JSON.parse(raw) as unknown;
        const article = this.findNewsArticle(data);
        if (article) {
          result.headline =
            typeof article.headline === "string" ? article.headline : undefined;
          result.description =
            typeof article.description === "string"
              ? article.description
              : undefined;
          result.image =
            typeof article.image === "string" ? article.image : undefined;
          result.datePublished =
            typeof article.datePublished === "string"
              ? article.datePublished
              : undefined;
        }
      } catch {
        // JSON-LD mal formado: se ignora y se usa solo OG.
      }
    });

    return result;
  }

  private findNewsArticle(data: unknown): Record<string, unknown> | null {
    if (Array.isArray(data)) {
      for (const entry of data) {
        const found = this.findNewsArticle(entry);
        if (found) return found;
      }
      return null;
    }
    if (data && typeof data === "object") {
      const obj = data as Record<string, unknown>;
      if (obj["@type"] === "NewsArticle" || obj["@type"] === "Article") {
        return obj;
      }
      for (const value of Object.values(obj)) {
        const found = this.findNewsArticle(value);
        if (found) return found;
      }
    }
    return null;
  }
}

// Seleccion CSS configurable por fuente. `title` y `link` son obligatorios:
// `link` marca cada item del listado y `title` se busca dentro de su
// contenedor. El resto es opcional y se busca en el mismo contenedor.
type HtmlSelectors = {
  title: string;
  link: string;
  date?: string;
  image?: string;
  body?: string;
};

type Scope = ReturnType<cheerio.CheerioAPI>;

// Busca el primer elemento que coincide con el selector, incluyendo el propio
// elemento (Cheerio .find() solo mira descendientes). Así sirve tanto para
// `<h2 class="titulo">` como para `<a class="titulo">`.
function firstWithin(scope: Scope, selector: string): Scope {
  const self = scope.filter(selector).first();
  return self.length > 0 ? self : scope.find(selector).first();
}

function textWithin(scope: Scope, selector: string): string {
  return firstWithin(scope, selector)
    .text()
    .replace(/\s+/g, " ")
    .trim();
}

// Normaliza URLs relativas contra el listado para que externalId y images
// sean siempre absolutos (el dedup depende de que el id sea estable).
function absoluteUrl(value: string, baseUrl: string): string | null {
  try {
    return new URL(value, baseUrl).toString();
  } catch {
    return null;
  }
}

export class HtmlWebAdapter implements NewsAdapter {
  readonly source: Source;

  constructor(source: Source) {
    this.source = source;
  }

  private get config(): Record<string, unknown> {
    return (this.source.config ?? {}) as Record<string, unknown>;
  }

  async fetchItems(): Promise<FetchedItem[]> {
    const listUrl = this.resolveListUrl();
    const selectors = this.resolveSelectors();
    const maxItems =
      typeof this.config.maxItems === "number"
        ? this.config.maxItems
        : MAX_DEFAULT_ITEMS;
    const requestDelayMs =
      typeof this.config.requestDelayMs === "number"
        ? Math.max(0, this.config.requestDelayMs)
        : 0;

    const html = await fetchWithRetry(listUrl, { timeoutMs: 20_000 }).then((r) =>
      r.text()
    );
    const $ = cheerio.load(html);

    const items: FetchedItem[] = [];
    const seenIds = new Set<string>();

    for (const element of $(selectors.link).toArray()) {
      if (items.length >= maxItems) break;

      const linkEl = $(element);
      const anchor = linkEl.is("a") ? linkEl : firstWithin(linkEl, "a");
      const href = anchor.attr("href")?.trim();
      if (!href) continue;

      const externalId = absoluteUrl(href, listUrl);
      if (!externalId || seenIds.has(externalId)) continue;

      // Si el selector de enlace apunta al propio item, se usa ese elemento
      // como ambito; si apunta a un <a>, se usa su contenedor.
      const scope = linkEl.is("a") ? linkEl.parent() : linkEl;

      // Cuando title y link coinciden, se prefiere el elemento enlazado para
      // no agarrar otro <a> del contenedor (por ejemplo "Leer más").
      const selfTitle = linkEl.filter(selectors.title).first();
      const title =
        selfTitle.length > 0
          ? textWithin(selfTitle, selectors.title)
          : textWithin(scope, selectors.title);
      if (!title) continue;

      let image: string | undefined;
      if (selectors.image) {
        const imageEl = firstWithin(scope, selectors.image);
        const rawImage =
          imageEl.attr("src")?.trim() ||
          imageEl.attr("data-src")?.trim() ||
          imageEl.attr("content")?.trim();
        image = rawImage ? absoluteUrl(rawImage, listUrl) ?? undefined : undefined;
      }

      let publishedAt: string | undefined;
      if (selectors.date) {
        const dateEl = firstWithin(scope, selectors.date);
        publishedAt =
          dateEl.attr("datetime")?.trim() ||
          dateEl.attr("title")?.trim() ||
          dateEl.text().trim() ||
          undefined;
      }

      seenIds.add(externalId);
      items.push({
        externalId,
        title,
        body: selectors.body ? textWithin(scope, selectors.body) : "",
        images: image ? [image] : [],
        publishedAt,
      });

      if (requestDelayMs > 0) {
        await sleep(requestDelayMs);
      }
    }

    return items;
  }

  private resolveListUrl(): string {
    const configUrl =
      typeof this.config.listUrl === "string" ? this.config.listUrl.trim() : "";
    const raw =
      configUrl ||
      (typeof this.source.url === "string" ? this.source.url.trim() : "");
    if (!raw) {
      throw new Error("adaptador web html sin url (config.listUrl o source.url)");
    }
    try {
      return new URL(raw).toString();
    } catch {
      throw new Error(`adaptador web html con URL invalida: ${raw}`);
    }
  }

  private resolveSelectors(): HtmlSelectors {
    const raw = this.config.selectors;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      throw new Error(
        "adaptador web html requiere selectores CSS (config.selectors) con title y link"
      );
    }
    const selectors = raw as Record<string, unknown>;
    const missing = (["title", "link"] as const).filter(
      (key) =>
        typeof selectors[key] !== "string" || !selectors[key]?.toString().trim()
    );
    if (missing.length > 0) {
      throw new Error(
        `adaptador web html: faltan selectores obligatorios (${missing.join(", ")})`
      );
    }

    const optional = (key: string): string | undefined => {
      const value = selectors[key];
      return typeof value === "string" && value.trim() ? value.trim() : undefined;
    };
    return {
      title: String(selectors.title).trim(),
      link: String(selectors.link).trim(),
      date: optional("date"),
      image: optional("image"),
      body: optional("body"),
    };
  }
}