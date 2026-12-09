// Slot de publicidad del sitio publico.
//
// Por ahora renderiza un placeholder (Fase 6). Cuando se active AdSense, este
// componente es el unico lugar donde hay que inyectar el script de Google y
// reemplazar el contenido del placeholder por <ins class="adsbygoogle">.
//
// Variantes (solo los formatos IAB aprobados para el sitio; no hay banner
// horizontal ni leaderboard por decision del proyecto):
//   - "box":  300x250 (columna derecha)
//   - "tall": 160x600 (columna izquierda)
//
// Fase 11: los anuncios quedan ocultos en movil y usan una superficie discreta
// para no competir con el contenido editorial.

export type AdVariant = "box" | "tall";

const SIZES: Record<AdVariant, string> = {
  box: "h-[250px] w-full max-w-[300px]",
  tall: "h-[600px] w-full max-w-[160px]",
};

const LABELS: Record<AdVariant, string> = {
  box: "300 x 250",
  tall: "160 x 600",
};

export function AdSlot({
  variant = "box",
  className = "",
}: {
  variant?: AdVariant;
  className?: string;
}) {
  return (
    <div
      data-ad-slot={variant}
      aria-hidden="true"
      className={`mx-auto hidden flex-col items-center justify-center rounded-card border border-dashed border-line bg-muted text-center shadow-card md:flex ${SIZES[variant]} ${className}`}
    >
      <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-label">
        Publicidad
      </span>
      <span className="mt-1 text-[10px] text-label">{LABELS[variant]}</span>
    </div>
  );
}
