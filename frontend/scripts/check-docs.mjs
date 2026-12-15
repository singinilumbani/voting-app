import {
  existsSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { dirname, extname, relative, resolve, sep } from "node:path";

const frontendRoot = resolve(process.cwd());
const docsRoot = resolve(frontendRoot, "docs");
const implementationLogRoot = resolve(docsRoot, "implementation-log");

function markdownFiles(directory) {
  const files = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = resolve(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...markdownFiles(path));
    } else if (entry.isFile() && extname(entry.name).toLowerCase() === ".md") {
      files.push(path);
    }
  }
  return files;
}

function isImplementationLog(file) {
  const relativePath = relative(implementationLogRoot, file);
  return (
    relativePath !== "" &&
    !relativePath.startsWith("..") &&
    !relativePath.includes(`..${sep}`)
  );
}

function linkTarget(raw) {
  const value = raw.trim();
  if (value.startsWith("<")) {
    const closing = value.indexOf(">");
    return closing > 0 ? value.slice(1, closing) : null;
  }
  const match = value.match(/^(\S+)/);
  return match?.[1] ?? null;
}

function localTarget(raw) {
  const target = linkTarget(raw);
  if (!target || target.startsWith("#")) return null;
  if (/^(?:https?:|mailto:|tel:|data:|javascript:)/i.test(target)) return null;

  const fragmentIndex = target.indexOf("#");
  const queryIndex = target.indexOf("?");
  const endIndex = Math.min(
    fragmentIndex === -1 ? target.length : fragmentIndex,
    queryIndex === -1 ? target.length : queryIndex,
  );
  const pathTarget = target.slice(0, endIndex);
  if (!pathTarget) return null;

  let decoded;
  try {
    decoded = decodeURIComponent(pathTarget);
  } catch {
    decoded = pathTarget;
  }
  return decoded;
}

function resolveTarget(file, target) {
  if (target.startsWith("/")) {
    return resolve(frontendRoot, target.slice(1));
  }
  return resolve(dirname(file), target);
}

const missing = [];
let checkedCount = 0;
for (const file of markdownFiles(docsRoot)) {
  if (isImplementationLog(file)) continue;
  checkedCount += 1;
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  let inFence = false;

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const cleanLine = line.replace(/`[^`]*`/g, "");
    const targets = [];
    const inlineLink = /!?\[[^\]]*\]\(([^)]+)\)/g;
    for (const match of cleanLine.matchAll(inlineLink)) {
      targets.push(match[1]);
    }

    const definition = /^\s*\[[^\]]+\]:\s*(?:<([^>]+)>|(\S+))/;
    const definitionMatch = cleanLine.match(definition);
    if (definitionMatch) {
      targets.push(definitionMatch[1] ?? definitionMatch[2] ?? "");
    }

    for (const rawTarget of targets) {
      const target = localTarget(rawTarget);
      if (!target) continue;
      const resolved = resolveTarget(file, target);
      if (!existsSync(resolved)) {
        missing.push({
          file,
          line: index + 1,
          target,
        });
      }
    }
  }
}

if (missing.length > 0) {
  for (const item of missing) {
    console.error(
      `${relative(frontendRoot, item.file)}:${item.line}: missing local link ${item.target}`,
    );
  }
  process.exitCode = 1;
} else {
  console.log(`Checked ${checkedCount} Markdown files in docs.`);
}
