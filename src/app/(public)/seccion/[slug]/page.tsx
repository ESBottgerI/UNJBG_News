import { notFound, permanentRedirect } from "next/navigation";
import { getSectionTree } from "@/lib/sections/repository";
import { findSectionBySlug, sectionHref } from "@/lib/sections/tree";

// Fase 9: las URLs planas de categorias redirigen 308 a la taxonomia nueva.
const LEGACY_MAP: Record<string, string> = {
  unjbg: "/general",
  local: "/varios",
  regional: "/varios",
  nacional: "/varios",
  otros: "/varios",
};

export default async function SeccionRedirectPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const legacy = LEGACY_MAP[slug];
  if (legacy) permanentRedirect(legacy);

  const tree = await getSectionTree();
  const section = findSectionBySlug(tree, slug);
  if (!section) notFound();
  permanentRedirect(sectionHref(section, tree));
}
