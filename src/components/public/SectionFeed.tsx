import Link from "next/link";
import type { PaginatedPosts, PostListItem } from "@/lib/posts";
import type { SectionNode } from "@/lib/sections/tree";
import { sectionHref } from "@/lib/sections/tree";
import { LeadCard, PostCard } from "@/components/public/PostCard";
import { LeftRail, RightSidebar } from "@/components/public/Sidebar";
import { Pagination } from "@/components/public/Pagination";
import { EmptyState } from "@/components/public/EmptyState";
import { Icon } from "@/components/ui/Icon";

// Listado de una seccion/tema con roll-up de descendientes (Fase 9/10).
export async function SectionFeed({
  title,
  list,
  mostRead,
  fallbackPosts = [],
  sections,
  breadcrumb = [],
  basePath,
  description,
  activeSectionId,
}: {
  title: string;
  list: PaginatedPosts;
  mostRead: PostListItem[];
  fallbackPosts?: PostListItem[];
  sections: SectionNode[];
  breadcrumb?: SectionNode[];
  basePath: string;
  description?: string;
  activeSectionId?: string | null;
}) {
  const [lead, ...rest] = list.posts;

  return (
    <div className="pub-grid">
      <aside className="pub-rail-left hidden lg:block">
        <LeftRail sections={sections} activeSectionId={activeSectionId} />
      </aside>

      <div className="min-w-0">
        {breadcrumb.length > 0 ? (
          <nav className="mb-4 flex flex-wrap items-center gap-1 text-xs text-ink-soft" aria-label="Ruta">
            <Link href="/" className="hover:text-accent">
              Inicio
            </Link>
            {breadcrumb.map((node) => (
              <span key={node.id} className="inline-flex items-center gap-1">
                <Icon name="arrow-right" className="h-3 w-3 text-label" />
                <Link href={sectionHref(node, sections)} className="hover:text-accent">
                  {node.name}
                </Link>
              </span>
            ))}
          </nav>
        ) : null}

        <header className="mb-6 border-b border-line pb-4">
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
            Sección / tema
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">
              {description}
            </p>
          ) : null}
        </header>

        {list.posts.length === 0 ? (
          <EmptyState
            title={`Aún no hay noticias en ${title}`}
            message="Cuando se publique contenido en este ámbito aparecerá aquí."
          />
        ) : (
          <div className="feed-grid">
            {lead ? (
              <div className="feed-lead">
                <LeadCard post={lead} />
              </div>
            ) : null}
            {rest.map((post) => (
              <PostCard key={post.id} post={post} variant="card" />
            ))}
          </div>
        )}

        <Pagination page={list.page} pageCount={list.pageCount} basePath={basePath} />
      </div>

      <aside className="min-w-0">
        <RightSidebar mostRead={mostRead} fallback={fallbackPosts} />
      </aside>
    </div>
  );
}
