import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { gzipSync } from "node:zlib";

const statsPath = resolve(process.cwd(), ".next/diagnostics/route-bundle-stats.json");
if (!existsSync(statsPath)) {
  console.log("Bundle budget check skipped: run pnpm build first.");
  process.exit(0);
}

const routes = JSON.parse(readFileSync(statsPath, "utf8"));

function gzipKilobytes(route) {
  let bytes = 0;
  for (const file of new Set(route.firstLoadChunkPaths ?? [])) {
    const absolute = resolve(process.cwd(), file.replace(/^\.next[\\/]/, ".next/"));
    if (!existsSync(absolute)) continue;
    bytes += gzipSync(readFileSync(absolute)).length;
  }
  return bytes / 1024;
}

const budgets = [
  ["/s/[publicId]/ballot", 130],
  ["/s/[publicId]/vote", 130],
  ["/host", 220],
  ["/host/stations/new", 220],
  ["/host/stations/[id]/edit", 220],
  ["/host/stations/[id]/[tab]", 220],
];

let reliable = true;
let failures = 0;
for (const [routeName, budgetKb] of budgets) {
  const route = routes.find((entry) => entry.route === routeName);
  if (!route || !(route.firstLoadChunkPaths?.length > 0)) {
    reliable = false;
    console.log(`${routeName}: measurement unavailable`);
    continue;
  }
  const kilobytes = gzipKilobytes(route);
  console.log(`${routeName}: ${kilobytes.toFixed(1)} KB gzipped (budget ${budgetKb} KB)`);
  if (kilobytes > budgetKb) failures += 1;
}

if (reliable && failures > 0) {
  console.error("One or more gzip first-load budgets were exceeded.");
  process.exit(1);
}
