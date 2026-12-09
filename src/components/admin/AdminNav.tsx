"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "@/components/ui/Icon";

const NAV_ITEMS: { href: string; label: string; icon: IconName }[] = [
  { href: "/admin", label: "Dashboard", icon: "grid" },
  { href: "/admin/queue", label: "Cola de revisión", icon: "layers" },
  { href: "/admin/posts", label: "Noticias", icon: "news" },
  { href: "/admin/sections", label: "Secciones", icon: "grid" },
  { href: "/admin/topics", label: "Temas", icon: "tag" },
  { href: "/admin/sources", label: "Fuentes", icon: "globe" },
  { href: "/admin/users", label: "Usuarios", icon: "grid" },
];

export function AdminNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  // Filtrar ítems: usuarios solo para ADMIN
  const visibleItems = isAdmin
    ? NAV_ITEMS
    : NAV_ITEMS.filter((item) => item.href !== "/admin/users");

  return (
    <nav
      aria-label="Navegación del panel"
      className="flex snap-x gap-1.5 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible lg:px-3 lg:pb-0"
    >
      {visibleItems.map((item) => {
        const active =
          item.href === "/admin"
            ? pathname === "/admin"
            : pathname.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex shrink-0 snap-start items-center gap-2.5 rounded-control px-3 py-2 text-sm transition ease-ui ${
              active
                ? "bg-secondary/25 font-semibold text-white shadow-[inset_0_0_0_1px_rgb(255_255_255_/_0.12)]"
                : "text-white/65 hover:bg-white/10 hover:text-white"
            }`}
          >
            <Icon name={item.icon} className="size-4 shrink-0" />
            <span className="whitespace-nowrap">{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
