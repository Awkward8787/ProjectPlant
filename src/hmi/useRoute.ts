import { useEffect, useState } from "react";

export const OVERVIEW_PATH = "/";
export const HTST_PATH = "/htst/4";

export function normalizePath(path: string): string {
  return path === HTST_PATH || path.endsWith(HTST_PATH) ? HTST_PATH : OVERVIEW_PATH;
}

export function useRoute(): { path: string; navigate: (to: string) => void } {
  const [path, setPath] = useState(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPop = () => setPath(normalizePath(window.location.pathname));
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = (to: string) => {
    const next = normalizePath(to);
    window.history.pushState({}, "", next);
    setPath(next);
  };

  return { path, navigate };
}
