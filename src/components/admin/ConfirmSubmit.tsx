"use client";

// Boton de envio con confirmacion nativa. Se usa en formularios de borrado
// donde no queremos un dialogo custom (el resto del panel usa <form action>).
export function ConfirmSubmit({
  message,
  className,
  children,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(event) => {
        if (!window.confirm(message)) {
          event.preventDefault();
        }
      }}
    >
      {children}
    </button>
  );
}
