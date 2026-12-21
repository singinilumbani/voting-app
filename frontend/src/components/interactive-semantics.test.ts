import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const sourceRoot = join(process.cwd(), "src");

function collectSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) return collectSourceFiles(path);
    return /\.tsx?$/.test(entry) ? [path] : [];
  });
}

describe("interactive semantics", () => {
  it("never attaches click handlers to non-interactive text elements", () => {
    const offenders = collectSourceFiles(sourceRoot).flatMap((file) => {
      if (/\.(?:test|spec)\.tsx?$/.test(file)) return [];
      return readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          /<(?:span|div|p)\b[^>]*\sonClick=/.test(line)
            ? [`${relative(process.cwd(), file)}:${index + 1}`]
            : [],
        );
    });

    expect(offenders).toEqual([]);
  });

  it("never fakes button or link roles on non-interactive text elements", () => {
    const offenders = collectSourceFiles(sourceRoot).flatMap((file) => {
      if (/\.(?:test|spec)\.tsx?$/.test(file)) return [];
      return readFileSync(file, "utf8")
        .split("\n")
        .flatMap((line, index) =>
          /<(?:span|div|p)\b[^>]*\srole="(?:button|link)"/.test(line)
            ? [`${relative(process.cwd(), file)}:${index + 1}`]
            : [],
        );
    });

    expect(offenders).toEqual([]);
  });
});
