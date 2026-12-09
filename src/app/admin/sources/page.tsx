import type { SourceType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth/session";
import {
  createSource,
  deleteSource,
  pollSource,
  updateSource,
} from "@/app/actions/admin";
import { getSectionOptions } from "@/lib/sections/repository";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge, type AdminBadgeTone } from "@/components/admin/AdminBadge";
import { AdminEmptyState } from "@/components/admin/AdminEmptyState";

function SectionSelect({
  name,
  options,
  value,
}: {
  name: string;
  options: Awaited<ReturnType<typeof getSectionOptions>>;
  value?: string | null;
}) {
  return (
    <select
      name={name}
      defaultValue={value ?? ""}
      className="control px-3 py-2 text-sm"
    >
      <option value="">Sin seccion por defecto</option>
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label} ({option.kind})
        </option>
      ))}
    </select>
  );
}

const SOURCE_TYPES: SourceType[] = ["WEB", "FACEBOOK", "WHATSAPP", "RSS"];

const STATUS_TONES: Record<string, AdminBadgeTone> = {
  ACTIVE: "green",
  PAUSED: "amber",
  DISABLED: "neutral",
};

export default async function AdminSourcesPage() {
  await requireAdmin();

  const [sources, sectionOptions] = await Promise.all([
    prisma.source.findMany({
      orderBy: { name: "asc" },
      include: { _count: { select: { rawItems: true, posts: true } } },
    }),
    getSectionOptions(),
  ]);

  return (
    <div data-page="sources" className="flex flex-col gap-6">
      <AdminPageHeader
        kicker="Ingesta"
        title="Fuentes"
        description="Registro de fuentes del compilador (tipos y flags)."
        action={{ href: "/admin/queue", label: "Ver cola" }}
      />

      <section className="surface-card p-5">
        <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
          <span className="grid size-8 place-items-center rounded-control bg-blue-50 text-accent">
            <Icon name="globe" className="size-4" />
          </span>
          <h2 className="text-sm font-semibold text-ink">Nueva fuente</h2>
        </div>
        <form action={createSource} className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Nombre
            <input
              name="name"
              required
              placeholder="DigitalTacna"
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Tipo
            <select name="type" className="control px-3 py-2 text-sm">
              {SOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft md:col-span-2">
            URL
            <input
              name="url"
              placeholder="https://..."
              className="control px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
            Intervalo (min) — WEB/RSS
            <input
              name="pollIntervalMinutes"
              type="number"
              className="control w-28 px-3 py-2 text-sm"
            />
          </label>
          <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft md:col-span-2">
            Seccion por defecto
            <SectionSelect name="defaultSectionId" options={sectionOptions} />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-ink-soft">
            <input name="autopublish" type="checkbox" className="size-4 accent-brand" />
            autopublish
          </label>
          <div className="flex items-end">
            <button
              type="submit"
              className="control-button inline-flex items-center gap-2 px-4 py-2 text-sm"
            >
              Crear
            </button>
          </div>
        </form>
      </section>

      {sources.length === 0 ? (
        <section className="surface-card">
          <AdminEmptyState
            title="No hay fuentes registradas"
            message="Crea la primera con el formulario superior."
          />
        </section>
      ) : (
        <section className="grid gap-4 lg:grid-cols-2">
          {sources.map((source) => (
            <article
              key={source.id}
              className="surface-card surface-card--hover flex flex-col p-5"
            >
              <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-4">
                <h2 className="truncate text-sm font-semibold text-ink">
                  {source.name}
                </h2>
                <AdminBadge tone={source.type === "WHATSAPP" ? "green" : "blue"}>
                  {source.type}
                </AdminBadge>
              </div>

              <form action={updateSource} className="flex flex-col gap-3">
                <input type="hidden" name="sourceId" value={source.id} />

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
                    Nombre
                    <input
                      name="name"
                      defaultValue={source.name}
                      className="control px-3 py-2 text-sm"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
                    URL
                    <input
                      name="url"
                      defaultValue={source.url ?? ""}
                      className="control px-3 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                  <label className="flex items-center gap-2 text-sm text-ink-soft">
                    <input
                      name="autopublish"
                      type="checkbox"
                      defaultChecked={source.autopublish}
                      className="size-4 accent-brand"
                    />
                    autopublish
                  </label>
                  <label className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
                    Estado
                    <select
                      name="status"
                      defaultValue={source.status}
                      className="control px-2.5 py-1.5 text-sm"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="PAUSED">PAUSED</option>
                      <option value="DISABLED">DISABLED</option>
                    </select>
                    <AdminBadge tone={STATUS_TONES[source.status] ?? "neutral"}>
                      {source.status}
                    </AdminBadge>
                  </label>
                  {/* WhatsApp es push: no tiene intervalo de consulta. */}
                  {source.type !== "WHATSAPP" && (
                    <label className="flex items-center gap-2 text-sm text-ink-soft">
                      Intervalo (min)
                      <input
                        name="pollIntervalMinutes"
                        type="number"
                        defaultValue={source.pollIntervalMinutes ?? ""}
                        className="control w-20 px-2.5 py-1.5 text-sm"
                      />
                    </label>
                  )}
                </div>

                {source.type === "WHATSAPP" && <WhatsAppHint source={source} />}

                <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
                  Seccion por defecto
                  <SectionSelect
                    name="defaultSectionId"
                    options={sectionOptions}
                    value={source.defaultSectionId}
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-xs font-medium text-ink-soft">
                  config (JSON opcional)
                  <textarea
                    name="config"
                    rows={3}
                    defaultValue={
                      source.config ? JSON.stringify(source.config, null, 2) : ""
                    }
                    className="control px-3 py-2 font-mono text-xs leading-relaxed"
                  />
                </label>

                <div className="flex border-t border-line pt-3">
                  <button
                    type="submit"
                    className="control-button px-4 py-2 text-sm"
                  >
                    Guardar
                  </button>
                </div>
              </form>

              <div className="mt-3 flex flex-wrap gap-2 border-t border-line pt-3">
                <form action={deleteSource}>
                  <input type="hidden" name="sourceId" value={source.id} />
                  <button
                    type="submit"
                    className="rounded-control bg-red-600 px-3 py-1.5 text-sm font-semibold text-white transition ease-ui hover:bg-red-500"
                  >
                    Eliminar
                  </button>
                </form>
                {/* WhatsApp lo consume el worker, no se puede "probar" desde aca. */}
                {source.type !== "WHATSAPP" && (
                  <form action={pollSource}>
                    <input type="hidden" name="sourceId" value={source.id} />
                    <button
                      type="submit"
                      className="rounded-control border border-line bg-surface px-3 py-1.5 text-sm font-semibold text-ink-soft transition ease-ui hover:border-brand/30 hover:text-brand"
                    >
                      Probar ahora
                    </button>
                  </form>
                )}
              </div>

              <div className="mt-3 text-xs text-label">
                {source._count.rawItems} items crudos · {source._count.posts}{" "}
                noticias
                {source.lastRunAt && (
                  <span className="block">
                    Ultima corrida:{" "}
                    {new Date(source.lastRunAt).toLocaleString("es-PE")}
                    {source.lastDurationMs != null &&
                      ` (${source.lastDurationMs} ms)`}
                  </span>
                )}
                {source.lastSuccessAt && (
                  <span className="block">
                    Ultimo exito:{" "}
                    {new Date(source.lastSuccessAt).toLocaleString("es-PE")}
                  </span>
                )}
                {source.consecutiveFailures > 0 && (
                  <span className="mt-1 block rounded-control bg-amber-50 px-2 py-1 text-amber-700">
                    {source.consecutiveFailures} fallo(s) seguido(s)
                  </span>
                )}
                {source.lastError && (
                  <span className="mt-1 block rounded-control bg-red-50 px-2 py-1 text-red-700">
                    Error: {source.lastError}
                  </span>
                )}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

// Aviso para fuentes de WhatsApp: recuerda que hay que emparejar el bot y pegar
// el jid del chat en config.chatId, porque WhatsApp no tiene URL ni intervalo.
function WhatsAppHint({ source }: { source: { config: unknown } }) {
  const config = (source.config ?? {}) as Record<string, unknown>;
  const chatId = typeof config.chatId === "string" ? config.chatId : "";

  return (
    <p className="rounded-control border border-line bg-muted px-3 py-2 text-xs text-ink-soft">
      {chatId ? (
        <>
          Chat:{" "}
          <code className="rounded bg-surface px-1 py-0.5 font-mono text-ink">
            {chatId}
          </code>
        </>
      ) : (
        <>
          Sin chatId: corre{" "}
          <code className="rounded bg-surface px-1 py-0.5 font-mono text-ink">
            npm run whatsapp:chats
          </code>{" "}
          y pega el jid en config. El worker (
          <code className="rounded bg-surface px-1 py-0.5 font-mono text-ink">
            npm run whatsapp:start
          </code>
          ) solo lo consume si la fuente esta ACTIVE.
        </>
      )}
    </p>
  );
}
