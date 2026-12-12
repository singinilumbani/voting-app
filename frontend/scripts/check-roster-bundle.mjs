import { readdirSync, readFileSync, statSync, existsSync } from "node:fs";
import { basename, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const buildDir = resolve(process.cwd(), ".next");
const statsPath = resolve(buildDir, "diagnostics", "route-bundle-stats.json");
const chunksDir = resolve(buildDir, "static", "chunks");

if (!existsSync(statsPath) || !existsSync(chunksDir)) {
  throw new Error("Run pnpm build before checking roster bundle isolation.");
}

const routes = JSON.parse(readFileSync(statsPath, "utf8"));
const rosterRouteNames = ["/host/stations/new", "/host/stations/[id]/edit"];
const rosterRoutes = rosterRouteNames.map((routeName) => {
  const route = routes.find((entry) => entry.route === routeName);
  if (!route) {
    throw new Error(`Build output is missing roster route ${routeName}.`);
  }
  return route;
});

const libraryChunkNames = new Set(
  readdirSync(chunksDir).filter((name) => {
    if (!name.endsWith(".js")) return false;
    return /exceljs/i.test(readFileSync(resolve(chunksDir, name), "utf8"));
  }),
);

if (libraryChunkNames.size === 0) {
  throw new Error(
    "No built ExcelJS chunk was found; verify the roster parser import.",
  );
}

for (const route of routes) {
  const chunkPaths = route.firstLoadChunkPaths ?? [];
  if (chunkPaths.length === 0) {
    throw new Error(
      `Build output has no first-load chunks for ${route.route}.`,
    );
  }

  for (const chunkPath of chunkPaths) {
    const relativePath = chunkPath
      .replace(/^\.next[\\/]/, "")
      .replace(/[\\/]/g, "\\");
    const chunkFile = resolve(buildDir, relativePath);
    if (!existsSync(chunkFile)) {
      throw new Error(
        `Missing first-load chunk ${chunkPath} for ${route.route}.`,
      );
    }

    const chunkName = basename(chunkFile);
    if (libraryChunkNames.has(chunkName)) {
      throw new Error(
        `ExcelJS is included in first-load JS for ${route.route}.`,
      );
    }
    if (/exceljs/i.test(readFileSync(chunkFile, "utf8"))) {
      throw new Error(
        `ExcelJS is included in first-load JS for ${route.route}.`,
      );
    }
  }
}

for (const route of rosterRoutes) {
  const chunkPaths = new Set(route.firstLoadChunkPaths);
  let uncompressedBytes = 0;
  let gzipBytes = 0;

  for (const chunkPath of chunkPaths) {
    const relativePath = chunkPath
      .replace(/^\.next[\\/]/, "")
      .replace(/[\\/]/g, "\\");
    const chunkFile = resolve(buildDir, relativePath);
    const contents = readFileSync(chunkFile);
    uncompressedBytes += statSync(chunkFile).size;
    gzipBytes += gzipSync(contents).length;
  }

  console.log(
    `${route.route}: first-load JS ${uncompressedBytes} bytes (${Math.round(uncompressedBytes / 1024)} KiB), ` +
      `${gzipBytes} bytes gzipped`,
  );
}

console.log(
  `ExcelJS is isolated from first-load JavaScript on all ${routes.length} routes; ` +
    `found in lazy chunk(s): ${[...libraryChunkNames].join(", ")}.`,
);
