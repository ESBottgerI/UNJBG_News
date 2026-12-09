import { notFound, permanentRedirect } from "next/navigation";
import { getSectionTree } from "@/lib/sections/repository";
import {
  findSectionBySlug,
  getSectionPath,
  sectionHref,
} from "@/lib/sections/tree";

// Alias corto: /escuela/<slug> redirige 308 a la ruta canonica jerarquica.
export default async function EscuelaAliasPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tree = await getSectionTree();
  const section = findSectionBySlug(tree, slug);
  if (!section || section.kind !== "ESCUELA") notFound();

  const path = getSectionPath(tree, section.id);
  if (!path.some((node) => node.kind === "FACULTAD")) notFound();
  permanentRedirect(sectionHref(section, tree));
}
