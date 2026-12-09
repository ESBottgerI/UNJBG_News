import { beforeEach, describe, expect, it, vi } from "vitest";
import { HtmlWebAdapter, SitemapWebAdapter } from "@/adapters/web";
import { makeSource } from "../../helpers/sources";

vi.mock("@/adapters/utils/http", () => ({
  fetchText: vi.fn(),
  fetchWithRetry: vi.fn(),
  fetchJson: vi.fn(),
  sleep: vi.fn(),
}));

import { fetchText, fetchWithRetry, sleep } from "@/adapters/utils/http";

function response(html: string): Response {
  return { text: async () => html } as unknown as Response;
}

const URLSET = `<?xml version="1.0"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>https://example.test/n1</loc></url>
  <url><loc>https://example.test/n2</loc></url>
</urlset>`;

const ARTICLE_OG = `<html><head>
  <meta property="og:title" content="Titulo OG" />
  <meta property="og:description" content="Bajada OG" />
  <meta property="og:image" content="https://example.test/img.jpg" />
</head><body></body></html>`;

const ARTICLE_H1 = `<html><body><h1>Solo H1</h1></body></html>`;

describe("SitemapWebAdapter", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("lee un urlset y extrae titulo, bajada e imagen de Open Graph", async () => {
    vi.mocked(fetchText).mockResolvedValue(URLSET);
    vi.mocked(fetchWithRetry).mockImplementation(async (url: string) =>
      response(url.endsWith("/n1") ? ARTICLE_OG : ARTICLE_H1)
    );

    const adapter = new SitemapWebAdapter(makeSource());
    const items = await adapter.fetchItems();

    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      externalId: "https://example.test/n1",
      title: "Titulo OG",
      body: "Bajada OG",
      images: ["https://example.test/img.jpg"],
    });
    expect(items[1]).toMatchObject({
      externalId: "https://example.test/n2",
      title: "Solo H1",
      body: "",
      images: [],
    });
  });

  it("soporta sitemapindex de un nivel", async () => {
    vi.mocked(fetchText).mockImplementation(async (url: string) => {
      if (url.endsWith("child.xml")) return URLSET;
      return `<?xml version="1.0"?>
        <sitemapindex><sitemap><loc>https://example.test/child.xml</loc></sitemap></sitemapindex>`;
    });
    vi.mocked(fetchWithRetry).mockResolvedValue(response(ARTICLE_OG));

    const adapter = new SitemapWebAdapter(makeSource());
    const items = await adapter.fetchItems();

    expect(items).toHaveLength(2);
    expect(fetchText).toHaveBeenCalledWith("https://example.test/child.xml");
  });

  it("usa JSON-LD cuando no hay Open Graph", async () => {
    vi.mocked(fetchText).mockResolvedValue(URLSET);
    const ld = `<html><head><script type="application/ld+json">
      {"@type":"NewsArticle","headline":"Titular LD","description":"Bajada LD",
       "image":"https://example.test/ld.jpg","datePublished":"2026-10-18T10:00:00Z"}
    </script></head></html>`;
    vi.mocked(fetchWithRetry).mockResolvedValue(response(ld));

    const adapter = new SitemapWebAdapter(makeSource());
    const items = await adapter.fetchItems();

    expect(items[0]).toMatchObject({
      title: "Titular LD",
      body: "Bajada LD",
      images: ["https://example.test/ld.jpg"],
      publishedAt: "2026-10-18T10:00:00Z",
    });
  });

  it("una pagina que falla no aborta el resto del sitemap", async () => {
    vi.mocked(fetchText).mockResolvedValue(URLSET);
    vi.mocked(fetchWithRetry).mockImplementation(async (url: string) => {
      if (url.endsWith("/n1")) throw new Error("timeout");
      return response(ARTICLE_H1);
    });

    const adapter = new SitemapWebAdapter(makeSource());
    const items = await adapter.fetchItems();

    expect(items).toHaveLength(1);
    expect(items[0].title).toBe("Solo H1");
  });

  it("respeta maxItems, sitemapPath y requestDelayMs", async () => {
    vi.mocked(fetchText).mockResolvedValue(URLSET);
    vi.mocked(fetchWithRetry).mockResolvedValue(response(ARTICLE_H1));

    const adapter = new SitemapWebAdapter(
      makeSource({
        config: {
          maxItems: 1,
          sitemapPath: "/noticias/sitemap.xml",
          requestDelayMs: 25,
        },
      })
    );
    const items = await adapter.fetchItems();

    expect(items).toHaveLength(1);
    expect(fetchText).toHaveBeenCalledWith(
      "https://example.test/noticias/sitemap.xml"
    );
    expect(sleep).toHaveBeenCalledWith(25);
  });

  it("falla claro si la fuente no tiene URL", async () => {
    const adapter = new SitemapWebAdapter(makeSource({ url: null }));
    await expect(adapter.fetchItems()).rejects.toThrow(/sin url/i);
  });
});

