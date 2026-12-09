import type { Metadata } from "next";
import { getMostRead, listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import { findSectionBySlug, getSectionScopeIds } from "@/lib/sections/tree";
import { readPage, type SearchParams } from "@/lib/search-params";
import { SectionFeed } from "@/components/public/SectionFeed";

export const metadata: Metadata = {
  title: "Varios (archivo)",
  description: "Contenido heredado no universitario, conservado como archivo.",
  alternates: { canonical: "/varios" },
  // Fase 10: decision ARCHIVE. Accesible por URL directa (200) pero fuera de
  // feeds, busqueda, sitemap e indexacion.
  robots: { index: false, follow: true },
};

export default async function VariosPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const [tree, mostRead] = await Promise.all([getSectionTree(), getMostRead()]);
  const section = findSectionBySlug(tree, "varios");
  const list = await listPublished({
    page: readPage(sp),
    sectionIds: section ? getSectionScopeIds(tree, section.id) : [],
    archived: true,
  });

  return (
    <SectionFeed
      title="Varios (archivo)"
      description="Noticias heredadas no universitarias. Se conservan solo como archivo y no aparecen en el resto del sitio."
      list={list}
      mostRead={mostRead}
      sections={tree}
      basePath="/varios"
    />
  );
}
