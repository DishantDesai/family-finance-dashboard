import { useCallback, useSyncExternalStore } from "react";

/** `#/KEY` selects a project, `#/KEY/12` also opens item 12. Shareable, back-button friendly. */
export interface Route {
  project: string | null;
  item: number | null;
}

function parse(hash: string): Route {
  const [, project, item] = hash.replace(/^#/, "").split("/");
  const n = Number(item);
  return {
    project: project ? project.toUpperCase() : null,
    item: Number.isInteger(n) && n > 0 ? n : null,
  };
}

const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function useHashRoute() {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  const route = parse(hash);
  const navigate = useCallback((next: Route) => {
    window.location.hash = next.project ? `/${next.project}${next.item ? `/${next.item}` : ""}` : "/";
  }, []);
  return [route, navigate] as const;
}
