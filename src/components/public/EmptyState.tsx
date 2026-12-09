import { Icon } from "@/components/ui/Icon";

// Estado vacio editorial: superficie suave, mensaje claro y buen contraste.
export function EmptyState({
  title,
  message,
}: {
  title: string;
  message?: string;
}) {
  return (
    <div
      role="status"
      className="rounded-card border border-dashed border-line bg-surface px-6 py-12 text-center shadow-card"
    >
      <span className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-full bg-muted text-brand">
        <Icon name="news" className="h-5 w-5" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {message ? <p className="mt-2 text-sm text-ink-soft">{message}</p> : null}
    </div>
  );
}
