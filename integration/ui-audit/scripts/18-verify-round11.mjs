/**
 * Round 11 verification: FIX-R11-F1 (public 404 + Date.now) and FIX-R11-F2
 * (auth warning hints).
 *
 * - Temporarily raises RATE_LIMIT_IP_MULTIPLIER=20 while APP_ENV=development,
 *   restores the original bytes in a finally block and verifies SHA-256.
 * - Starts backend (8787) and frontend (3000).
 * - Opens a VISIBLE browser (headless: false). No signup is submitted, so no
 *   verification email is triggered and no DB rows are written.
 */
import { createHash } from "node:crypto";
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
const resultsPath = resolve(temporaryDirectory, "18-round11-results.json");
const baseUrl = "http://localhost:3000";
const backendUrl = "http://127.0.0.1:8787";
const viewports = {
  desktop: { width: 1280, height: 800 },
  mobile: { width: 390, height: 844 },
};
const chromePath = existsSync("/opt/google/chrome/chrome")
  ? "/opt/google/chrome/chrome"
  : "/usr/bin/google-chrome";
const nodeBinDirectory = dirname(process.execPath);
const requireFromFrontend = createRequire(resolve(frontendDirectory, "package.json"));
const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));

const WARNING_BA5C2D = "rgb(186, 92, 45)";
const WARNING_F89B37 = "rgb(248, 155, 55)";
const WARNING_AMBER_TEXT = "rgb(138, 75, 0)";
const WARNING_AMBER_CONTAINER = "rgb(254, 243, 199)";
const RED = "rgb(214, 38, 0)";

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
    .slice(0, 600);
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

async function shot(page, filename) {
  await mkdir(screenshotsDirectory, { recursive: true });
  const path = resolve(screenshotsDirectory, filename);
  await page.screenshot({ path, fullPage: true });
  return path;
}

function parseRgb(value) {
  const match = String(value).match(/rgba?\(([^)]+)\)/u);
  if (!match) return null;
  const parts = match[1].split(",").map((part) => Number(part.trim()));
  return { r: parts[0], g: parts[1], b: parts[2], a: parts[3] ?? 1 };
}

function relativeLuminance({ r, g, b }) {
  const channel = (value) => {
    const normalized = value / 255;
    return normalized <= 0.03928 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastRatio(foreground, background) {
  const fg = parseRgb(foreground);
  const bg = parseRgb(background);
  if (!fg || !bg) return null;
  const lighter = Math.max(relativeLuminance(fg), relativeLuminance(bg));
  const darker = Math.min(relativeLuminance(fg), relativeLuminance(bg));
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

async function visibleWarningReport(scope) {
  return scope.evaluate((root) => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== "hidden" &&
        style.display !== "none" &&
        style.opacity !== "0"
      );
    };
    const targets = {
      ba5c2d: "rgb(186, 92, 45)",
      f89b37: "rgb(248, 155, 55)",
      amberText: "rgb(138, 75, 0)",
      amberContainer: "rgb(254, 243, 199)",
    };
    const colorCounts = Object.fromEntries(Object.keys(targets).map((key) => [key, 0]));
    for (const element of root.querySelectorAll("*")) {
      if (!visible(element)) continue;
      const style = getComputedStyle(element);
      const values = [
        style.color,
        style.backgroundColor,
        style.borderLeftColor,
        style.borderTopColor,
        style.borderBottomColor,
        style.outlineColor,
      ];
      for (const [key, rgb] of Object.entries(targets)) {
        if (values.includes(rgb)) colorCounts[key] += 1;
      }
    }
    const helpers = Array.from(root.querySelectorAll(".ui-field__helper--warning"))
      .filter(visible)
      .map((element) => {
        const style = getComputedStyle(element);
        return {
          text: (element.textContent ?? "").trim(),
          dataTone: element.getAttribute("data-tone"),
          color: style.color,
          backgroundColor: style.backgroundColor,
          borderLeftColor: style.borderLeftColor,
          fontSize: style.fontSize,
          fontWeight: style.fontWeight,
        };
      });
    const errorNodes = Array.from(root.querySelectorAll(".ui-field__error, [role=alert]"))
      .filter(visible)
      .map((element) => ({
        text: (element.textContent ?? "").trim(),
        role: element.getAttribute("role"),
        color: getComputedStyle(element).color,
      }));
    return {
      dataToneWarningCount: root.querySelectorAll("[data-tone='warning']").length,
      colorCounts,
      helpers,
      errorNodes,
      rawI18nKeys: Array.from(
        new Set(
          ((root.innerText ?? "").match(/\b(?:errors|auth|common|wizard|roster)\.[A-Za-z0-9_.-]+/gu) ?? []),
        ),
      ),
    };
  });
}

