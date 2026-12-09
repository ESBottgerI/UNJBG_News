import Link from "next/link";

export type FilterPill = {
  href: string;
  label: string;
  active?: boolean;
  count?: number;
};

export function FilterPills({
  items,
  label,
}: {
  items: FilterPill[];
  label: string;
}) {
  return (
    <nav aria-label={label} className="flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={item.active ? "page" : undefined}
          className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium transition ease-ui ${
            item.active
              ? "bg-brand text-canvas shadow-card"
              : "border border-line bg-surface text-ink-soft hover:border-brand/30 hover:text-brand"
          }`}
        >
          {item.label}
          {typeof item.count === "number" ? (
            <span
              className={`rounded-full px-1.5 py-0.5 text-xs font-semibold ${
                item.active ? "bg-white/20 text-white" : "bg-muted text-ink-soft"
              }`}
            >
              {item.count}
            </span>
          ) : null}
        </Link>
      ))}
    </nav>
  );
}
