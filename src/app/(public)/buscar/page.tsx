import type { Metadata } from "next";
import Link from "next/link";
import {
  getMostRead,
  searchPublished,
  type SearchResult,
} from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import {
  findSectionBySlug,
  flattenSectionTree,
  getSectionScopeIds,
} from "@/lib/sections/tree";
import { formatDateShort } from "@/lib/format";
import { firstValue, type SearchParams } from "@/lib/search-params";
import { RightSidebar } from "@/components/public/Sidebar";
import { EmptyState } from "@/components/public/EmptyState";
import { PostImage } from "@/components/public/PostImage";
import { Icon } from "@/components/ui/Icon";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Buscar",
  description: "Busca noticias por palabra clave.",
  robots: { index: false, follow: true },
};

export default async function BuscarPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const q = firstValue(sp.q).trim();
  const sectionSlug = firstValue(sp.seccion).trim();
  const tree = await getSectionTree();
  const selected = sectionSlug ? findSectionBySlug(tree, sectionSlug) : null;
  const scopeIds = selected ? getSectionScopeIds(tree, selected.id) : [];
  const options = flattenSectionTree(tree).filter((node) => node.active);

  let results: SearchResult[] = [];
  let failed = false;
  if (q.length >= 2) {
    try {
      results = await searchPublished(q, 20, scopeIds);
    } catch {
      failed = true;
    }
  }

  const mostRead = await getMostRead();

  return (
    <div className="pub-grid pub-grid--no-left">
      <div className="min-w-0">
        <header className="mb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
            Explorar noticias
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
            Buscar noticias
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-ink-soft">
            Encuentra noticias publicadas por palabra clave y filtra por sección.
          </p>
        </header>

        <form
          action="/buscar"
          method="get"
          role="search"
          className="surface-card mb-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-end"
        >
          <div className="min-w-0 flex-1">
            <label htmlFor="q" className="sr-only">
              Palabra clave
            </label>
            <div className="relative">
              <Icon
                name="search"
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-label"
              />
              <input
                id="q"
                name="q"
                type="search"
                defaultValue={q}
                placeholder="Escribe una o más palabras..."
                className="control w-full py-2.5 pl-10 pr-3 text-sm"
              />
            </div>
          </div>
          <div className="sm:w-56">
            <label htmlFor="seccion" className="sr-only">
              Sección
            </label>
            <select
              id="seccion"
              name="seccion"
              defaultValue={sectionSlug}
              className="control w-full px-3 py-2.5 text-sm"
            >
              <option value="">Todas las secciones</option>
              {options.map((node) => (
                <option key={node.id} value={node.slug}>
                  {node.name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            className="control-button inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm"
          >
            Buscar
            <Icon name="arrow-right" className="h-4 w-4" />
          </button>
        </form>

        {q.length < 2 ? (
          <EmptyState
            title="Escribe al menos 2 letras"
            message="Se buscará en el título y el contenido de las noticias publicadas."
          />
        ) : failed ? (
          <EmptyState
            title="No se pudo completar la búsqueda"
            message="Inténtalo nuevamente en unos segundos."
          />
        ) : results.length === 0 ? (
          <EmptyState
            title={`Sin resultados para "${q}"`}
            message="Prueba con otras palabras."
          />
        ) : (
          <>
            <p className="mb-4 flex items-center gap-2 text-xs font-medium text-ink-soft">
              <Icon name="news" className="h-3.5 w-3.5 text-accent" />
              {results.length} resultado{results.length === 1 ? "" : "s"} para “{q}”
            </p>
            <div className="feed-grid">
              {results.map((r) => (
                <article
                  key={r.id}
                  className="surface-card surface-card--hover flex gap-4 p-4"
                >
                  {r.thumbnailUrl || r.imageUrl ? (
                    <Link
                      href={`/noticias/${r.id}`}
                      className="relative h-20 w-28 shrink-0 overflow-hidden rounded-control bg-muted sm:h-24 sm:w-36"
                    >
                      <PostImage
                        src={r.thumbnailUrl ?? r.imageUrl}
                        alt={r.title}
                        sizes="144px"
                      />
                    </Link>
                  ) : null}
                  <div className="min-w-0 break-words">
                    <h2 className="text-base font-bold leading-snug text-ink sm:text-lg">
                      <Link
                        href={`/noticias/${r.id}`}
                        className="transition-colors duration-200 hover:text-accent"
                      >
                        {r.title}
                      </Link>
                    </h2>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-ink-soft">
                      <Icon name="calendar" className="h-3.5 w-3.5 text-label" />
                      {formatDateShort(r.publishedAt)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </div>

      <aside>
        <RightSidebar mostRead={mostRead} />
      </aside>
    </div>
  );
}
