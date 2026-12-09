import { Icon } from "@/components/ui/Icon";

export function AdminEmptyState({
  title,
  message,
}: {
  title: string;
  message?: string;
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span className="grid size-10 place-items-center rounded-full bg-muted text-label">
        <Icon name="layers" className="size-5" />
      </span>
      <p className="text-sm font-semibold text-ink">{title}</p>
      {message ? <p className="max-w-sm text-xs text-ink-soft">{message}</p> : null}
    </div>
  );
}
