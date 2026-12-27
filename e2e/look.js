import { test as base, expect } from "@playwright/test";

export { expect };

// Every test also fails on an uncaught error or a console.error of the app.
export const test = base.extend({
  errors: [
    async ({ page }, use) => {
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        // Chrome asks for a favicon by itself; the app has none
        if (m.type() === "error" && !m.location().url.endsWith("/favicon.ico")) errors.push(m.text());
      });
      await use(errors);
      expect(errors, "errors in the browser console").toEqual([]);
    },
    { auto: true },
  ],
});

// Takes a picture of the screen (or of `part`) and measures what can be
// measured. Soft, so one fault doesn't cost the pictures that come after it.
export async function look(page, name, part) {
  await expect(page.getByText(/^正在.+…$/)).toHaveCount(0); // the worker is still busy
  if (part) await part.evaluate((el) => el.scrollIntoView());
  const { project } = test.info();
  await (part || page).screenshot({
    path: `screenshots/${project.name}-${name}.jpg`,
    quality: 75,
    animations: "disabled",
  });
  expect.soft(await layoutFaults(page), `layout of ${project.name}-${name}`).toEqual([]);
}

// Faults on the screen as it is now: things cut off or running off the screen,
// buttons whose text spills out, controls covered by something else, and text
// too small to read (charts shrink theirs along with the drawing).
// Looks only at the top dialog while one is open.
export function layoutFaults(page) {
  return page.evaluate(() => {
    // the only places meant to scroll sideways
    const scrollers = ".tabs, .grid, .lp-table, .quality-table-wrap, .out-table-wrap";
    const controls = "button, a[href], input, select, textarea, summary";
    const root = [...document.querySelectorAll("dialog[open]")].at(-1) || document.body;
    const screen = { left: 0, top: 0, right: document.documentElement.clientWidth, bottom: innerHeight };
    const faults = new Set();
    const name = (el) =>
      `${el.tagName.toLowerCase()} "${(el.ariaLabel || el.textContent || el.value || el.getAttribute("class") || "").trim().slice(0, 24)}"`;

    // what can be seen of an element, and which ways scrolling can show the rest
    function view(el) {
      const box = el.getBoundingClientRect();
      const seen = { left: box.left, top: box.top, right: box.right, bottom: box.bottom };
      const scroll = { x: false, y: root === document.body && document.documentElement.scrollHeight > innerHeight };
      const cut = (r) => {
        for (const side of ["left", "top"]) seen[side] = Math.max(seen[side], r[side]);
        for (const side of ["right", "bottom"]) seen[side] = Math.min(seen[side], r[side]);
      };
      for (let p = el; p !== root; ) {
        p = p.parentElement;
        const { overflowX, overflowY } = getComputedStyle(p);
        if (overflowX === "visible" && overflowY === "visible") continue;
        if (p.matches(scrollers)) scroll.x = true;
        if (overflowY === "auto" || overflowY === "scroll") scroll.y = true;
        cut(p.getBoundingClientRect());
      }
      cut(screen);
      return { box, seen, scroll, width: seen.right - seen.left, height: seen.bottom - seen.top };
    }

    for (const el of root.querySelectorAll("svg text")) {
      const { a, b } = el.getScreenCTM();
      const size = parseFloat(getComputedStyle(el).fontSize) * Math.hypot(a, b);
      if (size < 10) faults.add(`${name(el)} is only ${size.toFixed(1)}px high`);
    }
    for (const el of root.querySelectorAll(controls + ", h1, h2, h3, p, small, b, strong, .tag")) {
      const { box, seen, scroll, width, height } = view(el);
      if (!box.width || !box.height || !el.checkVisibility() || el.closest(".sr-only")) continue;
      if (!scroll.x && width < box.width - 1) faults.add(`${name(el)} is cut off sideways`);
      if (!scroll.y && height < box.height - 1) faults.add(`${name(el)} is cut off at the top or bottom`);
      if (el.matches("button, .tag") && el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== "ellipsis")
        faults.add(`the text of ${name(el)} spills out`);
      if (!el.matches(controls) || width < 4 || height < 4) continue;
      const top = document.elementFromPoint((seen.left + seen.right) / 2, (seen.top + seen.bottom) / 2);
      if (top && !el.contains(top) && !top.contains(el) && top.closest("label")?.control !== el)
        faults.add(`${name(el)} is covered by ${name(top)}`);
    }
    return [...faults];
  });
}

// Controls whose focus ring is drawn over their own text.
export async function ringOverText(page) {
  await page.keyboard.press("Tab"); // the ring only shows for keyboard use
  return page.evaluate(() => {
    const found = new Set();
    for (const el of document.querySelectorAll("button, a[href], input, select, textarea, summary, [tabindex='0']")) {
      el.focus();
      if (!el.matches(":focus-visible")) continue;
      const inside = -parseFloat(getComputedStyle(el).outlineOffset); // how far the ring reaches in
      if (inside <= 0) continue;
      const box = el.getBoundingClientRect();
      const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (texts.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(texts.currentNode);
        const text = range.getBoundingClientRect();
        const holder = texts.currentNode.parentElement.getBoundingClientRect(); // long names end in …
        const left = Math.max(text.left, holder.left);
        const right = Math.min(text.right, holder.right);
        if (left < box.left + inside - 0.5 || right > box.right - inside + 0.5) found.add(el.innerText);
      }
    }
    return [...found];
  });
}
