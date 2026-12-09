import type { Metadata } from "next";
import { getMostRead, listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import { readPage, type SearchParams } from "@/lib/search-params";
import { SectionFeed } from "@/components/public/SectionFeed";

export const metadata: Metadata = {
  title: "Todas las noticias",
  description: "Todas las noticias publicadas por el NCA UNJBG.",
  alternates: { canonical: "/noticias" },
};

// Listado completo y paginado; la portada muestra solo una seleccion editorial.
export default async function NoticiasPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const [list, mostRead, sections] = await Promise.all([
    listPublished({ page: readPage(sp) }),
    getMostRead(),
    getSectionTree(),
  ]);

  return (
    <SectionFeed
      title="Todas las noticias"
      description="Ordenadas de la más reciente a la más antigua."
      list={list}
      mostRead={mostRead}
      fallbackPosts={list.posts}
      sections={sections}
      basePath="/noticias"
    />
  );
}
