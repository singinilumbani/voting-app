import { sanitizeName, type RosterRow } from "@/lib/shared/roster";

export const MAX_ROSTER_FILE_BYTES = 2 * 1024 * 1024;

function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

function parseCsv(text: string): unknown[][] {
  const rows: unknown[][] = [];
  let row: unknown[] = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === '"') {
      if (quoted && text[index + 1] === '"') {
        value += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(value);
      value = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(value);
      if (row.some((item) => String(item).length > 0)) rows.push(row);
      row = [];
      value = "";
    } else {
      value += char;
    }
  }
  row.push(value);
  if (row.some((item) => String(item).length > 0)) rows.push(row);
  return rows;
}

function mapRows(matrix: unknown[][]): RosterRow[] {
  if (matrix.length === 0) return [];
  const headers = (matrix[0] ?? []).map(normalizeHeader);
  const firstNameIndex = headers.indexOf("first name");
  const lastNameIndex = headers.indexOf("last name");
  const emailIndex = headers.indexOf("email address");
  if (firstNameIndex < 0 || lastNameIndex < 0 || emailIndex < 0) return [];
  return matrix.slice(1).map((row) => ({
    firstName: sanitizeName(String(row[firstNameIndex] ?? "")),
    lastName: sanitizeName(String(row[lastNameIndex] ?? "")),
    email: String(row[emailIndex] ?? ""),
  }));
}

function cellValue(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if ("text" in value) return String(value.text);
  if ("result" in value) return value.result;
  return String(value);
}

export async function parseRosterFile(file: File): Promise<RosterRow[]> {
  if (file.size > MAX_ROSTER_FILE_BYTES) {
    throw new Error("errors.roster.file_too_large");
  }
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".csv")) {
    return mapRows(parseCsv(await file.text()));
  }
  if (!lowerName.endsWith(".xlsx")) {
    throw new Error("errors.roster.unsupported_file");
  }
  const { Workbook } = await import("exceljs");
  const workbook = new Workbook();
  await workbook.xlsx.load(await file.arrayBuffer());
  const worksheet = workbook.worksheets[0];
  if (!worksheet) return [];
  const matrix: unknown[][] = [];
  worksheet.eachRow((row) => {
    const values = row.values;
    matrix.push(
      Array.isArray(values)
        ? values.slice(1).map(cellValue)
        : Object.values(values).map(cellValue),
    );
  });
  return mapRows(matrix);
}
