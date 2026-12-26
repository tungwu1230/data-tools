import { describe, it, expect, vi, afterEach } from "vitest";
import { keepFocus } from "./keepFocus.js";

afterEach(() => vi.unstubAllGlobals());

function page(activeAfter) {
  const body = {};
  const fallback = { focus: vi.fn() };
  const doc = { body, activeElement: "button", getElementById: (id) => (id === "search" ? fallback : null) };
  vi.stubGlobal("document", doc);
  return { fallback, update: vi.fn(() => (doc.activeElement = activeAfter === "body" ? body : activeAfter)) };
}

describe("keepFocus", () => {
  it("moves focus to the fallback when the pressed button is gone", () => {
    const { fallback, update } = page("body");
    keepFocus(update, "search");
    expect(update).toHaveBeenCalledOnce();
    expect(fallback.focus).toHaveBeenCalledOnce();
  });
  it("leaves focus alone when it is still somewhere, and copes with a missing fallback", () => {
    const { fallback, update } = page("button");
    keepFocus(update, "search");
    expect(fallback.focus).not.toHaveBeenCalled();
    expect(() => keepFocus(page("body").update, "nowhere")).not.toThrow();
  });
});
