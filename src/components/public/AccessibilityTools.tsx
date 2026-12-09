"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/Icon";

// Preferencias persistidas antes del primer paint (ver layout.tsx).
export const ACCESSIBILITY_STORAGE = {
  theme: "nca-theme",
  scale: "nca-text-scale",
  contrast: "nca-contrast",
  motion: "nca-motion",
} as const;

export const ACCESSIBILITY_INIT_SCRIPT = `(()=>{try{
  var d=document.documentElement,s=window.localStorage;
  var t=s.getItem('${ACCESSIBILITY_STORAGE.theme}');
  d.dataset.theme=t==='dark'||t==='light'?t:(window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  d.dataset.textScale=s.getItem('${ACCESSIBILITY_STORAGE.scale}')==='large'?'large':'normal';
  d.dataset.contrast=s.getItem('${ACCESSIBILITY_STORAGE.contrast}')==='high'?'high':'normal';
  d.dataset.motion=s.getItem('${ACCESSIBILITY_STORAGE.motion}')==='reduced'?'reduced':'full';
}catch(e){}})();`;

type Prefs = {
  theme: "light" | "dark";
  scale: "normal" | "large";
  contrast: "normal" | "high";
  motion: "full" | "reduced";
};

const DEFAULT_PREFS: Prefs = {
  theme: "light",
  scale: "normal",
  contrast: "normal",
  motion: "full",
};

function readPrefs(): Prefs {
  const data = document.documentElement.dataset;
  return {
    theme: data.theme === "dark" ? "dark" : "light",
    scale: data.textScale === "large" ? "large" : "normal",
    contrast: data.contrast === "high" ? "high" : "normal",
    motion: data.motion === "reduced" ? "reduced" : "full",
  };
}

function OptionButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-9 flex-1 rounded-control border px-2.5 py-1 text-xs font-semibold transition-colors duration-200 ${
        active
          ? "border-brand bg-brand text-canvas"
          : "border-line bg-surface text-ink hover:bg-muted"
      }`}
    >
      {children}
    </button>
  );
}

// Panel unico de accesibilidad: tema claro/oscuro, tamano de texto,
// contraste y movimiento. Todo se guarda en localStorage y se aplica al <html>.
export function AccessibilityTools() {
  const [open, setOpen] = useState(false);
  // El script de layout ya aplico las preferencias antes del primer paint:
  // leerlas aqui evita un efecto que parpadee o contradiga el SSR.
  const [prefs, setPrefs] = useState<Prefs>(() =>
    typeof document === "undefined" ? DEFAULT_PREFS : readPrefs()
  );
  const [status, setStatus] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOutside = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        containerRef.current?.querySelector("button")?.focus();
      }
    };
    document.addEventListener("pointerdown", onOutside);
    document.addEventListener("keydown", onEscape);
    return () => {
      document.removeEventListener("pointerdown", onOutside);
      document.removeEventListener("keydown", onEscape);
    };
  }, [open]);

  const update = <K extends keyof Prefs>(key: K, value: Prefs[K], message: string) => {
    const datasetKey =
      key === "scale" ? "textScale" : key === "motion" ? "motion" : key;
    document.documentElement.dataset[datasetKey] = value;
    try {
      window.localStorage.setItem(ACCESSIBILITY_STORAGE[key], value);
    } catch {
      // Modo privado: la preferencia dura solo la sesion.
    }
    setPrefs((current) => ({ ...current, [key]: value }));
    setStatus(message);
  };

  return (
    <div className="relative" ref={containerRef} data-nav-interactive>
      <button
        type="button"
        aria-expanded={open}
        aria-controls="panel-accesibilidad"
        aria-label="Opciones de accesibilidad"
        onClick={() => setOpen((current) => !current)}
        suppressHydrationWarning
        className="inline-flex min-h-10 items-center gap-1.5 rounded-control border border-line bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors duration-200 hover:bg-muted"
      >
        <Icon name="accessibility" className="h-4 w-4 text-brand" />
        <span className="hidden sm:inline">Accesibilidad</span>
      </button>

      {open ? (
        <div
          id="panel-accesibilidad"
          className="surface-card absolute right-0 top-full z-50 mt-2 w-[min(20rem,calc(100vw-2rem))] p-3"
        >
          <h2 className="mb-2 text-xs font-bold uppercase tracking-[0.14em] text-brand">
            Accesibilidad
          </h2>

          <div className="mb-3">
            <p className="mb-1.5 text-[11px] font-semibold text-ink-soft" id="a11y-tema">
              Tema
            </p>
            <div role="group" aria-labelledby="a11y-tema" className="flex gap-2">
              <OptionButton
                active={prefs.theme === "light"}
                onClick={() => update("theme", "light", "Modo claro activado")}
              >
                <Icon name="sun" className="mr-1 inline h-3.5 w-3.5" />
                Claro
              </OptionButton>
              <OptionButton
                active={prefs.theme === "dark"}
                onClick={() => update("theme", "dark", "Modo oscuro activado")}
              >
                <Icon name="moon" className="mr-1 inline h-3.5 w-3.5" />
                Oscuro
              </OptionButton>
            </div>
          </div>

          <div className="mb-3">
            <p className="mb-1.5 text-[11px] font-semibold text-ink-soft" id="a11y-texto">
              Tamaño de texto
            </p>
            <div role="group" aria-labelledby="a11y-texto" className="flex gap-2">
              <OptionButton
                active={prefs.scale === "normal"}
                onClick={() => update("scale", "normal", "Texto normal")}
              >
                Normal
              </OptionButton>
              <OptionButton
                active={prefs.scale === "large"}
                onClick={() => update("scale", "large", "Texto grande activado")}
              >
                <span className="text-base leading-none">{"A+"}</span>
              </OptionButton>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <OptionButton
              active={prefs.contrast === "high"}
              onClick={() =>
                update(
                  "contrast",
                  prefs.contrast === "high" ? "normal" : "high",
                  prefs.contrast === "high" ? "Contraste normal" : "Alto contraste activado"
                )
              }
            >
              Alto contraste
            </OptionButton>
            <OptionButton
              active={prefs.motion === "reduced"}
              onClick={() =>
                update(
                  "motion",
                  prefs.motion === "reduced" ? "full" : "reduced",
                  prefs.motion === "reduced" ? "Animaciones activadas" : "Animaciones reducidas"
                )
              }
            >
              Reducir animaciones
            </OptionButton>
          </div>

          <p className="sr-only" aria-live="polite">
            {status}
          </p>
        </div>
      ) : null}
    </div>
  );
}