async function stepIndicatorCount(scope, stepNumber) {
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

async function overflowState(page) {
  return page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
  }));
}

function createCollector(result) {
  return {
    resetStage(stage) {
      result.currentStage = stage;
    },
    console(message) {
      const raw = message.text();
      const type = message.type();
      if (type === "error") {
        if (/instant-shell-url-data|encountered URL data|accessed outside of <Suspense>/iu.test(raw)) {
          result.urlDataErrors.push({ stage: result.currentStage, text: raw.slice(0, 1500) });
        }
        if (/unstable value `Date\.now\(\)`|blocking-prerender-current-time/iu.test(raw)) {
          result.dateNowErrors.push({ stage: result.currentStage, text: raw.slice(0, 1500) });
        }
        const expected404 = /Failed to load resource.*404/iu.test(raw);
        const instantValidation =
          /Could not validate `instant`|validate instant UI|prevented from rendering/iu.test(raw);
        if (instantValidation) {
          result.instantValidationErrors.push({
            stage: result.currentStage,
            text: sanitizedMessage(raw),
          });
        } else if (!expected404) {
          result.unexpectedConsoleErrors.push({
            stage: result.currentStage,
            text: sanitizedMessage(raw),
          });
        }
      }
      if (type === "warning") {
        if (/(?:searchParams|params).*(?:Suspense|suspend)|(?:Suspense|suspend).*(?:searchParams|params)/iu.test(raw)) {
          result.suspenseWarnings.push({ stage: result.currentStage, text: sanitizedMessage(raw) });
        }
        if (/msw|mock service worker|duplicate.*handler|already.*handler/iu.test(raw)) {
          result.mswWarnings.push({ stage: result.currentStage, text: sanitizedMessage(raw) });
        }
      }
    },
    pageError(error) {
      result.pageErrors.push({ stage: result.currentStage, text: sanitizedMessage(error.message) });
    },
    response(response) {
      if (response.status() === 429) result.rateLimit429Count += 1;
    },
    async rawKeys(page) {
      const text = await page.locator("body").innerText().catch(() => "");
      for (const key of text.match(/\b(?:errors|auth|common|wizard|station|ballot|roster)\.[A-Za-z0-9_.-]+/gu) ?? []) {
        result.rawI18nKeys.add(key);
      }
    },
  };
}

/* ---------------------------------------------------------------- fixtures */

async function queryOpenStationPublicId(envValues) {
  const databaseUrl = envValues.get("DATABASE_URL");
  if (!databaseUrl) return { skipped: "DATABASE_URL absent" };
  const { Client } = requireFromBackend("pg");
  const client = new Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    const rows = await client.query(
      "select public_id from polling_stations where status = 'OPEN' order by created_at desc limit 1",
    );
    return rows.rows[0]?.public_id ?? null;
  } finally {
    await client.end();
  }
}

