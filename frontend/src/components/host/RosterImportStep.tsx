"use client";

import { useMemo, useState, type ChangeEvent } from "react";
import { M3Banner, M3Button, M3TextField } from "@/components/ui/primitives";
import { useT } from "@/lib/i18n";
import { stationsApi } from "@/lib/api/stations";
import { ApiError } from "@/lib/api/client";
import {
  normalizeEmail,
  sanitizeName,
  validateRosterRow,
  type RosterRow,
} from "@/lib/shared/roster";
import { parseRosterFile, MAX_ROSTER_FILE_BYTES, RosterSpreadsheetError, type RosterField } from "@/lib/roster/spreadsheet";
import { SavedRosterPreview } from "./SavedRosterPreview";

type ImportRow = RosterRow &
  Readonly<{
    id: string;
    excluded: boolean;
    serverErrors: readonly string[];
  }>;

type ChunkResult = Readonly<{
  chunk: number;
  stored: number;
  rejected: number;
}>;

function duplicateRowIds(rows: readonly ImportRow[]): Set<string> {
  const grouped = new Map<string, string[]>();
  for (const row of rows) {
    if (row.excluded) continue;
    const email = normalizeEmail(row.email);
    if (!email) continue;
    const ids = grouped.get(email) ?? [];
    ids.push(row.id);
    grouped.set(email, ids);
  }
  return new Set(
    [...grouped.values()].filter((ids) => ids.length > 1).flat(),
  );
}

function rowErrors(
  row: ImportRow,
  duplicateIds: ReadonlySet<string>,
): readonly string[] {
  const result = validateRosterRow(row);
  return [
    ...result.errors,
    ...(duplicateIds.has(row.id) ? ["DUPLICATE_EMAIL"] : []),
    ...row.serverErrors,
  ];
}

const validationMessageKeys: Readonly<Record<string, string>> = {
  INVALID_EMAIL: "roster.reason.invalid_email",
  MISSING_FIRST_NAME: "roster.reason.missing_first_name",
  MISSING_LAST_NAME: "roster.reason.missing_last_name",
  MISSING_EMAIL: "roster.reason.missing_email",
  TOO_LONG: "roster.reason.too_long",
  DUPLICATE_EMAIL: "roster.reason.duplicate_in_batch",
  DUPLICATE_IN_BATCH: "roster.reason.duplicate_in_batch",
  DUPLICATE_EXISTING: "roster.reason.duplicate_existing",
};

const rosterFieldLabelKeys: Readonly<Record<RosterField, string>> = {
  firstName: "roster.field.firstName",
  lastName: "roster.field.lastName",
  email: "roster.field.email",
};

function validationMessageKey(reason: string): string {
  return validationMessageKeys[reason] ?? "roster.reason.server_rejected";
}

