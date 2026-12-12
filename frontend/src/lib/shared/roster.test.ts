import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { normalizeRosterRow, validateRosterRow, type RosterRow } from "./roster";

type Vector = Readonly<{
  valid: readonly {
    row: RosterRow;
    normalized: RosterRow;
  }[];
  invalid: readonly {
    row: RosterRow;
    errors: readonly string[];
  }[];
}>;

describe("roster validation vectors", () => {
  it("matches the copied roster validation vector", async () => {
    const text = await readFile(
      resolve(process.cwd(), "docs/test-vectors/roster-validation.json"),
      "utf8",
    );
    const vector = JSON.parse(text) as Vector;
    for (const item of vector.valid) {
      expect(normalizeRosterRow(item.row)).toEqual(item.normalized);
      expect(validateRosterRow(item.row).errors).toEqual([]);
    }
    for (const item of vector.invalid) {
      expect(validateRosterRow(item.row).errors).toEqual(
        expect.arrayContaining([...item.errors]),
      );
    }
  });

  it("neutralizes repeated spreadsheet prefixes in names without altering plus-address emails", () => {
    expect(
      normalizeRosterRow({
        firstName: "=+-@Mary",
        lastName: "\t\rPhiri",
        email: " Mary+vote@example.com ",
      }),
    ).toEqual({
      firstName: "Mary",
      lastName: "Phiri",
      email: "mary+vote@example.com",
    });
  });
});
