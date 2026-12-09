import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import {
  getMostRead,
  getPublishedPost,
  getRelated,
  incrementPostViews,
} from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import {
  findSectionById,
  getSectionBreadcrumb,
  getSectionScopeIds,
  sectionHref,
} from "@/lib/sections/tree";
import { excerpt, formatDateLong } from "@/lib/format";
import { SITE_NAME } from "@/lib/site";
import { LeftRail, RightSidebar } from "@/components/public/Sidebar";
import { PostCard, TopicChips } from "@/components/public/PostCard";
import { Icon } from "@/components/ui/Icon";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { ShareButton } from "@/components/ui/ShareButton";
import { PostGallery, type GalleryImage } from "@/components/public/PostGallery";
import { parseFacebookBody } from "@/lib/pipeline/facebook-body";
import {
  isDecorativeImageUrl,
  normalizeImageUrl,
} from "@/lib/media/image-url";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }> };

// Las imagenes vienen del pipeline (imageMeta), de la portada y del cuerpo
// sanitizado. Se deduplican para que una misma foto no aparezca dos veces.
function collectGallery(
  imageMeta: unknown,
  coverUrl: string | null,
  bodyHtml: string,
  title: string,
): GalleryImage[] {
  const images: GalleryImage[] = [];
  const seen = new Set<string>();
  const add = (src: unknown, key?: string) => {
    if (typeof src !== "string" || !src || isDecorativeImageUrl(src)) return;
    const identity = key ?? normalizeImageUrl(src);
    if (!identity || seen.has(identity)) return;
    seen.add(identity);
    images.push({ src, alt: title });
  };

  let hasGalleryImage = false;
  if (Array.isArray(imageMeta)) {
    for (const entry of imageMeta) {
      if (!entry || typeof entry !== "object") continue;
      const item = entry as Record<string, unknown>;
      const originalUrl =
        typeof item.originalUrl === "string" ? item.originalUrl : null;
      const localUrl =
        typeof item.imageUrl === "string"
          ? item.imageUrl
          : typeof item.thumbnailUrl === "string"
            ? item.thumbnailUrl
            : originalUrl;
      // La clave es la URL original: dos copias locales de la misma foto
      // (raw.images + payload.images) colapsan en una sola imagen.
      const key = normalizeImageUrl(originalUrl ?? localUrl);
      if (isDecorativeImageUrl(originalUrl ?? localUrl)) continue;
      add(localUrl, key);
      hasGalleryImage = hasGalleryImage || seen.has(key);
    }
  }
  // imageMeta ya incluye la portada como primera imagen; agregarla de nuevo
  // mostraria la misma foto dos veces.
  if (!hasGalleryImage) add(coverUrl);
  for (const match of bodyHtml.matchAll(/<img[^>]+src=["']([^"']+)["'][^>]*>/gi)) {
    add(match[1]);
  }
  return images;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const post = await getPublishedPost(id);
  if (!post) return { title: "Noticia no encontrada" };

  const description = excerpt(post.bodyHtml, 160);
  return {
    title: post.title,
    description,
    alternates: { canonical: `/noticias/${post.id}` },
    // Fase 10: el archivo de Varios sigue sirviendo 200 pero no se indexa.
    robots: { index: !post.archived, follow: true },
    openGraph: {
      type: "article",
      title: post.title,
      description,
      siteName: SITE_NAME,
      url: `/noticias/${post.id}`,
      images: post.imageUrl ? [{ url: post.imageUrl }] : undefined,
      publishedTime: post.publishedAt?.toISOString(),
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: post.imageUrl ? [post.imageUrl] : undefined,
    },
  };
}

