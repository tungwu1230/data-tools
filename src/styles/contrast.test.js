import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

// Every text colour and the focus ring, on each background they really sit on.
// Add a pair here when a colour is used on a new background.
const css = readFileSync(new URL("./tokens.css", import.meta.url), "utf8");
const token = (name) => {
  const hex = css.match(new RegExp(`--color-${name}: (#[0-9a-f]{6});`))?.[1];
  if (!hex) throw new Error("no opaque colour token named " + name);
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
};
const luminance = (rgb) => {
  const [r, g, b] = rgb.map((v) => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const pale = ["surface", "bg", "surface-muted", "row-hover"];

const text = {
  text: [...pale, "note-bg", "linked-bg", "joined-bg", "joined-active-bg"],
  "text-secondary": [...pale, "nav-active-bg", "track-bg"],
  "text-subtle": [...pale, "joined-bg"],
  "text-muted": [...pale, "note-bg"],
  "text-faint": pale,
  "text-inverse": ["primary", "primary-hover", "warning-text"],
  "hero-text": ["primary"],
  primary: [...pale, "nav-active-bg", "selected-bg", "tag-bg", "accent-subtle", "linked-bg", "joined-bg"],
  "primary-hover": ["accent-subtle"],
  "primary-text": ["note-bg"],
  "warning-text": ["warning-bg", "joined-active-bg"],
  "notice-text": ["notice-bg"],
  danger: ["surface", "danger-bg"],
  "series-b-text": ["series-b-bg"],
  "type-number-text": ["type-number-bg"],
  "type-text-text": ["type-text-bg"],
  "type-date-text": ["type-date-bg"],
  "type-boolean-text": ["type-boolean-bg"],
};
const ring = {
  "focus-ring": [...pale, "note-bg", "nav-active-bg", "linked-bg", "warning-bg", "notice-bg"],
  "focus-ring-inverse": ["primary"],
};
const cases = (map) => Object.entries(map).flatMap(([a, list]) => list.map((b) => [a, b]));

describe("colour contrast", () => {
  it.each(cases(text))("%s text is readable on %s", (a, b) => {
    expect(contrast(token(a), token(b))).toBeGreaterThanOrEqual(4.5);
  });
  it.each(cases(ring))("%s shows on %s", (a, b) => {
    expect(contrast(token(a), token(b))).toBeGreaterThanOrEqual(3);
  });
  it("keeps text readable on the darkest heat-map cell (60% green)", () => {
    const cell = token("primary").map((v) => v * 0.6 + 255 * 0.4);
    expect(contrast(token("text"), cell)).toBeGreaterThanOrEqual(4.5);
  });
});
