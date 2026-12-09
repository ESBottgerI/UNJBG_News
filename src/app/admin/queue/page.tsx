import Link from "next/link";
import type { IngestStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge, type AdminBadgeTone } from "@/components/admin/AdminBadge";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";
import { FilterPills } from "@/components/admin/FilterPills";

const FILTERS: { value: string; label: string }[] = [
  { value: "NEW", label: "Por revisar" },
  { value: "PROCESSED", label: "Procesados" },
  { value: "DISCARDED", label: "Descartados" },
];

const STATUS_LABELS: Record<IngestStatus, string> = {
  NEW: "Nuevo",
  PROCESSED: "Procesado",
  DISCARDED: "Descartado",
};

const STATUS_TONES: Record<IngestStatus, AdminBadgeTone> = {
  NEW: "blue",
  PROCESSED: "green",
  DISCARDED: "neutral",
};

export default async function AdminQueuePage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  await requireUser();

  const { status } = await searchParams;
  const filter = FILTERS.some((f) => f.value === status) ? status! : "NEW";

  const items = await prisma.rawItem.findMany({
    where: { status: filter as IngestStatus },
    include: { source: true, post: true },
    orderBy: { seenAt: "desc" },
    take: 100,
  });

  return (
    <div data-page="queue" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Moderación"
        title="Cola de revisión"
        description="Contenido crudo que llega de las fuentes (adaptadores de Fase 2+)."
        action={{ href: "/admin/sources", label: "Ver fuentes" }}
      />

      <FilterPills
        label="Filtrar por estado"
        items={FILTERS.map((f) => ({
          href: `/admin/queue?status=${f.value}`,
          label: f.label,
          active: filter === f.value,
          count: filter === f.value ? items.length : undefined,
        }))}
      />

      <section className="surface-card overflow-hidden">
        <div className="max-h-[70vh] overflow-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="sticky top-0 z-10 border-b border-line bg-muted text-xs uppercase tracking-wide text-label">
              <tr>
                <th className="px-4 py-3 font-semibold">Titulo</th>
                <th className="px-4 py-3 font-semibold">Fuente</th>
                <th className="px-4 py-3 font-semibold">Estado</th>
                <th className="px-4 py-3 font-semibold">Llego</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {items.map((item) => (
                <tr key={item.id} className="transition-colors hover:bg-muted/60">
                  <td className="max-w-[420px] px-4 py-3">
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-control bg-muted text-label">
                        <Icon name="news" className="size-3.5" />
                      </span>
                      <Link
                        href={`/admin/queue/${item.id}`}
                        className="font-medium text-ink transition ease-ui hover:text-accent"
                      >
                        {item.title ?? "(sin titulo)"}
                      </Link>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-ink-soft">{item.source.name}</td>
                  <td className="px-4 py-3">
                    <AdminBadge tone={STATUS_TONES[item.status]}>
                      {STATUS_LABELS[item.status]}
                    </AdminBadge>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-ink-soft">
                    {formatDate(item.seenAt)}
                  </td>
                </tr>
              ))}
              {items.length === 0 ? (
                <tr>
                  <td colSpan={4}>
                    <AdminEmptyState
                      title="No hay items con ese estado"
                      message="Prueba otro filtro o espera a que llegue contenido nuevo."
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