export default async function NoticiaPage({ params }: Props) {
  const { id } = await params;
  const post = await getPublishedPost(id);
  if (!post) notFound();

  // Cuenta la visita despues de responder, sin bloquear el render.
  after(() => incrementPostViews(post.id));

  const [mostRead, tree] = await Promise.all([getMostRead(), getSectionTree()]);
  const sectionNode = post.section ? findSectionById(tree, post.section.id) : null;
  const scopeIds = sectionNode ? getSectionScopeIds(tree, sectionNode.id) : [];
  const related = await getRelated(scopeIds, post.id);
  const breadcrumb = sectionNode ? getSectionBreadcrumb(tree, sectionNode.id) : [];

  const published = post.publishedAt ?? post.createdAt;
  const gallery = collectGallery(
    post.imageMeta,
    post.imageUrl,
    post.bodyHtml,
    post.title,
  );
  const facebookBlocks =
    post.source?.type === "FACEBOOK" ? parseFacebookBody(post.bodyHtml) : null;

  return (
    <div className="pub-grid pub-grid--article">
      <aside className="pub-rail-left">
        <LeftRail sections={tree} activeSectionId={post.section?.id} />
      </aside>

      <div className="min-w-0">
        <article className="surface-card p-5 sm:p-8">
          <nav
            className="flex flex-wrap items-center gap-1 text-xs text-ink-soft"
            aria-label="Ruta"
          >
            <Link href="/" className="transition-colors hover:text-accent">
              Inicio
            </Link>
            {[...breadcrumb].reverse().map((node) => (
              <span key={node.id} className="inline-flex items-center gap-1">
                <span aria-hidden="true" className="text-label">
                  /
                </span>
                <Link
                  href={sectionHref(node, tree)}
                  className="transition-colors hover:text-accent"
                >
                  {node.name}
                </Link>
              </span>
            ))}
          </nav>

          <header className="mt-5">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-ink-soft">
              {sectionNode ? (
                <Link
                  href={sectionHref(sectionNode, tree)}
                  className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-brand transition-colors hover:text-accent"
                >
                  <Icon name="layers" className="h-3.5 w-3.5" />
                  {sectionNode.name}
                </Link>
              ) : null}
              {post.archived ? (
                <span className="rounded-control bg-muted px-2 py-0.5 font-semibold text-ink-soft">
                  Archivo
                </span>
              ) : null}
              <time dateTime={published.toISOString()} className="inline-flex items-center gap-1.5">
                <Icon name="calendar" className="h-3.5 w-3.5 text-label" />
                {formatDateLong(published)}
              </time>
            </div>

            <h1 className="mt-4 break-words text-3xl font-bold leading-[1.15] tracking-tight text-ink sm:text-4xl">
              {post.title}
            </h1>

            <TopicChips topics={post.topics} />
          </header>

          <PostGallery images={gallery} title={post.title} />

          {facebookBlocks ? (
            <div className="article-body mt-8">
              {facebookBlocks.map((block, index) => (
                <p key={`${block.kind}-${index}`} className={`fb-${block.kind}`}>
                  {block.text}
                </p>
              ))}
            </div>
          ) : (
            <div
              className="article-body mt-8"
              dangerouslySetInnerHTML={{ __html: post.bodyHtml }}
            />
          )}

          {post.source ? (
            <aside
              aria-label="Procedencia de la noticia"
              className="mt-8 rounded-control border border-line bg-muted px-4 py-3.5 text-sm text-ink-soft"
            >
              <p className="font-semibold text-ink">
                Fuente original: {post.source.name}
              </p>
              {post.source.url ? (
                <a
                  href={post.source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1.5 inline-flex items-center gap-1.5 font-medium text-brand transition-colors duration-200 hover:text-accent"
                >
                  Ver publicación original
                  <Icon name="external" className="h-3.5 w-3.5" />
                </a>
              ) : null}
            </aside>
          ) : null}

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            <Link
              href="/"
              className="group inline-flex items-center gap-2 text-sm font-semibold text-brand transition-colors hover:text-accent"
            >
              <Icon
                name="arrow-right"
                className="h-4 w-4 rotate-180 transition-transform duration-200 group-hover:-translate-x-0.5"
              />
              Volver al inicio
            </Link>
            <ShareButton title={post.title} />
          </footer>
        </article>

        {related.length > 0 ? (
          <section className="mt-6">
            <SectionHeading kicker="Seguí leyendo" title="Relacionadas" />
            <div className="grid gap-3 sm:grid-cols-2">
              {related.map((r) => (
                <PostCard key={r.id} post={r} variant="card" />
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <aside>
        <RightSidebar mostRead={mostRead} fallback={related} />
      </aside>
    </div>
  );
}
