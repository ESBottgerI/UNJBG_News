import { cache } from "react";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export {
  listActiveTopics as listTopics,
  getTopicBySlug,
} from "@/lib/topics/repository";

// @uwe UC-15 / UC-16 — Datos del portal publico.
// Fase 10: los listados excluyen los posts archivados (Varios) y los temas
// sustituyen a la antigua categoria. La ficha sigue sirviendo el archivado
// con noindex, segun data/varios-policy.json.

export const PAGE_SIZE = 12;
export const MOST_READ_LIMIT = 5;
export const RELATED_LIMIT = 4;

const topicSelect = {
  topic: { select: { id: true, name: true, slug: true } },
} as const;

// Campos minimos para las tarjetas/listados del sitio publico.
const postListSelect = {
  id: true,
  title: true,
  bodyHtml: true,
  imageUrl: true,
  thumbnailUrl: true,
  publishedAt: true,
  createdAt: true,
  section: {
    select: {
      id: true,
      name: true,
      slug: true,
      kind: true,
      parent: { select: { slug: true } },
    },
  },
  source: { select: { id: true, name: true, url: true } },
  topics: {
    select: topicSelect,
    orderBy: { topic: { sortOrder: "asc" } },
  },
} satisfies Prisma.PostSelect;

export type PostListItem = Prisma.PostGetPayload<{ select: typeof postListSelect }>;

export type PostWithMeta = Prisma.PostGetPayload<{
  include: {
    source: true;
    section: true;
    topics: { select: typeof topicSelect };
  };
}>;

/** Enlace canonico de la seccion de una tarjeta, sin pasar por el redirect. */
export function postSectionHref(
  post: Pick<PostListItem, "section">
): string | null {
  const section = post.section;
  if (!section) return null;
  if (section.kind === "ESCUELA") {
    return `/facultad/${section.parent?.slug ?? "general"}/${section.slug}`;
  }
  if (section.kind === "FACULTAD") return `/facultad/${section.slug}`;
  return section.slug === "varios" ? "/varios" : "/general";
}

export type PaginatedPosts = {
  posts: PostListItem[];
  total: number;
  page: number;
  pageSize: number;
  pageCount: number;
};

const orderByNewest: Prisma.PostOrderByWithRelationInput[] = [
  { publishedAt: "desc" },
  { createdAt: "desc" },
];

/** Listado paginado de noticias publicadas, opcionalmente por seccion o tema. */
export async function listPublished(
  options: {
    page?: number;
    pageSize?: number;
    /** Ids del nodo y sus descendientes (roll-up). */
    sectionIds?: string[];
    topicSlug?: string;
    /** true solo para el archivo de Varios (noindex, fuera de feeds). */
    archived?: boolean;
  } = {},
): Promise<PaginatedPosts> {
  const pageSize = options.pageSize ?? PAGE_SIZE;
  const page = Math.max(1, Math.trunc(options.page ?? 1));

  const where: Prisma.PostWhereInput = {
    status: "PUBLISHED",
    archived: options.archived ?? false,
  };
  if (options.topicSlug) {
    where.topics = { some: { topic: { slug: options.topicSlug } } };
  }
  if (options.sectionIds && options.sectionIds.length > 0) {
    where.sectionId = { in: options.sectionIds };
  }

  const [posts, total] = await Promise.all([
    prisma.post.findMany({
      where,
      orderBy: orderByNewest,
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: postListSelect,
    }),
    prisma.post.count({ where }),
  ]);

  return {
    posts,
    total,
    page,
    pageSize,
    pageCount: Math.max(1, Math.ceil(total / pageSize)),
  };
}

// Noticia completa para la ficha. Los posts archivados siguen accesibles por
// URL directa (200 + noindex), por eso aqui no se filtra archived.
// Memoizada: generateMetadata y la pagina piden la misma noticia.
export const getPublishedPost = cache(
  async (id: string): Promise<PostWithMeta | null> => {
    return prisma.post.findFirst({
      where: { id, status: "PUBLISHED" },
      include: {
        source: true,
        section: true,
        topics: { select: topicSelect, orderBy: { topic: { sortOrder: "asc" } } },
      },
    });
  },
);

export async function getMostRead(limit = MOST_READ_LIMIT): Promise<PostListItem[]> {
  return prisma.post.findMany({
    where: { status: "PUBLISHED", archived: false },
    orderBy: [{ views: "desc" }, ...orderByNewest],
    take: limit,
    select: postListSelect,
  });
}

export async function getRelated(
  sectionIds: string[],
  excludeId: string,
  limit = RELATED_LIMIT,
): Promise<PostListItem[]> {
  if (sectionIds.length === 0) return [];
  return prisma.post.findMany({
    where: {
      status: "PUBLISHED",
      archived: false,
      sectionId: { in: sectionIds },
      id: { not: excludeId },
    },
    orderBy: orderByNewest,
    take: limit,
    select: postListSelect,
  });
}

export type SearchResult = {
  id: string;
  title: string;
  imageUrl: string | null;
  thumbnailUrl: string | null;
  publishedAt: Date | null;
};

export async function searchPublished(
  q: string,
  limit = 20,
  sectionIds: string[] = [],
): Promise<SearchResult[]> {
  const query = q.trim();
  if (query.length < 2) return [];

  const sectionFilter = sectionIds.length
    ? Prisma.sql`AND p."sectionId" IN (${Prisma.join(sectionIds)})`
    : Prisma.empty;

  return prisma.$queryRaw<SearchResult[]>`
    SELECT p."id", p."title", p."imageUrl", p."thumbnailUrl", p."publishedAt"
    FROM "Post" p
    WHERE p."searchVector" @@ websearch_to_tsquery('spanish', ${query})
      AND p.status = 'PUBLISHED'
      AND p."archived" = false
      ${sectionFilter}
    ORDER BY ts_rank(p."searchVector", websearch_to_tsquery('spanish', ${query})) DESC,
             p."publishedAt" DESC
    LIMIT ${limit}
  `;
}

export async function incrementPostViews(id: string): Promise<void> {
  try {
    await prisma.post.update({
      where: { id },
      data: { views: { increment: 1 } },
    });
  } catch {
    // El contador es best-effort: si falla, no debe romper la pagina.
  }
}