const LIST_HTML = `<html><body>
  <div class="noticia">
    <h2 class="titulo">Titulo uno</h2>
    <a class="enlace" href="/noticias/uno">Leer mas</a>
    <time datetime="2026-11-20T08:00:00Z">20 nov</time>
    <img class="foto" src="/img/uno.jpg" />
    <p class="resumen">Bajada uno</p>
  </div>
  <div class="noticia">
    <h2 class="titulo">Titulo dos</h2>
    <a class="enlace" href="https://otro.test/dos">Leer mas</a>
    <time datetime="2026-11-21">21 nov</time>
    <img class="foto" src="img/dos.jpg" />
    <p class="resumen">Bajada dos</p>
  </div>
</body></html>`;

const HTML_SELECTORS = {
  title: ".titulo",
  link: "a.enlace",
  date: "time",
  image: "img.foto",
  body: ".resumen",
};

function htmlSource(config: Record<string, unknown> = {}) {
  return makeSource({
    type: "WEB",
    config: { adapter: "html", selectors: HTML_SELECTORS, ...config },
  });
}

describe("HtmlWebAdapter", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("extrae titulo, fecha, cuerpo e imagen con los selectores configurados", async () => {
    vi.mocked(fetchWithRetry).mockResolvedValue(response(LIST_HTML));

    const items = await new HtmlWebAdapter(
      htmlSource({ listUrl: "https://example.test/noticias/" })
    ).fetchItems();

    expect(fetchWithRetry).toHaveBeenCalledWith(
      "https://example.test/noticias/",
      { timeoutMs: 20_000 }
    );
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      externalId: "https://example.test/noticias/uno",
      title: "Titulo uno",
      body: "Bajada uno",
      images: ["https://example.test/img/uno.jpg"],
      publishedAt: "2026-11-20T08:00:00Z",
    });
    expect(items[1]).toMatchObject({
      externalId: "https://otro.test/dos",
      title: "Titulo dos",
      body: "Bajada dos",
      images: ["https://example.test/noticias/img/dos.jpg"],
      publishedAt: "2026-11-21",
    });
  });

  it("normaliza URLs relativas contra listUrl", async () => {
    vi.mocked(fetchWithRetry).mockResolvedValue(
      response(`<div class="noticia">
        <h2 class="titulo">Noticia relativa</h2>
        <a class="enlace" href="../notas/uno">Leer mas</a>
        <img class="foto" src="img.jpg" />
      </div>`)
    );

    const items = await new HtmlWebAdapter(
      htmlSource({ listUrl: "https://example.test/seccion/index.html" })
    ).fetchItems();

    expect(items[0]).toMatchObject({
      externalId: "https://example.test/notas/uno",
      images: ["https://example.test/seccion/img.jpg"],
      body: "",
    });
  });

  it("usa source.url cuando no hay listUrl", async () => {
    vi.mocked(fetchWithRetry).mockResolvedValue(response(LIST_HTML));

    const items = await new HtmlWebAdapter(
      htmlSource({ listUrl: undefined })
    ).fetchItems();

    expect(fetchWithRetry).toHaveBeenCalledWith("https://example.test/", {
      timeoutMs: 20_000,
    });
    expect(items[0].externalId).toBe("https://example.test/noticias/uno");
  });

  it("falla claro si faltan selectores obligatorios", async () => {
    const sinTitle = new HtmlWebAdapter(
      makeSource({ config: { adapter: "html", selectors: { link: "a" } } })
    );
    await expect(sinTitle.fetchItems()).rejects.toThrow(
      /selectores obligatorios \(title\)/i
    );

    const sinTitleNiLink = new HtmlWebAdapter(
      makeSource({ config: { adapter: "html", selectors: {} } })
    );
    await expect(sinTitleNiLink.fetchItems()).rejects.toThrow(
      /selectores obligatorios \(title, link\)/i
    );

    const sinSelectors = new HtmlWebAdapter(
      makeSource({ config: { adapter: "html" } })
    );
    await expect(sinSelectors.fetchItems()).rejects.toThrow(/selectores/i);

    expect(fetchWithRetry).not.toHaveBeenCalled();
  });

  it("respeta maxItems y requestDelayMs", async () => {
    vi.mocked(fetchWithRetry).mockResolvedValue(response(LIST_HTML));

    const items = await new HtmlWebAdapter(
      htmlSource({ maxItems: 1, requestDelayMs: 25 })
    ).fetchItems();

    expect(items).toHaveLength(1);
    expect(sleep).toHaveBeenCalledWith(25);
  });
});
