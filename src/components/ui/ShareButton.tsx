"use client";

import { useState } from "react";
import { Icon } from "@/components/ui/Icon";

// Unica isla cliente del articulo: compartir con Web Share o copiar el enlace.
export function ShareButton({ title }: { title: string }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // El usuario cancelo el dialogo o el navegador bloqueo el portapapeles.
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className="inline-flex items-center gap-1.5 rounded-control border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-brand transition-colors duration-200 hover:border-accent hover:text-accent"
      aria-label={copied ? "Enlace copiado" : "Compartir noticia"}
    >
      <Icon name={copied ? "link" : "share"} className="h-3.5 w-3.5" />
      {copied ? "Enlace copiado" : "Compartir"}
    </button>
  );
}
