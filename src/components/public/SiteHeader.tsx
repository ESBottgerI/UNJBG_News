import Link from "next/link";
import type { SectionNode } from "@/lib/sections/tree";
import type { TopicRef } from "@/lib/topics/repository";
import { formatDateShort } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { AccessibilityTools } from "@/components/public/AccessibilityTools";
import { DesktopNav, MobileMenu } from "@/components/public/HeaderNav";

// Dos franjas independientes dentro de un unico contenedor sticky:
// - cabecera editorial clara (#F3F4F6) con identidad y fecha;
// - barra de navegacion azul institucional, con borde claro para separarla.
// Así cada franja puede tener color y foco propios sin romper el offset de scroll.
export function SiteHeader({
  sections,
  topics,
}: {
  sections: SectionNode[];
  topics: TopicRef[];
}) {
  return (
    <div className="site-top sticky top-0 z-40">
      <header className="site-header border-b border-[var(--ui-header-line)] bg-[var(--ui-header)] text-ink">
        <div className="site-shell flex flex-wrap items-center justify-between gap-3 py-3">
          <Link href="/" className="group flex items-baseline gap-2">
            <span className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              NCA<span className="text-secondary">.</span>UNJBG
            </span>
            <span className="hidden text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft sm:inline">
              News Center Access
            </span>
          </Link>

          <div className="flex items-center gap-4 text-xs text-ink-soft">
            <span className="inline-flex items-center gap-1.5">
              <Icon name="calendar" className="h-3.5 w-3.5 text-brand" />
              {formatDateShort(new Date())}
            </span>
            <span className="hidden items-center gap-1.5 sm:inline-flex">
              <Icon name="pin" className="h-3.5 w-3.5 text-brand" />
              Tacna, Perú
            </span>
            <AccessibilityTools />
          </div>
        </div>
      </header>

      <div className="site-nav border-t border-[var(--ui-navbar-line)] bg-[var(--ui-navbar)] text-[var(--ui-navbar-ink)]">
        <div className="site-shell flex min-h-11 items-center gap-0.5">
          <nav
            aria-label="Navegación editorial"
            className="hidden min-w-0 items-center gap-0.5 xl:flex"
          >
            <DesktopNav sections={sections} topics={topics} />
          </nav>
          <nav aria-label="Navegación móvil" className="ml-auto xl:hidden">
            <MobileMenu sections={sections} topics={topics} />
          </nav>
        </div>
      </div>
    </div>
  );
}
