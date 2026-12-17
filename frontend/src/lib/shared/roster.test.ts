import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  dedupeRows,
  isValidEmail,
  normalizeEmail,
  normalizeRosterRow,
  protectCsvCell,
  sanitizeName,
  validateRosterRow,
  type RosterRow,
} from "./roster";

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
      expect(validateRosterRow(item.row)).toMatchObject({
        ok: true,
        value: item.normalized,
        errors: [],
      });
    }
    for (const item of vector.invalid) {
      expect(validateRosterRow(item.row).errors).toEqual([...item.errors]);
    }
  });

  it("normalizes email and rejects malformed practical addresses", () => {
    expect(normalizeEmail("  Voter@Example.COM ")).toBe("voter@example.com");
    expect(isValidEmail("voter@example.com")).toBe(true);
    expect(isValidEmail("voter@localhost")).toBe(false);
    expect(isValidEmail("bad..dots@example.com")).toBe(false);
  });

  it("neutralizes repeated spreadsheet prefixes in names without altering plus-address emails", () => {
    expect(sanitizeName("=+-@Mary")).toBe("Mary");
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

  it("deduplicates case-insensitive normalized emails", () => {
    const result = dedupeRows([
      { firstName: "A", lastName: "A", email: " voter@example.com " },
      { firstName: "B", lastName: "B", email: "VOTER@EXAMPLE.COM" },
    ]);

    expect(result.duplicates).toEqual([1]);
    expect(result.rows[1]?.errors).toEqual(["DUPLICATE_IN_BATCH"]);
  });

  it("protects CSV cells from formula prefixes", () => {
    expect(protectCsvCell("=cmd")).toBe("cmd");
    expect(protectCsvCell("\t=1+1")).toBe("1+1");
    expect(protectCsvCell("===")).toBe("");
  });

  it("removes control characters and normalizes a plus-address email", () => {
    expect(
      normalizeRosterRow({
        firstName: "\u0000Mary\u001F",
        lastName: "  Phiri\t",
        email: " Mary+vote@Example.COM ",
      }),
    ).toEqual({
      firstName: "Mary",
      lastName: "Phiri",
      email: "mary+vote@example.com",
    });
  });

  it("accepts 100-character names and rejects 101-character names", () => {
    const hundred = "A".repeat(100);
    expect(
      validateRosterRow({
        firstName: hundred,
        lastName: hundred,
        email: "member@example.com",
      }).errors,
    ).toEqual([]);
    expect(
      validateRosterRow({
        firstName: "A".repeat(101),
        lastName: hundred,
        email: "member@example.com",
      }).errors,
    ).toEqual(["TOO_LONG"]);
  });

  it("rejects practical-email syntax outside the vector cases", () => {
    expect(
      validateRosterRow({
        firstName: "Mary",
        lastName: "Phiri",
        email: "mary..phiri@example.com",
      }).errors,
    ).toEqual(["INVALID_EMAIL"]);
    expect(
      validateRosterRow({
        firstName: "Mary",
        lastName: "Phiri",
        email: "mary@example",
      }).errors,
    ).toEqual(["INVALID_EMAIL"]);
  });
});
