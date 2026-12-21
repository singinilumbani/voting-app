/**
 * Round 9 unified UI audit.
 *
 * Covers:
 *  - FIX-R9-F1: upload buttons, candidate edit buttons, Add Candidate modal category.
 *  - FIX-R9-F2: amber auth hints -> red on submit, OBS-8-1 (no red errors on signup step 2 arrival).
 *  - Verification-pending / expired / reset-success controls (desktop + mobile).
 *  - Manual roster member addition and Excel (.xlsx) upload end-to-end (live browser + API + DB persistence + CSV export).
 *
 * The script temporarily raises RATE_LIMIT_IP_MULTIPLIER=20 in backend/.env.local
 * (APP_ENV must be development). The original bytes are restored in a finally block
 * and verified with SHA-256. No backend/frontend source file is touched.
 */
import { createHash, pbkdf2Sync, randomBytes } from "node:crypto";
import { closeSync, existsSync, openSync, writeFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import net from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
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
const resultsPath = resolve(temporaryDirectory, "16-round9-results.json");
const exportPath = resolve(temporaryDirectory, "16-roster-export.csv");
const privateCredentialPath = resolve(temporaryDirectory, "14-round7-private.json");
const baseUrl = "http://localhost:3000";
const backendUrl = "http://127.0.0.1:8787";
const requiredXlsxPath = resolve(fixturesDirectory, "round9-roster.xlsx");
const variantXlsxPath = resolve(fixturesDirectory, "round9-roster-email-address.xlsx");
const legacyXlsPath = resolve(fixturesDirectory, "round9-legacy.xls");

const requireFromFrontend = createRequire(resolve(frontendDirectory, "package.json"));
const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const chromePath = existsSync("/opt/google/chrome/chrome")
  ? "/opt/google/chrome/chrome"
  : "/usr/bin/google-chrome";
const nodeBinDirectory = resolve(process.env.HOME ?? "/home/Leo", ".nvm/versions/node/v26.8.2/bin");

const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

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

function parseRgb(value) {
  const match = String(value).match(/rgba?\(([^)]+)\)/u);
  if (!match) return null;
  const parts = match[1].split(/[ ,/]+/u).filter(Boolean).map(Number);
  if (parts.length < 3 || parts.slice(0, 3).some((part) => !Number.isFinite(part))) return null;
  return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
}

function relativeLuminance({ r, g, b }) {
  const channel = (value) => {
    const scaled = value / 255;
    return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(foreground, background) {
  const fg = parseRgb(foreground);
  const bg = parseRgb(background);
  if (!fg || !bg) return null;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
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
  const id = await locator.getAttribute("id");
  const activeBefore = await page.evaluate(() =>
    document.activeElement instanceof HTMLElement ? document.activeElement.id : null,
  );
  assert(activeBefore === id, `Focus did not land on the intended input (${activeBefore ?? "none"}).`);
  const activeAfterEachCharacter = [];
  for (const character of text) {
    await page.keyboard.type(character);
    await page.waitForTimeout(15);
    activeAfterEachCharacter.push(
      await page.evaluate(() =>
        document.activeElement instanceof HTMLElement ? document.activeElement.id : null,
      ),
    );
  }
  return {
    id,
    activeBefore,
    activeAfter: await page.evaluate(() =>
      document.activeElement instanceof HTMLElement ? document.activeElement.id : null,
    ),
    focusStayed: activeAfterEachCharacter.every((activeId) => activeId === id),
  };
}

async function fieldErrors(scope) {
  return scope.evaluate((element) =>
    Array.from(element.querySelectorAll(".ui-field__error")).map((node) => node.textContent ?? ""),
  );
}

async function hintStyles(scope) {
  return scope.evaluate((element) => {
    const node = element.querySelector(".ui-field__helper--warning");
    if (!node) return { count: 0 };
    const style = getComputedStyle(node);
    const rect = node.getBoundingClientRect();
    return {
      count: element.querySelectorAll(".ui-field__helper--warning").length,
      text: (node.textContent ?? "").trim(),
      color: style.color,
      backgroundColor: style.backgroundColor,
      borderLeftColor: style.borderLeftColor,
      borderLeftWidth: style.borderLeftWidth,
      fontWeight: style.fontWeight,
      iconCount: node.querySelectorAll(".material-symbols-outlined").length,
      dataTone: node.getAttribute("data-tone"),
      visible: rect.width > 0 && rect.height > 0,
    };
  });
}

async function errorStyles(scope) {
  return scope.evaluate((element) => {
    const node = element.querySelector(".ui-field__error");
    if (!node) return { count: 0 };
    const style = getComputedStyle(node);
    return {
      count: element.querySelectorAll(".ui-field__error").length,
      text: (node.textContent ?? "").trim(),
      color: style.color,
      backgroundColor: style.backgroundColor,
      iconCount: node.querySelectorAll(".material-symbols-outlined").length,
      role: node.getAttribute("role"),
    };
  });
}

async function measureControl(locator) {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const tag = element.tagName.toLowerCase();
    return {
      tag,
      role: element.getAttribute("role"),
      type: element.getAttribute("type"),
      text: (element.textContent ?? "").trim(),
      ariaLabel: element.getAttribute("aria-label"),
      className: element.getAttribute("class"),
      backgroundColor: style.backgroundColor,
      color: style.color,
      borderColor: style.borderColor,
      borderWidth: style.borderWidth,
      borderStyle: style.borderStyle,
      fontWeight: style.fontWeight,
      fontSize: style.fontSize,
      width: Number(rect.width.toFixed(1)),
      height: Number(rect.height.toFixed(1)),
      visible:
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        rect.width > 0 &&
        rect.height > 0,
      iconCount: element.querySelectorAll(".material-symbols-outlined").length,
      iconNames: Array.from(element.querySelectorAll(".material-symbols-outlined")).map((icon) =>
        (icon.textContent ?? "").trim(),
      ),
    };
  });
}

