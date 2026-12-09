"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

export type GalleryImage = { src: string; alt: string };

// Galeria ligera para noticias con varias imagenes (tipicas de Facebook).
// Se inicializa en servidor y solo el lightbox necesita estado en el cliente.
export function PostGallery({
  images,
  title,
}: {
  images: GalleryImage[];
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;

    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
      if (event.key === "ArrowLeft") {
        setIndex((current) => (current - 1 + images.length) % images.length);
      }
      if (event.key === "ArrowRight") {
        setIndex((current) => (current + 1) % images.length);
      }
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      triggerRef.current?.focus();
    };
  }, [open, images.length]);

  if (images.length === 0) return null;

  const openAt = (position: number) => {
    triggerRef.current = document.activeElement as HTMLElement | null;
    setIndex(position);
    setOpen(true);
  };

  const step = (delta: number) => {
    setIndex((current) => (current + delta + images.length) % images.length);
  };

  return (
    <>
      <div
        className={`mt-7 grid gap-3 ${images.length === 1 ? "sm:grid-cols-1" : "sm:grid-cols-2"}`}
        aria-label={`Imágenes de ${title}`}
      >
        {images.map((image, position) => (
          <button
            key={`${image.src}-${position}`}
            type="button"
            onClick={() => openAt(position)}
            aria-label={`Ampliar imagen ${position + 1} de ${images.length}`}
            className={`group relative overflow-hidden rounded-card border border-line bg-muted shadow-card transition-colors hover:border-secondary ${
              images.length === 1 ? "aspect-[16/9]" : "aspect-[16/10]"
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={image.src}
              alt={image.alt}
              loading={position === 0 ? "eager" : "lazy"}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
          </button>
        ))}
      </div>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Galería de imágenes: ${title}`}
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-[rgb(4_9_20_/_0.92)] p-4"
        >
          <div className="flex max-h-full max-w-5xl flex-col items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={images[index].src}
              alt={images[index].alt}
              className="max-h-[78vh] max-w-full rounded-card object-contain shadow-lift"
            />
            <p className="text-xs font-medium text-white/70">
              {index + 1} de {images.length}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {images.length > 1 ? (
                <button
                  type="button"
                  onClick={() => step(-1)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-control border border-white/25 bg-white/10 px-3 text-sm font-medium text-white transition-colors hover:bg-white/20"
                >
                  <Icon name="arrow-right" className="size-4 rotate-180" />
                  Anterior
                </button>
              ) : null}
              <button
                ref={closeRef}
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-control bg-white px-3 text-sm font-semibold text-ink transition-colors hover:bg-muted"
              >
                <Icon name="close" className="size-4" />
                Cerrar
              </button>
              {images.length > 1 ? (
                <button
                  type="button"
                  onClick={() => step(1)}
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-control border border-white/25 bg-white/10 px-3 text-sm font-medium text-white transition-colors hover:bg-white/20"
                >
                  Siguiente
                  <Icon name="arrow-right" className="size-4" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
