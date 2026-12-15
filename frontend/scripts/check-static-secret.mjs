import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const staticDir = resolve(process.cwd(), ".next/static");
if (!existsSync(staticDir)) {
  throw new Error("Run pnpm build before checking static secret leakage.");
}

function files(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) return files(path);
    if (entry.isFile() && statSync(path).isFile()) return [path];
    return [];
  });
}

const forbidden = ["API_PROXY_SECRET", "x-proxy-secret"];
const leaked = [];
for (const file of files(staticDir)) {
  const contents = readFileSync(file, "utf8");
  for (const value of forbidden) {
    if (contents.includes(value)) leaked.push({ file, value });
  }
}

if (leaked.length > 0) {
  for (const item of leaked) {
    console.error(
      `Static bundle leak: ${item.value} in ${item.file.replace(process.cwd(), ".")}`,
    );
  }
  process.exitCode = 1;
} else {
  console.log("Static bundle secret-leak check passed.");
}