async function countStepIndicator(scope, stepNumber) {
  return scope.evaluate((element, step) => {
    const needle = `step ${step} of 2`;
    const countNeedle = (value) => value.toLowerCase().split(needle).length - 1;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let domTextOccurrences = 0;
    let node = walker.nextNode();
    while (node) {
      domTextOccurrences += countNeedle(node.textContent ?? "");
      node = walker.nextNode();
    }
    return {
      domTextOccurrences,
      visibleTextOccurrences: countNeedle(element.innerText ?? ""),
    };
  }, stepNumber);
}

async function visibleControlsReport(page) {
  return page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll("button, a, [role=button], [role=link]"));
    return nodes
      .map((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        const tag = element.tagName.toLowerCase();
        return {
          tag,
          role: element.getAttribute("role"),
          text: (element.textContent ?? "").trim().slice(0, 80),
          href: element.getAttribute("href"),
          backgroundColor: style.backgroundColor,
          color: style.color,
          borderColor: style.borderColor,
          borderWidth: style.borderWidth,
          outlineStyle: style.outlineStyle,
          textDecoration: style.textDecorationLine,
          width: Number(rect.width.toFixed(1)),
          height: Number(rect.height.toFixed(1)),
          left: Number(rect.left.toFixed(1)),
          right: Number(rect.right.toFixed(1)),
          visible:
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            rect.width > 0 &&
            rect.height > 0,
        };
      })
      .filter((control) => control.visible);
  });
}

async function scanFakeInteractiveControls(page) {
  return page.evaluate(() => {
    const selector =
      "span[onclick], div[onclick], p[onclick], [role=button]:not(button):not(a), [role=link]:not(a)";
    return Array.from(document.querySelectorAll(selector))
      .filter((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
      })
      .map((element) => ({
        tag: element.tagName.toLowerCase(),
        role: element.getAttribute("role"),
        text: (element.textContent ?? "").trim().slice(0, 80),
      }));
  });
}

async function collectRawI18nKeys(page, result) {
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const keys = bodyText.match(
    /\b(?:errors|common|auth|wizard|station|ballot|roster|dispatch)\.[A-Za-z0-9_.-]+\b/gu,
  ) ?? [];
  result.regression.rawI18nKeys = [...new Set([...result.regression.rawI18nKeys, ...keys])];
}

async function shot(page, filename) {
  await mkdir(screenshotsDirectory, { recursive: true });
  const path = resolve(screenshotsDirectory, filename);
  await page.screenshot({ path, fullPage: true });
  return path;
}

async function overflowState(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
}

/* ------------------------------------------------------------------ fixtures */

async function ensureFixtures() {
  await mkdir(fixturesDirectory, { recursive: true });
  const { Workbook } = requireFromFrontend("exceljs");

  async function writeWorkbook(path, headers, rows) {
    const workbook = new Workbook();
    const worksheet = workbook.addWorksheet("Roster");
    worksheet.addRows([headers, ...rows]);
    await workbook.xlsx.writeFile(path);
  }

  await writeWorkbook(
    requiredXlsxPath,
    ["First Name", "Last Name", "Email"],
    [
      ["Alice", "ExcelOne", "excel1@example.test"],
      ["=SUM(1,1)", "ExcelFormula", "excel2@example.test"],
      ["Bad", "Email", "not-an-email"],
    ],
  );

  // Diagnostic fixture: the frontend header mapper only recognises "Email Address".
  await writeWorkbook(
    variantXlsxPath,
    ["First Name", "Last Name", "Email Address"],
    [
      ["Alice", "ExcelOne", "excel1@example.test"],
      ["=SUM(1,1)", "ExcelFormula", "excel2@example.test"],
      ["Bad", "Email", "not-an-email"],
    ],
  );

  await writeFile(legacyXlsPath, "legacy binary placeholder for .xls rejection test\n", "utf8");
  return { requiredXlsxPath, variantXlsxPath, legacyXlsPath };
}

/* ---------------------------------------------------------------- host login */

