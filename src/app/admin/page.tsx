import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { Icon, type IconName } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge, type AdminBadgeTone } from "@/components/admin/AdminBadge";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";

export default async function AdminDashboardPage() {
  await requireUser();

  const [
    pendingRaw,
    postsPublished,
    postsDraft,
    postsRejected,
    totalSources,
    totalTopics,
    recentRaw,
    recentPosts,
  ] = await Promise.all([
    prisma.rawItem.count({ where: { status: "NEW" } }),
    prisma.post.count({ where: { status: "PUBLISHED" } }),
    prisma.post.count({ where: { status: "DRAFT" } }),
    prisma.post.count({ where: { status: "REJECTED" } }),
    prisma.source.count(),
    prisma.topic.count(),
    prisma.rawItem.findMany({
      include: { source: true },
      orderBy: { seenAt: "desc" },
      take: 5,
    }),
    prisma.post.findMany({
      include: {
        source: true,
        topics: { select: { topic: { select: { name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 5,
    }),
  ]);

  const cards: {
    label: string;
    value: number;
    href: string;
    icon: IconName;
    tone: AdminBadgeTone;
  }[] = [
    { label: "En cola por revisar", value: pendingRaw, href: "/admin/queue", icon: "layers", tone: "blue" },
    { label: "Publicadas", value: postsPublished, href: "/admin/posts?status=PUBLISHED", icon: "news", tone: "green" },
    { label: "Borradores", value: postsDraft, href: "/admin/posts?status=DRAFT", icon: "news", tone: "amber" },
    { label: "Rechazadas", value: postsRejected, href: "/admin/posts?status=REJECTED", icon: "news", tone: "red" },
    { label: "Fuentes", value: totalSources, href: "/admin/sources", icon: "globe", tone: "indigo" },
    { label: "Temas", value: totalTopics, href: "/admin/topics", icon: "tag", tone: "blue" },
  ];

  const shortcuts = [
    { label: "Revisar cola", hint: `${pendingRaw} pendientes`, href: "/admin/queue", icon: "layers" as IconName },
    { label: "Ver publicadas", hint: `${postsPublished} en vivo`, href: "/admin/posts?status=PUBLISHED", icon: "news" as IconName },
    { label: "Gestionar fuentes", hint: `${totalSources} registradas`, href: "/admin/sources", icon: "globe" as IconName },
  ];

  return (
    <div data-page="dashboard" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Panel de control"
        title="Dashboard"
        description="Resumen del compilador de noticias y accesos a las tareas mas frecuentes."
        action={{ href: "/admin/queue", label: "Ir a la cola" }}
      />

      <section
        aria-label="Indicadores del panel"
        className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:gap-4"
      >
        {cards.map((card) => (
          <Link
            key={card.label}
            href={card.href}
            className="surface-card surface-card--hover flex items-start justify-between gap-3 p-4 sm:p-5"
          >
            <div className="min-w-0">
              <div className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                {card.value}
              </div>
              <div className="mt-1 truncate text-xs text-ink-soft sm:text-sm">
                {card.label}
              </div>
            </div>
            <span
              className={`grid size-9 shrink-0 place-items-center rounded-control ${{
                blue: "bg-blue-50 text-accent",
                green: "bg-emerald-50 text-emerald-700",
                amber: "bg-amber-50 text-amber-700",
                red: "bg-red-50 text-live",
                indigo: "bg-indigo-50 text-indigo-700",
                neutral: "bg-muted text-ink-soft",
              }[card.tone]}`}
            >
              <Icon name={card.icon} className="size-4" />
            </span>
          </Link>
        ))}
      </section>

      <section aria-label="Accesos rápidos" className="surface-card p-4 sm:p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
          <span className="grid size-8 place-items-center rounded-control bg-blue-50 text-accent">
            <Icon name="grid" className="size-4" />
          </span>
          <h2 className="text-sm font-semibold text-ink">Accesos rápidos</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {shortcuts.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="surface-card surface-card--hover flex items-center gap-3 p-3"
            >
              <span className="grid size-9 shrink-0 place-items-center rounded-control bg-secondary/10 text-brand">
                <Icon name={item.icon} className="size-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink">{item.label}</span>
                <span className="block text-xs text-label">{item.hint}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2 lg:gap-6">
        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Últimos items en la cola</h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Contenido recién llegado desde las fuentes.
              </p>
            </div>
            <AdminBadge>{recentRaw.length}</AdminBadge>
          </div>
          <ul className="divide-y divide-line text-sm">
            {recentRaw.map((item) => (
              <li key={item.id} className="px-5 py-3 transition-colors hover:bg-muted/60">
                <Link
                  href={`/admin/queue/${item.id}`}
                  className="font-medium text-ink transition ease-ui hover:text-accent"
                >
                  {item.title ?? "(sin titulo)"}
                </Link>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs text-label">
                  <Icon name="globe" className="size-3" />
                  {item.source.name} · {formatDate(item.seenAt)}
                </div>
              </li>
            ))}
            {recentRaw.length === 0 ? (
              <li>
                <AdminEmptyState
                  title="Sin items en la cola"
                  message="Cuando llegue contenido de las fuentes aparecera aqui."
                />
              </li>
            ) : null}
          </ul>
        </section>

        <section className="surface-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Últimas noticias</h2>
              <p className="mt-0.5 text-xs text-ink-soft">
                Posts creados mas recientemente.
              </p>
            </div>
            <AdminBadge>{recentPosts.length}</AdminBadge>
          </div>
          <ul className="divide-y divide-line text-sm">
            {recentPosts.map((post) => (
              <li key={post.id} className="px-5 py-3 transition-colors hover:bg-muted/60">
                <Link
                  href={`/admin/posts?status=${post.status}`}
                  className="font-medium text-ink transition ease-ui hover:text-accent"
                >
                  {post.title}
                </Link>
                <div className="mt-0.5 text-xs text-label">
                  {post.source?.name ?? "sin fuente"} ·{" "}
                  {post.topics.map((t) => t.topic.name).join(", ") || "sin temas"} ·{" "}
                  {formatDate(post.createdAt)}
                </div>
              </li>
            ))}
            {recentPosts.length === 0 ? (
              <li>
                <AdminEmptyState
                  title="Todavia no hay noticias"
                  message="Aprueba un item de la cola para crear la primera."
                />
              </li>
            ) : null}
          </ul>
        </section>
      </div>
    </div>
  );
}
