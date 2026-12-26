import { useSyncExternalStore } from "react";

const EVENTS = ["popstate", "app:navigate"];
function subscribe(changed: () => void) {
  EVENTS.forEach((e) => window.addEventListener(e, changed));
  return () => EVENTS.forEach((e) => window.removeEventListener(e, changed));
}

/** The current path and query, kept as one string so a filter is a link. */
export function useLocation(): { path: string; query: URLSearchParams } {
  const href = useSyncExternalStore(subscribe, () => window.location.pathname + window.location.search);
  const [path, query] = href.split("?");
  return { path, query: new URLSearchParams(query) };
}

export function navigate(to: string, opts: { replace?: boolean } = {}) {
  if (window.location.pathname + window.location.search === to) return;
  window.history[opts.replace ? "replaceState" : "pushState"](null, "", to);
  window.dispatchEvent(new Event("app:navigate"));
}

/** Props for an in-app link that still opens in a new tab when asked to. */
export const linkTo = (to: string) => ({
  href: to,
  onClick: (e: React.MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    navigate(to);
  },
});
