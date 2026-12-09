import Link from "next/link";

export default function PublicNotFound() {
  return (
    <div className="py-12 text-center">
      <h1 className="text-4xl font-bold text-brand">404</h1>
      <p className="mt-2 text-sm text-ink-soft">
        La noticia o pagina que buscas no existe o ya no esta disponible.
      </p>
      <p className="mt-4">
        <Link
          href="/"
          className="border border-brand bg-brand px-4 py-2 text-sm font-medium text-canvas hover:bg-accent"
        >
          Volver al inicio
        </Link>
      </p>
    </div>
  );
}
