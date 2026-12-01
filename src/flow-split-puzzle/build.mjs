import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const source = fileURLToPath(new URL("./", import.meta.url));
const destination = fileURLToPath(new URL("../../dist/flow-split-puzzle/", import.meta.url));
const assets = ["app.js", "index.html", "model.js", "puzzle.css"];

export async function build(args) {
  const check = args.length === 1 && args[0] === "--check";
  if (args.length && !check) throw new Error("Usage: node build.mjs [--check]");
  let entries;
  try {
    entries = await readdir(destination, { withFileTypes: true });
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    entries = [];
  }
  for (const entry of entries) {
    if (!assets.includes(entry.name) || !entry.isFile()) {
      throw new Error(`Unexpected distribution entry: ${join(destination, entry.name)}`);
    }
  }
  const updates = [];
  for (const name of assets) {
    const bytes = await readFile(join(source, name));
    const path = join(destination, name);
    if (!entries.some((entry) => entry.name === name) || !bytes.equals(await readFile(path))) {
      updates.push({ path, bytes });
    }
  }
  if (check && updates.length) {
    throw new Error("Missing or changed distribution files:\n" + updates.map(({ path }) => path).join("\n"));
  }
  if (updates.length) {
    await mkdir(destination, { recursive: true });
    for (const { path, bytes } of updates) await writeFile(path, bytes);
  }
  return `${check ? "Verified" : "Built"} ${assets.length} assets in ${destination}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  build(process.argv.slice(2)).then(console.log, (error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
