export type RosterRow = Readonly<{
  firstName: string;
  lastName: string;
  email: string;
}>;

export type RosterValidationError =
  | "MISSING_FIRST_NAME"
  | "MISSING_LAST_NAME"
  | "MISSING_EMAIL"
  | "INVALID_EMAIL"
  | "TOO_LONG";

export type RosterValidationResult = Readonly<{
  row: RosterRow;
  errors: readonly RosterValidationError[];
}>;

function removeFormulaPrefix(value: string): string {
  let cleaned = value.replace(/[\t\r]/g, "");
  while (/^[=+\-@]/.test(cleaned)) cleaned = cleaned.slice(1);
  return cleaned;
}

function normalizeName(value: string): string {
  return removeFormulaPrefix(value)
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeRosterRow(row: RosterRow): RosterRow {
  return {
    firstName: normalizeName(row.firstName),
    lastName: normalizeName(row.lastName),
    email: row.email.trim().toLowerCase(),
  };
}

function isPracticalEmail(email: string): boolean {
  if (email.length > 254) return false;
  const [local, domain, extra] = email.split("@");
  if (
    extra !== undefined ||
    !local ||
    !domain ||
    local.length > 64 ||
    local.startsWith(".") ||
    local.endsWith(".") ||
    local.includes("..") ||
    !/^[A-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)
  ) {
    return false;
  }
  const labels = domain.split(".");
  return (
    labels.length > 1 &&
    labels.every(
      (label) =>
        label.length > 0 &&
        label.length <= 63 &&
        /^[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?$/i.test(label),
    )
  );
}

export function validateRosterRow(row: RosterRow): RosterValidationResult {
  const normalized = normalizeRosterRow(row);
  const errors: RosterValidationError[] = [];
  if (!normalized.firstName) errors.push("MISSING_FIRST_NAME");
  else if (normalized.firstName.length > 100) errors.push("TOO_LONG");
  if (!normalized.lastName) errors.push("MISSING_LAST_NAME");
  else if (normalized.lastName.length > 100) errors.push("TOO_LONG");
  if (!normalized.email) errors.push("MISSING_EMAIL");
  else if (!isPracticalEmail(normalized.email)) errors.push("INVALID_EMAIL");
  return { row: normalized, errors };
}
