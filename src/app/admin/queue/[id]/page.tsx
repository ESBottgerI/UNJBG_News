import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { approveRawItem, discardRawItem } from "@/app/actions/admin";
import { classifySection } from "@/lib/pipeline/classify";
import { classifyTopics } from "@/lib/topics/classify";
import { listActiveTopics } from "@/lib/topics/repository";
import { getSectionOptions } from "@/lib/sections/repository";
import { Icon } from "@/components/ui/Icon";
import { AdminPageHeader } from "@/components/admin/AdminPageHeader";
import { AdminBadge } from "@/components/admin/AdminBadge";

type PayloadShape = {
  title?: unknown;
  body?: unknown;
  images?: unknown;
};

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export default async function AdminRawItemPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireUser();
  const { id } = await params;

  const item = await prisma.rawItem.findUnique({
    where: { id },
    include: { source: true, post: true },
  });
  if (!item) notFound();

  const payload = (item.payload ?? {}) as PayloadShape;
  const bodyText = asString(payload.body);
  const imageList = Array.isArray(payload.images)
    ? payload.images.filter((i): i is string => typeof i === "string")
    : [];
  const title = item.title ?? asString(payload.title);
  const [sectionOptions, suggestion, topicSuggestions, topics] = await Promise.all([
    getSectionOptions(),
    classifySection({ title, body: bodyText, source: item.source }),
    classifyTopics({ title, body: bodyText }),
    listActiveTopics(),
  ]);
  const topicNames = new Map(topics.map((topic) => [topic.id, topic.name]));

  return (
    <div data-page="queue" className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <Link
          href="/admin/queue"
          className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition ease-ui hover:text-accent"
        >
          <Icon name="arrow-right" className="size-4 rotate-180" />
          Volver a la cola
        </Link>
        <AdminPageHeader
          kicker="Revisión de contenido"
          title={item.title ?? "(sin titulo)"}
          description="Revisa el contenido original, ajusta titular/cuerpo y decide si se publica."
          action={{ href: "/admin/sources", label: "Ver fuentes" }}
        />
        <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
          <AdminBadge tone="neutral">
            {item.source.name} · {item.source.type}
          </AdminBadge>
          <AdminBadge tone="blue">Llegó: {formatDate(item.seenAt)}</AdminBadge>
          <AdminBadge tone={item.status === "NEW" ? "amber" : item.status === "PROCESSED" ? "green" : "neutral"}>
            {item.status}
          </AdminBadge>
        </div>
      </div>

      {item.status === "DISCARDED" ? (
        <div className="surface-card border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Este item fue <strong>descartado</strong> {formatDate(item.processedAt)}.
          No se puede aprobar; se puede re-ingresar desde la fuente si es necesario.
        </div>
      ) : null}

      {item.status === "PROCESSED" && !item.post ? (
        <div className="surface-card border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Este item ya fue <strong>procesado</strong> y no tiene una noticia
          asociada. La maquina de estados lo considera un estado final.
        </div>
      ) : null}

      {item.post ? (
        <div className="surface-card border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          Ya convertido en noticia.
        </div>
      ) : null}

      {item.status === "NEW" && !item.post ? (
        <div className="grid gap-5 xl:grid-cols-5">
          <section className="surface-card p-5 xl:col-span-3">
            <div className="mb-4 flex items-center gap-2 border-b border-line pb-4">
              <span className="grid size-8 place-items-center rounded-control bg-blue-50 text-accent">
                <Icon name="news" className="size-4" />
              </span>
              <h2 className="text-sm font-semibold text-ink">
                Aprobar como noticia
              </h2>
            </div>

            {item.source.autopublish ? (
              <p className="mb-4 rounded-control border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-accent">
                Fuente con autopublish: al aprobar, se publica directo.
              </p>
            ) : (
              <p className="mb-4 rounded-control border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                Fuente sin autopublish: al aprobar, queda en borradores.
              </p>
            )}

            <form action={approveRawItem} className="flex flex-col gap-4">
              <input type="hidden" name="rawItemId" value={item.id} />

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-soft sm:col-span-2">
                  Titular
                  <input
                    name="title"
                    required
                    defaultValue={item.title ?? asString(payload.title)}
                    className="control px-3 py-2 text-sm font-normal text-ink"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-soft sm:col-span-2">
                  Cuerpo (texto o HTML)
                  <textarea
                    name="body"
                    rows={7}
                    defaultValue={bodyText}
                    className="control px-3 py-2 font-mono text-xs font-normal leading-relaxed text-ink"
                  />
                </label>

                <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-soft sm:col-span-2">
                  Imagen (URL)
                  <input
                    name="imageUrl"
                    defaultValue={imageList[0] ?? ""}
                    className="control px-3 py-2 text-sm font-normal text-ink"
                  />
                </label>

                <div className="rounded-control border border-line bg-muted/50 p-3">
                  <p className="text-sm font-medium text-ink-soft">Temas sugeridos</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {topicSuggestions.length > 0 ? (
                      topicSuggestions.map((assignment) => (
                        <AdminBadge key={assignment.topicId} tone="blue">
                          {topicNames.get(assignment.topicId) ?? assignment.topicId}
                        </AdminBadge>
                      ))
                    ) : (
                      <span className="text-xs text-label">
                        Sin temas detectados; se asignan por regla al aprobar.
                      </span>
                    )}
                  </div>
                </div>

                <label className="flex flex-col gap-1.5 text-sm font-medium text-ink-soft">
                  Seccion
                  {suggestion ? (
                    <span className="text-xs font-normal text-label">
                      Sugerencia: {suggestion.method} · confianza{" "}
                      {suggestion.confidence.toFixed(2)}
                      {suggestion.conflict ? " · conflicto con la fuente" : ""}
                    </span>
                  ) : null}
                  <select
                    name="sectionId"
                    defaultValue={suggestion?.sectionId ?? ""}
                    className="control px-3 py-2 text-sm font-normal text-ink"
                  >
                    <option value="">Sin seccion</option>
                    {sectionOptions.map((option) => (
                      <option key={option.id} value={option.id}>
                        {option.label} ({option.kind})
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-1 flex justify-end border-t border-line pt-4">
                <button
                  type="submit"
                  className="control-button inline-flex items-center gap-2 px-5 py-2.5 text-sm"
                >
                  <Icon name="arrow-right" className="size-4" />
                  Aprobar
                </button>
              </div>
            </form>
          </section>

          <section className="flex flex-col gap-5 xl:col-span-2">
            <div className="surface-card p-5">
              <h2 className="mb-4 text-sm font-semibold text-ink">Acciones</h2>
              <form action={discardRawItem}>
                <input type="hidden" name="rawItemId" value={item.id} />
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-control bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition ease-ui hover:bg-red-500"
                >
                  Descartar
                </button>
              </form>
              <p className="mt-3 text-xs text-label">
                El item pasa a estado final y no podra aprobarse.
              </p>
            </div>

            {imageList.length > 0 ? (
              <div className="surface-card p-5">
                <h2 className="mb-3 text-sm font-semibold text-ink">
                  Imagenes crudas
                </h2>
                <ul className="flex flex-col gap-2">
                  {imageList.map((img) => (
                    <li key={img}>
                      <a
                        href={img}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex max-w-full items-start gap-1.5 break-all text-xs text-accent hover:underline"
                      >
                        <Icon name="external" className="mt-0.5 size-3.5 shrink-0" />
                        {img}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

      <section className="surface-card p-5">
        <h2 className="mb-3 text-sm font-semibold text-ink">Payload original</h2>
        <pre className="max-h-96 overflow-auto rounded-control border border-line bg-muted p-3 text-xs text-ink-soft">
          {JSON.stringify(item.payload, null, 2)}
        </pre>
        <div className="mt-3 text-xs text-label">
          externalId: {item.externalId} · contentHash: {item.contentHash}
        </div>
      </section>
    </div>
  );
}
