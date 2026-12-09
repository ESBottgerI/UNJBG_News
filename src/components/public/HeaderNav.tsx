"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { SectionNode } from "@/lib/sections/tree";
import { flattenSectionTree, sectionHref } from "@/lib/sections/tree";
import type { TopicRef } from "@/lib/topics/repository";
import { Icon, type IconName } from "@/components/ui/Icon";

type NavData = { sections: SectionNode[]; topics: TopicRef[] };
type DesktopPanel = "facultades" | "escuelas" | "temas";

function useHeaderData({ sections, topics }: NavData) {
  const allSections = flattenSectionTree(sections);
  const general =
    allSections.find((node) => node.kind === "GENERAL" && node.slug === "general") ??
    allSections.find((node) => node.kind === "GENERAL");
  const faculties = allSections.filter((node) => node.kind === "FACULTAD");
  const schoolsByFaculty = faculties
    .map((faculty) => ({
      faculty,
      schools: faculty.children.filter((child) => child.kind === "ESCUELA"),
    }))
    .filter((group) => group.schools.length > 0);
  const topicItems = topics.map((topic) => ({
    href: `/tema/${topic.slug}`,
    label: topic.name,
  }));

  return { general, faculties, schoolsByFaculty, topicItems };
}

function navClass(): string {
  return "inline-flex min-h-11 items-center gap-1.5 whitespace-nowrap rounded-control px-3 text-sm font-medium text-[var(--ui-navbar-ink)] transition-colors duration-200 hover:bg-[var(--ui-navbar-hover)] hover:text-[var(--ui-navbar-ink)]";
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={navClass()}>
      {children}
    </Link>
  );
}

function DropdownLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-10 items-center rounded-control px-2.5 py-1.5 text-sm text-ink-soft transition-colors duration-200 hover:bg-secondary/10 hover:text-brand"
    >
      {children}
    </Link>
  );
}

function SearchForm({ compact = false }: { compact?: boolean }) {
  return (
    <form
      action="/buscar"
      method="get"
      role="search"
      aria-label="Buscar noticias"
      className={compact ? "px-2 pb-2" : "ml-auto shrink-0 py-1.5 pl-2"}
    >
      <label htmlFor={compact ? "q-movil" : "q"} className="sr-only">
        Buscar noticias
      </label>
      <div className="group flex items-center gap-2 rounded-control border border-line bg-surface px-2.5 py-1.5 transition-[border-color,box-shadow] duration-200 focus-within:border-secondary focus-within:shadow-[0_0_0_3px_rgb(75_138_220_/_0.25)]">
        <Icon name="search" className="h-4 w-4 shrink-0 text-brand" />
        <input
          id={compact ? "q-movil" : "q"}
          name="q"
          type="search"
          placeholder="Buscar noticias..."
          className={`bg-transparent text-sm text-ink outline-none placeholder:text-label ${
            compact ? "w-full" : "w-32 focus:w-52 xl:w-44 xl:focus:w-64"
          } transition-[width] duration-200`}
        />
      </div>
    </form>
  );
}

function DropdownButton({
  id,
  label,
  icon,
  open,
  onToggle,
  panelClassName,
  children,
}: {
  id: DesktopPanel;
  label: string;
  icon: IconName;
  open: boolean;
  onToggle: (panel: DesktopPanel) => void;
  panelClassName: string;
  children: React.ReactNode;
}) {
  return (
    <div className="relative shrink-0" data-nav-interactive>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`nav-panel-${id}`}
        onClick={() => onToggle(id)}
        className={navClass()}
      >
        <Icon
          name={icon}
          className="h-3.5 w-3.5 shrink-0 text-[var(--ui-navbar-ink)] opacity-70"
        />
        {label}
        <Icon
          name="chevron-down"
          className={`h-3.5 w-3.5 shrink-0 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id={`nav-panel-${id}`}
        hidden={!open}
        className={`surface-card absolute left-0 top-full z-50 mt-1 overflow-y-auto p-1.5 ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  );
}

