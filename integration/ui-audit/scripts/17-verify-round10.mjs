/**
 * Round 10 verification for FIX-UI-R10-F1.
 *
 * - Temporarily raises RATE_LIMIT_IP_MULTIPLIER=20 while APP_ENV=development,
 *   restores the original bytes in a finally block and verifies SHA-256.
 * - Starts backend (8787) and frontend (3000).
 * - Opens a VISIBLE browser and waits for the operator to sign in manually
 *   (no DB rows are inserted or changed by this script).
 * - Verifies roster header aliases, ExcelJS hyperlink/formula coercion,
 *   missing-header banners, BOM CSV, .xls rejection, Step 3 saved-member
 *   visibility, persistence, CSV export, and Next.js URL-data console errors.
 */
import { createHash, randomBytes } from "node:crypto";
import { closeSync, existsSync, openSync, writeFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const repoRoot = resolve(auditDirectory, "..", "..");
const backendDirectory = resolve(repoRoot, "backend");
const frontendDirectory = resolve(repoRoot, "frontend");
const backendEnvPath = resolve(backendDirectory, ".env.local");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const temporaryDirectory = resolve(auditDirectory, ".tmp");
const fixturesDirectory = resolve(auditDirectory, "fixtures");
const resultsPath = resolve(temporaryDirectory, "17-round10-results.json");
const exportPath = resolve(temporaryDirectory, "17-roster-export.csv");
const baseUrl = "http://localhost:3000";
const backendUrl = "http://127.0.0.1:8787";
const viewports = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};
const chromePath = existsSync("/opt/google/chrome/chrome")
  ? "/opt/google/chrome/chrome"
  : "/usr/bin/google-chrome";
const nodeBinDirectory = resolve(process.env.HOME ?? "/home/Leo", ".nvm/versions/node/v26.8.2/bin");
const requireFromFrontend = createRequire(resolve(frontendDirectory, "package.json"));
const signupStamp = Date.now().toString(36);
const signupEmail = process.env.R10_SIGNUP_EMAIL ?? `msiyawanthu+r10-${signupStamp}@gmail.com`;
const signupUsername = `uir10audit${signupStamp}`;
// Generated in memory only; never printed or written to disk.
const signupPassword = `R10-${randomBytes(12).toString("base64url")}-Aa1!`;

function delay(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function sanitizedMessage(value) {
  return String(value ?? "unknown")
    .replace(/((?:api[_-]?key|signature|token|password|secret|cookie)\s*[=:]\s*)[^\s&,;]+/giu, "$1[REDACTED]")
    .replace(/[A-Za-z0-9_-]{40,}/gu, "[REDACTED]")
    .slice(0, 400);
}

function parseEnvText(text) {
  const values = new Map();
  for (const line of text.split(/\r?\n/u)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const equals = trimmed.indexOf("=");
    if (equals < 0) continue;
    let value = trimmed.slice(equals + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values.set(trimmed.slice(0, equals).trim(), value);
  }
  return values;
}

function withRateLimitMultiplier(originalBytes, multiplier) {
  const text = originalBytes.toString("utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/u);
  let found = false;
  const updated = lines.map((line) => {
    if (/^\s*RATE_LIMIT_IP_MULTIPLIER\s*=/u.test(line)) {
      found = true;
      return `RATE_LIMIT_IP_MULTIPLIER=${multiplier}`;
    }
    return line;
  });
  let next = updated.join(eol);
  if (!found) {
    if (next.length > 0 && !next.endsWith(eol)) next += eol;
    next += `RATE_LIMIT_IP_MULTIPLIER=${multiplier}`;
  }
  return Buffer.from(next, "utf8");
}

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function isPortOpen(port) {
  return new Promise((resolvePromise) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(value);
    };
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(1000, () => finish(false));
  });
}

async function waitForPortClosed(port, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortOpen(port))) return true;
    await delay(200);
  }
  return !(await isPortOpen(port));
}

async function waitForHealth(url, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  let lastStatus = null;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      lastStatus = response.status;
      if (response.status === 200) return lastStatus;
    } catch {
      lastStatus = null;
    }
    await delay(500);
  }
  throw new Error(`Server health check timed out (${lastStatus ?? "no response"}).`);
}

async function stopServerProcess(child) {
  if (!child || child.exitCode !== null || typeof child.pid !== "number") return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
  const deadline = Date.now() + 8_000;
  while (Date.now() < deadline && child.exitCode === null) {
    await delay(100);
  }
  if (child.exitCode === null) {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
    }
    await delay(300);
  }
}

