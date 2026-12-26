import { useSyncExternalStore } from "react";
import { ROUTES, pageOf } from "../utils/route.js";

function subscribe(update) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

export const go = (page) => {
  window.location.hash = ROUTES[page];
};

// The current page. Only the hash changes between pages, so nothing reloads and
// the files held by CsvMergeWorkbench stay.
export function useRoute() {
  return useSyncExternalStore(subscribe, () => pageOf(window.location.hash));
}