// Menu movil: un unico panel, con todas las facultades, escuelas y temas.
export function MobileMenu(props: NavData) {
  const [open, setOpen] = useState(false);
  const { general, faculties, schoolsByFaculty, topicItems } = useHeaderData(props);

  useEffect(() => {
    const onOutside = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-nav-interactive]")) return;
      setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  return (
    <div className="relative xl:hidden" data-nav-interactive>
      <button
        type="button"
        aria-label="Menú de navegación"
        aria-expanded={open}
        aria-controls="nav-panel-movil"
        onClick={() => setOpen((current) => !current)}
        className="flex min-h-11 items-center gap-2 rounded-control border border-[var(--ui-navbar-line)] bg-[var(--ui-navbar-hover)] px-3 py-2 text-sm font-medium text-[var(--ui-navbar-ink)] transition-colors duration-200 hover:bg-[var(--ui-navbar-hover-strong)]"
      >
        <Icon name="menu" className="h-4 w-4 text-[var(--ui-navbar-ink)]" />
        Menú
      </button>
      <div
        id="nav-panel-movil"
        hidden={!open}
        className="surface-card absolute right-0 top-full z-50 mt-2 max-h-[75vh] w-[min(22rem,calc(100vw-2rem))] overflow-y-auto p-2"
      >
        <DropdownLink href="/">Inicio</DropdownLink>
        <DropdownLink href="/#ultimas">Últimas noticias</DropdownLink>
        {general ? (
          <DropdownLink href={sectionHref(general, props.sections)}>General</DropdownLink>
        ) : null}

        <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-label">
          Facultades
        </p>
        {faculties.map((faculty) => (
          <DropdownLink key={faculty.id} href={sectionHref(faculty, props.sections)}>
            {faculty.name}
          </DropdownLink>
        ))}

        <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-label">
          Escuelas
        </p>
        {schoolsByFaculty.map(({ faculty, schools }) => (
          <div key={faculty.id} className="mb-1">
            <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wide text-brand">
              {faculty.name}
            </p>
            {schools.map((school) => (
              <DropdownLink key={school.id} href={sectionHref(school, props.sections)}>
                {school.name}
              </DropdownLink>
            ))}
          </div>
        ))}

        <p className="px-3 pb-1 pt-3 text-[11px] font-bold uppercase tracking-[0.16em] text-label">
          Temas
        </p>
        {topicItems.map((item) => (
          <DropdownLink key={item.href} href={item.href}>
            {item.label}
          </DropdownLink>
        ))}

        <div className="mt-2 border-t border-line">
          <SearchForm compact />
        </div>
      </div>
    </div>
  );
}

// Barra desktop: estado exclusivo. Abrir Facultades cierra Escuelas y Temas.
export function DesktopNav(props: NavData) {
  const [open, setOpen] = useState<DesktopPanel | null>(null);
  const { general, faculties, schoolsByFaculty, topicItems } = useHeaderData(props);

  useEffect(() => {
    const onOutside = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest("[data-nav-interactive]")) return;
      setOpen(null);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(null);
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, []);

  const toggle = (panel: DesktopPanel) => {
    setOpen((current) => (current === panel ? null : panel));
  };

  return (
    <>
      <NavLink href="/">Inicio</NavLink>
      <NavLink href="/#ultimas">Últimas noticias</NavLink>
      {general ? (
        <NavLink href={sectionHref(general, props.sections)}>General</NavLink>
      ) : null}

      <DropdownButton
        id="facultades"
        label="Facultades"
        icon="layers"
        open={open === "facultades"}
        onToggle={toggle}
        panelClassName="max-h-[70vh] w-80"
      >
        <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-label">
          Facultades disponibles
        </p>
        {faculties.map((faculty) => (
          <DropdownLink key={faculty.id} href={sectionHref(faculty, props.sections)}>
            {faculty.name}
          </DropdownLink>
        ))}
      </DropdownButton>

      <DropdownButton
        id="escuelas"
        label="Escuelas"
        icon="grid"
        open={open === "escuelas"}
        onToggle={toggle}
        panelClassName="max-h-[70vh] w-[min(42rem,calc(100vw-3rem))]"
      >
        <div className="grid grid-cols-2 gap-x-2 p-1">
          {schoolsByFaculty.map(({ faculty, schools }) => (
            <div key={faculty.id} className="mb-2">
              <p className="px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-brand">
                {faculty.name}
              </p>
              {schools.map((school) => (
                <DropdownLink key={school.id} href={sectionHref(school, props.sections)}>
                  {school.name}
                </DropdownLink>
              ))}
            </div>
          ))}
        </div>
      </DropdownButton>

      <DropdownButton
        id="temas"
        label="Temas"
        icon="tag"
        open={open === "temas"}
        onToggle={toggle}
        panelClassName="max-h-[70vh] w-80"
      >
        <p className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-label">
          Temas activos
        </p>
        {topicItems.map((item) => (
          <DropdownLink key={item.href} href={item.href}>
            {item.label}
          </DropdownLink>
        ))}
      </DropdownButton>

      <NavLink href="/buscar">Buscador</NavLink>
      <SearchForm />
    </>
  );
}
