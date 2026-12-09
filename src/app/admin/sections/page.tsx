import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/session";
import { createSection, deleteSection, updateSection } from "@/app/actions/sections";
import { getSectionTree } from "@/lib/sections/repository";
import { flattenSectionTree } from "@/lib/sections/tree";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge } from "@/components/admin/AdminBadge";

const KIND_LABELS = {
  GENERAL: "General",
  FACULTAD: "Facultad",
  ESCUELA: "Escuela",
} as const;

function SectionSelect({
  name,
  options,
  value,
  allowEmpty = true,
}: {
  name: string;
  options: { id: string; label: string }[];
  value?: string | null;
  allowEmpty?: boolean;
}) {
  return (
    <select
      name={name}
      defaultValue={value ?? ""}
      className="control px-2.5 py-2 text-sm"
    >
      {allowEmpty ? <option value="">—</option> : null}
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

export default async function AdminSectionsPage() {
  await requireAdmin();

  const [tree, counts] = await Promise.all([
    getSectionTree({ includeInactive: true }),
    prisma.section.findMany({
      select: {
        id: true,
        _count: { select: { children: true, posts: true } },
      },
    }),
  ]);
  const nodes = flattenSectionTree(tree);
  const countById = new Map(counts.map((item) => [item.id, item._count]));
  const parentOptions = nodes.map((node) => ({
    id: node.id,
    label: `${"\u00a0".repeat(Math.max(0, node.slug.split("-").length - 1))}${node.name} (${KIND_LABELS[node.kind]})`,
  }));

  return (
    <div data-page="sections" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Arbol editorial"
        title="Secciones"
        description="Arbol general / facultad / escuela. El roll-up de noticias baja por la jerarquía."
        action={{ href: "/", label: "Ver sitio" }}
      />

      <section className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
          <span className="grid size-8 place-items-center rounded-control bg-blue-50 text-accent">
            <Icon name="layers" className="size-4" />
          </span>
          <h2 className="text-sm font-semibold text-ink">Nueva seccion</h2>
        </div>
        <form action={createSection} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Nombre
            <input
              name="name"
              required
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Slug (opcional)
            <input
              name="slug"
              placeholder="se genera desde el nombre"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Tipo
            <select name="kind" className="control px-3 py-2 text-sm">
              <option value="GENERAL">General</option>
              <option value="FACULTAD">Facultad</option>
              <option value="ESCUELA">Escuela</option>
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Padre
            <SectionSelect name="parentId" options={parentOptions} />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Orden
            <input
              name="sortOrder"
              type="number"
              defaultValue={0}
              className="control w-24 px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft md:col-span-2">
            Alias (separados por coma)
            <input
              name="aliases"
              placeholder="fain, ingenieria"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-soft">
            <input name="active" type="checkbox" defaultChecked className="size-4 accent-brand" />
            activa
          </label>
          <div className="flex items-end md:col-span-2 xl:col-span-4">
            <button
              type="submit"
              className="control-button inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              Crear
            </button>
          </div>
        </form>
      </section>

      <section className="surface-card overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-line bg-muted text-xs uppercase tracking-wide text-label">
              <tr>
                <th className="px-4 py-3 font-semibold">Seccion</th>
                <th className="px-4 py-3 font-semibold">Slug</th>
                <th className="px-4 py-3 font-semibold">Tipo</th>
                <th className="px-4 py-3 font-semibold">Alias</th>
                <th className="px-4 py-3 font-semibold">Uso</th>
                <th className="px-4 py-3 font-semibold">Editar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {nodes.map((node) => {
                const count = countById.get(node.id);
                return (
                  <tr key={node.id} className="align-top transition-colors hover:bg-muted/60">
                    <td className="px-4 py-3 font-medium text-ink">
                      {node.name}
                      {!node.active ? (
                        <span className="ml-1.5">
                          <AdminBadge>inactiva</AdminBadge>
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-soft">{node.slug}</td>
                    <td className="px-4 py-3">
                      <AdminBadge
                        tone={
                          node.kind === "GENERAL"
                            ? "indigo"
                            : node.kind === "FACULTAD"
                              ? "blue"
                              : "neutral"
                        }
                      >
                        {KIND_LABELS[node.kind]}
                      </AdminBadge>
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      {node.aliases.join(", ") || "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-ink-soft">
                      {count?.posts ?? 0} noticias · {count?.children ?? 0} hijas
                    </td>
                    <td className="px-4 py-3">
                      <details className="group/details">
                        <summary className="inline-flex cursor-pointer items-center gap-1.5 rounded-control px-2 py-1 text-xs font-semibold text-accent transition ease-ui hover:bg-blue-50 [&::-webkit-details-marker]:hidden">
                          Editar
                          <Icon name="chevron-down" className="size-3.5 transition-transform group-open/details:rotate-180" />
                        </summary>
                        <form action={updateSection} className="mt-3 flex w-80 flex-col gap-2 rounded-control border border-line bg-surface p-3 shadow-card">
                          <input type="hidden" name="sectionId" value={node.id} />
                          <input
                            name="name"
                            aria-label={`Nombre de ${node.name}`}
                            defaultValue={node.name}
                            className="control px-2.5 py-1.5 text-sm"
                          />
                          <select
                            name="kind"
                            aria-label={`Tipo de ${node.name}`}
                            defaultValue={node.kind}
                            className="control px-2.5 py-1.5 text-sm"
                          >
                            <option value="GENERAL">General</option>
                            <option value="FACULTAD">Facultad</option>
                            <option value="ESCUELA">Escuela</option>
                          </select>
                          <SectionSelect
                            name="parentId"
                            options={parentOptions.filter((option) => option.id !== node.id)}
                            value={node.parentId}
                          />
                          <input
                            name="sortOrder"
                            aria-label={`Orden de ${node.name}`}
                            type="number"
                            defaultValue={node.sortOrder}
                            className="control px-2.5 py-1.5 text-sm"
                          />
                          <input
                            name="aliases"
                            aria-label={`Alias de ${node.name}`}
                            defaultValue={node.aliases.join(", ")}
                            className="control px-2.5 py-1.5 text-sm"
                          />
                          <label className="flex items-center gap-2 text-sm text-ink-soft">
                            <input
                              name="active"
                              type="checkbox"
                              defaultChecked={node.active}
                              className="size-4 accent-brand"
                            />
                            activa
                          </label>
                          <button
                            type="submit"
                            className="control-button px-3 py-1.5 text-sm"
                          >
                            Guardar
                          </button>
                        </form>
                        <form action={deleteSection} className="mt-2 w-fit">
                          <input type="hidden" name="sectionId" value={node.id} />
                          <button
                            type="submit"
                            className="rounded-control bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition ease-ui hover:bg-red-500"
                          >
                            Eliminar
                          </button>
                        </form>
                      </details>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
