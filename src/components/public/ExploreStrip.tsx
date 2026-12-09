import Link from "next/link";
import type { SectionNode } from "@/lib/sections/tree";
import { flattenSectionTree, sectionHref } from "@/lib/sections/tree";
import { Icon } from "@/components/ui/Icon";
import { SectionHeading } from "@/components/ui/SectionHeading";

// Navegacion por secciones (taxonomia Fase 9). Muestra TODAS las facultades
// y TODAS las escuelas; el anterior bloque de "Eje transversal" se retira
// porque los temas ya estan disponibles en la barra superior.
export function ExploreStrip({ sections }: { sections: SectionNode[] }) {
  const allSections = flattenSectionTree(sections);
  const general = allSections.find((node) => node.kind === "GENERAL");
  const faculties = allSections.filter((node) => node.kind === "FACULTAD");
  const schools = allSections.filter((node) => node.kind === "ESCUELA");

  return (
    <section aria-label="Exploración por sección" className="mb-12">
      <SectionHeading
        kicker="Navegación"
        title="Explora la universidad"
        description={`${faculties.length} facultades y ${schools.length} escuelas con noticias organizadas por sección.`}
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {general ? (
          <Link
            href={sectionHref(general, sections)}
            className="surface-card surface-card--hover flex items-start gap-3 p-4"
          >
            <span className="rounded-control bg-secondary/10 p-2 text-brand">
              <Icon name="grid" className="h-4 w-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold leading-snug text-ink">
                General
              </span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                Noticias de alcance universitario
              </span>
            </span>
          </Link>
        ) : null}

        {faculties.map((faculty) => {
          const children = faculty.children.filter((node) => node.kind === "ESCUELA");
          return (
            <article key={faculty.id} className="surface-card p-4">
              <Link
                href={sectionHref(faculty, sections)}
                className="flex items-start gap-3"
              >
                <span className="rounded-control bg-secondary/10 p-2 text-brand">
                  <Icon name="layers" className="h-4 w-4" />
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-bold leading-snug text-ink hover:text-brand">
                    {faculty.name}
                  </span>
                  <span className="mt-0.5 block text-xs text-ink-soft">
                    {children.length} escuela{children.length === 1 ? "" : "s"}
                  </span>
                </span>
              </Link>
              {children.length > 0 ? (
                <ul className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-3">
                  {children.map((school) => (
                    <li key={school.id}>
                      <Link
                        href={sectionHref(school, sections)}
                        className="inline-flex rounded-full bg-muted px-2.5 py-1 text-[11px] font-medium text-ink-soft transition-colors duration-200 hover:bg-secondary/10 hover:text-brand"
                      >
                        {school.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}
