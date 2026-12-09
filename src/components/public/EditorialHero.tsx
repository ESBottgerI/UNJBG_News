import Link from "next/link";
import type { PostListItem } from "@/lib/posts";
import { postSectionHref } from "@/lib/posts";
import { excerpt, formatDateShort } from "@/lib/format";
import { PostImage } from "@/components/public/PostImage";
import { Icon } from "@/components/ui/Icon";
import { TopicChips } from "@/components/public/PostCard";

// Hero editorial de portada. Solo usa posts publicados reales: si no hay lead,
// el caller muestra el estado vacio correspondiente.
export function EditorialHero({
  lead,
  secondary,
}: {
  lead: PostListItem;
  secondary: PostListItem[];
}) {
  const leadHref = `/noticias/${lead.id}`;
  const leadSection = postSectionHref(lead);

  return (
    <section aria-labelledby="hero-titulo" className="mb-12 pt-2">
      <div className="mb-4 flex items-center gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-live/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.14em] text-live">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-live" />
          Destacado
        </span>
        <span className="h-px flex-1 bg-secondary/50" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)] lg:gap-8">
        <article className="flex flex-col overflow-hidden rounded-card border border-line bg-surface shadow-card">
          <div className="order-2 p-5 sm:p-7 lg:order-1">
            {lead.section && leadSection ? (
              <Link
                href={leadSection}
                className="text-[11px] font-bold uppercase tracking-[0.16em] text-brand hover:text-accent"
              >
                {lead.section.name}
              </Link>
            ) : null}
            <h1
              id="hero-titulo"
              className="mt-2 text-3xl font-extrabold leading-[1.08] tracking-tight text-ink sm:text-4xl xl:text-5xl"
            >
              <Link href={leadHref} className="hover:text-brand">
                {lead.title}
              </Link>
            </h1>
            {lead.bodyHtml ? (
              <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink-soft sm:text-base">
                {excerpt(lead.bodyHtml, 260)}
              </p>
            ) : null}
            <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <Icon name="calendar" className="h-3.5 w-3.5 text-label" />
                {formatDateShort(lead.publishedAt ?? lead.createdAt)}
              </span>
              {lead.source ? (
                <span className="inline-flex items-center gap-1.5">
                  <Icon name="globe" className="h-3.5 w-3.5 text-label" />
                  {lead.source.name}
                </span>
              ) : null}
            </div>
            <TopicChips topics={lead.topics} />
            <Link
              href={leadHref}
              className="control-button mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              Leer noticia
              <Icon name="arrow-right" className="h-4 w-4" />
            </Link>
          </div>
          <Link
            href={leadHref}
            className="order-1 block aspect-[16/9] overflow-hidden bg-muted lg:order-2"
          >
            <PostImage
              src={lead.imageUrl ?? lead.thumbnailUrl}
              alt={lead.title}
              sizes="(max-width: 1024px) 100vw, 60vw"
            />
          </Link>
        </article>

        <aside className="surface-card flex flex-col p-4 sm:p-5" aria-label="Noticias recientes">
          <div className="mb-3 flex items-center justify-between border-b border-line pb-3">
            <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-ink">
              Últimas noticias
            </h2>
            <Icon name="news" className="h-4 w-4 text-label" />
          </div>
          {secondary.length === 0 ? (
            <p className="py-6 text-sm text-ink-soft">
              No hay más noticias recientes en este momento.
            </p>
          ) : (
            <ol className="flex flex-col divide-y divide-line">
              {secondary.map((post, index) => {
                const href = `/noticias/${post.id}`;
                const section = postSectionHref(post);
                return (
                  <li key={post.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                    <span className="w-5 shrink-0 pt-0.5 text-lg font-bold leading-none text-line">
                      {index + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      {post.section && section ? (
                        <Link
                          href={section}
                          className="text-[10px] font-bold uppercase tracking-wide text-brand hover:text-accent"
                        >
                          {post.section.name}
                        </Link>
                      ) : null}
                      <h3 className="mt-0.5 text-sm font-semibold leading-snug">
                        <Link href={href} className="hover:text-accent">
                          {post.title}
                        </Link>
                      </h3>
                      <p className="mt-1 text-[11px] text-label">
                        {formatDateShort(post.publishedAt ?? post.createdAt)}
                      </p>
                    </div>
                    {post.thumbnailUrl || post.imageUrl ? (
                      <Link
                        href={href}
                        className="hidden h-16 w-20 shrink-0 overflow-hidden rounded-control bg-muted sm:block"
                      >
                        <PostImage
                          src={post.thumbnailUrl ?? post.imageUrl}
                          alt={post.title}
                          sizes="80px"
                        />
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ol>
          )}
        </aside>
      </div>
    </section>
  );
}
