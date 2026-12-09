import Link from "next/link";
import { postSectionHref, type PostListItem } from "@/lib/posts";
import { excerpt, formatDateShort } from "@/lib/format";
import { PostImage } from "@/components/public/PostImage";
import { Icon } from "@/components/ui/Icon";

function Meta({ post }: { post: PostListItem }) {
  const href = postSectionHref(post);
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-ink-soft">
      {post.section && href ? (
        <Link
          href={href}
          className="font-bold uppercase tracking-wide text-brand hover:text-accent"
        >
          {post.section.name}
        </Link>
      ) : null}
      <span className="inline-flex items-center gap-1">
        <Icon name="calendar" className="h-3 w-3 text-label" />
        {formatDateShort(post.publishedAt ?? post.createdAt)}
      </span>
      {post.source ? (
        <span className="inline-flex items-center gap-1">
          <Icon name="globe" className="h-3 w-3 text-label" />
          {post.source.name}
        </span>
      ) : null}
    </div>
  );
}

// Temas de la noticia (eje transversal, Fase 10).
export function TopicChips({
  topics,
}: {
  topics: PostListItem["topics"];
}) {
  if (topics.length === 0) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {topics.map(({ topic }) => (
        <Link
          key={topic.id}
          href={`/tema/${topic.slug}`}
          className="inline-flex items-center gap-1 rounded-full border border-secondary/35 bg-secondary/10 px-2 py-0.5 text-[11px] font-medium text-brand transition-colors duration-200 hover:border-secondary hover:text-brand"
        >
          <Icon name="tag" className="h-3 w-3" />
          {topic.name}
        </Link>
      ))}
    </div>
  );
}

// Noticia principal de los listados de seccion/tema.
export function LeadCard({ post }: { post: PostListItem }) {
  const href = `/noticias/${post.id}`;
  return (
    <article className="surface-card overflow-hidden">
      <Link href={href} className="block aspect-[16/9] overflow-hidden bg-muted">
        <PostImage
          src={post.imageUrl ?? post.thumbnailUrl}
          alt={post.title}
          sizes="(max-width: 768px) 100vw, 720px"
        />
      </Link>
      <div className="break-words p-5 sm:p-6">
        <Meta post={post} />
        <h2 className="mt-2 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
          <Link href={href} className="hover:text-accent">
            {post.title}
          </Link>
        </h2>
        {post.bodyHtml ? (
          <p className="mt-3 text-[15px] leading-relaxed text-ink-soft">
            {excerpt(post.bodyHtml, 240)}
          </p>
        ) : null}
        <TopicChips topics={post.topics} />
        <Link
          href={href}
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-accent"
        >
          Leer noticia
          <Icon name="arrow-right" className="h-4 w-4" />
        </Link>
      </div>
    </article>
  );
}

// Tarjeta del feed: "card" para la rejilla editorial y "row" para listados
// compactos como relacionadas.
export function PostCard({
  post,
  variant = "row",
}: {
  post: PostListItem;
  variant?: "row" | "card";
}) {
  const href = `/noticias/${post.id}`;
  const thumb = post.thumbnailUrl ?? post.imageUrl;
  const title = (
    <h3
      className={
        variant === "card"
          ? "text-lg font-bold leading-snug tracking-tight"
          : "text-base font-bold leading-snug"
      }
    >
      <Link href={href} className="hover:text-accent">
        {post.title}
      </Link>
    </h3>
  );

  if (variant === "card") {
    return (
      <article className="surface-card surface-card--hover flex h-full flex-col overflow-hidden">
        <Link href={href} className="block aspect-[16/10] overflow-hidden bg-muted">
          <PostImage
            src={thumb}
            alt={post.title}
            sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
          />
        </Link>
        <div className="flex flex-1 flex-col break-words p-4">
          <Meta post={post} />
          <div className="mt-2">{title}</div>
          {post.bodyHtml ? (
            <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-ink-soft">
              {excerpt(post.bodyHtml, 160)}
            </p>
          ) : null}
          <div className="mt-auto pt-3">
            <TopicChips topics={post.topics} />
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="flex gap-4 border-b border-line py-4 last:border-b-0">
      {thumb ? (
        <Link
          href={href}
          className="block h-[84px] w-[120px] shrink-0 overflow-hidden rounded-control bg-muted"
        >
          <PostImage src={thumb} alt={post.title} sizes="120px" />
        </Link>
      ) : null}
      <div className="min-w-0 break-words">
        {title}
        <p className="mt-1 line-clamp-2 text-sm text-ink-soft">
          {excerpt(post.bodyHtml, 140)}
        </p>
        <div className="mt-2">
          <Meta post={post} />
        </div>
        <TopicChips topics={post.topics} />
      </div>
    </article>
  );
}
