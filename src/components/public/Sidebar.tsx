import Link from "next/link";
import type { SectionNode } from "@/lib/sections/tree";
import {
  flattenSectionTree,
  getSectionPath,
  sectionHref,
} from "@/lib/sections/tree";
import type { PostListItem } from "@/lib/posts";
import { AdSlot } from "@/components/public/AdSlot";
import { Icon, type IconName } from "@/components/ui/Icon";

function Box({
  title,
  icon = "layers",
  children,
}: {
  title?: string;
  icon?: IconName;
  children: React.ReactNode;
}) {
  return (
    <section className="surface-card overflow-hidden p-4">
      {title ? (
        <h2 className="mb-3 flex items-center gap-2 border-b border-line pb-2.5 text-xs font-bold uppercase tracking-[0.14em] text-brand">
          <Icon name={icon} className="h-4 w-4 text-accent" />
          {title}
        </h2>
      ) : null}
      {children}
    </section>
  );
}

// Columna izquierda: arbol general / facultades / escuelas + publicidad.
// Las escuelas viven en <details>: el arbol completo ya no ocupa el riel.
export function LeftRail({
  sections,
  activeSectionId,
}: {
  sections: SectionNode[];
  activeSectionId?: string | null;
}) {
  // El arbol anida facultades bajo General: aplanar evita un riel vacio.
  const allSections = flattenSectionTree(sections);
  const several = allSections.find((node) => node.slug === "varios");
  const faculties = allSections.filter((node) => node.kind === "FACULTAD");
  const activePath = activeSectionId
    ? getSectionPath(sections, activeSectionId)
    : [];

  return (
    <div className="flex flex-col gap-4">
      <Box title="Secciones" icon="grid">
        <ul className="flex flex-col gap-0.5">
          <li>
            <Link
              href="/general"
              className="block rounded-control px-2.5 py-1.5 text-sm font-semibold text-brand transition-colors duration-200 hover:bg-muted hover:text-accent"
            >
              General
            </Link>
          </li>
          {faculties.map((faculty) => {
            const isActive = activePath.some((node) => node.id === faculty.id);
            return (
              <li key={faculty.id}>
                {faculty.children.length > 0 ? (
                  <details open={isActive} className="group">
                    <summary className="flex cursor-pointer list-none items-center gap-1 rounded-control px-2.5 py-1.5 text-sm font-semibold text-ink transition-colors duration-200 hover:bg-muted hover:text-brand [&::-webkit-details-marker]:hidden">
                      <Link
                        href={sectionHref(faculty, sections)}
                        className="min-w-0 flex-1"
                      >
                        {faculty.name}
                      </Link>
                      <Icon
                        name="chevron-down"
                        className="h-3.5 w-3.5 shrink-0 text-label transition-transform duration-200 group-open:rotate-180"
                      />
                    </summary>
                    <ul className="ml-3.5 border-l border-line pl-2.5">
                      {faculty.children.map((school) => (
                        <li key={school.id}>
                          <Link
                            href={sectionHref(school, sections)}
                            className={`block rounded-control px-2 py-1 text-xs leading-snug transition-colors duration-200 hover:bg-muted hover:text-brand ${
                              school.id === activeSectionId
                                ? "font-semibold text-brand"
                                : "text-ink-soft"
                            }`}
                          >
                            {school.name}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : (
                  <Link
                    href={sectionHref(faculty, sections)}
                    className="block rounded-control px-2.5 py-1.5 text-sm font-semibold text-ink transition-colors duration-200 hover:bg-muted hover:text-brand"
                  >
                    {faculty.name}
                  </Link>
                )}
              </li>
            );
          })}
          {several ? (
            <li className="mt-2 border-t border-line pt-2">
              <Link
                href="/varios"
                className="block rounded-control px-2.5 py-1.5 text-xs text-ink-soft transition-colors duration-200 hover:bg-muted hover:text-brand"
              >
                {several.name}
              </Link>
            </li>
          ) : null}
        </ul>
      </Box>
      <AdSlot variant="tall" />
    </div>
  );
}

// Columna derecha: ranking arriba y anuncios debajo. Si no hay visitas
// suficientes se completa con noticias recientes para que no quede vacia.
export function RightSidebar({
  mostRead,
  fallback = [],
}: {
  mostRead: PostListItem[];
  fallback?: PostListItem[];
}) {
  const seen = new Set<string>();
  const items = [...mostRead, ...fallback]
    .filter((post) => {
      if (seen.has(post.id)) return false;
      seen.add(post.id);
      return true;
    })
    .slice(0, 5);
  const title = mostRead.length > 0 ? "Lo más leido" : "Lo más reciente";

  return (
    <div className="flex flex-col gap-4">
      {items.length > 0 ? (
        <Box title={title} icon="news">
          <ol className="flex flex-col gap-1">
            {items.map((p, i) => (
              <li key={p.id} className="flex items-start gap-3 rounded-control px-1.5 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-control bg-muted text-xs font-bold text-brand">
                  {i + 1}
                </span>
                <Link
                  href={`/noticias/${p.id}`}
                  className="line-clamp-2 break-words text-sm font-medium leading-snug text-ink transition-colors duration-200 hover:text-accent"
                >
                  {p.title}
                </Link>
              </li>
            ))}
          </ol>
        </Box>
      ) : null}
      <AdSlot variant="box" />
      <AdSlot variant="box" />
    </div>
  );
}
