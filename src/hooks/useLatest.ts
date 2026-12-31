import { useEffect, useRef } from "react";

/**
 * Keeps the newest value readable from effects and events without making it a dependency, so an
 * inline callback from the app (`onClose={() => ...}`) does not restart the effect on every render.
 */
export function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