export function RosterImportStep({
  stationId,
}: Readonly<{ stationId: string }>) {
  const t = useT();
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [chunkResults, setChunkResults] = useState<readonly ChunkResult[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | RosterSpreadsheetError | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [savedRefresh, setSavedRefresh] = useState(0);
  const [individual, setIndividual] = useState<RosterRow>({
    firstName: "",
    lastName: "",
    email: "",
  });
  const duplicateIds = useMemo(() => duplicateRowIds(rows), [rows]);
  const invalidCount = rows.filter(
    (row) => !row.excluded && rowErrors(row, duplicateIds).length > 0,
  ).length;
  const validCount = rows.filter(
    (row) => !row.excluded && rowErrors(row, duplicateIds).length === 0,
  ).length;

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (file.size > MAX_ROSTER_FILE_BYTES) {
      setError("errors.roster.file_too_large");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const parsed = await parseRosterFile(file);
      setRows(
        parsed.map((row, index) => ({
          ...row,
          id: `${file.name}-${index}`,
          excluded: false,
          serverErrors: [],
        })),
      );
      setChunkResults([]);
    } catch (failure) {
      setError(
        failure instanceof RosterSpreadsheetError
          ? failure
          : failure instanceof Error
            ? failure.message
            : "errors.roster.validation",
      );
    } finally {
      setBusy(false);
    }
  }

  function updateRow(id: string, patch: Partial<RosterRow>) {
    const safePatch = {
      ...patch,
      ...(patch.firstName !== undefined
        ? { firstName: sanitizeName(patch.firstName) }
        : {}),
      ...(patch.lastName !== undefined
        ? { lastName: sanitizeName(patch.lastName) }
        : {}),
    };
    setRows((current) =>
      current.map((row) =>
        row.id === id ? { ...row, ...safePatch, serverErrors: [] } : row,
      ),
    );
  }

  async function importValid() {
    const valid = rows
      .filter((row) => !row.excluded && rowErrors(row, duplicateIds).length === 0)
      .flatMap((row) => {
        const validation = validateRosterRow(row);
        return validation.ok && validation.value
          ? [{ id: row.id, payload: validation.value }]
          : [];
      });
    setBusy(true);
    setError(null);
    setNotice(null);
    setChunkResults([]);
    try {
      for (let index = 0; index < valid.length; index += 500) {
        const chunk = valid.slice(index, index + 500);
        const response = await stationsApi.importRoster(
          stationId,
          chunk.map((row) => row.payload),
        );
        const rejected = new Map<string, readonly string[]>();
        for (const invalid of response.invalid) {
          const row = chunk[invalid.index];
          if (!row) throw new Error("errors.roster.invalidImportResponse");
          rejected.set(row.id, invalid.errors);
        }
        const chunkNumber = Math.floor(index / 500) + 1;
        setChunkResults((current) => [
          ...current,
          {
            chunk: chunkNumber,
            stored: response.stored,
            rejected: response.invalid.length,
          },
        ]);
        const chunkIds = new Set(chunk.map((row) => row.id));
        setRows((current) =>
          current.flatMap((row) => {
            if (!chunkIds.has(row.id)) return [row];
            const serverErrors = rejected.get(row.id);
            return serverErrors ? [{ ...row, serverErrors }] : [];
          }),
        );
      }
    } catch (failure) {
      setError(
        failure instanceof ApiError
          ? failure.key
          : failure instanceof Error &&
              failure.message === "errors.roster.invalidImportResponse"
            ? failure.message
            : "errors.roster.createFailed",
      );
    } finally {
      setBusy(false);
      setSavedRefresh((current) => current + 1);
    }
  }

  async function addIndividual() {
    const result = validateRosterRow({
      ...individual,
      firstName: sanitizeName(individual.firstName),
      lastName: sanitizeName(individual.lastName),
    });
    if (!result.ok || !result.value) {
      setError("errors.roster.validation");
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const response = await stationsApi.addRosterMember(
        stationId,
        result.value,
      );
      setIndividual({ firstName: "", lastName: "", email: "" });
      setNotice(
        t("roster.addedConfirmation", { email: response.member.email }),
      );
      setSavedRefresh((current) => current + 1);
    } catch (failure) {
      setError(
        failure instanceof ApiError ? failure.key : "errors.roster.createFailed",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="roster-import">
      {error && (
        <M3Banner variant="error">
          {error instanceof RosterSpreadsheetError
            ? t(error.message, {
                fields: error.fields
                  .map((field) => t(rosterFieldLabelKeys[field]))
                  .join(", "),
              })
            : t(error)}
        </M3Banner>
      )}
      <label className="station-image-uploader__file">
        <span>{t("roster.uploadFile")}</span>
        <input
          type="file"
          accept=".xlsx,.csv"
          aria-label={t("roster.uploadFile")}
          onChange={(event) => void handleFile(event)}
        />
      </label>
      <p className="roster-import__help">{t("roster.uploadHelp")}</p>
      <p aria-live="polite">
        {t("roster.summary", {
          valid: validCount,
          invalid: invalidCount,
          duplicates: duplicateIds.size,
        })}
      </p>
      {rows.length > 0 && (
        <div className="roster-table-wrap">
          <table className="roster-table">
            <caption>{t("roster.validationTable")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("roster.firstName")}</th>
                <th scope="col">{t("roster.lastName")}</th>
                <th scope="col">{t("roster.email")}</th>
                <th scope="col">{t("roster.reasonHeader")}</th>
                <th scope="col">{t("roster.exclude")}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const errors = rowErrors(row, duplicateIds);
                return (
                  <tr
                    key={row.id}
                    className={errors.length > 0 ? "roster-row--invalid" : undefined}
                  >
                    <td>
                      <input
                        aria-label={t("roster.firstName")}
                        aria-invalid={errors.some((reason) => reason.includes("FIRST_NAME"))}
                        value={row.firstName}
                        onChange={(event) =>
                          updateRow(row.id, { firstName: event.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        aria-label={t("roster.lastName")}
                        aria-invalid={errors.some((reason) => reason.includes("LAST_NAME"))}
                        value={row.lastName}
                        onChange={(event) =>
                          updateRow(row.id, { lastName: event.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      <input
                        aria-label={t("roster.email")}
                        aria-invalid={errors.some((reason) => reason.includes("EMAIL"))}
                        value={row.email}
                        onChange={(event) =>
                          updateRow(row.id, { email: event.currentTarget.value })
                        }
                      />
                    </td>
                    <td>
                      {errors.map((reason) => t(validationMessageKey(reason))).join(", ")}
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={t("roster.excludeRow")}
                        checked={row.excluded}
                        onChange={(event) => {
                          const excluded = event.currentTarget.checked;
                          setRows((current) =>
                            current.map((item) =>
                              item.id === row.id
                                ? { ...item, excluded }
                                : item,
                            ),
                          );
                        }}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      <M3Button
        type="button"
        loading={busy}
        disabled={validCount === 0 || busy}
        onClick={() => void importValid()}
      >
        {t("roster.importValid")}
      </M3Button>
      {chunkResults.length > 0 && (
        <ul aria-live="polite" aria-label={t("roster.importResults")}>
          {chunkResults.map((result) => (
            <li key={result.chunk}>{t("roster.chunkResult", result)}</li>
          ))}
        </ul>
      )}
      <form
        className="roster-add-member"
        onSubmit={(event) => {
          event.preventDefault();
          void addIndividual();
        }}
      >
        <M3TextField
          label={t("roster.firstName")}
          value={individual.firstName}
          onChange={(event) => {
            const firstName = event.currentTarget.value;
            setIndividual((current) => ({
              ...current,
              firstName,
            }));
          }}
          required
        />
        <M3TextField
          label={t("roster.lastName")}
          value={individual.lastName}
          onChange={(event) => {
            const lastName = event.currentTarget.value;
            setIndividual((current) => ({
              ...current,
              lastName,
            }));
          }}
          required
        />
        <M3TextField
          label={t("roster.email")}
          value={individual.email}
          onChange={(event) => {
            const email = event.currentTarget.value;
            setIndividual((current) => ({
              ...current,
              email,
            }));
          }}
          type="email"
          required
        />
        <M3Button type="submit" loading={busy} disabled={busy}>
          {t("roster.addIndividual")}
        </M3Button>
      </form>
      {notice && (
        <p className="roster-import__notice" role="status">
          {notice}
        </p>
      )}
      <SavedRosterPreview stationId={stationId} refreshKey={savedRefresh} />
    </div>
  );
}
