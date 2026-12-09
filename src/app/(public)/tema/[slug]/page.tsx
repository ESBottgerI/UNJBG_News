import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getMostRead, getTopicBySlug, listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import { readPage, type SearchParams } from "@/lib/search-params";
import { SectionFeed } from "@/components/public/SectionFeed";

// Fase 10: los temas son el eje transversal (de que habla la noticia) y no
// sustituyen a la taxonomia general / facultad / escuela.

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const topic = await getTopicBySlug(slug);
  if (!topic) return { title: "Tema no encontrado" };

  return {
    title: topic.name,
    description: topic.description ?? `Noticias sobre ${topic.name}.`,
    alternates: { canonical: `/tema/${topic.slug}` },
    robots: { index: true, follow: true },
  };
}

export default async function TopicPage({
  params,
  searchParams,
}: Props & { searchParams: Promise<SearchParams> }) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const topic = await getTopicBySlug(slug);
  if (!topic) notFound();

  const [tree, mostRead, list] = await Promise.all([
    getSectionTree(),
    getMostRead(),
    listPublished({ page: readPage(sp), topicSlug: topic.slug }),
  ]);

  return (
    <SectionFeed
      title={topic.name}
      description={topic.description ?? `Noticias sobre ${topic.name}.`}
      list={list}
      mostRead={mostRead}
      fallbackPosts={list.posts}
      sections={tree}
      basePath={`/tema/${topic.slug}`}
    />
  );
}
