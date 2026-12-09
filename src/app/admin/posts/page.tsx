import type { PostStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { setPostStatus } from "@/app/actions/admin";
import { getSectionTree } from "@/lib/sections/repository";
import { flattenSectionTree } from "@/lib/sections/tree";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge, type AdminBadgeTone } from "@/components/admin/AdminBadge";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { FilterPills } from "@/components/admin/FilterPills";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "PUBLISHED", label: "Publicadas" },
  { value: "DRAFT", label: "Borradores" },
  { value: "REJECTED", label: "Rechazadas" },
];

const STATUS_LABELS: Record<PostStatus, string> = {
  DRAFT: "Borrador",
  PUBLISHED: "Publicada",
  REJECTED: "Rechazada",
};

const STATUS_TONES: Record<PostStatus, AdminBadgeTone> = {
  PUBLISHED: "green",
  DRAFT: "amber",
  REJECTED: "red",
};

export default async function AdminPostsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; seccion?: string }>;
}) {
  await requireUser();

  const { status, seccion } = await searchParams;
  const filter = STATUS_OPTIONS.some((s) => s.value === status) ? status! : "ALL";
  const sectionSlug = typeof seccion === "string" ? seccion : "";

  const tree = await getSectionTree({ includeInactive: true });
  const sectionOptions = flattenSectionTree(tree);

  const where = {
    ...(filter === "ALL" ? {} : { status: filter as PostStatus }),
    ...(sectionSlug ? { section: { slug: sectionSlug } } : {}),
  };
  const posts = await prisma.post.findMany({
    where,
    include: {
      source: true,
      section: true,
      topics: { select: { topic: { select: { name: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  const sectionQuery = sectionSlug ? `&seccion=${encodeURIComponent(sectionSlug)}` : "";

  return (
    <div data-page="posts" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Biblioteca editorial"
        title="Noticias"
        description="Posts finales, filtrables por estado y por sección de la taxonomía."
        action={{ href: "/admin/queue", label: "Revisar cola" }}
      />

      <section className="surface-card p-4 sm:p-5">
        <form action="/admin/posts" method="get" className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="status" value={filter} />
          <label
            htmlFor="admin-seccion"
            className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft"
          >
            Sección
            <select
              id="admin-seccion"
              name="seccion"
              defaultValue={sectionSlug}
              className="control min-w-56 px-3 py-2 text-sm"
            >
              <option value="">Todas las secciones</option>
              {sectionOptions.map((node) => (
                <option key={node.id} value={node.slug}>
                  {node.name} ({node.kind})
                </option>
              ))}
            </select>
          </label>
          <button
            type="submit"
            className="control-button inline-flex min-h-10 items-center gap-2 px-4 py-2 text-sm"
          >
            <Icon name="search" className="size-4" />
            Filtrar
          </button>
        </form>
      </section>

      <FilterPills
        label="Filtrar por estado"
        items={STATUS_OPTIONS.map((s) => ({
          href: `/admin/posts?status=${s.value}${sectionQuery}`,
          label: s.label,
          active: filter === s.value,
        }))}
      />

      <section className="surface-card overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[980px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-line bg-muted text-xs uppercase tracking-wide text-label">
              <tr>
                <th className="px-4 py-3 font-semibold">Titulo</th>
                <th className="px-4 py-3 font-semibold">Fuente</th>
                <th className="px-4 py-3 font-semibold">Seccion</th>
                <th className="px-4 py-3 font-semibold">Temas</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold">Publicada</th>
                <th className="px-4 py-3 font-semibold">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {posts.map((post) => (
                <tr key={post.id} className="transition-colors hover:bg-muted/60">
                  <td className="max-w-[300px] px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      {post.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={post.imageUrl}
                          alt=""
                          className="size-9 shrink-0 rounded-control object-cover ring-1 ring-line"
                        />
                      ) : (
                        <span className="grid size-9 shrink-0 place-items-center rounded-control bg-muted text-label">
                          <Icon name="news" className="size-4" />
                        </span>
                      )}
                      <span className="font-medium text-ink">{post.title}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{post.source?.name ?? "-"}</td>
                  <td className="px-4 py-3 text-ink-soft">
                    {post.section?.name ?? "-"}
                    {post.sectionMethod ? (
                      <span className="ml-1 text-xs text-label">
                        ({post.sectionMethod})
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-3 text-ink-soft">
                    {post.topics.map((t) => t.topic.name).join(", ") || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <AdminBadge tone={STATUS_TONES[post.status]}>
                      {STATUS_LABELS[post.status]}
                    </AdminBadge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-soft">
                    {formatDate(post.publishedAt)}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-2">
                      {post.status !== "PUBLISHED" ? (
                        <form action={setPostStatus}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="status" value="PUBLISHED" />
                          <button
                            type="submit"
                            className="rounded-control bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition ease-ui hover:bg-emerald-600"
                          >
                            Publicar
                          </button>
                        </form>
                      ) : null}
                      {post.status !== "REJECTED" ? (
                        <form action={setPostStatus}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="status" value="REJECTED" />
                          <button
                            type="submit"
                            className="rounded-control bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition ease-ui hover:bg-red-500"
                          >
                            Rechazar
                          </button>
                        </form>
                      ) : null}
                      {post.status !== "DRAFT" ? (
                        <form action={setPostStatus}>
                          <input type="hidden" name="postId" value={post.id} />
                          <input type="hidden" name="status" value="DRAFT" />
                          <button
                            type="submit"
                            className="rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition ease-ui hover:border-brand/30 hover:text-brand"
                          >
                            Borrador
                          </button>
                        </form>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
              {posts.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <AdminEmptyState
                      title="No hay noticias con ese filtro"
                      message="Cambia el estado o la sección seleccionada."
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
