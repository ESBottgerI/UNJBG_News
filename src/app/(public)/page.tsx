import { listPublished } from "@/lib/posts";
import { getSectionTree } from "@/lib/sections/repository";
import { EditorialHero } from "@/components/public/EditorialHero";
import { ExploreStrip } from "@/components/public/ExploreStrip";
import { PostCard } from "@/components/public/PostCard";
import { EmptyState } from "@/components/public/EmptyState";
import { SectionHeading } from "@/components/ui/SectionHeading";

export default async function HomePage() {
  const [list, sections] = await Promise.all([
    listPublished({ pageSize: 12 }),
    getSectionTree(),
  ]);

  const [lead, ...rest] = list.posts;
  // El lateral del hero tenia solo 4 noticias y parecia vacio: se amplia a 6.
  const heroSidebar = rest.slice(0, 6);
  const latest = rest.slice(6, 12);
  const university = list.posts
    .filter((post) =>
      ["GENERAL", "FACULTAD", "ESCUELA"].includes(post.section?.kind ?? ""),
    )
    .slice(0, 3);

  return (
    <div>
      {lead ? (
        <EditorialHero lead={lead} secondary={heroSidebar} />
      ) : (
        <EmptyState
          title="Aún no hay noticias publicadas"
          message="Las noticias aparecerán aquí cuando las fuentes se procesen y el editor las apruebe."
        />
      )}

      <section id="ultimas" aria-label="Últimas noticias" className="mb-12">
        <div>
          <SectionHeading
            kicker="Actualidad"
            title="Últimas noticias"
            description="Lo más reciente publicado en el centro de noticias."
            href="/noticias"
            linkLabel="Ver todas las noticias"
          />
        </div>
        {latest.length === 0 ? (
          <EmptyState
            title="No hay más noticias en esta página"
            message="Prueba el buscador o explora las secciones para encontrar otras noticias."
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {latest.map((post) => (
              <PostCard key={post.id} post={post} variant="card" />
            ))}
          </div>
        )}
      </section>

      <ExploreStrip sections={sections} />

      {university.length > 0 ? (
        <section className="mb-12">
          <SectionHeading
            kicker="UNJBG"
            title="Actualidad universitaria"
            description="Noticias de la Universidad Nacional Jorge Basadre Grohmann y sus unidades académicas."
            href="/general"
            linkLabel="Ver General"
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {university.map((post) => (
              <PostCard key={post.id} post={post} variant="card" />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
