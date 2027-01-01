import { useRef } from "react";

const SWIPE_PX = 48;

/** Deslizar con el dedo para pasar de un juego a otro: `step` recibe 1 (el que sigue) o -1. */
export function useSwipe(step: (direction: 1 | -1) => void) {
  const from = useRef<number | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      from.current = e.touches[0].clientX;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const start = from.current;
      from.current = null;
      if (start === null) return;
      const dx = e.changedTouches[0].clientX - start;
      if (Math.abs(dx) > SWIPE_PX) step(dx < 0 ? 1 : -1);
    },
  };
}
