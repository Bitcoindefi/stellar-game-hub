import { useEffect, useState } from "react";

/** true un momento después de que la página terminó de cargar: recién ahí conviene bajar un video. */
export function usePageLoaded() {
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const done = () => setLoaded(true);
    if (document.readyState === "complete") {
      const timer = setTimeout(done, 200);
      return () => clearTimeout(timer);
    }
    window.addEventListener("load", done, { once: true });
    return () => window.removeEventListener("load", done);
  }, []);
  return loaded;
}
