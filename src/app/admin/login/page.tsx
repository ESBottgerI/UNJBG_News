import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Icon } from "@/components/ui/Icon";
import { LoginForm } from "./login-form";

// Login del panel de moderacion. Accesible sin sesion. El <main id="main"> y el
// fondo los aporta el layout de /admin cuando no hay usuario autenticado.
export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user) redirect("/admin");

  return (
    <div className="w-full max-w-md">
      <div className="surface-card p-7 shadow-lift sm:p-9">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-control bg-brand text-canvas shadow-card">
            <Icon name="globe" className="size-5" />
          </span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-label">
              Acceso al panel
            </p>
            <h1 className="text-xl font-bold tracking-tight text-ink">NCA UNJBG</h1>
          </div>
        </div>

        <p className="mb-6 text-sm text-ink-soft">
          Panel de moderacion · News Center Access
        </p>

        <LoginForm />

        <p className="mt-6 border-t border-line pt-4 text-center text-xs text-label">
          Usuarios y permisos: ver seed / panel de admin.
        </p>
      </div>
      <p className="mt-5 text-center text-xs text-label">
        Universidad Nacional Jorge Basadre Grohmann · Tacna, Peru
      </p>
    </div>
  );
}
