export type RosterFieldError =
  | "MISSING_FIRST_NAME"
  | "MISSING_LAST_NAME"
  | "MISSING_EMAIL"
  | "INVALID_EMAIL"
  | "TOO_LONG"
  | "DUPLICATE_IN_BATCH";

export interface RosterRowInput {
  firstName?: unknown;
  lastName?: unknown;
  email?: unknown;
}

export interface ValidatedRosterRow {
  firstName: string;
  lastName: string;
  email: string;
}

export interface RosterRowValidation {
  ok: boolean;
  value?: ValidatedRosterRow;
  errors: RosterFieldError[];
}

export type RosterRow = ValidatedRosterRow;

export function normalizeEmail(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidEmail(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const email = normalizeEmail(value);
  if (email.length === 0 || email.length > 254) return false;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) return false;
  const [local, domain, ...extra] = email.split("@");
  const localPart = local ?? "";
  const domainPart = domain ?? "";
  return (
    extra.length === 0 &&
    Boolean(localPart) &&
    localPart.length <= 64 &&
    !localPart.startsWith(".") &&
    !localPart.endsWith(".") &&
    !localPart.includes("..") &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/iu.test(localPart) &&
    /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/iu.test(domainPart)
  );
}

export function sanitizeName(value: unknown): string {
  if (typeof value !== "string") return "";
  let result = value.replace(/[\u0000-\u001f\u007f]/gu, "");
  for (;;) {
    const trimmed = result.replace(/^\s+/u, "");
    const stripped = trimmed.replace(/^[=+\-@]+/u, "");
    if (stripped === result) break;
    result = stripped;
  }
  return result.replace(/\s+/gu, " ").trim();
}

export function sanitizeCsvText(value: unknown): string {
  if (typeof value !== "string") return "";
  let result = value.replace(/[\u0000-\u001f\u007f]/gu, "");
  for (;;) {
    const trimmed = result.replace(/^\s+/u, "");
    const stripped = trimmed.replace(/^[=+\-@]+/u, "");
    if (stripped === result) break;
    result = stripped;
  }
  return result.trim();
}

export function validateRosterRow(row: RosterRowInput): RosterRowValidation {
  const firstName = sanitizeName(row.firstName);
  const lastName = sanitizeName(row.lastName);
  const email = normalizeEmail(row.email);
  const errors: RosterFieldError[] = [];

  if (firstName.length === 0) errors.push("MISSING_FIRST_NAME");
  else if (firstName.length > 100) errors.push("TOO_LONG");
  if (lastName.length === 0) errors.push("MISSING_LAST_NAME");
  else if (lastName.length > 100) errors.push("TOO_LONG");
  if (email.length === 0) errors.push("MISSING_EMAIL");
  else if (email.length > 254 || !isValidEmail(email))
    errors.push("INVALID_EMAIL");

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, value: { firstName, lastName, email }, errors };
}

export function dedupeRows(rows: readonly RosterRowInput[]): {
  rows: RosterRowValidation[];
  duplicates: number[];
} {
  const seen = new Set<string>();
  const validated: RosterRowValidation[] = [];
  const duplicates: number[] = [];

  rows.forEach((row, index) => {
    const result = validateRosterRow(row);
    const email = normalizeEmail(row.email);
    if (result.ok && email && seen.has(email)) {
      duplicates.push(index);
      validated.push({ ok: false, errors: ["DUPLICATE_IN_BATCH"] });
    } else {
      if (result.ok) seen.add(email);
      validated.push(result);
    }
  });

  return { rows: validated, duplicates };
}

export function protectCsvCell(value: string): string {
  return sanitizeCsvText(value);
}

export function normalizeRosterRow(row: RosterRowInput): RosterRow {
  return {
    firstName: sanitizeName(row.firstName),
    lastName: sanitizeName(row.lastName),
    email: normalizeEmail(row.email),
  };
}
