import { useEffect } from "react";

// Ask the browser to confirm before the page is reloaded, closed or replaced.
// Browsers show their own wording and only ask once the user has interacted
// with the page. iOS Safari may not ask at all.
export function useLeaveWarning(active) {
  useEffect(() => {
    if (!active) return;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = true; // Chrome and Edge before 119
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [active]);
}
