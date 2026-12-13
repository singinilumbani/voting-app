import { readFile, readdir } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';

async function scan(directory: string): Promise<string[]> {
  const found: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const full = `${directory}/${entry.name}`;
    if (entry.isDirectory()) found.push(...await scan(full));
    else if (/\.(ts|tsx|js|mjs)$/u.test(entry.name)) {
      const source = await readFile(full, 'utf8');
      for (const match of source.matchAll(/['"]((?:errors|status)\.[A-Za-z0-9_.]+)['"]/gu)) {
        found.push(match[1] ?? '');
      }
    }
  }
  return found;
}

describe('message key catalog completeness', () => {
  it('throws no key that is missing from MESSAGE_KEYS', async () => {
    const messages = await readFile('src/shared/messages.ts', 'utf8');
    const thrown = (await scan('src')).filter((key) => key.startsWith('errors.'));
    const missing = thrown.filter((key) =>
      !messages.includes(`'${key}'`) &&
      !messages.includes(`"${key}"`) &&
      key !== 'errors.validation.failed'
    );
    expect(missing).toEqual([]);
  });

  it('catalog reports every known thrown key', async () => {
    const catalog = await readFile('docs/error-keys.md', 'utf8');
    const thrown = (await scan('src')).filter((key) => key.startsWith('errors.'));
    const missing = thrown.filter((key) => !catalog.includes(key));
    expect(missing).toEqual([]);
  });
});
