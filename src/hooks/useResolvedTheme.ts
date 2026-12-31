import { useCallback, useSyncExternalStore } from "react";
import { useDocumentPreviewConfig } from "../context";
import { type ResolvedTheme, resolveTheme, subscribeToTheme } from "../lib/theme";

const serverTheme = (): ResolvedTheme => "light";

export function useResolvedTheme(): ResolvedTheme {
  const { theme } = useDocumentPreviewConfig();
  return useSyncExternalStore(subscribeToTheme, useCallback(() => resolveTheme(theme), [theme]), serverTheme);
}
