import { describe, expect, it } from "vitest";
import { Workbook } from "exceljs";
import { parseRosterFile } from "./spreadsheet";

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
});
