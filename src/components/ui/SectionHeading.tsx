import Link from "next/link";
import { Icon } from "@/components/ui/Icon";

// Titulo de bloque con kicker opcional y enlace "ver todo" cuando aplica.
export function SectionHeading({
  kicker,
  title,
  description,
  href,
  linkLabel = "Ver todo",
}: {
  kicker?: string;
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        {kicker ? (
          <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.18em] text-accent">
            {kicker}
          </p>
        ) : null}
        <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
          {title}
        </h2>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-ink-soft">{description}</p>
        ) : null}
      </div>
      {href ? (
        <Link
          href={href}
          className="group inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:text-accent"
        >
          {linkLabel}
          <Icon
            name="arrow-right"
            className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5"
          />
        </Link>
      ) : null}
    </div>
  );
}