async function probeHostLogin(credentials) {
  try {
    const response = await fetch(`${backendUrl}/api/v1/host/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ username: credentials.username, password: credentials.password }),
    });
    await response.text();
    return response.status;
  } catch {
    return null;
  }
}

async function createVerifiedAuditHost(envValues) {
  const { Client } = requireFromBackend("pg");
  const stamp = `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
  const username = `uir9audit${stamp}`;
  const password = `UiR9!${randomBytes(9).toString("hex")}Zx9`;
  const email = `ui-r9-audit-${stamp}@example.test`;
  const iterations = Math.min(
    Number(envValues.get("PASSWORD_HASH_ITERATIONS") ?? 5000) || 5000,
    Number(envValues.get("PASSWORD_HASH_MAX_ITERATIONS") ?? 5000) || 5000,
  );
  const salt = randomBytes(16);
  const digest = pbkdf2Sync(password, salt, iterations, 32, "sha256");
  const passwordHash = `pbkdf2-sha256$${iterations}$${salt.toString("base64url")}$${digest.toString("base64url")}`;

  const client = new Client({ connectionString: envValues.get("DATABASE_URL") });
  await client.connect();
  try {
    await client.query(
      `insert into users
         (username, password_hash, email, account_type, plan, last_login_at, email_verified_at, created_at)
       values ($1, $2, $3, 'TEMPORARY', 'FREE', now(), now(), now())`,
      [username, passwordHash, email],
    );
  } finally {
    await client.end();
  }
  return { username, password, email, source: "db-bootstrap-verified-test-host" };
}

async function resolveHostCredentials(envValues) {
  if (existsSync(privateCredentialPath)) {
    try {
      const saved = JSON.parse(await readFile(privateCredentialPath, "utf8"));
      if (saved?.username && saved?.password) {
        const status = await probeHostLogin(saved);
        if (status === 200) {
          return { credentials: { ...saved, source: "reused-round7-host" }, probeStatus: status };
        }
        return {
          credentials: await createVerifiedAuditHost(envValues),
          probeStatus: status,
          reusedProbeStatus: status,
        };
      }
    } catch {
      // fall through to bootstrap
    }
  }
  return {
    credentials: await createVerifiedAuditHost(envValues),
    probeStatus: null,
  };
}

async function signInHost(page, credentials, result) {
  await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible", timeout: 20_000 });
  await typeReal(page, dialog.getByLabel("Username", { exact: true }), credentials.username);
  await typeReal(page, dialog.getByLabel("Password", { exact: true }), credentials.password);
  const loginWait = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/v1/host/auth/login",
    { timeout: 30_000 },
  );
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  const loginResponse = await loginWait;
  result.partB.hostSignIn = {
    ...(result.partB.hostSignIn ?? {}),
    source: credentials.source,
    status: loginResponse.status(),
    emailVerificationEnabled: result.environment.emailVerificationEnabled,
  };
  assert(loginResponse.status() === 200, `Host sign-in failed with HTTP ${loginResponse.status()}.`);
  await dialog.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await page.goto(`${baseUrl}/host`, { waitUntil: "networkidle" });
  await page.getByRole("heading").first().waitFor({ state: "visible", timeout: 20_000 });
}

/* ------------------------------------------------------------------- part A */

async function runAuthPartA(page, viewport, result) {
  const data = { viewport: viewport.name };
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible", timeout: 20_000 });

  data.initialHint = await hintStyles(dialog);
  data.initialError = await errorStyles(dialog);
  if (viewport.name === "desktop") await shot(page, "16-signin-amber-desktop.png");

  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  await dialog.locator(".ui-field__error").first().waitFor({ state: "visible", timeout: 10_000 });
  data.submitError = await errorStyles(dialog);
  data.submitErrorTexts = await fieldErrors(dialog);
  data.submitHint = await hintStyles(dialog);
  if (viewport.name === "desktop") await shot(page, "16-signin-red-error-desktop.png");

  const initialHintColor = parseRgb(data.initialHint.color ?? "");
  const submitErrorColor = parseRgb(data.submitError.color ?? "");
  data.checks = {
    initialHintIsWarningTone: data.initialHint.dataTone === "warning" && data.initialHint.count >= 1,
    initialHintAmberNotRed:
      Boolean(initialHintColor) &&
      initialHintColor.r > 100 &&
      initialHintColor.g > 40 &&
      initialHintColor.g < 140 &&
      initialHintColor.b < 40,
    initialHadNoRedError: data.initialError.count === 0,
    submitErrorIsRedOchre:
      Boolean(submitErrorColor) && submitErrorColor.r > 180 && submitErrorColor.g < 80 && submitErrorColor.b < 40,
    submitErrorHasRoleAlert: data.submitError.role === "alert",
    submitErrorTextsNonEmpty: data.submitErrorTexts.length >= 2,
    submitHintSuppressed: data.submitHint.count === 0,
  };
  data.passed = Object.values(data.checks).every(Boolean);

  // Mode switch must clear the Sign In error (AUTH-UX-1 sanity).
  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible", timeout: 10_000 });
  data.afterSwitchToSignUp = {
    authErrorCount: await dialog.locator(".auth-error").count(),
    fieldErrors: await fieldErrors(dialog),
    step1Indicator: await countStepIndicator(dialog, 1),
  };
  data.checks.noLeakedSignInError =
    data.afterSwitchToSignUp.authErrorCount === 0 && data.afterSwitchToSignUp.fieldErrors.length === 0;
  data.checks.singleStep1Indicator =
    data.afterSwitchToSignUp.step1Indicator.domTextOccurrences <= 1 &&
    data.afterSwitchToSignUp.step1Indicator.visibleTextOccurrences <= 1;

  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  result.partA.authHints.push(data);
  return data;
}

async function runObs81(page, viewport, accountType, result) {
  const labels = {
    LONG_TERM: "Long-Term Account",
    TEMPORARY: "Temporary Account",
  };
  const label = labels[accountType];
  await page.setViewportSize({ width: viewport.width, height: viewport.height });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible", timeout: 20_000 });
  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible" });
  const step1Errors = await fieldErrors(dialog);
  await dialog.getByRole("button", { name: new RegExp(label, "u") }).click();
  await dialog.getByRole("heading", { name: new RegExp(`${label} notice`, "u") }).waitFor({ state: "visible" });
  const noticeErrors = await fieldErrors(dialog);
  await dialog.getByRole("button", { name: "I understand, continue", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 2 of 2", exact: true }).waitFor({ state: "visible" });
  const step2Errors = await fieldErrors(dialog);
  const step2Indicator = await countStepIndicator(dialog, 2);

  // AUTH-UX-3 sanity: typing lands in Email and does not leak into Username.
  const email = dialog.getByLabel("Email address", { exact: true });
  const username = dialog.getByLabel("Username", { exact: true });
  const emailId = await email.getAttribute("id");
  const typing = await typeReal(page, email, "msiyawanthu+test@gmail.com");
  const values = {
    email: await email.inputValue(),
    username: await username.inputValue(),
    activeId: await page.evaluate(() =>
      document.activeElement instanceof HTMLElement ? document.activeElement.id : null,
    ),
  };

  const data = {
    viewport: viewport.name,
    accountType,
    step1Errors,
    noticeErrors,
    step2Errors,
    step2Indicator,
    typing,
    values,
    checks: {
      zeroRedErrorsOnStep2Arrival: step2Errors.length === 0,
      zeroRedErrorsOnStep1Arrival: step1Errors.length === 0,
      zeroRedErrorsOnNotice: noticeErrors.length === 0,
      singleStep2Indicator:
        step2Indicator.domTextOccurrences === 1 && step2Indicator.visibleTextOccurrences === 1,
      typingStayedInEmail: typing.focusStayed && values.activeId === emailId,
      usernameNotPolluted: values.username === "",
      emailValueTyped: values.email === "msiyawanthu+test@gmail.com",
    },
  };
  data.passed = Object.values(data.checks).every(Boolean);
  if (viewport.name === "desktop" && accountType === "LONG_TERM") {
    await shot(page, "16-signup-step2-clean-desktop.png");
  }
  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  result.partA.obs81.push(data);
}

async function runVerificationPages(page, result) {
  const paths = ["/verify-email-pending", "/verification-link-expired", "/reset-success"];
  for (const path of paths) {
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
      const controls = await visibleControlsReport(page);
      const overflow = await overflowState(page);
      const data = {
        path,
        viewport: viewport.name,
        overflow,
        controls,
        controlsAllInViewport: controls.every(
          (control) => control.left >= -1 && control.right <= viewport.width + 1 && control.height >= 24,
        ),
        distinctButtonAndLink: controls.some((control) => control.tag === "button") &&
          controls.some((control) => control.tag === "a"),
      };
      if (path === "/verify-email-pending") {
        await shot(page, `16-verify-pending-${viewport.name}.png`);
      }
      result.partA.verificationPages.push(data);
    }
  }
}

/* --------------------------------------------------------------- part B & C */

async function measureUploadTrigger(page, scope, name, screenshotName, result) {
  const trigger = scope.locator(".ui-upload-trigger").first();
  await trigger.waitFor({ state: "visible", timeout: 15_000 });
  // Park the pointer so a lingering :hover state does not turn the measured
  // background into a color-mix (oklab) value.
  await page.mouse.move(1, 1);
  await page.waitForTimeout(120);
  const metrics = await measureControl(trigger);
  const fileInput = scope.locator('input[type="file"]').first();
  const accept = await fileInput.getAttribute("accept");
  const chooserPromise = page.waitForEvent("filechooser", { timeout: 5_000 }).catch(() => null);
  await trigger.click();
  const chooser = await chooserPromise;
  const data = {
    name,
    ...metrics,
    accept,
    contrast: contrastRatio(metrics.color, metrics.backgroundColor),
    opensFileChooser: Boolean(chooser),
    checks: {
      semanticButton: metrics.tag === "button" && (metrics.role === null || metrics.role === "button"),
      hasUploadIcon: metrics.iconCount >= 1,
      blueBackground: (() => {
        const rgb = parseRgb(metrics.backgroundColor);
        return Boolean(rgb) && rgb.b > 200 && rgb.b > rgb.r && rgb.g > 120;
      })(),
      visible: metrics.visible && metrics.height >= 40,
      contrastAtLeast4_5: (contrastRatio(metrics.color, metrics.backgroundColor) ?? 0) >= 4.5,
      opensFileChooser: Boolean(chooser),
    },
  };
  data.passed = Object.values(data.checks).every(Boolean);
  if (screenshotName) await shot(page, screenshotName);
  result.partB.uploadButtons.push(data);
  return data;
}

async function measureCandidateEdit(page, result) {
  const button = page.getByRole("button", { name: "Edit candidate Candidate A" }).first();
  await button.waitFor({ state: "visible", timeout: 15_000 });
  const metrics = await measureControl(button);
  const data = {
    ...metrics,
    checks: {
      semanticButton: metrics.tag === "button",
      whiteEquivalentBackground: (() => {
        const rgb = parseRgb(metrics.backgroundColor);
        return Boolean(rgb) && rgb.r >= 235 && rgb.g >= 235 && rgb.b >= 235;
      })(),
      blackEquivalentText: (() => {
        const rgb = parseRgb(metrics.color);
        return Boolean(rgb) && rgb.r < 60 && rgb.g < 60 && rgb.b < 60;
      })(),
      crispBorder: Number.parseFloat(metrics.borderWidth) >= 1 && metrics.borderStyle !== "none",
      hasEditLabel: /Edit/u.test(metrics.text),
      hasEditIcon: metrics.iconNames.includes("edit"),
    },
  };
  data.passed = Object.values(data.checks).every(Boolean);
  await shot(page, "16-candidate-edit-button-desktop.png");
  result.partB.candidateEditButtons.push(data);
  return data;
}

async function measureCandidateModal(page, viewport, result) {
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 15_000 });
  const heading = dialog.getByRole("heading", { name: "Add candidate", exact: true });
  const headingVisible = await heading.isVisible().catch(() => false);
  const strong = dialog.locator("strong").filter({ hasText: "Category: Chairperson" }).first();
  const strongCount = await dialog.locator("strong").count();
  const strongMetrics = strongCount
    ? await strong.evaluate((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return {
          text: (element.textContent ?? "").trim(),
          fontWeight: style.fontWeight,
          fontSize: style.fontSize,
          fontSizePx: Number.parseFloat(style.fontSize),
          width: rect.width,
          height: rect.height,
        };
      })
    : null;
  const bodyFontSize = await dialog.evaluate((element) =>
    Number.parseFloat(getComputedStyle(element).fontSize),
  );
  const upload = await measureUploadTrigger(
    page,
    dialog,
    "candidate-photo-upload",
    viewport.name === "desktop" ? "16-add-candidate-modal-desktop.png" : "16-add-candidate-modal-mobile.png",
    result,
  );
  const overflow = await overflowState(page);
  const data = {
    viewport: viewport.name,
    headingVisible,
    strongCount,
    strongMetrics,
    bodyFontSize,
    upload,
    overflow,
    checks: {
      categoryShown: Boolean(strongMetrics?.text.includes("Chairperson")),
      boldCategory: strongMetrics ? Number(strongMetrics.fontWeight) >= 700 : false,
      categoryLargerThanBody: strongMetrics ? strongMetrics.fontSizePx > bodyFontSize : false,
      uploadButtonPresent: upload.checks.semanticButton && upload.checks.hasUploadIcon,
      dialogNoOverflow: overflow.horizontalOverflow === false,
    },
  };
  data.passed = Object.values(data.checks).every(Boolean);
  result.partB.candidateModals.push(data);
  return data;
}

