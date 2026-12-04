const widths = [128, 256, 384];
const srcSet = (ext: "avif" | "webp") => widths.map((w) => `/brand/emblem-${w}.${ext} ${w}w`).join(", ");

/**
 * Emblema 3D del hub (un control dentro de un anillo), renderizado una vez
 * desde el modelo y servido como imagen fija: AVIF o WebP según el navegador,
 * PNG si no soporta ninguno. No suma JS ni pide nada hasta que se acerca a la
 * pantalla.
 *
 * Es decorativo: va siempre al lado del nombre del hub, así que no lleva
 * texto alternativo. `sizes` tiene que coincidir con el ancho que le da
 * `className`.
 */
export function BrandEmblem({ className = "", sizes }: { className?: string; sizes: string }) {
  return (
    // El ancho va en <picture>: si fuera `display: contents`, los <source>
    // quedarían como hijos del flex y le sumarían huecos al lado.
    <picture className={`block shrink-0 ${className}`}>
      <source type="image/avif" srcSet={srcSet("avif")} sizes={sizes} />
      <source type="image/webp" srcSet={srcSet("webp")} sizes={sizes} />
      {/* <img> y no next/image: el estático ya viene dimensionado y en tres formatos, y así no suma JS. */}
      <img
        src="/brand/emblem-256.png"
        alt=""
        width={128}
        height={113}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="block h-auto w-full select-none"
      />
    </picture>
  );
}
