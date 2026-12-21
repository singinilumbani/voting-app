import type { Worksheet } from "exceljs";
import { sanitizeName, type RosterRow } from "@/lib/shared/roster";

export const MAX_ROSTER_FILE_BYTES = 2 * 1024 * 1024;

export type RosterField = "firstName" | "lastName" | "email";
export type RosterSpreadsheetErrorCode =
  | "missing_columns"
  | "duplicate_columns";

export class RosterSpreadsheetError extends Error {
  readonly code: RosterSpreadsheetErrorCode;
  readonly fields: readonly RosterField[];

  constructor(
    code: RosterSpreadsheetErrorCode,
    fields: readonly RosterField[],
  ) {
    super(`errors.roster.${code}`);
    this.name = "RosterSpreadsheetError";
    this.code = code;
    this.fields = fields;
  }
}

const ROSTER_FIELDS: readonly RosterField[] = [
  "firstName",
  "lastName",
  "email",
];

const HEADER_ALIASES: Readonly<Record<RosterField, readonly string[]>> = {
  firstName: ["first name", "firstname", "given name"],
  lastName: ["last name", "lastname", "surname", "family name"],
  email: ["email", "e mail", "email address", "e mail address"],
};

export function normalizeHeader(value: unknown): string {
  return String(value ?? "")
    .replace(/\uFEFF/g, "")
    .toLowerCase()
    .trim()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ");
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

function stripMailto(value: string): string {
  return value.replace(/^mailto:/i, "").trim();
}

/**
 * Coerces any ExcelJS cell value into a plain string. Handles hyperlinks,
 * rich text, formulas/shared formulas (including error results) and dates so
 * callers never receive "[object Object]".
 */
export function coerceCellValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (
    typeof value === "number" ||
    typeof value === "boolean" ||
    typeof value === "bigint"
  ) {
    return String(value).trim();
  }
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    return value.map((item) => coerceCellValue(item)).join("").trim();
  }
  if (typeof value !== "object") return "";

  const record = value as Record<string, unknown>;

  if ("richText" in record && Array.isArray(record.richText)) {
    return record.richText
      .map((segment) => {
        if (typeof segment !== "object" || segment === null) return "";
        const text = (segment as Record<string, unknown>).text;
        return typeof text === "string" ? text : "";
      })
      .join("")
      .trim();
  }

  if ("formula" in record || "sharedFormula" in record) {
    return "result" in record ? coerceCellValue(record.result) : "";
  }

  if ("error" in record) {
    const error = record.error;
    return typeof error === "string" ? error : "";
  }

  if ("text" in record) {
    const text = coerceCellValue(record.text);
    if (text) return text;
    return typeof record.hyperlink === "string"
      ? stripMailto(record.hyperlink)
      : "";
  }

  if ("hyperlink" in record && typeof record.hyperlink === "string") {
    return stripMailto(record.hyperlink);
  }

  return "";
}

function resolveColumnIndexes(
  headers: readonly string[],
): Readonly<Record<RosterField, number>> {
  const matches: Record<RosterField, number[]> = {
    firstName: [],
    lastName: [],
    email: [],
  };

  headers.forEach((header, index) => {
    for (const field of ROSTER_FIELDS) {
      if (HEADER_ALIASES[field].includes(header)) matches[field].push(index);
    }
  });

  const collisions = ROSTER_FIELDS.filter(
    (field) => matches[field].length > 1,
  );
  if (collisions.length > 0) {
    throw new RosterSpreadsheetError("duplicate_columns", collisions);
  }

  const missing = ROSTER_FIELDS.filter((field) => matches[field].length === 0);
  if (missing.length > 0) {
    throw new RosterSpreadsheetError("missing_columns", missing);
  }

  const resolved = {} as Record<RosterField, number>;
  for (const field of ROSTER_FIELDS) {
    const index = matches[field][0];
    if (index === undefined) {
      throw new RosterSpreadsheetError("missing_columns", [field]);
    }
    resolved[field] = index;
  }
  return resolved;
}

function mapRows(matrix: readonly unknown[][]): RosterRow[] {
  if (matrix.length === 0) {
    throw new RosterSpreadsheetError("missing_columns", [...ROSTER_FIELDS]);
  }
  const headers = (matrix[0] ?? []).map(normalizeHeader);
  const indexes = resolveColumnIndexes(headers);
  return matrix.slice(1).map((row) => ({
    firstName: sanitizeName(coerceCellValue(row[indexes.firstName])),
    lastName: sanitizeName(coerceCellValue(row[indexes.lastName])),
    email: coerceCellValue(row[indexes.email]),
  }));
}

function worksheetMatrix(worksheet: Worksheet): unknown[][] {
  const matrix: unknown[][] = [];
  worksheet.eachRow((row) => {
    const values = row.values;
    matrix.push(
      Array.isArray(values)
        ? Array.from(values.slice(1))
        : Object.values(values),
    );
  });
  return matrix;
}

function hasContent(matrix: readonly unknown[][]): boolean {
  return matrix.some((row) =>
    row.some((cell) => coerceCellValue(cell).length > 0),
  );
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
  let matrix: unknown[][] = [];
  for (const worksheet of workbook.worksheets) {
    const candidate = worksheetMatrix(worksheet);
    if (hasContent(candidate)) {
      matrix = candidate;
      break;
    }
  }
  return mapRows(matrix);
}