/* ------------------------------------------------------------------- main */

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
      originalSha256: null,
      restoredSha256: null,
      rateLimitRestored: false,
      portsClosedAfterStop: false,
    },
    testA: { routes: [], openStationSpotCheck: null, checks: {}, passed: false },
    testB: { viewports: [], forgotPassword: null, checks: {}, passed: false },
    testC: { cases: [], checks: {}, passed: false },
    testD: { favicon: null, hostRoutes: null, checks: {}, passed: false },
    dateNowErrors: [],
    urlDataErrors: [],
    suspenseWarnings: [],
    unexpectedConsoleErrors: [],
    instantValidationErrors: [],
    mswWarnings: [],
    pageErrors: [],
    rawI18nKeys: new Set(),
    rateLimit429Count: 0,
    currentStage: "startup",
    errors: [],
  };
  const collector = createCollector(result);

  let originalEnvBytes = null;
  let backendProcess = null;
  let frontendProcess = null;
  let browser = null;
  let context = null;
  let page = null;

  function restoreEnvSync() {
    if (originalEnvBytes) writeFileSync(backendEnvPath, originalEnvBytes);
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
    result.environment.appEnv = envValues.get("APP_ENV") ?? null;
    result.environment.emailVerificationEnabled = envValues.get("ENABLE_EMAIL_VERIFICATION") === "true";
    assert(result.environment.appEnv === "development", "APP_ENV must be development.");
    assert(!(await isPortOpen(8787)) && !(await isPortOpen(3000)), "Port 8787 or 3000 is already in use.");

    console.log(`APP_ENV: ${result.environment.appEnv}`);
    console.log(`ENABLE_EMAIL_VERIFICATION: ${result.environment.emailVerificationEnabled ? "true" : "false"}`);

    await writeFile(backendEnvPath, withRateLimitMultiplier(originalEnvBytes, 20));
    assert(
      parseEnvText((await readFile(backendEnvPath)).toString("utf8")).get("RATE_LIMIT_IP_MULTIPLIER") === "20",
      "Temporary rate-limit multiplier was not applied.",
    );

    const childEnvironment = { ...process.env, PATH: `${nodeBinDirectory}:${process.env.PATH ?? ""}` };
    const backendLog = openSync(resolve(temporaryDirectory, "18-backend.log"), "w");
    backendProcess = spawn("pnpm", ["--dir", backendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", backendLog, backendLog],
    });
    closeSync(backendLog);
    const frontendLog = openSync(resolve(temporaryDirectory, "18-frontend.log"), "w");
    frontendProcess = spawn("pnpm", ["--dir", frontendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", frontendLog, frontendLog],
    });
    closeSync(frontendLog);

    result.health.directStatus = await waitForHealth(`${backendUrl}/api/v1/health`);
    result.health.proxyStatus = await waitForHealth(`${baseUrl}/api/v1/health`);
    assert(
      result.health.directStatus === 200 && result.health.proxyStatus === 200,
      "Health checks did not both return HTTP 200.",
    );
    console.log(`HEALTH: direct=${result.health.directStatus} proxy=${result.health.proxyStatus}`);

    browser = await launchAuditBrowser({ executablePath: chromePath });
    context = await browser.newContext({
      serviceWorkers: "block",
      acceptDownloads: true,
      viewport: viewports.desktop,
    });
    page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.setDefaultNavigationTimeout(120_000);
    page.on("console", (message) => collector.console(message));
    page.on("pageerror", (error) => collector.pageError(error));
    page.on("response", (response) => collector.response(response));

    /* ------------------------------------------------------------- Test A */
    const notFoundPaths = [
      "/s/does-not-exist-123",
      "/s/does-not-exist-123/ballot",
      "/s/does-not-exist-123/vote",
      "/s/does-not-exist-123/results",
      "/s/does-not-exist-123/success",
    ];
    for (const [index, path] of notFoundPaths.entries()) {
      collector.resetStage(path);
      const rawResponse = await fetch(`${baseUrl}${path}`, { redirect: "manual" });
      const rawStatus = rawResponse.status;
      const dateNowBefore = result.dateNowErrors.length;
      const urlDataBefore = result.urlDataErrors.length;
      const suspenseBefore = result.suspenseWarnings.length;
      let documentStatus = null;
      try {
        const response = await page.goto(`${baseUrl}${path}`, { waitUntil: "commit", timeout: 60_000 });
        documentStatus = response?.status() ?? null;
        await page.waitForLoadState("domcontentloaded", { timeout: 20_000 }).catch(() => undefined);
        await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
      } catch (error) {
        result.errors.push(`Test A navigation ${path}: ${sanitizedMessage(error.message)}`);
      }
      await page.waitForTimeout(800);
      const bodyText = (await page.locator("body").innerText().catch(() => "")).replace(/\s+/gu, " ").trim();
      await collector.rawKeys(page);
      result.testA.routes.push({
        path,
        rawHttpStatus: rawStatus,
        chromiumDocumentStatus: documentStatus,
        showsNotFoundUi: /Page not found/iu.test(bodyText),
        dateNowErrors: result.dateNowErrors.length - dateNowBefore,
        urlDataErrors: result.urlDataErrors.length - urlDataBefore,
        suspenseWarnings: result.suspenseWarnings.length - suspenseBefore,
      });
      if (index === 0) await shot(page, "18-public-404-desktop.png");
    }

    const base404 = result.testA.routes[0];
    result.testA.checks = {
      baseRaw404: base404.rawHttpStatus === 404,
      baseChromium404: base404.chromiumDocumentStatus === 404,
      baseShowsNotFoundUi: base404.showsNotFoundUi,
      baseZeroDateNow: base404.dateNowErrors === 0,
      baseZeroUrlDataOrSuspense: base404.urlDataErrors === 0 && base404.suspenseWarnings === 0,
      allNestedReported: result.testA.routes.slice(1).every((route) => typeof route.rawHttpStatus === "number"),
    };

    collector.resetStage("open-station-spot-check");
    const openPublicId = await queryOpenStationPublicId(envValues);
    if (!openPublicId) {
      result.testA.openStationSpotCheck = { skipped: true, reason: typeof openPublicId === "string" ? "no OPEN station" : openPublicId };
    } else {
      const response = await page.goto(`${baseUrl}/s/${openPublicId}`, { waitUntil: "commit", timeout: 60_000 });
      await page.waitForLoadState("domcontentloaded", { timeout: 20_000 }).catch(() => undefined);
      await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
      result.testA.openStationSpotCheck = {
        skipped: false,
        publicId: openPublicId,
        status: response?.status() ?? null,
      };
    }
    result.testA.passed = Object.values(result.testA.checks).every(Boolean);

    /* ------------------------------------------------------------- Test B */
    async function inspectSignIn(viewportName) {
      await page.setViewportSize(viewports[viewportName]);
      collector.resetStage(`signin-clean-${viewportName}`);
      await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible", timeout: 30_000 });
      const report = await visibleWarningReport(dialog);
      const overflow = await overflowState(page);
      await collector.rawKeys(page);
      await shot(page, `18-signin-clean-no-warnings-${viewportName}.png`);
      return { viewport: viewportName, ...report, overflow };
    }

    result.testB.viewports.push(await inspectSignIn("desktop"));
    result.testB.viewports.push(await inspectSignIn("mobile"));

    await page.setViewportSize(viewports.desktop);
    collector.resetStage("signin-red-submit");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
    await dialog.locator(".ui-field__error").first().waitFor({ state: "visible", timeout: 15_000 });
    const submitReport = await visibleWarningReport(dialog);
    await shot(page, "18-signin-red-submit-desktop.png");

    collector.resetStage("signin-switch-to-signup");
    await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
    await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible", timeout: 15_000 });
    const afterSwitch = await visibleWarningReport(dialog);

    collector.resetStage("forgot-password");
    await page.goto(`${baseUrl}/forgot-password`, { waitUntil: "networkidle" });
    const forgot = await visibleWarningReport(page.locator("body"));
    await collector.rawKeys(page);

    result.testB.forgotPassword = forgot;
    result.testB.submit = submitReport;
    result.testB.afterSwitchToSignup = {
      errorCount: afterSwitch.errorNodes.length,
      warningToneCount: afterSwitch.dataToneWarningCount,
    };
    result.testB.checks = {
      signInZeroWarningToneDesktop: result.testB.viewports[0].dataToneWarningCount === 0,
      signInZeroWarningToneMobile: result.testB.viewports[1].dataToneWarningCount === 0,
      signInZeroBa5c2d: result.testB.viewports.every((item) => item.colorCounts.ba5c2d === 0),
      signInZeroF89b37: result.testB.viewports.every((item) => item.colorCounts.f89b37 === 0),
      signInZeroOldAmber: result.testB.viewports.every(
        (item) => item.colorCounts.amberText === 0 && item.colorCounts.amberContainer === 0,
      ),
      signInZeroPreInputErrors: result.testB.viewports.every((item) => item.errorNodes.length === 0),
      redOnEmptySubmit:
        submitReport.errorNodes.length > 0 &&
        submitReport.errorNodes.every((node) => node.color === RED && node.role === "alert"),
      signInErrorClearsOnSignupSwitch: afterSwitch.errorNodes.length === 0,
      forgotPasswordZeroWarnings:
        forgot.dataToneWarningCount === 0 &&
        forgot.colorCounts.ba5c2d === 0 &&
        forgot.colorCounts.f89b37 === 0 &&
        forgot.colorCounts.amberText === 0 &&
        forgot.colorCounts.amberContainer === 0 &&
        forgot.errorNodes.length === 0,
    };
    result.testB.passed = Object.values(result.testB.checks).every(Boolean);

    /* ------------------------------------------------------------- Test C */
    async function openSignupStep2(accountType, viewportName) {
      await page.setViewportSize(viewports[viewportName]);
      collector.resetStage(`signup-step2-${accountType}-${viewportName}`);
      await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible", timeout: 30_000 });
      await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
      await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible" });
      const label = accountType === "LONG_TERM" ? "Long-Term Account" : "Temporary Account";
      await dialog.getByRole("button", { name: new RegExp(label, "u") }).click();
      await dialog.getByRole("button", { name: "I understand, continue", exact: true }).click();
      await dialog.getByRole("heading", { name: "Step 2 of 2", exact: true }).waitFor({ state: "visible" });
      return dialog;
    }

    async function inspectArrival(accountType, viewportName) {
      const dialog = await openSignupStep2(accountType, viewportName);
      const report = await visibleWarningReport(dialog);
      const stepIndicator = await stepIndicatorCount(dialog, 2);
      const overflow = await overflowState(page);
      await collector.rawKeys(page);
      const minContrast = report.helpers
        .map((helper) => contrastRatio(helper.color, helper.backgroundColor))
        .filter((ratio) => typeof ratio === "number")
        .reduce((minimum, ratio) => Math.min(minimum, ratio), Number.POSITIVE_INFINITY);
      return {
        accountType,
        viewport: viewportName,
        stepIndicator,
        overflow,
        minContrast: Number.isFinite(minContrast) ? minContrast : null,
        allWarningsBa5c2d:
          report.helpers.length > 0 && report.helpers.every((helper) => helper.backgroundColor === WARNING_BA5C2D),
        ...report,
      };
    }

    result.testC.cases.push(await inspectArrival("LONG_TERM", "desktop"));
    await shot(page, "18-signup-step2-ba5c2d-desktop.png");
    result.testC.cases.push(await inspectArrival("LONG_TERM", "mobile"));
    await shot(page, "18-signup-step2-ba5c2d-mobile.png");

    await page.setViewportSize(viewports.desktop);
    const longDialog = await openSignupStep2("LONG_TERM", "desktop");
    collector.resetStage("signup-step2-red-submit");
    await longDialog.getByRole("button", { name: "Create account", exact: true }).click();
    await longDialog.locator(".ui-field__error").first().waitFor({ state: "visible", timeout: 15_000 });
    const signupSubmitReport = await visibleWarningReport(longDialog);
    await shot(page, "18-signup-step2-red-submit-desktop.png");
    result.testC.submit = {
      errorCount: signupSubmitReport.errorNodes.length,
      allRedRoleAlert: signupSubmitReport.errorNodes.every((node) => node.color === RED && node.role === "alert"),
      errors: signupSubmitReport.errorNodes,
    };

    result.testC.cases.push(await inspectArrival("TEMPORARY", "desktop"));
    result.testC.cases.push(await inspectArrival("TEMPORARY", "mobile"));

    const cases = result.testC.cases;
    result.testC.checks = {
      zeroRedOnArrival: cases.every((item) => item.errorNodes.length === 0),
      warningsPresent: cases.every((item) => item.helpers.length > 0),
      allWarningsBa5c2d: cases.every((item) => item.allWarningsBa5c2d),
      zeroF89b37: cases.every((item) => item.colorCounts.f89b37 === 0),
      contrastAtLeast45: cases.every((item) => typeof item.minContrast === "number" && item.minContrast >= 4.5),
      zeroRawI18nKeys: cases.every((item) => item.rawI18nKeys.length === 0),
      singleStep2Indicator: cases.every(
        (item) => item.stepIndicator.visibleTextOccurrences === 1 && item.stepIndicator.domTextOccurrences === 1,
      ),
      noMobileOverflow: cases.filter((item) => item.viewport === "mobile").every((item) => !item.overflow.horizontalOverflow),
      redOnInvalidSubmit: result.testC.submit.errorCount > 0 && result.testC.submit.allRedRoleAlert,
    };
    result.testC.passed = Object.values(result.testC.checks).every(Boolean);

    /* ------------------------------------------------------------- Test D */
    collector.resetStage("regression");
    const favicon = await page.request.get(`${baseUrl}/favicon.ico`);
    result.testD.favicon = {
      status: favicon.status(),
      contentType: favicon.headers()["content-type"] ?? null,
    };
    await page.setViewportSize(viewports.mobile);
    await page.goto(`${baseUrl}/s/does-not-exist-123`, { waitUntil: "commit" }).catch(() => undefined);
    await page.waitForLoadState("domcontentloaded", { timeout: 15_000 }).catch(() => undefined);
    result.testD.mobileOverflow = await overflowState(page);
    result.testD.hostRoutes =
      "skipped: no existing verified host session; no signup submitted and no DB insert performed (per Round 11 rules)";
    result.testD.checks = {
      favicon200: result.testD.favicon.status === 200,
      zeroUnexpectedConsoleErrors: result.unexpectedConsoleErrors.length === 0,
      zeroPageErrors: result.pageErrors.length === 0,
      zeroMswWarnings: result.mswWarnings.length === 0,
      zeroRawI18nKeys: result.rawI18nKeys.size === 0,
      zero429: result.rateLimit429Count === 0,
      noMobileOverflow: !result.testD.mobileOverflow.horizontalOverflow,
    };
    result.testD.passed = Object.values(result.testD.checks).every(Boolean);
  } catch (error) {
    result.errors.push(sanitizedMessage(error instanceof Error ? error.stack ?? error.message : error));
  } finally {
    if (page) await context?.close().catch(() => undefined);
    await browser?.close().catch(() => undefined);

    if (originalEnvBytes) {
      await writeFile(backendEnvPath, originalEnvBytes);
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

    result.rawI18nKeys = [...result.rawI18nKeys];
    await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }

  console.log(
    JSON.stringify(
      {
        errors: result.errors,
        health: result.health,
        testA: {
          routes: result.testA.routes,
          openStationSpotCheck: result.testA.openStationSpotCheck,
          checks: result.testA.checks,
          passed: result.testA.passed,
        },
        testB: {
          viewports: result.testB.viewports.map((item) => ({
            viewport: item.viewport,
            dataToneWarningCount: item.dataToneWarningCount,
            colorCounts: item.colorCounts,
            errorCount: item.errorNodes.length,
          })),
          forgotPassword: result.testB.forgotPassword && {
            dataToneWarningCount: result.testB.forgotPassword.dataToneWarningCount,
            colorCounts: result.testB.forgotPassword.colorCounts,
            errorCount: result.testB.forgotPassword.errorNodes.length,
          },
          checks: result.testB.checks,
          passed: result.testB.passed,
        },
        testC: {
          cases: result.testC.cases.map((item) => ({
            accountType: item.accountType,
            viewport: item.viewport,
            helpers: item.helpers,
            colorCounts: item.colorCounts,
            minContrast: item.minContrast,
            errorCount: item.errorNodes.length,
            stepIndicator: item.stepIndicator,
          })),
          submit: result.testC.submit,
          checks: result.testC.checks,
          passed: result.testC.passed,
        },
        testD: { ...result.testD },
        dateNowErrors: result.dateNowErrors,
        urlDataErrors: result.urlDataErrors,
        suspenseWarnings: result.suspenseWarnings,
        unexpectedConsoleErrors: result.unexpectedConsoleErrors,
        instantValidationErrors: result.instantValidationErrors,
        mswWarnings: result.mswWarnings,
        pageErrors: result.pageErrors,
        rawI18nKeys: result.rawI18nKeys,
        rateLimit429Count: result.rateLimit429Count,
        environment: {
          appEnv: result.environment.appEnv,
          emailVerificationEnabled: result.environment.emailVerificationEnabled,
          rateLimitRestored: result.environment.rateLimitRestored,
          portsClosedAfterStop: result.environment.portsClosedAfterStop,
        },
        resultsPath,
      },
      null,
      2,
    ),
  );
  console.log(`RATE_LIMIT_RESTORED: ${result.environment.rateLimitRestored ? "YES" : "NO"}`);
  if (result.errors.length > 0) process.exitCode = 1;
}

await main();
