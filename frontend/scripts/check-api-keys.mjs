import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const frontendRoot = resolve(process.cwd());
const catalogPath = resolve(frontendRoot, "docs/reference/error-keys.md");
const messagesPath = resolve(frontendRoot, "src/locales/en.json");

const catalog = readFileSync(catalogPath, "utf8");
const messages = JSON.parse(readFileSync(messagesPath, "utf8"));

const catalogKeys = [
  ...catalog.matchAll(/^\| `([^`]+)` \|/gm),
].map((match) => match[1]);

function hasKey(key) {
  let value = messages;
  for (const part of key.split(".")) {
    if (typeof value !== "object" || value === null) return false;
    value = value[part];
  }
  return typeof value === "string" || typeof value === "object";
}

const missing = [...new Set(catalogKeys)].filter((key) => !hasKey(key));

if (missing.length > 0) {
  for (const key of missing) {
    console.error(`Missing translation key: ${key}`);
  }
  process.exitCode = 1;
} else {
  console.log(`API key check passed (${catalogKeys.length} catalog keys).`);
}
