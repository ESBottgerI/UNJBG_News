import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/session";
import { createTopic, deleteTopic, updateTopic } from "@/app/actions/admin";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge } from "@/components/admin/AdminBadge";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";

// Fase 10: los temas sustituyen al CRUD de categorias heredado. La UI se
// pulio en la Fase 11 manteniendo intactas acciones, validaciones y campos.
export default async function AdminTopicsPage() {
  await requireAdmin();

  const topics = await prisma.topic.findMany({
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { posts: true } } },
  });

  return (
    <div data-page="topics" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Clasificación"
        title="Temas"
        description="Eje transversal: de qué habla la noticia, independiente de su sección."
        action={{ href: "/admin/sections", label: "Ver secciones" }}
      />

      <section className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
          <span className="grid size-8 place-items-center rounded-control bg-blue-50 text-accent">
            <Icon name="tag" className="size-4" />
          </span>
          <h2 className="text-sm font-semibold text-ink">Nuevo tema</h2>
        </div>
        <form action={createTopic} className="grid gap-4 md:grid-cols-4 md:items-end">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Nombre
            <input
              name="name"
              required
              placeholder="Educación"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Slug (opcional)
            <input
              name="slug"
              placeholder="educacion"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Alias (separados por coma)
            <input
              name="aliases"
              placeholder="docencia, clases, cursos"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <button
            type="submit"
            className="control-button inline-flex items-center justify-center gap-2 px-4 py-2 text-sm"
          >
            Crear
          </button>
        </form>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-line bg-muted text-xs uppercase tracking-wide text-label">
              <tr>
                <th className="px-4 py-3 font-semibold">Tema</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Noticias</th>
                <th className="px-4 py-3 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {topics.map((topic) => (
                <tr key={topic.id} className="align-top transition-colors hover:bg-muted/60">
                  <td className="px-4 py-3 font-medium text-ink">
                    {topic.name}
                    <div className="mt-0.5 text-xs font-normal text-label">
                      {topic.aliases.join(", ") || "sin alias"}
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-soft">
                    {topic.slug}
                  </td>
                  <td className="px-4 py-3">
                    <AdminBadge tone={topic._count.posts > 0 ? "blue" : "neutral"}>
                      {topic._count.posts}
                    </AdminBadge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <form action={updateTopic} className="flex flex-wrap items-center gap-2">
                        <input type="hidden" name="topicId" value={topic.id} />
                        <input
                          name="name"
                          aria-label={`Nombre de ${topic.name}`}
                          defaultValue={topic.name}
                          className="control w-28 px-2 py-1.5 text-xs"
                        />
                        <input
                          name="aliases"
                          aria-label={`Alias de ${topic.name}`}
                          defaultValue={topic.aliases.join(", ")}
                          className="control w-40 px-2 py-1.5 text-xs"
                        />
                        <button
                          type="submit"
                          className="rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition ease-ui hover:border-brand/30 hover:text-brand"
                        >
                          Guardar
                        </button>
                      </form>
                      <form action={deleteTopic}>
                        <input type="hidden" name="topicId" value={topic.id} />
                        <button
                          type="submit"
                          className="rounded-control bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition ease-ui hover:bg-red-500"
                        >
                          Eliminar
                        </button>
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
              {topics.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <AdminEmptyState
                      title="No hay temas todavía"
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
