import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/session";
import {
  createUser,
  deleteUser,
  resetUserPassword,
  updateUser,
} from "@/app/actions/users";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge } from "@/components/admin/AdminBadge";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { ConfirmSubmit } from "@/components/admin/ConfirmSubmit";

// CRUD de cuentas del panel. Solo ADMIN entra aqui (la pagina y cada Server
// Action vuelven a validar el rol, la navegacion es solo cosmetico).
export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const actor = await requireAdmin();
  const { ok, error } = await searchParams;

  const users = await prisma.user.findMany({
    orderBy: [{ role: "asc" }, { email: "asc" }],
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      createdAt: true,
    },
  });

  return (
    <div data-page="users" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Accesos"
        title="Usuarios"
        description="Cuentas del panel. Un ADMIN puede crear ADMIN o EDITOR; un EDITOR no gestiona usuarios."
        action={{ href: "/admin", label: "Volver al panel" }}
      />

      {ok ? (
        <p
          role="status"
          className="rounded-control border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700"
        >
          {ok}
        </p>
      ) : null}
      {error ? (
        <p
          role="alert"
          className="rounded-control border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </p>
      ) : null}

      <section className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
          <span className="grid size-8 place-items-center rounded-control bg-blue-50 text-accent">
            <Icon name="grid" className="size-4" />
          </span>
          <h2 className="text-sm font-semibold text-ink">Nuevo usuario</h2>
        </div>
        <form
          action={createUser}
          className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"
        >
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Nombre (opcional)
            <input
              name="name"
              placeholder="Nombre completo"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Email
            <input
              name="email"
              type="email"
              required
              autoComplete="off"
              placeholder="usuario@unjbg.edu.pe"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Contrasena
            <input
              name="password"
              type="password"
              required
              minLength={6}
              maxLength={64}
              autoComplete="new-password"
              placeholder="min. 6 caracteres"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Rol
            <select name="role" className="control px-3 py-2 text-sm">
              <option value="EDITOR">EDITOR</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </label>
          <div className="flex items-end md:col-span-2 xl:col-span-4">
            <button
              type="submit"
              className="control-button inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              Crear usuario
            </button>
          </div>
        </form>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-line bg-muted text-xs uppercase tracking-wide text-label">
              <tr>
                <th className="px-4 py-3 font-semibold">Usuario</th>
                <th className="px-4 py-3 font-semibold">Rol</th>
                <th className="px-4 py-3 font-semibold">Creado</th>
                <th className="px-4 py-3 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {users.map((user) => {
                const isSelf = user.id === actor.id;
                return (
                  <tr
                    key={user.id}
                    className="align-top transition-colors hover:bg-muted/60"
                  >
                    <td className="px-4 py-3 font-medium text-ink">
                      {user.email}
                      <div className="mt-0.5 text-xs font-normal text-label">
                        {user.name ?? "sin nombre"}
                        {isSelf ? " · tu cuenta" : ""}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <AdminBadge tone={user.role === "ADMIN" ? "green" : "blue"}>
                        {user.role}
                      </AdminBadge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      {user.createdAt.toLocaleDateString("es-PE")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col gap-2">
                        <form
                          action={updateUser}
                          className="flex flex-wrap items-center gap-2"
                        >
                          <input type="hidden" name="userId" value={user.id} />
                          <input
                            name="name"
                            aria-label={`Nombre de ${user.email}`}
                            defaultValue={user.name ?? ""}
                            placeholder="Nombre"
                            className="control w-36 px-2 py-1.5 text-xs"
                          />
                          <input
                            name="email"
                            type="email"
                            aria-label={`Email de ${user.email}`}
                            defaultValue={user.email}
                            className="control w-52 px-2 py-1.5 text-xs"
                          />
                          <select
                            name="role"
                            aria-label={`Rol de ${user.email}`}
                            defaultValue={user.role}
                            className="control px-2 py-1.5 text-xs"
                          >
                            <option value="EDITOR">EDITOR</option>
                            <option value="ADMIN">ADMIN</option>
                          </select>
                          <button
                            type="submit"
                            className="rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition ease-ui hover:border-brand/30 hover:text-brand"
                          >
                            Guardar
                          </button>
                        </form>

                        <div className="flex flex-wrap items-center gap-2">
                          <details className="group">
                            <summary className="cursor-pointer rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition ease-ui hover:border-brand/30 hover:text-brand">
                              Resetear clave
                            </summary>
                            <form
                              action={resetUserPassword}
                              className="mt-2 flex flex-wrap items-center gap-2"
                            >
                              <input
                                type="hidden"
                                name="userId"
                                value={user.id}
                              />
                              <input
                                name="newPassword"
                                type="password"
                                required
                                minLength={6}
                                maxLength={64}
                                autoComplete="new-password"
                                placeholder="Nueva contrasena"
                                aria-label={`Nueva contrasena de ${user.email}`}
                                className="control w-44 px-2 py-1.5 text-xs"
                              />
                              <button
                                type="submit"
                                className="rounded-control bg-brand px-3 py-1.5 text-xs font-semibold text-white transition ease-ui hover:opacity-90"
                              >
                                Actualizar clave
                              </button>
                            </form>
                          </details>

                          {isSelf ? (
                            <span className="rounded-control border border-line bg-muted px-3 py-1.5 text-xs text-label">
                              No puedes eliminarte
                            </span>
                          ) : (
                            <form action={deleteUser}>
                              <input
                                type="hidden"
                                name="userId"
                                value={user.id}
                              />
                              <ConfirmSubmit
                                message={`¿Eliminar la cuenta ${user.email}? Esta accion no se puede deshacer.`}
                                className="rounded-control bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition ease-ui hover:bg-red-500"
                              >
                                Eliminar
                              </ConfirmSubmit>
                            </form>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
              {users.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <AdminEmptyState
                      title="No hay usuarios"
                      message="Crea el primero con el formulario superior."
                    />
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