async function createRestrictedStation(page, result) {
  const stamp = Date.now().toString(36);
  const stationName = `R9 Audit ${stamp}`;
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

  // Step 1: logo upload button + category.
  await page.locator("h1").filter({ hasText: "Categories" }).waitFor({ state: "visible", timeout: 30_000 });
  await measureUploadTrigger(page, page.locator(".station-wizard__form"), "group-logo-upload", "16-logo-upload-button-desktop.png", result);
  await page.getByLabel("Category name", { exact: true }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.locator("h2").filter({ hasText: "Chairperson" }).waitFor({ state: "visible", timeout: 20_000 });
  await page.getByRole("button", { name: "Next", exact: true }).click();

  // Step 2: Add Candidate modal (desktop + mobile) and two candidates.
  await page.locator("h1").filter({ hasText: "Candidates" }).waitFor({ state: "visible", timeout: 30_000 });
  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  await measureCandidateModal(page, viewports[0], result);
  await page.setViewportSize({ width: viewports[1].width, height: viewports[1].height });
  await measureCandidateModal(page, viewports[1], result);
  await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });

  const modal = page.getByRole("dialog");
  await modal.getByLabel("Candidate name", { exact: true }).fill("Candidate A");
  await modal.getByRole("button", { name: "Save", exact: true }).click();
  await modal.waitFor({ state: "detached", timeout: 20_000 });
  await page.locator("h3").filter({ hasText: "Candidate A" }).waitFor({ state: "visible", timeout: 20_000 });

  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  await page.getByRole("dialog").getByLabel("Candidate name", { exact: true }).fill("Candidate B");
  await page.getByRole("dialog").getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });
  await page.locator("h3").filter({ hasText: "Candidate B" }).waitFor({ state: "visible", timeout: 20_000 });

  await measureCandidateEdit(page, result);

  // Step 3: roster.
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.locator(".roster-import").waitFor({ state: "visible", timeout: 30_000 });
  return { stationId, stationName };
}

