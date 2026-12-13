import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const root = process.cwd();
const messagesFile = path.join(root, 'src', 'shared', 'messages.ts');
const srcDir = path.join(root, 'src');
const outputFile = path.join(root, 'docs', 'error-keys.md');

const messageSource = await readFile(messagesFile, 'utf8');
const catalogKeys = new Set();
for (const match of messageSource.matchAll(/['"]((?:errors|status)\.[A-Za-z0-9_.]+)['"]/gu)) {
  catalogKeys.add(match[1]);
}

const thrownKeys = new Set();
async function scanDirectory(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) await scanDirectory(fullPath);
    else if (/\.(ts|tsx|js|mjs)$/u.test(entry.name)) {
      const source = await readFile(fullPath, 'utf8');
      for (const match of source.matchAll(/['"]((?:errors|status)\.[A-Za-z0-9_.]+)['"]/gu)) {
        thrownKeys.add(match[1]);
      }
    }
  }
}
await scanDirectory(srcDir);

const thrown = [...thrownKeys].filter((key) => key.startsWith('errors.'));
const status = [...catalogKeys].filter((key) => key.startsWith('status.'));
const unused = [...catalogKeys].filter((key) => !thrownKeys.has(key)).sort();
const missing = [...thrownKeys].filter((key) => !catalogKeys.has(key)).sort();

const lines = [
  '# Message key catalog',
  '',
  'Generated from `src/shared/messages.ts` and throw-site string scans.',
  '',
  '## Errors',
  '',
  '| Key | Status | Endpoints / throw sites | Params |',
  '| --- | --- | --- | --- |',
  ...[...thrown].sort().map((key) => `| \`${key}\` | TBD | See throw-site scan | TBD |`),
  '',
  '## Status',
  '',
  '| Key | Status | Endpoints / use sites | Params |',
  '| --- | --- | --- | --- |',
  ...status.sort().map((key) => `| \`${key}\` | 200 | See use-site scan | none |`),
  '',
  '## Defined but never thrown',
  '',
  ...unused.map((key) => `- \`${key}\``),
  '',
  '## Thrown keys missing from MESSAGE_KEYS',
  '',
  ...missing.map((key) => `- \`${key}\``),
  ''
];

await writeFile(outputFile, lines.join('\n'), 'utf8');
console.log(JSON.stringify({
  catalogCount: catalogKeys.size,
  thrownCount: thrownKeys.size,
  unusedCount: unused.length,
  missingCount: missing.length
}));
