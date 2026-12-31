import { useCallback, useEffect, useRef, useState } from "react";

/** A status that falls back to null after `duration` ms, for "Copied" style feedback. */
export function useTemporaryStatus<T>(duration = 2500) {
  const [status, setStatus] = useState<T | null>(null);
  const timerRef = useRef(0);
  useEffect(() => () => window.clearTimeout(timerRef.current), []);
  const show = useCallback(
    (value: T) => {
      window.clearTimeout(timerRef.current);
      setStatus(value);
      timerRef.current = window.setTimeout(() => setStatus(null), duration);
    },
    [duration],
  );
  return [status, show] as const;
}