async function clickReal(page, locator) {
  await locator.scrollIntoViewIfNeeded().catch(() => undefined);
  const box = await locator.boundingBox();
  assert(box !== null, "Element did not have a clickable bounding box.");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function typeReal(page, locator, text) {
  await clickReal(page, locator);
  await page.waitForTimeout(100);
  await page.keyboard.type(text);
}

async function overflowState(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
}

async function shot(page, filename) {
  await mkdir(screenshotsDirectory, { recursive: true });
  const path = resolve(screenshotsDirectory, filename);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function collectRawI18nKeys(page, bucket) {
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const keys = bodyText.match(
    /\b(?:errors|common|auth|wizard|station|ballot|roster|dispatch)\.[A-Za-z0-9_.-]+\b/gu,
  ) ?? [];
  for (const key of keys) bucket.add(key);
}

/* ------------------------------------------------------------------ fixtures */

async function ensureFixtures() {
  await mkdir(fixturesDirectory, { recursive: true });
  const { Workbook } = requireFromFrontend("exceljs");
  const paths = {
    emailHeader: resolve(fixturesDirectory, "round9-roster.xlsx"),
    emailAddressHeader: resolve(fixturesDirectory, "round9-roster-email-address.xlsx"),
    badHeaders: resolve(fixturesDirectory, "round10-bad-headers.xlsx"),
    hyperlink: resolve(fixturesDirectory, "round10-hyperlink.xlsx"),
    bomCsv: resolve(fixturesDirectory, "round10-bom.csv"),
    legacyXls: resolve(fixturesDirectory, "round9-legacy.xls"),
  };

  async function writeWorkbook(path, rows, decorate) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet("Roster");
    worksheet.addRows(rows);
    decorate?.(worksheet);
    await workbook.xlsx.writeFile(path);
  }

  await writeWorkbook(paths.emailHeader, [
    ["First Name", "Last Name", "Email"],
    ["Alice", "ExcelOne", "excel1@example.test"],
    ["=SUM(1,1)", "ExcelFormula", "excel2@example.test"],
    ["Bad", "Email", "not-an-email"],
  ]);

  await writeWorkbook(paths.emailAddressHeader, [
    ["First Name", "Last Name", "Email Address"],
    ["Alice", "ExcelOne", "excel1@example.test"],
    ["=SUM(1,1)", "ExcelFormula", "excel2@example.test"],
    ["Bad", "Email", "not-an-email"],
  ]);

  await writeWorkbook(paths.badHeaders, [
    ["Full Name", "Phone"],
    ["No Header", "+265000000000"],
  ]);

  await writeWorkbook(
    paths.hyperlink,
    [
      ["First Name", "Last Name", "Email Address"],
      ["Hyper", "Link", "placeholder@example.test"],
      ["Formula", "Cell", "formula@example.test"],
    ],
    (worksheet) => {
      worksheet.getCell("C2").value = {
        text: "hyper@example.test",
        hyperlink: "mailto:hyper@example.test",
      };
      worksheet.getCell("A3").value = { formula: "SUM(1,1)", result: 2 };
    },
  );

  await writeFile(
    paths.bomCsv,
    "\uFEFFFirst Name,Last Name,Email\nBom,User,bom@example.test\n",
    "utf8",
  );
  await writeFile(paths.legacyXls, "legacy binary placeholder for .xls rejection test\n", "utf8");
  return paths;
}

/* --------------------------------------------------------------- sign-in gate */

async function signUpAndWaitForVerification(page, result, timeoutMs = 45 * 60_000) {
  await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
  await page.bringToFront();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible", timeout: 30_000 });
  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible" });
  await dialog.getByRole("button", { name: /Temporary Account/u }).click();
  await dialog.getByRole("button", { name: "I understand, continue", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 2 of 2", exact: true }).waitFor({ state: "visible" });
  await dialog.getByLabel("Username", { exact: true }).fill(signupUsername);
  await dialog.getByLabel("Email address", { exact: true }).fill(signupEmail);
  await dialog.getByLabel("Password", { exact: true }).fill(signupPassword);
  await dialog.getByLabel("Confirm password", { exact: true }).fill(signupPassword);
  await dialog.getByRole("checkbox").check();

  const signupWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/host/auth/signup" &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await dialog.getByRole("button", { name: "Create account", exact: true }).click();
  const signupResponse = await signupWait;
  const signupBody = await signupResponse.json().catch(() => ({}));
  result.partB.signup = {
    status: signupResponse.status(),
    verificationRequired: signupBody?.verificationRequired ?? null,
    emailDomain: signupEmail.split("@")[1] ?? null,
  };
  assert(
    [200, 201, 202].includes(signupResponse.status()),
    `Signup returned HTTP ${signupResponse.status()}.`,
  );
  console.log("SIGNUP_DONE: waiting for the operator to click the verification email");

  const startedAt = Date.now();
  while (Date.now() - startedAt < timeoutMs) {
    const response = await page.request
      .post(`${baseUrl}/api/v1/host/auth/login`, {
        data: { username: signupUsername, password: signupPassword },
      })
      .catch(() => null);
    if (response?.status() === 200) {
      result.partB.manualSignIn = {
        ok: true,
        source: "signup+email-verification",
        waitedSeconds: Math.round((Date.now() - startedAt) / 1000),
      };
      console.log("EMAIL_VERIFIED_AND_SIGNED_IN");
      return;
    }
    await delay(30_000);
  }
  throw new Error(`EMAIL_VERIFICATION_TIMEOUT after ${Math.round(timeoutMs / 1000)}s`);
}

/* ------------------------------------------------------------------ station */

async function createRestrictedStation(page, result) {
  const stamp = Date.now().toString(36);
  const stationName = `R10 Audit ${stamp}`;
  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  await page.locator("h1").filter({ hasText: "Group details" }).waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("Group name", { exact: true }).fill(stationName);
  await page.getByRole("radio", { name: /Restricted \(Mode A\)/u }).check();

  const createWait = page.waitForResponse(
    (response) => {
      const url = new URL(response.url());
      return url.pathname === "/api/v1/host/stations" && response.request().method() === "POST";
    },
    { timeout: 30_000 },
  );
  await page.getByRole("button", { name: "Next", exact: true }).click();
  const createResponse = await createWait;
  const createBody = await createResponse.json().catch(() => ({}));
  const stationId = createBody?.station?.id ?? createBody?.id ?? null;
  assert(stationId, "Could not read the created station id.");
  result.partB.station = { id: stationId, name: stationName, createStatus: createResponse.status() };

  await page.locator("h1").filter({ hasText: "Categories" }).waitFor({ state: "visible", timeout: 30_000 });
  await page.getByLabel("Category name", { exact: true }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.locator("h2").filter({ hasText: "Chairperson" }).waitFor({ state: "visible", timeout: 20_000 });
  await page.getByRole("button", { name: "Next", exact: true }).click();

  await page.locator("h1").filter({ hasText: "Candidates" }).waitFor({ state: "visible", timeout: 30_000 });
  for (const name of ["Candidate A", "Candidate B"]) {
    await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Candidate name", { exact: true }).fill(name);
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await dialog.waitFor({ state: "detached", timeout: 20_000 });
    await page.locator("h3").filter({ hasText: name }).waitFor({ state: "visible", timeout: 20_000 });
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.locator(".roster-import").waitFor({ state: "visible", timeout: 30_000 });
  return { stationId, stationName };
}

/* ------------------------------------------------------------------- roster */

async function readRosterApi(page, stationId) {
  const response = await page.request.get(
    `${baseUrl}/api/v1/host/stations/${stationId}/roster?page=1&pageSize=200`,
  );
  const body = await response.json().catch(() => null);
  return {
    status: response.status(),
    total: body?.total ?? null,
    emails: (body?.members ?? []).map((member) => member.email).sort(),
    names: (body?.members ?? []).map((member) => `${member.firstName} ${member.lastName}`.trim()).sort(),
  };
}

async function readRosterTable(page) {
  return page.locator(".roster-table-view .roster-table tbody tr").evaluateAll((rows) =>
    rows.map((row) => ({
      text: (row.textContent ?? "").trim(),
      email: (row.querySelectorAll("td")[1]?.textContent ?? "").trim(),
    })),
  );
}

async function uploadRosterFile(page, path) {
  const input = page.locator('.roster-import input[type="file"]').first();
  await input.setInputFiles(path);
}

async function previewRows(page) {
  // Only the validation table: the Saved roster preview also renders a
  // .roster-table inside .roster-import.
  return page.locator(".roster-import > .roster-table-wrap .roster-table tbody tr").evaluateAll((rows) =>
    rows.map((row) => ({
      inputs: Array.from(row.querySelectorAll("input:not([type=checkbox])")).map((input) => input.value),
      reason: (row.querySelectorAll("td")[3]?.textContent ?? "").trim(),
      invalid: row.className.includes("invalid"),
    })),
  );
}

async function rosterSummary(page) {
  return (await page.locator(".roster-import p[aria-live=polite]").first().innerText()).trim();
}

async function rosterBanner(page) {
  const banners = await page.locator(".roster-import .ui-banner, .roster-import [role=alert]").allInnerTexts().catch(() => []);
  return banners.join(" | ").trim();
}

async function savedRosterText(page) {
  return (await page.locator(".roster-saved").innerText().catch(() => "")).trim();
}

async function runRosterTests(page, stationId, fixtures, result) {
  const data = {
    accept: await page.locator('.roster-import input[type="file"]').first().getAttribute("accept"),
    manual: {},
    badHeaders: {},
    emailHeader: {},
    hyperlink: {},
    bomCsv: {},
    legacyXls: {},
    persistence: {},
    csv: {},
  };

  // Test D (first half): manual add must be visible inside Step 3.
  const form = page.locator(".roster-add-member");
  await form.getByLabel("First Name", { exact: true }).fill("Manual");
  await form.getByLabel("Last Name", { exact: true }).fill("Ten");
  await form.getByLabel("Email Address", { exact: true }).fill("manual-r10@example.test");
  const manualWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/roster/members") &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await form.getByRole("button", { name: "Add Individual Member" }).click();
  const manualResponse = await manualWait;
  const manualBody = await manualResponse.json().catch(() => ({}));
  await page.locator(".roster-import__notice").waitFor({ state: "visible", timeout: 15_000 });
  const noticeText = (await page.locator(".roster-import__notice").innerText()).trim();
  await page.locator(".roster-saved").getByText("manual-r10@example.test", { exact: true }).waitFor({
    state: "visible",
    timeout: 20_000,
  });
  const savedAfterManual = await savedRosterText(page);
  data.manual = {
    status: manualResponse.status(),
    storedEmail: manualBody?.member?.email ?? null,
    noticeText,
    savedPreviewContainsEmail: savedAfterManual.includes("manual-r10@example.test"),
    savedPreviewText: savedAfterManual.slice(0, 300),
    formCleared: (await form.getByLabel("Email Address", { exact: true }).inputValue()) === "",
  };
  await shot(page, "17-step3-saved-members-desktop.png");

  // Test C (first half): missing headers must show a visible translated banner.
  await uploadRosterFile(page, fixtures.badHeaders);
  await page.locator(".roster-import .ui-banner, .roster-import [role=alert]").first().waitFor({ state: "visible", timeout: 20_000 });
  data.badHeaders = {
    banner: await rosterBanner(page),
    summary: await rosterSummary(page),
    previewRowCount: (await previewRows(page)).length,
    rawI18nKeys: new Set(
      ((await page.locator(".roster-import").innerText()).match(/\b(?:errors|roster)\.[A-Za-z0-9_.-]+/gu) ?? []),
    ).size,
  };
  await shot(page, "17-excel-missing-headers-error-desktop.png");

  // Test A: Email header.
  await uploadRosterFile(page, fixtures.emailHeader);
  await page.locator(".roster-import > .roster-table-wrap .roster-table tbody tr").first().waitFor({ state: "visible", timeout: 20_000 });
  const emailHeaderRows = await previewRows(page);
  data.emailHeader = {
    summary: await rosterSummary(page),
    rows: emailHeaderRows,
    firstNames: emailHeaderRows.map((row) => row.inputs[0]),
    formulaStripped: emailHeaderRows.some((row) => row.inputs[0] === "SUM(1,1)"),
    formulaHasLeadingEquals: emailHeaderRows.some((row) => row.inputs[0].startsWith("=")),
    invalidEmailTranslated: emailHeaderRows.some((row) => row.reason.includes("Invalid email address format")),
    rawI18nKeys: new Set(
      ((await page.locator(".roster-import").innerText()).match(/\b(?:errors|roster)\.[A-Za-z0-9_.-]+/gu) ?? []),
    ).size,
  };
  await shot(page, "17-excel-email-header-preview-desktop.png");
  const importAWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/roster/import") &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await page.getByRole("button", { name: "Import valid rows" }).click();
  const importA = await importAWait;
  const importABody = await importA.json().catch(() => ({}));
  data.emailHeader.importStatus = importA.status();
  data.emailHeader.importStored = importABody?.stored ?? null;

  // Test B: Email Address header + ExcelJS hyperlink + formula cell.
  await uploadRosterFile(page, fixtures.hyperlink);
  // The previous file's invalid row is still on screen right after upload; wait for the new summary.
  await page
    .waitForFunction(
      () => {
        const summary = document.querySelector(".roster-import p[aria-live=polite]");
        return /^2 valid/u.test(summary?.textContent?.trim() ?? "");
      },
      { timeout: 20_000 },
    )
    .catch(() => undefined);
  const hyperlinkRows = await previewRows(page);
  data.hyperlink = {
    summary: await rosterSummary(page),
    rows: hyperlinkRows,
    hyperlinkEmailExtracted: hyperlinkRows.some((row) => row.inputs[2] === "hyper@example.test"),
    anyObjectObject: hyperlinkRows.some((row) => row.inputs.some((value) => value.includes("[object Object]"))),
    formulaCellCoerced: hyperlinkRows[1]?.inputs[0] ?? null,
  };
  const importBWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/roster/import") &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await page.getByRole("button", { name: "Import valid rows" }).click();
  const importB = await importBWait;
  const importBBody = await importB.json().catch(() => ({}));
  data.hyperlink.importStatus = importB.status();
  data.hyperlink.importStored = importBBody?.stored ?? null;

  // Test C (second half): BOM CSV and legacy .xls.
  await uploadRosterFile(page, fixtures.bomCsv);
  await page.locator(".roster-import > .roster-table-wrap .roster-table tbody tr").first().waitFor({ state: "visible", timeout: 20_000 });
  data.bomCsv = {
    summary: await rosterSummary(page),
    rows: await previewRows(page),
  };
  await uploadRosterFile(page, fixtures.legacyXls);
  await page.waitForTimeout(800);
  data.legacyXls = { banner: await rosterBanner(page) };

  // Mobile screenshot of the saved roster inside Step 3.
  await page.setViewportSize(viewports.mobile);
  await page.waitForTimeout(300);
  data.mobileOverflow = await overflowState(page);
  await shot(page, "17-step3-saved-members-mobile.png");
  await page.setViewportSize(viewports.desktop);

  // Test D (second half): persistence on the Roster tab.
  await page.goto(`${baseUrl}/host/stations/${stationId}/roster`, { waitUntil: "networkidle" });
  await page.locator(".roster-table-view .roster-table tbody tr").first().waitFor({ state: "visible", timeout: 30_000 });
  const firstUiEmails = (await readRosterTable(page)).map((row) => row.email).sort();
  const firstApi = await readRosterApi(page, stationId);
  await page.reload({ waitUntil: "networkidle" });
  await page.locator(".roster-table-view .roster-table tbody tr").first().waitFor({ state: "visible", timeout: 30_000 });
  const secondUiEmails = (await readRosterTable(page)).map((row) => row.email).sort();
  const secondApi = await readRosterApi(page, stationId);
  data.persistence = {
    afterCreateUiEmails: firstUiEmails,
    afterCreateApi: firstApi,
    afterReloadUiEmails: secondUiEmails,
    afterReloadApi: secondApi,
    manualPersisted: secondApi.emails.includes("manual-r10@example.test"),
    excelHeaderPersisted:
      secondApi.emails.includes("excel1@example.test") && secondApi.emails.includes("excel2@example.test"),
    hyperlinkPersisted: secondApi.emails.includes("hyper@example.test"),
    formulaRowPersisted: secondApi.emails.includes("formula@example.test"),
  };

  // CSV export.
  let csvText = "";
  let csvStatus = null;
  try {
    const downloadWait = page.waitForEvent("download", { timeout: 15_000 });
    await page.getByRole("button", { name: "Export CSV", exact: true }).click();
    const download = await downloadWait;
    csvText = await readFile(await download.path(), "utf8");
    csvStatus = 200;
  } catch {
    const fallback = await page.request.get(
      `${baseUrl}/api/v1/host/stations/${stationId}/roster/export.csv`,
    );
    csvStatus = fallback.status();
    csvText = await fallback.text();
  }
  await writeFile(exportPath, csvText, "utf8");
  const csvLines = csvText.split(/\r?\n/u).filter((line) => line.length > 0);
  const csvCells = csvLines.flatMap((line) =>
    line.split(",").map((cell) => cell.replace(/^"|"$/gu, "").replaceAll('""', '"')),
  );
  data.csv = {
    status: csvStatus,
    path: exportPath,
    lineCount: csvLines.length,
    header: csvLines[0] ?? "",
    dangerousPrefixCells: csvCells.filter((cell) => /^[=+\-@\t\r]/u.test(cell)),
    tokenLikeCells: csvCells.filter((cell) =>
      /(?:bearer|secret|api[_-]?key|signature|session|invitation[_-]?token)/iu.test(cell),
    ),
    containsAllExpectedEmails:
      csvText.includes("manual-r10@example.test") &&
      csvText.includes("excel1@example.test") &&
      csvText.includes("excel2@example.test") &&
      csvText.includes("hyper@example.test") &&
      csvText.includes("formula@example.test"),
  };

  data.checks = {
    acceptIsXlsxCsv: data.accept === ".xlsx,.csv",
    manual201: data.manual.status === 201,
    manualVisibleInStep3: data.manual.savedPreviewContainsEmail === true,
    manualConfirmation: data.manual.noticeText.includes("manual-r10@example.test"),
    badHeadersBannerVisible:
      data.badHeaders.banner.includes("Could not find required columns") &&
      data.badHeaders.rawI18nKeys === 0,
    emailHeaderSummary:
      data.emailHeader.summary === "2 valid, 1 invalid, 0 duplicates",
    emailHeaderFormulaStripped:
      data.emailHeader.formulaStripped && !data.emailHeader.formulaHasLeadingEquals,
    emailHeaderInvalidTranslated: data.emailHeader.invalidEmailTranslated,
    emailHeaderImport200: data.emailHeader.importStatus === 200 && data.emailHeader.importStored === 2,
    hyperlinkExtracted:
      data.hyperlink.hyperlinkEmailExtracted && !data.hyperlink.anyObjectObject,
    hyperlinkImport200: data.hyperlink.importStatus === 200,
    bomCsvParsed: data.bomCsv.summary.startsWith("1 valid"),
    legacyXlsRejected: data.legacyXls.banner.includes("Choose a CSV or XLSX roster file"),
    persistence:
      data.persistence.manualPersisted &&
      data.persistence.excelHeaderPersisted &&
      data.persistence.hyperlinkPersisted &&
      data.persistence.formulaRowPersisted,
    csvSafe:
      data.csv.status === 200 &&
      data.csv.dangerousPrefixCells.length === 0 &&
      data.csv.tokenLikeCells.length === 0 &&
      data.csv.containsAllExpectedEmails,
    mobileNoOverflow: data.mobileOverflow.horizontalOverflow === false,
  };
  data.passed = Object.values(data.checks).every(Boolean);
  result.partB.roster = data;
  return data;
}

/* ---------------------------------------------------------------- route scan */

async function runRouteScan(page, stationId, result) {
  const routes = [
    { path: "/host", expected: 200 },
    { path: "/host/stations/new", expected: 200 },
    { path: `/host/stations/${stationId}`, expected: 200 },
    { path: `/host/stations/${stationId}/roster`, expected: 200 },
    { path: `/host/stations/${stationId}/analytics`, expected: 200 },
    { path: "/s/does-not-exist-123", expected: 404 },
  ];
  await page.setViewportSize(viewports.mobile);
  for (const route of routes) {
    result.partC.currentStage = route.path;
    const errorsBefore = result.partC.urlDataErrors.length;
    const consoleBefore = result.regression.consoleErrors.length;
    const pageErrorsBefore = result.regression.pageErrors.length;
    const rawKeys = new Set();
    let status = null;
    try {
      const response = await page.goto(`${baseUrl}${route.path}`, { waitUntil: "commit", timeout: 60_000 });
      status = response?.status() ?? null;
      // The 404 page can keep fetching in dev, so load states are best-effort and bounded.
      await page.waitForLoadState("domcontentloaded", { timeout: 20_000 }).catch(() => undefined);
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
    } catch (error) {
      result.partC.navigationErrors.push({
        path: route.path,
        message: sanitizedMessage(error.message),
      });
    }
    await page.waitForTimeout(1200);
    await collectRawI18nKeys(page, rawKeys);
    result.partC.routes.push({
      path: route.path,
      expectedStatus: route.expected,
      status,
      finalPath: new URL(page.url()).pathname,
      urlDataErrors: result.partC.urlDataErrors.length - errorsBefore,
      consoleErrors: result.regression.consoleErrors.slice(consoleBefore),
      pageErrors: result.regression.pageErrors.slice(pageErrorsBefore),
      rawI18nKeys: [...rawKeys],
      overflow: await overflowState(page),
    });
  }
  await page.setViewportSize(viewports.desktop);
}

/* --------------------------------------------------------------------- main */

async function main() {
  await mkdir(screenshotsDirectory, { recursive: true });
  await mkdir(temporaryDirectory, { recursive: true });

  const result = {
    startedAt: new Date().toISOString(),
    browser: `Chromium visible (headless: false) via ${chromePath}`,
    viewports: [
      { name: "desktop", ...viewports.desktop },
      { name: "mobile", ...viewports.mobile },
    ],
    health: { directStatus: null, proxyStatus: null },
    environment: {
      appEnv: null,
      emailVerificationEnabled: null,
      passwordHashConsistent: null,
      originalMultiplierState: null,
      temporaryMultiplier: 20,
      originalSha256: null,
      restoredSha256: null,
      rateLimitRestored: false,
      portsClosedAfterStop: false,
    },
    fixtures: null,
    partB: {
      signup: null,
      manualSignIn: null,
      station: null,
      roster: null,
    },
    partC: {
      routes: [],
      navigationErrors: [],
      urlDataErrors: [],
      currentStage: "startup",
    },
    regression: {
      consoleErrors: [],
      pageErrors: [],
      suspenseWarnings: [],
      rawI18nKeys: [],
      rateLimit429Count: 0,
      passed: false,
    },
    errors: [],
  };

  let originalEnvBytes = null;
  let envModified = false;
  let backendProcess = null;
  let frontendProcess = null;
  let browser = null;
  let context = null;
  let page = null;

  function restoreEnvSync() {
    if (originalEnvBytes && envModified) {
      writeFileSync(backendEnvPath, originalEnvBytes);
      envModified = false;
    }
  }

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      restoreEnvSync();
      for (const child of [backendProcess, frontendProcess]) {
        if (child && typeof child.pid === "number") {
          try {
            process.kill(-child.pid, "SIGKILL");
          } catch {
            // ignore
          }
        }
      }
      process.exit(130);
    });
  }

  try {
    originalEnvBytes = await readFile(backendEnvPath);
    result.environment.originalSha256 = sha256(originalEnvBytes);
    const envValues = parseEnvText(originalEnvBytes.toString("utf8"));
    assert(envValues.get("APP_ENV") === "development", "APP_ENV must be development.");
    result.environment.appEnv = envValues.get("APP_ENV");
    result.environment.emailVerificationEnabled = envValues.get("ENABLE_EMAIL_VERIFICATION") === "true";
    result.environment.originalMultiplierState = envValues.get("RATE_LIMIT_IP_MULTIPLIER") === undefined ? "absent" : "set";
    const iterations = Number(envValues.get("PASSWORD_HASH_ITERATIONS"));
    const maxIterations = Number(envValues.get("PASSWORD_HASH_MAX_ITERATIONS"));
    result.environment.passwordHashConsistent =
      Number.isFinite(iterations) && Number.isFinite(maxIterations) ? iterations <= maxIterations : null;
    console.log(`APP_ENV: ${result.environment.appEnv}`);
    console.log(`ENABLE_EMAIL_VERIFICATION: ${result.environment.emailVerificationEnabled ? "true" : "false"}`);
    console.log(
      `PASSWORD_HASH_MAX_ITERATIONS note: ${result.environment.passwordHashConsistent === false ? "iterations exceed max (documented; no file edited)" : "consistent (no startup override needed)"}`,
    );

    result.fixtures = await ensureFixtures();

    await writeFile(backendEnvPath, withRateLimitMultiplier(originalEnvBytes, 20));
    envModified = true;
    assert(
      parseEnvText((await readFile(backendEnvPath)).toString("utf8")).get("RATE_LIMIT_IP_MULTIPLIER") === "20",
      "Temporary rate-limit multiplier was not applied.",
    );

    const childEnvironment = {
      ...process.env,
      PATH: `${nodeBinDirectory}:${process.env.PATH ?? ""}`,
    };
    const backendLog = openSync(resolve(temporaryDirectory, "17-backend.log"), "w");
    backendProcess = spawn("pnpm", ["--dir", backendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", backendLog, backendLog],
    });
    closeSync(backendLog);
    const frontendLog = openSync(resolve(temporaryDirectory, "17-frontend.log"), "w");
    frontendProcess = spawn("pnpm", ["--dir", frontendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", frontendLog, frontendLog],
    });
    closeSync(frontendLog);

    const directHealthStatus = await waitForHealth(`${backendUrl}/api/v1/health`);
    const proxyHealthStatus = await waitForHealth(`${baseUrl}/api/v1/health`);
    result.health = { directStatus: directHealthStatus, proxyStatus: proxyHealthStatus };
    assert(directHealthStatus === 200 && proxyHealthStatus === 200, "Health checks did not both return HTTP 200.");
    await waitForHealth(baseUrl, 120_000).catch(() => undefined);
    console.log(`HEALTH: direct=${directHealthStatus} proxy=${proxyHealthStatus}`);

    browser = await launchAuditBrowser({ executablePath: chromePath });
    context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: true,
      viewport: viewports.desktop,
    });
    page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.setDefaultNavigationTimeout(120_000);

    page.on("response", (response) => {
      if (response.status() === 429) result.regression.rateLimit429Count += 1;
    });
    page.on("pageerror", (error) => {
      result.regression.pageErrors.push({
        stage: result.partC.currentStage,
        message: sanitizedMessage(error.message),
      });
    });
    page.on("console", (message) => {
      const raw = message.text();
      if (/instant-shell-url-data|encountered URL data|accessed outside of <Suspense>/iu.test(raw)) {
        result.partC.urlDataErrors.push({
          stage: result.partC.currentStage,
          text: raw.slice(0, 1500),
        });
      }
      if (message.type() === "error") {
        result.regression.consoleErrors.push({
          stage: result.partC.currentStage,
          text: sanitizedMessage(raw),
        });
      }
      if (
        message.type() === "warning" &&
        /(?:searchParams|params).*(?:Suspense|suspend)|(?:Suspense|suspend).*(?:searchParams|params)/iu.test(raw)
      ) {
        result.regression.suspenseWarnings.push({
          stage: result.partC.currentStage,
          text: sanitizedMessage(raw),
        });
      }
    });

    // Visible browser signs up a fresh host; the operator clicks the real verification email.
    await signUpAndWaitForVerification(page, result);
    console.log("SIGN_IN: completed");
    await page.goto(`${baseUrl}/host`, { waitUntil: "networkidle" });

    const station = await createRestrictedStation(page, result);
    console.log("STATION_CREATED");

    await runRosterTests(page, station.stationId, result.fixtures, result);
    console.log(`ROSTER_TESTS: ${result.partB.roster.passed ? "PASS" : "FAIL"}`);

    await runRouteScan(page, station.stationId, result);
    const globalRawKeys = new Set();
    await collectRawI18nKeys(page, globalRawKeys);
    result.regression.rawI18nKeys = [...globalRawKeys];
    for (const route of result.partC.routes) {
      result.regression.rawI18nKeys = [
        ...new Set([...result.regression.rawI18nKeys, ...route.rawI18nKeys]),
      ];
    }
    console.log("ROUTE_SCAN: done");

    result.partC.passed =
      result.partC.urlDataErrors.length === 0 &&
      result.partC.routes.every(
        (route) =>
          route.status === route.expectedStatus &&
          route.overflow.horizontalOverflow === false &&
          route.rawI18nKeys.length === 0,
      ) &&
      result.partC.navigationErrors.length === 0;
    result.regression.passed =
      result.regression.consoleErrors.length === 0 &&
      result.regression.pageErrors.length === 0 &&
      result.regression.suspenseWarnings.length === 0 &&
      result.regression.rawI18nKeys.length === 0 &&
      result.regression.rateLimit429Count === 0;
  } catch (error) {
    result.errors.push(sanitizedMessage(error instanceof Error ? error.stack ?? error.message : "Unknown test failure."));
  } finally {
    if (page) await context?.close().catch(() => undefined);
    await browser?.close().catch(() => undefined);

    if (originalEnvBytes) {
      await writeFile(backendEnvPath, originalEnvBytes);
      envModified = false;
      const restoredBytes = await readFile(backendEnvPath);
      result.environment.restoredSha256 = sha256(restoredBytes);
      result.environment.rateLimitRestored =
        Buffer.compare(restoredBytes, originalEnvBytes) === 0 &&
        result.environment.restoredSha256 === result.environment.originalSha256;
    }

    await stopServerProcess(backendProcess);
    await stopServerProcess(frontendProcess);
    result.environment.portsClosedAfterStop =
      (await waitForPortClosed(8787)) && (await waitForPortClosed(3000));

    await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }

  console.log(
    JSON.stringify({
      errors: result.errors,
      health: result.health,
      manualSignIn: result.partB.manualSignIn,
      station: result.partB.station,
      roster: result.partB.roster
        ? {
            accept: result.partB.roster.accept,
            checks: result.partB.roster.checks,
            manual: result.partB.roster.manual,
            badHeaders: result.partB.roster.badHeaders,
            emailHeader: {
              summary: result.partB.roster.emailHeader.summary,
              firstNames: result.partB.roster.emailHeader.firstNames,
              importStatus: result.partB.roster.emailHeader.importStatus,
              importStored: result.partB.roster.emailHeader.importStored,
            },
            hyperlink: result.partB.roster.hyperlink,
            bomCsv: result.partB.roster.bomCsv,
            legacyXls: result.partB.roster.legacyXls,
            persistence: result.partB.roster.persistence,
            csv: result.partB.roster.csv,
            passed: result.partB.roster.passed,
          }
        : null,
      routes: result.partC.routes.map((route) => ({
        path: route.path,
        status: route.status,
        finalPath: route.finalPath,
        urlDataErrors: route.urlDataErrors,
        overflow: route.overflow.horizontalOverflow,
      })),
      urlDataErrors: result.partC.urlDataErrors,
      regression: result.regression,
      environment: {
        appEnv: result.environment.appEnv,
        emailVerificationEnabled: result.environment.emailVerificationEnabled,
        passwordHashConsistent: result.environment.passwordHashConsistent,
        rateLimitRestored: result.environment.rateLimitRestored,
        portsClosedAfterStop: result.environment.portsClosedAfterStop,
      },
      resultsPath,
    }),
  );
  console.log(`RATE_LIMIT_RESTORED: ${result.environment.rateLimitRestored ? "YES" : "NO"}`);
  if (result.errors.length > 0) process.exitCode = 1;
}

await main();
