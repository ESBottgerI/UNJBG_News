import Link from "next/link";
import type { SectionNode } from "@/lib/sections/tree";
import { flattenSectionTree } from "@/lib/sections/tree";
import { Icon } from "@/components/ui/Icon";

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex w-fit min-h-10 items-center py-1 text-sm text-white/80 transition-colors duration-200 hover:text-secondary focus-visible:text-secondary"
    >
      {children}
    </Link>
  );
}

// Pie institucional reducido: identidad + enlaces esenciales + aviso legal.
// Se eliminaron "Explorar" y "Temas" (la navegacion completa esta en el header
// y en el riel lateral). El archivo de Varios se menciona como tal, sin
// promocionarlo en la navegacion principal.
export function SiteFooter({ sections }: { sections: SectionNode[] }) {
  const year = new Date().getFullYear();
  const several = flattenSectionTree(sections).find((node) => node.slug === "varios");

  return (
    <footer className="site-footer mt-12 border-t-4 border-secondary bg-[var(--ui-footer)]">
      <div className="site-shell grid gap-8 py-10 md:grid-cols-2">
        <div>
          <p className="text-lg font-extrabold tracking-tight text-white">
            NCA<span className="text-secondary">.</span>UNJBG
          </p>
          <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">
            News Center Access
          </p>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/75">
            Centro de recopilación, organización y publicación de noticias de la
            UNJBG, Tacna y la región, a partir de fuentes públicas configuradas.
          </p>
        </div>

        <div>
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-white">
            Enlaces
          </h2>
          <nav aria-label="Enlaces del pie" className="flex flex-col items-start gap-1.5">
            <FooterLink href="/">Inicio</FooterLink>
            <FooterLink href="/#ultimas">Últimas noticias</FooterLink>
            <FooterLink href="/general">General</FooterLink>
            <FooterLink href="/buscar">Buscar</FooterLink>
            {several ? <FooterLink href="/varios">Archivo de Varios</FooterLink> : null}
          </nav>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="site-shell flex flex-wrap items-center justify-between gap-2 py-4 text-xs text-white/60">
          <span>© {year} NCA UNJBG · Universidad Nacional Jorge Basadre Grohmann</span>
          <span className="inline-flex items-center gap-1.5">
            <Icon name="globe" className="h-3.5 w-3.5 text-secondary" />
            Información pública de fuentes configuradas
          </span>
        </div>
      </div>
    </footer>
  );
}
