import { describe, expect, it } from "vitest";
import { Workbook, type CellValue } from "exceljs";
import { validateRosterRow } from "@/lib/shared/roster";
import { parseRosterFile, RosterSpreadsheetError } from "./spreadsheet";

async function xlsxFile(rows: CellValue[][]): Promise<File> {
  const workbook = new Workbook();
  const worksheet = workbook.addWorksheet("Roster");
  worksheet.addRows(rows);
  const data = await workbook.xlsx.writeBuffer();
  return new File([new Uint8Array(data)], "members.xlsx");
}

describe("parseRosterFile", () => {
  it("maps case-insensitive CSV headers and ignores extra columns", async () => {
    const file = new File(
      [
        "FIRST NAME,last NAME,Email Address,Extra\nMary Jane,Phiri,Mary.Phiri@Example.COM,x\n",
      ],
      "roster.csv",
      { type: "text/csv" },
    );

    await expect(parseRosterFile(file)).resolves.toEqual([
      {
        firstName: "Mary Jane",
        lastName: "Phiri",
        email: "Mary.Phiri@Example.COM",
      },
    ]);
  });

  it("strips spreadsheet formula prefixes from CSV and XLSX names while mapping rows", async () => {
    const csv = new File(
      [
        `First Name,Last Name,Email Address\n"=SUM(1,1)",Example,a@example.com\n"++=cmd|' /C calc'!A0",Example,b@example.com\n@evil,Example,c@example.com\n-1+2,Example,d@example.com\n"\t=1+1",Example,e@example.com\n`,
      ],
      "unsafe.csv",
      { type: "text/csv" },
    );

    await expect(parseRosterFile(csv)).resolves.toEqual([
      { firstName: "SUM(1,1)", lastName: "Example", email: "a@example.com" },
      { firstName: "cmd|' /C calc'!A0", lastName: "Example", email: "b@example.com" },
      { firstName: "evil", lastName: "Example", email: "c@example.com" },
      { firstName: "1+2", lastName: "Example", email: "d@example.com" },
      { firstName: "1+1", lastName: "Example", email: "e@example.com" },
    ]);

    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet("Roster");
    worksheet.addRows([
      ["First Name", "Last Name", "Email Address"],
      ["=SUM(1,1)", "Example", "xlsx@example.com"],
    ]);
    const data = await workbook.xlsx.writeBuffer();
    const xlsx = new File([new Uint8Array(data)], "unsafe.xlsx");
    await expect(parseRosterFile(xlsx)).resolves.toEqual([
      {
        firstName: "SUM(1,1)",
        lastName: "Example",
        email: "xlsx@example.com",
      },
    ]);
  });

  it("rejects files above 2 MB", async () => {
    const file = new File(
      [new Uint8Array(2 * 1024 * 1024 + 1)],
      "roster.xlsx",
      { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
    );

    await expect(parseRosterFile(file)).rejects.toThrow(
      "errors.roster.file_too_large",
    );
  });

  it("parses XLSX workbooks while ignoring extra columns", async () => {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet("Roster");
    worksheet.addRows([
      ["First Name", "Last Name", "Email Address", "Extra"],
      ["Mary", "Phiri", "mary@example.com", "ignored"],
    ]);
    const data = await workbook.xlsx.writeBuffer();
    const file = new File([new Uint8Array(data)], "members.xlsx");

    await expect(parseRosterFile(file)).resolves.toEqual([
      {
        firstName: "Mary",
        lastName: "Phiri",
        email: "mary@example.com",
      },
    ]);
  });

  it("maps the standard Email header, sanitizes formula text, and preserves invalid emails", async () => {
    const file = await xlsxFile([
      ["First Name", "Last Name", "Email"],
      ["=SUM(1,1)", "Example", "valid@example.com"],
      ["Jane", "Doe", "not-an-email"],
    ]);

    const rows = await parseRosterFile(file);
    expect(rows).toEqual([
      {
        firstName: "SUM(1,1)",
        lastName: "Example",
        email: "valid@example.com",
      },
      { firstName: "Jane", lastName: "Doe", email: "not-an-email" },
    ]);
    expect(validateRosterRow(rows[1] ?? {}).errors).toContain("INVALID_EMAIL");
  });

  it("still accepts the Email Address alias", async () => {
    const file = await xlsxFile([
      ["First Name", "Last Name", "Email Address"],
      ["Mary", "Phiri", "mary@example.com"],
    ]);

    await expect(parseRosterFile(file)).resolves.toEqual([
      { firstName: "Mary", lastName: "Phiri", email: "mary@example.com" },
    ]);
  });

  it("coerces hyperlink, rich-text, formula and date cells without [object Object]", async () => {
    const file = await xlsxFile([
      ["First Name", "Last Name", "Email"],
      [
        { richText: [{ text: "Rich " }, { text: "Name" }] },
        { formula: 'CONCAT("Last")', result: "FormulaLast" },
        {
          text: "hyper@example.test",
          hyperlink: "mailto:hyper@example.test",
        },
      ],
      [
        new Date("2026-01-02T03:04:05.000Z"),
        { formula: "BROKEN()", result: { error: "#REF!" } },
        { formula: "BROKEN()", result: { error: "#REF!" } },
      ],
    ]);

    const rows = await parseRosterFile(file);
    expect(rows[0]).toEqual({
      firstName: "Rich Name",
      lastName: "FormulaLast",
      email: "hyper@example.test",
    });
    expect(rows[1]?.firstName).toBe("2026-01-02T03:04:05.000Z");
    expect(rows[1]?.lastName).toBe("#REF!");
    expect(rows[1]?.email).toBe("#REF!");
    expect(JSON.stringify(rows)).not.toContain("[object Object]");
  });

  it("fails with missing_columns instead of silently returning no rows", async () => {
    const file = await xlsxFile([
      ["Name", "Phone"],
      ["Mary Phiri", "0999"],
    ]);

    await expect(parseRosterFile(file)).rejects.toMatchObject({
      code: "missing_columns",
      fields: ["firstName", "lastName", "email"],
    });
    await expect(parseRosterFile(file)).rejects.toBeInstanceOf(
      RosterSpreadsheetError,
    );
  });

  it("reports colliding header aliases instead of guessing", async () => {
    const file = await xlsxFile([
      ["First Name", "Last Name", "Email", "Email Address"],
      ["Mary", "Phiri", "a@example.com", "b@example.com"],
    ]);

    await expect(parseRosterFile(file)).rejects.toMatchObject({
      code: "duplicate_columns",
      fields: ["email"],
    });
  });

  it("strips a UTF-8 BOM from CSV headers and accepts Email", async () => {
    const file = new File(
      [
        "\uFEFFFirst Name,Last Name,Email\nMary,Phiri,mary@example.com\n",
      ],
      "bom.csv",
      { type: "text/csv" },
    );

    await expect(parseRosterFile(file)).resolves.toEqual([
      { firstName: "Mary", lastName: "Phiri", email: "mary@example.com" },
    ]);
  });

  it("reads the first non-empty worksheet in a multi-sheet workbook", async () => {
    const workbook = new Workbook();
    workbook.addWorksheet("Sheet1");
    const members = workbook.addWorksheet("Members");
    members.addRows([
      ["First Name", "Last Name", "Email"],
      ["Mary", "Phiri", "mary@example.com"],
    ]);
    const data = await workbook.xlsx.writeBuffer();
    const file = new File([new Uint8Array(data)], "multi.xlsx");

    await expect(parseRosterFile(file)).resolves.toEqual([
      { firstName: "Mary", lastName: "Phiri", email: "mary@example.com" },
    ]);
  });

  it("rejects legacy .xls files", async () => {
    const file = new File(["legacy"], "members.xls");
    await expect(parseRosterFile(file)).rejects.toThrow(
      "errors.roster.unsupported_file",
    );
  });
});
