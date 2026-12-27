/**
 * Los íconos del hub, hechos con la misma herramienta que la letra: una pieza
 * maciza y agujeros de punta redonda. Nada de trazos finos.
 */
const box = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "currentColor", fillRule: "evenodd" as const, "aria-hidden": true, className: "shrink-0" };

/** Una ventana con su ficha en la esquina. */
export function IconGames() {
  return (
    <svg {...box}>
      <path d="M5 3h14a3 3 0 0 1 3 3v6.2a6.6 6.6 0 0 0-8.8 8.8H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z" />
      <circle cx="19" cy="18.2" r="4" />
    </svg>
  );
}

/** Un pedazo de cinta, con sus jugadas. */
export function IconDaily() {
  return (
    <svg {...box}>
      <path d="M4 2h16v20H4V2Zm4.2 2.6a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8Zm7.6 5.5a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8ZM8.2 15.6a1.9 1.9 0 1 0 0 3.8 1.9 1.9 0 0 0 0-3.8Z" />
    </svg>
  );
}

export function IconRanking() {
  return (
    <svg {...box}>
      <path d="M9 3h6v18H9V3ZM2 10h5.6v11H2V10Zm14.4 4H22v7h-5.6v-7Z" />
    </svg>
  );
}

/** Dos cartuchos parados y uno que se asoma. */
export function IconLibrary() {
  return (
    <svg {...box}>
      <path d="M2 4h6v17H2V4Zm3 2.6A1.2 1.2 0 0 0 3.8 7.8v2.4a1.2 1.2 0 0 0 2.4 0V7.8A1.2 1.2 0 0 0 5 6.6ZM9.4 4h6v17h-6V4Zm3 2.6a1.2 1.2 0 0 0-1.2 1.2v2.4a1.2 1.2 0 0 0 2.4 0V7.8a1.2 1.2 0 0 0-1.2-1.2Z" />
      <path d="m16.7 5.1 4.3-1 2.8 15.8-5.2 1.1-2-11Z" />
    </svg>
  );
}

/** Una pieza con el agujero en forma de más. */
export function IconCreate() {
  return (
    <svg {...box}>
      <path d="M12 1.5a10.5 10.5 0 1 1 0 21 10.5 10.5 0 0 1 0-21Zm0 4.3a1.7 1.7 0 0 0-1.7 1.7v2.8H7.5a1.7 1.7 0 0 0 0 3.4h2.8v2.8a1.7 1.7 0 0 0 3.4 0v-2.8h2.8a1.7 1.7 0 0 0 0-3.4h-2.8V7.5A1.7 1.7 0 0 0 12 5.8Z" />
    </svg>
  );
}

export function IconSearch({ size = 22, className = "shrink-0" }: { size?: number; className?: string }) {
  return (
    <svg {...box} width={size} height={size} className={className}>
      <path d="M10 1.5a8.5 8.5 0 0 1 6.9 13.45l5.1 5.1a1.9 1.9 0 0 1-2.7 2.7l-5.15-5.1A8.5 8.5 0 1 1 10 1.5Zm0 4a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9Z" />
    </svg>
  );
}

export function IconBack() {
  return (
    <svg {...box}>
      <path d="M15.7 3.3a2 2 0 0 1 0 2.8L9.8 12l5.9 5.9a2 2 0 0 1-2.8 2.8l-7.3-7.3a2 2 0 0 1 0-2.8l7.3-7.3a2 2 0 0 1 2.8 0Z" />
    </svg>
  );
}

/** El triángulo de jugar, con las puntas de la mecha. Va corrido para que se vea centrado en un círculo. */
export function IconPlay({ size = 20 }: { size?: number }) {
  return (
    <svg {...box} width={size} height={size}>
      <path d="M7 4.7c0-1.5 1.6-2.4 2.9-1.7l11 6.5c1.3.8 1.3 2.6 0 3.4l-11 6.5c-1.3.7-2.9-.2-2.9-1.7V4.7Z" transform="translate(-.5 .8)" />
    </svg>
  );
}
