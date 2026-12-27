"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Imagen que, si no carga, deja su lugar a `fallback` en vez del ícono de
 * imagen rota. Importa sobre todo para el arte que se sirve desde el sitio de
 * cada juego, que puede caerse.
 */
export function FallbackImage({
  src,
  srcSet,
  sizes,
  alt,
  priority,
  fallback = null,
  className,
}: {
  src: string;
  srcSet?: string;
  sizes?: string;
  alt: string;
  priority?: boolean;
  fallback?: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);

  // Si falló antes de hidratar, el evento `error` ya pasó: se revisa a mano.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, [src]);

  if (failed) return fallback;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- ya dimensionadas y servidas como estáticos
    <img
      ref={ref}
      src={src}
      srcSet={srcSet}
      sizes={sizes}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      decoding="async"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
