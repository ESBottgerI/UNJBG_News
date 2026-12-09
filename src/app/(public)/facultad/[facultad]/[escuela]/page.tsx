import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMostRead, listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import {
  findSectionBySlug,
  getSectionBreadcrumb,
  getSectionPath,
  getSectionScopeIds,
} from "@/lib/sections/tree";
import { readPage, type SearchParams } from "@/lib/search-params";
import { SectionFeed } from "@/components/public/SectionFeed";

type Props = {
  params: Promise<{ facultad: string; escuela: string }>;
  searchParams: Promise<SearchParams>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { facultad, escuela } = await params;
  const tree = await getSectionTree();
  const section = findSectionBySlug(tree, escuela);
  const path = section ? getSectionPath(tree, section.id) : [];
  const faculty = path.find((node) => node.kind === "FACULTAD");
  if (!section || section.kind !== "ESCUELA" || faculty?.slug !== facultad) {
    return { title: "Escuela no encontrada" };
  }
  return {
    title: section.name,
    description: `Noticias de ${section.name}, compiladas por NCA UNJBG.`,
    alternates: { canonical: `/facultad/${facultad}/${escuela}` },
  };
}

export default async function EscuelaPage({ params, searchParams }: Props) {
  const { facultad, escuela } = await params;
  const sp = await searchParams;
  const [tree, mostRead] = await Promise.all([getSectionTree(), getMostRead()]);
  const section = findSectionBySlug(tree, escuela);
  const path = section ? getSectionPath(tree, section.id) : [];
  const faculty = path.find((node) => node.kind === "FACULTAD");
  if (!section || section.kind !== "ESCUELA" || faculty?.slug !== facultad) notFound();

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
      basePath={`/facultad/${facultad}/${escuela}`}
    />
  );
}
