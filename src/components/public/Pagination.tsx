import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

function windowPages(current: number, total: number, span = 2): number[] {
  const start = Math.max(1, current - span);
  const end = Math.min(total, current + span);
  const pages: number[] = [];
  for (let p = start; p <= end; p++) pages.push(p);
  return pages;
}

// Paginacion por links (server component, funciona sin JS). basePath es la
// ruta sin query, por ejemplo "/" o "/seccion/local". Ademas de Anterior/
// Siguiente permite ir a la ultima pagina y escribir un numero cualquiera.
export function Pagination({
  page,
  pageCount,
  basePath,
}: {
  page: number;
  pageCount: number;
  basePath: string;
}) {
  if (pageCount <= 1) return null;

  const href = (p: number) => (p <= 1 ? basePath : `${basePath}?page=${p}`);
  const current = Math.min(Math.max(1, page), pageCount);
  const pages = windowPages(current, pageCount);
  const inputId = `page-${basePath.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "inicio"}`;

  const base =
    "inline-flex min-w-9 items-center justify-center gap-1.5 rounded-control border px-3 py-1.5 text-sm font-medium";
  const link = `${base} control border-line bg-surface text-ink hover:border-brand hover:text-brand`;
  const disabled = `${base} border-line bg-muted text-ink-soft opacity-70`;

  return (
    <nav
      className="flex flex-wrap items-center justify-center gap-1.5 py-6"
      aria-label="Paginación"
    >
      {current > 1 ? (
        <Link href={href(1)} className={link}>
          Primera
        </Link>
      ) : (
        <span className={disabled} aria-disabled="true">
          Primera
        </span>
      )}

      {current > 1 ? (
        <Link href={href(current - 1)} className={`${link} group`}>
          <Icon
            name="arrow-right"
            className="h-3.5 w-3.5 rotate-180 transition-transform duration-200 group-hover:-translate-x-0.5"
          />
          Anterior
        </Link>
      ) : (
        <span className={disabled} aria-disabled="true">
          <Icon name="arrow-right" className="h-3.5 w-3.5 rotate-180" />
          Anterior
        </span>
      )}

      {pages[0] > 1 ? <span className="px-1 text-ink-soft">…</span> : null}

      {pages.map((p) =>
        p === current ? (
          <span
            key={p}
            aria-current="page"
            className={`${base} border-brand bg-brand font-bold text-canvas shadow-card`}
          >
            {p}
          </span>
        ) : (
          <Link key={p} href={href(p)} className={link}>
            {p}
          </Link>
        ),
      )}

      {pages[pages.length - 1] < pageCount ? (
        <span className="px-1 text-ink-soft">…</span>
      ) : null}

      {current < pageCount ? (
        <Link href={href(current + 1)} className={`${link} group`}>
          Siguiente
          <Icon
            name="arrow-right"
            className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      ) : (
        <span className={disabled} aria-disabled="true">
          Siguiente
          <Icon name="arrow-right" className="h-3.5 w-3.5" />
        </span>
      )}

      {current < pageCount ? (
        <Link href={href(pageCount)} className={link}>
          Última ({pageCount})
        </Link>
      ) : (
        <span className={disabled} aria-disabled="true">
          Última ({pageCount})
        </span>
      )}

      <form
        action={basePath}
        method="get"
        className="ml-1 flex items-center gap-1.5"
      >
        <label htmlFor={inputId} className="sr-only">
          Ir a página
        </label>
        <input
          id={inputId}
          name="page"
          type="number"
          min={1}
          max={pageCount}
          defaultValue={current}
          className="control w-16 px-2 py-1.5 text-center text-sm"
        />
        <button type="submit" className="control-button px-3 py-1.5 text-sm">
          Ir
        </button>
      </form>
    </nav>
  );
}
