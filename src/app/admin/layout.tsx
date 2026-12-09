import Link from "next/link";
import { getSessionUser } from "@/lib/auth/session";
import { logout } from "@/app/actions/auth";
import { Icon } from "@/components/ui/Icon";
import { AdminNav } from "@/components/admin/AdminNav";

// Shell del panel admin. La proteccion real esta en proxy.ts (redireccion si
// falta la cookie) y en cada Server Action/page con requireUser(). Aca no se
// redirige para no entrar en bucle con /admin/login.
//
// El enlace activo se calcula en AdminNav con usePathname: antes dependia de
// selectores :has() que no llegaban a resaltar la ruta actual.
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getSessionUser();
  const isAdmin = user?.role === "ADMIN";

  // /admin/login no tiene sesion: se muestra directamente la tarjeta centrada
  // (la propia pagina no debe repetir el <main> ni el skip-link apunta vacio).
  if (!user) {
    return (
      <main
        id="main"
        className="flex min-h-screen items-center justify-center bg-muted px-4 py-10"
      >
        {children}
      </main>
    );
  }

  const today = new Intl.DateTimeFormat("es-PE", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(new Date());
  const initials = (user.name ?? user.email ?? "?")
    .split(/\s+/)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return (
    <div className="flex min-h-screen flex-col bg-muted lg:flex-row">
      <aside className="flex shrink-0 flex-col border-b border-line bg-[var(--ui-footer)] text-white lg:sticky lg:top-0 lg:h-screen lg:w-64 lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="flex flex-col gap-4 px-4 py-5 lg:px-5">
          <div className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-control border border-secondary/30 bg-secondary/25 text-white">
              <Icon name="globe" className="size-5" />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold tracking-tight">
                NCA <span className="font-normal text-white/60">UNJBG</span>
              </div>
              <div className="truncate text-[11px] text-white/50">
                News Center Access
              </div>
            </div>
          </div>

          <div className="rounded-control border border-white/10 bg-white/5 px-3 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-white/55">
              <Icon name="calendar" className="size-3.5 shrink-0" />
              <span className="capitalize">{today}</span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 border-t border-white/10 pt-2">
              <span className="flex min-w-0 items-center gap-2">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-secondary/30 text-[10px] font-bold text-white">
                  {initials}
                </span>
                <span className="truncate font-medium text-white/90">
                  {user.name ?? user.email ?? "Sin sesion"}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white/75">
                {user.role}
              </span>
            </div>
          </div>

          <Link
            href="/"
            className="inline-flex min-h-10 items-center gap-2 rounded-control px-3 py-2 text-xs font-medium text-white/70 transition ease-ui hover:bg-white/10 hover:text-white"
          >
            <Icon name="external" className="size-3.5 rotate-45" />
            Volver al sitio
          </Link>
        </div>

        <AdminNav isAdmin={isAdmin} />

        <div className="mt-auto border-t border-white/10 px-4 py-4 lg:px-5">
          <form action={logout}>
            <button
              type="submit"
              className="flex min-h-10 w-full items-center justify-center gap-2 rounded-control border border-white/15 bg-white/5 px-3 py-2 text-xs font-medium text-white/80 transition ease-ui hover:bg-white/10 hover:text-white"
            >
              <Icon name="arrow-right" className="size-3.5 rotate-180" />
              Cerrar sesion
            </button>
          </form>
          <p className="mt-2 text-center text-[10px] text-white/35">
            Tacna, Peru · Uso interno
          </p>
        </div>
      </aside>

      <main id="main" className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        <div className="mx-auto w-full max-w-[1400px]">{children}</div>
      </main>
    </div>
  );
}
