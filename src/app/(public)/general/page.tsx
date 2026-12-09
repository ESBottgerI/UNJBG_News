import type { Metadata } from "next";
import { getMostRead, listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import { findSectionBySlug, getSectionScopeIds } from "@/lib/sections/tree";
import { readPage, type SearchParams } from "@/lib/search-params";
import { SectionFeed } from "@/components/public/SectionFeed";

export const metadata: Metadata = {
  title: "General",
  description: "Noticias de alcance universidad de la UNJBG.",
  alternates: { canonical: "/general" },
};

export default async function GeneralPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const sp = await searchParams;
  const [tree, mostRead] = await Promise.all([getSectionTree(), getMostRead()]);
  const section = findSectionBySlug(tree, "general");
  const list = await listPublished({
    page: readPage(sp),
    sectionIds: section ? getSectionScopeIds(tree, section.id) : [],
  });

  return (
    <SectionFeed
      title="General"
      description="Noticias de toda la Universidad Nacional Jorge Basadre Grohmann."
      list={list}
      mostRead={mostRead}
      fallbackPosts={list.posts}
      sections={tree}
      basePath="/general"
    />
  );
}
