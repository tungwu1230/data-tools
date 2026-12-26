import { flushSync } from "react-dom";

/**
 * Run a state update whose button may disappear with it (undo, clear, delete).
 * If keyboard focus vanished along with that button, move it to the element
 * with `fallbackId` instead of leaving it at the top of the page.
 */
export function keepFocus(update, fallbackId) {
  flushSync(update);
  const active = document.activeElement;
  if (!active || active === document.body) document.getElementById(fallbackId)?.focus();
}
