"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Imagen que desaparece si no carga, para que se vea lo que tiene debajo (la
 * portada generada) en vez del ícono de imagen rota. Importa sobre todo para
 * el arte que se sirve desde el sitio de cada juego, que puede caerse.
 */
export function FallbackImage({
  src,
  alt,
  priority,
  className,
}: {
  src: string;
  alt: string;
  priority?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  // Si falló antes de hidratar, el evento `error` ya pasó: se revisa a mano.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (failed) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- capturas ya dimensionadas, servidas como estáticos
    <img
      ref={ref}
      src={src}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
