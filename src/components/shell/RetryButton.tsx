"use client";

/** Recarga la página actual: es la forma de probar la red de nuevo. */
export function RetryButton() {
  return (
    <button
      type="button"
      onClick={() => window.location.reload()}
      className="rounded-lg bg-accent px-6 py-3 font-bold text-accent-ink hover:brightness-95"
    >
      Reintentar
    </button>
  );
}
