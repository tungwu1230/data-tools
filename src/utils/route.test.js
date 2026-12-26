import { describe, it, expect } from "vitest";
import { ROUTES, pageOf } from "./route.js";

describe("pageOf", () => {
  it.each([ROUTES.app, "#/app/"])("opens the workbench for %s", (hash) => {
    expect(pageOf(hash)).toBe("app");
  });
  it.each(["", "#", ROUTES.home, "#explore", "#/apple", "#/unknown"])("opens the home page for '%s'", (hash) => {
    expect(pageOf(hash)).toBe("home");
  });
});