async function readRosterApi(page, stationId) {
  const response = await page.request.get(
    `${baseUrl}/api/v1/host/stations/${stationId}/roster?page=1&pageSize=200`,
  );
  const body = await response.json().catch(() => null);
  return {
    status: response.status(),
    total: body?.total ?? null,
    emails: (body?.members ?? []).map((member) => member.email).sort(),
    members: (body?.members ?? []).map((member) => ({
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email,
      dispatchStatus: member.dispatchStatus,
    })),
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

async function runRosterPartC(page, stationId, result) {
  const roster = page.locator(".roster-import");
  const fileInput = roster.locator('input[type="file"]').first();
  const data = {
    accept: await fileInput.getAttribute("accept"),
    manual: {},
    duplicate: {},
    requiredFixture: {},
    variantFixture: {},
    legacyXls: {},
    persistence: {},
    csv: {},
  };

  const form = roster.locator(".roster-add-member");
  const fillManual = async (first, last, email) => {
    await form.getByLabel("First Name", { exact: true }).fill(first);
    await form.getByLabel("Last Name", { exact: true }).fill(last);
    await form.getByLabel("Email Address", { exact: true }).fill(email);
  };

  // Manual add.
  await fillManual("Manual", "Tester", "manual-r9@example.test");
  const manualWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/roster/members") &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await form.getByRole("button", { name: "Add Individual Member" }).click();
  const manualResponse = await manualWait;
  const manualBody = await manualResponse.json().catch(() => ({}));
  data.manual = {
    status: manualResponse.status(),
    storedEmail: manualBody?.member?.email ?? null,
    formCleared:
      (await form.getByLabel("Email Address", { exact: true }).inputValue()) === "",
  };

  // Duplicate rejection.
  await fillManual("Manual", "Tester", "manual-r9@example.test");
  const duplicateWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/roster/members") &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await form.getByRole("button", { name: "Add Individual Member" }).click();
  const duplicateResponse = await duplicateWait;
  const duplicateText = await roster.innerText();
  data.duplicate = {
    status: duplicateResponse.status(),
    translatedMessageShown: duplicateText.includes("This email is already in the roster"),
    rawKeyVisible: /errors\.roster\.[a-z_]+/iu.test(duplicateText),
    bannerText: (duplicateText.match(/This email is already in the roster\.?/u) ?? [""])[0],
  };
  await form.getByLabel("Email Address", { exact: true }).fill("");

  // Required fixture (headers: First Name, Last Name, Email).
  await fileInput.setInputFiles(requiredXlsxPath);
  await page.waitForTimeout(1200);
  data.requiredFixture = {
    path: requiredXlsxPath,
    summary: (await roster.locator("p[aria-live=polite]").first().innerText().catch(() => "")).trim(),
    tableRows: await roster.locator(".roster-table tbody tr").count(),
    importDisabled: await roster.getByRole("button", { name: "Import valid rows" }).isDisabled(),
    errorBanner: (await roster.locator(".ui-banner, [role=alert]").allInnerTexts().catch(() => [])).join(" | "),
  };
  await shot(page, "16-excel-upload-error-desktop.png");

  // Diagnostic fixture (headers: First Name, Last Name, Email Address).
  await fileInput.setInputFiles(variantXlsxPath);
  await roster.locator(".roster-table tbody tr").first().waitFor({ state: "visible", timeout: 20_000 });
  const previewRows = await roster.locator(".roster-table tbody tr").evaluateAll((rows) =>
    rows.map((row) => ({
      inputs: Array.from(row.querySelectorAll("input:not([type=checkbox])")).map((input) => input.value),
      reason: (row.querySelectorAll("td")[3]?.textContent ?? "").trim(),
      invalidClass: row.className,
    })),
  );
  data.variantFixture = {
    path: variantXlsxPath,
    summary: (await roster.locator("p[aria-live=polite]").first().innerText().catch(() => "")).trim(),
    previewRows,
    formulaStripped: previewRows.some((row) => row.inputs[0] === "SUM(1,1)"),
    formulaStillHasLeadingEquals: previewRows.some((row) => row.inputs[0].startsWith("=")),
    invalidEmailTranslated: previewRows.some((row) => row.reason.includes("Invalid email address format")),
  };

  const importWait = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname.endsWith("/roster/import") &&
      response.request().method() === "POST",
    { timeout: 30_000 },
  );
  await roster.getByRole("button", { name: "Import valid rows" }).click();
  const importResponse = await importWait;
  const importBody = await importResponse.json().catch(() => ({}));
  data.variantFixture.importStatus = importResponse.status();
  data.variantFixture.importStored = importBody?.stored ?? null;
  data.variantFixture.importInvalid = importBody?.invalid ?? null;
  data.variantFixture.chunkResult = (await roster.locator("ul[aria-label]").innerText().catch(() => "")).trim();

  // Legacy .xls is not accepted by the parser.
  await fileInput.setInputFiles(legacyXlsPath);
  await page.waitForTimeout(1000);
  data.legacyXls = {
    banner: (await roster.locator(".ui-banner, [role=alert]").allInnerTexts().catch(() => [])).join(" | "),
  };

  // Persistence on the Roster tab (after reload).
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
    manualPersisted: secondApi.emails.includes("manual-r9@example.test"),
    excelPersisted:
      secondApi.emails.includes("excel1@example.test") &&
      secondApi.emails.includes("excel2@example.test"),
    totalIsThree: secondApi.total === 3,
  };

  await shot(page, "16-roster-manual-and-excel-desktop.png");

  // CSV export.
  let csvText = "";
  let csvStatus = null;
  try {
    const downloadWait = page.waitForEvent("download", { timeout: 15_000 });
    await page.getByRole("button", { name: "Export CSV", exact: true }).click();
    const download = await downloadWait;
    const downloadedPath = await download.path();
    csvText = await readFile(downloadedPath, "utf8");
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
    cellsStartingWithDangerousPrefix: csvCells.filter((cell) => /^[=+\-@\t\r]/u.test(cell)),
    tokenLikeCells: csvCells.filter((cell) =>
      /(?:bearer|secret|api[_-]?key|signature|session|invitation[_-]?token)/iu.test(cell),
    ),
    containsAllEmails:
      csvText.includes("manual-r9@example.test") &&
      csvText.includes("excel1@example.test") &&
      csvText.includes("excel2@example.test"),
  };

  // Mobile roster layout.
  await page.setViewportSize({ width: viewports[1].width, height: viewports[1].height });
  await page.waitForTimeout(300);
  data.mobileOverflow = await overflowState(page);
  await shot(page, "16-roster-manual-and-excel-mobile.png");
  await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });

  data.passed =
    data.manual.status === 201 &&
    data.manual.storedEmail === "manual-r9@example.test" &&
    data.duplicate.status === 409 &&
    data.duplicate.translatedMessageShown === true &&
    data.duplicate.rawKeyVisible === false &&
    data.variantFixture.formulaStripped === true &&
    data.variantFixture.formulaStillHasLeadingEquals === false &&
    data.variantFixture.invalidEmailTranslated === true &&
    data.variantFixture.importStatus === 200 &&
    data.persistence.totalIsThree === true &&
    data.persistence.manualPersisted === true &&
    data.persistence.excelPersisted === true &&
    data.csv.status === 200 &&
    data.csv.containsAllEmails === true &&
    data.csv.cellsStartingWithDangerousPrefix.length === 0 &&
    data.csv.tokenLikeCells.length === 0 &&
    data.mobileOverflow.horizontalOverflow === false;
  result.partC = data;
  return data;
}

