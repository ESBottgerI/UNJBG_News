import { getSectionTree } from "@/lib/sections/repository";
import { listActiveTopics } from "@/lib/topics/repository";
import { SiteHeader } from "@/components/public/SiteHeader";
import { SiteFooter } from "@/components/public/SiteFooter";

// El sitio publico se renderiza en cada request (noticias recien publicadas)
// y ademas evita que el build necesite la base de datos.
export const dynamic = "force-dynamic";

export default async function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sections, topics] = await Promise.all([
    getSectionTree(),
    listActiveTopics(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-surface text-ink">
      <SiteHeader sections={sections} topics={topics} />
      <main id="main" className="site-shell flex-1">
        {children}
      </main>
      <SiteFooter sections={sections} />
    </div>
  );
}
