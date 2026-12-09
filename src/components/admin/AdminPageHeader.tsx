import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

export function AdminPageHeader({
  kicker,
  title,
  description,
  action,
}: {
  kicker: string;
  title: string;
  description: string;
  action?: { href: string; label: string };
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand">
          {kicker}
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {title}
        </h1>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-soft">
          {description}
        </p>
      </div>
      {action ? (
        <Link
          href={action.href}
          className="inline-flex min-h-10 items-center gap-2 rounded-control border border-line bg-surface px-3.5 py-2 text-sm font-medium text-ink-soft shadow-card transition ease-ui hover:border-brand/30 hover:text-brand"
        >
          {action.label}
          <Icon name="arrow-right" className="size-4" />
        </Link>
      ) : null}
    </header>
  );
}
