// The browser check's pictures also go into the run's log, because the GitHub
// API gives out logs where the artifact itself can't be downloaded.
//   node e2e/pictures.js print                 screenshots/ -> log lines
//   node e2e/pictures.js save <dir> < job.log  log lines -> <dir>
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [mode, dir] = process.argv.slice(2);
if (mode === "print") {
  for (const name of readdirSync("screenshots")) {
    const parts = readFileSync(join("screenshots", name), "base64").match(/.{1,8000}/g);
    parts.forEach((part, i) => console.log(`picture ${name} ${i + 1}/${parts.length} ${part}`));
  }
} else if (mode === "save" && dir) {
  const pictures = new Map();
  for (const [, name, i, count, part] of readFileSync(0, "utf8").matchAll(
    /picture ([\w-]+\.jpg) (\d+)\/(\d+) ([\w+/=]+)/g,
  )) {
    if (!pictures.has(name)) pictures.set(name, Array(+count).fill(null));
    pictures.get(name)[i - 1] = part;
  }
  mkdirSync(dir, { recursive: true });
  for (const [name, parts] of pictures) {
    if (parts.includes(null)) throw new Error(`${name} is incomplete in this log`);
    writeFileSync(join(dir, name), Buffer.from(parts.join(""), "base64"));
  }
  console.log(`${pictures.size} pictures saved in ${dir}`);
} else {
  throw new Error("usage: pictures.js print | pictures.js save <dir> < job.log");
}
