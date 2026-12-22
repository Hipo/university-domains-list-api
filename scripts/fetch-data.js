// Prepares data/universities.json and data/version.json for bundling.
// Usage: node scripts/fetch-data.js [path to world_universities_and_domains.json]
// Without a path, downloads the list from master.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";

const SOURCE =
  "https://raw.githubusercontent.com/Hipo/university-domains-list/master/world_universities_and_domains.json";

async function load(path) {
  if (path) return readFile(path, "utf8");
  const response = await fetch(SOURCE);
  if (!response.ok) throw new Error(`Download failed: ${response.status}`);
  return response.text();
}

const list = JSON.parse(await load(process.argv[2]));

// Refuse to publish a broken or truncated list.
if (!Array.isArray(list) || list.length < 9000) {
  throw new Error(`Expected at least 9000 universities, got ${list?.length}`);
}
for (const [i, u] of list.entries()) {
  if (typeof u.name !== "string" || typeof u.country !== "string" || !Array.isArray(u.domains)) {
    throw new Error(`Entry ${i} is missing name, country or domains`);
  }
}

const json = JSON.stringify(list);
const version = createHash("sha256").update(json).digest("hex").slice(0, 16);
await mkdir("data", { recursive: true });
await writeFile("data/universities.json", json);
await writeFile("data/version.json", JSON.stringify({ version, count: list.length }));
console.log(`${list.length} universities, version ${version}`);
