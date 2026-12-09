import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { SITE_URL } from "@/lib/site";
import { getSectionTree } from "@/lib/sections/repository";
import { flattenSectionTree, sectionHref } from "@/lib/sections/tree";
import { listActiveTopics } from "@/lib/topics/repository";

// Generado por request (no en build) para no depender de la base de datos al
// construir la imagen Docker y reflejar siempre las ultimas noticias.
export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, sections, topics] = await Promise.all([
    prisma.post.findMany({
      // Fase 10: el archivo de Varios no entra al sitemap.
      where: { status: "PUBLISHED", archived: false },
      select: { id: true, updatedAt: true },
      orderBy: { publishedAt: "desc" },
      take: 5000,
    }),
    getSectionTree(),
    listActiveTopics(),
  ]);

  const now = new Date();
  const sectionRoutes = [
    { path: "/noticias", updatedAt: now },
    { path: "/general", updatedAt: now },
    ...flattenSectionTree(sections)
      .filter((node) => node.active && node.kind !== "GENERAL")
      .map((node) => ({ path: sectionHref(node, sections), updatedAt: now })),
    // "/varios" se excluye: decision ARCHIVE (noindex, fuera del sitemap).
  ];

  return [
    {
      url: `${SITE_URL}/`,
      lastModified: now,
      changeFrequency: "hourly",
      priority: 1,
    },
    ...sectionRoutes.map((route) => ({
      url: `${SITE_URL}${route.path}`,
      lastModified: route.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...topics.map((topic) => ({
      url: `${SITE_URL}/tema/${topic.slug}`,
      lastModified: now,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
    ...posts.map((p) => ({
      url: `${SITE_URL}/noticias/${p.id}`,
      lastModified: p.updatedAt,
      changeFrequency: "daily" as const,
      priority: 0.6,
    })),
  ];
}
