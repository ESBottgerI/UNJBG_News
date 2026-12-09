import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMostRead, listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import {
  findSectionBySlug,
  getSectionBreadcrumb,
  getSectionScopeIds,
} from "@/lib/sections/tree";
import { readPage, type SearchParams } from "@/lib/search-params";
import { SectionFeed } from "@/components/public/SectionFeed";

type Props = {
  params: Promise<{ facultad: string }>;
  searchParams: Promise<SearchParams>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { facultad } = await params;
  const tree = await getSectionTree();
  const section = findSectionBySlug(tree, facultad);
  if (!section || section.kind !== "FACULTAD") return { title: "Facultad no encontrada" };
  return {
    title: section.name,
    description: `Noticias de ${section.name} y sus escuelas, compiladas por NCA UNJBG.`,
    alternates: { canonical: `/facultad/${section.slug}` },
  };
}

export default async function FacultadPage({ params, searchParams }: Props) {
  const { facultad } = await params;
  const sp = await searchParams;
  const [tree, mostRead] = await Promise.all([getSectionTree(), getMostRead()]);
  const section = findSectionBySlug(tree, facultad);
  if (!section || section.kind !== "FACULTAD") notFound();

  const list = await listPublished({
    page: readPage(sp),
    sectionIds: getSectionScopeIds(tree, section.id),
  });

  return (
    <SectionFeed
      title={section.name}
      list={list}
      mostRead={mostRead}
      sections={tree}
      activeSectionId={section.id}
      breadcrumb={getSectionBreadcrumb(tree, section.id)}
      basePath={`/facultad/${section.slug}`}
    />
  );
}