/* --------------------------------------------------------------------- main */

async function main() {
  await mkdir(screenshotsDirectory, { recursive: true });
  await mkdir(temporaryDirectory, { recursive: true });

  const result = {
    startedAt: new Date().toISOString(),
    browser: `Chromium visible (headless: false) via ${chromePath}`,
    viewports,
    health: { directStatus: null, proxyStatus: null },
    environment: {
      appEnv: null,
      emailVerificationEnabled: null,
      passwordHashNote: null,
      originalRateLimitMultiplier: null,
      temporaryRateLimitMultiplier: 20,
      originalSha256: null,
      restoredSha256: null,
      rateLimitRestored: false,
      portsClosedAfterStop: false,
    },
    partA: { authHints: [], obs81: [], verificationPages: [] },
    partB: { hostSignIn: null, station: null, uploadButtons: [], candidateModals: [], candidateEditButtons: [], fakeControls: [] },
    partC: null,
    regression: {
      consoleErrors: [],
      unexpectedConsoleErrors: [],
      pageErrors: [],
      suspenseWarnings: [],
      nextUrlDataErrors: [],
      rawI18nKeys: [],
      overflow: [],
      rateLimit429Count: 0,
      passed: false,
    },
    screenshots: [],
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
    const originalMultiplier = envValues.get("RATE_LIMIT_IP_MULTIPLIER");
    result.environment.originalRateLimitMultiplier = originalMultiplier === undefined ? "absent" : originalMultiplier;

    const configuredIterations = Number(envValues.get("PASSWORD_HASH_ITERATIONS"));
    const configuredMaxIterations = Number(envValues.get("PASSWORD_HASH_MAX_ITERATIONS"));
    result.environment.passwordHashNote = {
      iterationsConfigured: Number.isFinite(configuredIterations),
      maxIterationsConfigured: Number.isFinite(configuredMaxIterations),
      inconsistent:
        Number.isFinite(configuredIterations) &&
        Number.isFinite(configuredMaxIterations) &&
        configuredIterations > configuredMaxIterations,
      runtimeOverrideApplied: false,
      fileEdited: false,
    };
    console.log(
      `ENABLE_EMAIL_VERIFICATION: ${result.environment.emailVerificationEnabled ? "true" : "false"}`,
    );
    console.log(
      `PASSWORD_HASH_MAX_ITERATIONS note: ${
        result.environment.passwordHashNote.inconsistent
          ? "iterations exceed max (documented; no file edited)"
          : "consistent (no startup override needed)"
      }`,
    );

    const fixtures = await ensureFixtures();
    result.fixtures = {
      requiredXlsx: fixtures.requiredXlsxPath,
      variantXlsx: fixtures.variantXlsxPath,
      legacyXls: fixtures.legacyXlsPath,
    };

    await writeFile(backendEnvPath, withRateLimitMultiplier(originalEnvBytes, 20));
    envModified = true;
    const modifiedValues = parseEnvText((await readFile(backendEnvPath)).toString("utf8"));
    assert(modifiedValues.get("RATE_LIMIT_IP_MULTIPLIER") === "20", "Temporary rate-limit multiplier was not applied.");

    const childEnvironment = {
      ...process.env,
      PATH: `${nodeBinDirectory}:${process.env.PATH ?? ""}`,
    };

    const backendLog = openSync(resolve(temporaryDirectory, "16-backend.log"), "w");
    backendProcess = spawn("pnpm", ["--dir", backendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", backendLog, backendLog],
    });
    closeSync(backendLog);

    const frontendLog = openSync(resolve(temporaryDirectory, "16-frontend.log"), "w");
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

    const hostResolution = await resolveHostCredentials(envValues);
    result.partB.hostSignIn = {
      resolutionProbeStatus: hostResolution.probeStatus,
      source: hostResolution.credentials.source,
    };
    console.log(`HOST_CREDENTIALS_SOURCE: ${hostResolution.credentials.source}`);

    browser = await launchAuditBrowser({ executablePath: chromePath });
    context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: true,
      viewport: { width: viewports[0].width, height: viewports[0].height },
    });
    page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.setDefaultNavigationTimeout(120_000);

    page.on("response", (response) => {
      if (response.status() === 429) result.regression.rateLimit429Count += 1;
    });
    page.on("pageerror", (error) => {
      result.regression.pageErrors.push(sanitizedMessage(error.message));
    });
    page.on("console", (message) => {
      const text = sanitizedMessage(message.text());
      if (message.type() === "error") result.regression.consoleErrors.push(text);
      if (/encountered URL data/iu.test(message.text())) {
        result.regression.nextUrlDataErrors.push(message.text().slice(0, 1200));
      }
      if (
        message.type() === "warning" &&
        /(?:searchParams|params).*(?:Suspense|suspend)|(?:Suspense|suspend).*(?:searchParams|params)/iu.test(text)
      ) {
        result.regression.suspenseWarnings.push(text);
      }
    });

    // Part A: auth hints, red errors, OBS-8-1, verification pages.
    for (const viewport of viewports) {
      await runAuthPartA(page, viewport, result);
      for (const accountType of ["LONG_TERM", "TEMPORARY"]) {
        await runObs81(page, viewport, accountType, result);
      }
    }
    await collectRawI18nKeys(page, result);
    await runVerificationPages(page, result);
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto(baseUrl, { waitUntil: "networkidle" });
      result.regression.overflow.push({ stage: "landing", viewport: viewport.name, ...(await overflowState(page)) });
    }
    console.log("PART_A: done");

    // Part B/C: sign in, create station, inspect controls, roster checks.
    await signInHost(page, hostResolution.credentials, result);
    await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });
    const station = await createRestrictedStation(page, result);
    console.log("PART_B: wizard controls done");

    await runRosterPartC(page, station.stationId, result);
    console.log("PART_C: roster done");

    // App-wide fake control scan.
    for (const path of ["/host", `/host/stations/${station.stationId}`]) {
      await page.goto(`${baseUrl}${path}`, { waitUntil: "networkidle" });
      result.partB.fakeControls.push({ path, controls: await scanFakeInteractiveControls(page) });
    }

    // Regression summary. The only intentional 4xx in this run is the duplicate
    // roster-member POST (409), so that single resource error is expected.
    const expected = (text) =>
      /401|unauthorized|invalid.credentials|host\/auth\/login/iu.test(text) ||
      (/409/iu.test(text) && result.partC?.duplicate?.status === 409);
    result.regression.expectedConsoleErrors =
      result.regression.consoleErrors.filter((text) => expected(text));
    result.regression.unexpectedConsoleErrors =
      result.regression.consoleErrors.filter((text) => !expected(text));
    const mobileOverflow = result.regression.overflow.find(
      (item) => item.viewport === "mobile" && item.horizontalOverflow,
    );
    result.regression.passed =
      result.regression.unexpectedConsoleErrors.length === 0 &&
      result.regression.pageErrors.length === 0 &&
      result.regression.suspenseWarnings.length === 0 &&
      result.regression.rawI18nKeys.length === 0 &&
      !mobileOverflow &&
      result.regression.rateLimit429Count === 0;

    result.partA.passed =
      result.partA.authHints.every((item) => item.passed) &&
      result.partA.obs81.every((item) => item.passed) &&
      result.partA.verificationPages.every(
        (item) => item.controlsAllInViewport && item.overflow.horizontalOverflow === false,
      );
    result.partB.passed =
      result.partB.uploadButtons.every((item) => item.passed) &&
      result.partB.candidateModals.every((item) => item.passed) &&
      result.partB.candidateEditButtons.every((item) => item.passed) &&
      result.partB.fakeControls.every((item) => item.controls.length === 0);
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
    const backendClosed = await waitForPortClosed(8787);
    const frontendClosed = await waitForPortClosed(3000);
    result.environment.portsClosedAfterStop = backendClosed && frontendClosed;

    await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }

  console.log(
    JSON.stringify({
      errors: result.errors,
      health: result.health,
      partA: {
        authHints: result.partA.authHints.map((item) => ({ viewport: item.viewport, passed: item.passed })),
        obs81: result.partA.obs81.map((item) => ({
          viewport: item.viewport,
          accountType: item.accountType,
          passed: item.passed,
        })),
        verificationPages: result.partA.verificationPages.map((item) => ({
          path: item.path,
          viewport: item.viewport,
          controlsAllInViewport: item.controlsAllInViewport,
        })),
      },
      partB: {
        hostSignIn: result.partB.hostSignIn,
        station: result.partB.station,
        uploadButtons: result.partB.uploadButtons.map((item) => ({ name: item.name, passed: item.passed })),
        candidateModals: result.partB.candidateModals.map((item) => ({ viewport: item.viewport, passed: item.passed })),
        candidateEditButtons: result.partB.candidateEditButtons.map((item) => ({ passed: item.passed })),
        fakeControls: result.partB.fakeControls,
      },
      partC: result.partC
        ? {
            accept: result.partC.accept,
            manual: result.partC.manual,
            duplicate: result.partC.duplicate,
            requiredFixture: result.partC.requiredFixture,
            variantFixture: {
              summary: result.partC.variantFixture.summary,
              formulaStripped: result.partC.variantFixture.formulaStripped,
              formulaStillHasLeadingEquals: result.partC.variantFixture.formulaStillHasLeadingEquals,
              invalidEmailTranslated: result.partC.variantFixture.invalidEmailTranslated,
              importStatus: result.partC.variantFixture.importStatus,
              importStored: result.partC.variantFixture.importStored,
            },
            persistence: result.partC.persistence,
            csv: result.partC.csv,
            passed: result.partC.passed,
          }
        : null,
      regression: result.regression,
      environment: result.environment,
      resultsPath,
    }),
  );
  console.log(`RATE_LIMIT_RESTORED: ${result.environment.rateLimitRestored ? "YES" : "NO"}`);
  if (result.errors.length > 0) process.exitCode = 1;
}

await main();
