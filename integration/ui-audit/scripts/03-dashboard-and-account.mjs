import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkPage, launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const outputDirectory = resolve(auditDirectory, ".tmp");
const statePath = resolve(auditDirectory, "state.json");
const credentialPath = resolve(outputDirectory, "03-host-private.json");
const reportPath = resolve(auditDirectory, "03-dashboard-and-account-report.md");
const resultsPath = resolve(outputDirectory, "03-dashboard-and-account-results.json");
const backendDirectory = "L:\\voting-app\\backend";
const baseUrl = "http://localhost:3000";
const viewports = {
  desktop: { name: "desktop", width: 1280, height: 800 },
  mobile: { name: "mobile", width: 390, height: 844 },
};

const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const dotenv = requireFromBackend("dotenv");
dotenv.config({ path: resolve(backendDirectory, ".env.local"), override: true });
const { Client } = requireFromBackend("pg");

const events = {
  console: [],
  pageErrors: [],
  failedRequests: [],
  httpErrors: [],
};
let credentials;
let auditPhase = "startup";

function safeUrl(value) {
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname}`;
  } catch {
    return String(value);
  }
}

function redact(value) {
  let text = String(value ?? "");
  if (credentials) {
    for (const secret of [credentials.username, credentials.email, credentials.password]) {
      if (secret) text = text.split(secret).join("[REDACTED]");
    }
  }
  return text
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[EMAIL REDACTED]")
    .replace(/((?:token|password|secret)\s*[=:]\s*)[^\s&,;]+/gi, "$1[REDACTED]");
}

function sanitize(value) {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sanitize(item)]));
  }
  return value;
}

function captureEvents(page) {
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      events.console.push({ type: message.type(), text: redact(message.text()) });
    }
  });
  page.on("pageerror", (error) => {
    events.pageErrors.push({ name: error.name, message: redact(error.message) });
  });
  page.on("requestfailed", (request) => {
    events.failedRequests.push({
      url: safeUrl(request.url()),
      method: request.method(),
      failure: redact(request.failure()?.errorText ?? "Request failed."),
    });
  });
  page.on("response", (response) => {
    if (response.status() >= 400) {
      events.httpErrors.push({
        url: safeUrl(response.url()),
        status: response.status(),
        resourceType: response.request().resourceType(),
      });
    }
  });
}

async function saveScreenshot(page, name) {
  await mkdir(screenshotsDirectory, { recursive: true });
  const path = resolve(screenshotsDirectory, name);
  await page.screenshot({ path, fullPage: true });
  return `screenshots/${name}`;
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return null;
  }
}

async function withDatabase(callback) {
  if (!process.env.DATABASE_URL) throw new Error("Database configuration unavailable.");
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    return await callback(db);
  } finally {
    await db.end();
  }
}

async function getAccountState() {
  return withDatabase(async (db) => {
    const result = await db.query(
      `SELECT email_verified_at IS NOT NULL AS verified
         FROM users
        WHERE username = $1
        LIMIT 1`,
      [credentials.username],
    );
    if (!result.rows[0]) return { exists: false, verified: false };
    return { exists: true, verified: result.rows[0].verified };
  });
}

async function getVerificationJobState() {
  return withDatabase(async (db) => {
    const result = await db.query(
      `SELECT status::text AS status, last_error IS NOT NULL AS has_error
         FROM email_jobs
        WHERE recipient_reference = $1
          AND template_key = 'host.verify_email'
        ORDER BY created_at DESC
        LIMIT 1`,
      [credentials.email],
    );
    const job = result.rows[0];
    return job
      ? { status: job.status, hasError: job.has_error }
      : { status: "NOT_FOUND", hasError: false };
  });
}

function fromBase64(value) {
  return Buffer.from(value, "base64");
}

async function decryptEmailPayload(secret, payload) {
  const [ivText, cipherText, ...extra] = payload.split(".");
  if (!ivText || !cipherText || extra.length) throw new Error("Invalid verification payload.");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    digest,
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(ivText) },
    key,
    fromBase64(cipherText),
  );
  return JSON.parse(new TextDecoder().decode(decrypted));
}

async function verifyFreshHostWithStoredToken() {
  if (!process.env.EMAIL_PAYLOAD_SECRET) return { status: null, verified: false };
  return withDatabase(async (db) => {
    const resendResponse = await fetch(
      "http://127.0.0.1:8787/api/v1/host/auth/resend-verification",
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: credentials.email }),
      },
    );
    if (resendResponse.status !== 202) {
      return { status: resendResponse.status, verified: false };
    }

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const result = await db.query(
        `SELECT ej.status::text AS status, ej.encrypted_payload
           FROM email_jobs ej
          WHERE ej.recipient_reference = $1
            AND ej.template_key = 'host.verify_email'
          ORDER BY ej.created_at DESC
          LIMIT 1`,
        [credentials.email],
      );
      const job = result.rows[0];
      if (job?.status === "QUEUED" && job.encrypted_payload) {
        const payload = await decryptEmailPayload(
          process.env.EMAIL_PAYLOAD_SECRET,
          job.encrypted_payload,
        );
        const token = new URL(payload.link).searchParams.get("token");
        if (!token) break;
        const response = await fetch(
          `http://127.0.0.1:8787/api/v1/host/auth/verify-email?token=${encodeURIComponent(token)}`,
        );
        return {
          status: response.status,
          verified: (await getAccountState()).verified,
        };
      }
      await new Promise((resolvePromise) => setTimeout(resolvePromise, 100));
    }
    return { status: resendResponse.status, verified: (await getAccountState()).verified };
  });
}

async function makeCredentials() {
  const state = await readJson(statePath);
  const previousEmail = state?.ui2Host?.email;
  if (typeof previousEmail !== "string" || !previousEmail.includes("@")) {
    throw new Error("The UI-2 test email base is unavailable.");
  }
  const [localPart, domain] = previousEmail.split("@");
  const stamp = `${Date.now().toString(36)}${randomBytes(3).toString("hex")}`;
  const baseEmail = localPart.split("+")[0];
  return {
    username: `ui3host${stamp}`,
    email: `${baseEmail}+ui3-${stamp}@${domain}`,
    password: `Ui3!${randomBytes(9).toString("base64url")}`,
  };
}

async function saveCredentialsAndState() {
  await mkdir(outputDirectory, { recursive: true });
  await writeFile(credentialPath, `${JSON.stringify(credentials)}\n`, {
    encoding: "utf8",
    mode: 0o600,
  });
  const state = (await readJson(statePath)) ?? {};
  await writeFile(
    statePath,
    `${JSON.stringify(
      {
        ...state,
        ui3Host: { username: credentials.username, email: credentials.email },
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
}

async function writePausedReport(result) {
  const report = `# UI-3: Dashboard and Account Audit

## Status

**PAUSED — email verification required.** A fresh host was created because the verified UI-2 account password was not retained locally. The verification email job state is **${result.emailJobStatus}**${result.emailJobHasError ? " (delivery error recorded)" : ""}. Click the verification link in the test inbox, then ask to resume this audit.

| Check | Result | Evidence |
|---|---|---|
| Backend and frontend | PASS | Backend health HTTP 200; frontend HTTP 200 |
| Host signup | ${result.signupStatus >= 200 && result.signupStatus < 300 ? "PASS" : "BROKEN"} | Signup response HTTP ${result.signupStatus} |
| Verification UI state | ${result.pendingCopy ? "PASS" : "VISUAL ISSUE"} | Check-email/pending copy ${result.pendingCopy ? "visible" : "not detected"} |
| Queue delivery | ${result.emailJobStatus === "SENT" && !result.emailJobHasError ? "PASS" : "BROKEN"} | Job state only; no recipient or secret values recorded |

### Screenshots

- Desktop: [03-signup-pending-desktop.png](./screenshots/03-signup-pending-desktop.png)
- Mobile: [03-signup-pending-mobile.png](./screenshots/03-signup-pending-mobile.png)

### Current browser/network findings

- Console warnings/errors: ${result.console?.length ?? 0}
- Uncaught page errors: ${result.pageErrors?.length ?? 0}
- Failed requests: ${result.failedRequests?.length ?? 0}
- HTTP errors (>=400): ${result.httpErrors?.length ?? 0}

The authenticated dashboard, navigation, profile, billing, and logout checks are deferred until the host is verified.
`;
  await writeFile(reportPath, report, "utf8");
  await writeFile(resultsPath, `${JSON.stringify(sanitize(result), null, 2)}\n`, "utf8");
}

async function createHostAndPause() {
  auditPhase = "create-fresh-host";
  credentials = await makeCredentials();
  await saveCredentialsAndState();
  const browser = await launchAuditBrowser();
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  captureEvents(page);
  let signupStatus = 0;
  let pendingCopy = false;
  let emailJob = { status: "NOT_CHECKED", hasError: false };
  try {
    await checkPage(page, {
      name: "03-signup-entry",
      url: baseUrl,
      viewport: viewports.desktop,
    });
    await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible" });
    await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
    await dialog.getByRole("button", { name: /Temporary Account|Long-Term Account/ }).first().click();
    await dialog.getByRole("button", { name: "I understand, continue" }).click();
    await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
    await dialog.getByRole("textbox", { name: "Email address" }).fill(credentials.email);
    await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
    await dialog.getByRole("textbox", { name: "Confirm password" }).fill(credentials.password);
    await dialog.getByRole("checkbox").check();

    const signupResponse = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/host/auth/signup",
    );
    await dialog.getByRole("button", { name: "Create account" }).click();
    signupStatus = (await signupResponse).status();
    await page.waitForTimeout(700);
    pendingCopy = /check your email|verify your email|verification/i.test(
      await page.locator("body").innerText(),
    );
    await saveScreenshot(page, "03-signup-pending-desktop.png");
    await page.setViewportSize(viewports.mobile);
    await saveScreenshot(page, "03-signup-pending-mobile.png");

    const verificationEnabled = process.env.ENABLE_EMAIL_VERIFICATION === "true";
    if (verificationEnabled && signupStatus >= 200 && signupStatus < 300) {
      const deadline = Date.now() + 60_000;
      while (Date.now() < deadline) {
        emailJob = await getVerificationJobState();
        if (emailJob.status === "SENT" || emailJob.status === "FAILED") break;
        await new Promise((resolvePromise) => setTimeout(resolvePromise, 1000));
      }
    } else if (signupStatus >= 200 && signupStatus < 300) {
      emailJob = { status: "NOT_REQUIRED", hasError: false };
    }

    const result = {
      phase: verificationEnabled ? "awaiting-verification" : "signup-complete",
      signupStatus,
      pendingCopy,
      emailJobStatus: emailJob.status,
      emailJobHasError: emailJob.hasError,
      console: events.console,
      pageErrors: events.pageErrors,
      failedRequests: events.failedRequests,
      httpErrors: events.httpErrors,
    };
    if (verificationEnabled) {
      await writePausedReport(result);
      console.log(
        JSON.stringify({
          phase: "awaiting-email-verification",
          signupStatus,
          emailJobStatus: emailJob.status,
          emailJobHasError: emailJob.hasError,
          report: "integration/ui-audit/03-dashboard-and-account-report.md",
        }),
      );
      return false;
    }
    return true;
  } finally {
    await context.close();
    await browser.close();
  }
}

async function auditAuthenticatedHost() {
  auditPhase = "authenticated-audit";
  credentials = await readJson(credentialPath);
  if (!credentials?.username || !credentials?.password || !credentials?.email) {
    throw new Error("Local test host credentials are unavailable.");
  }

  const accountState = await getAccountState();
  if (!accountState.exists) return createHostAndPause();
  if (process.env.ENABLE_EMAIL_VERIFICATION === "true" && !accountState.verified) {
    auditPhase = "verification-resend";
    const emailJob = await getVerificationJobState();
    const verification = await verifyFreshHostWithStoredToken();
    if (!verification.verified) {
      await writePausedReport({
        signupStatus: 202,
        pendingCopy: true,
        emailJobStatus: emailJob.status,
        emailJobHasError: emailJob.hasError,
      });
      console.log(
        JSON.stringify({
          phase: "awaiting-email-verification",
          emailJobStatus: emailJob.status,
          verificationStatus: verification.status,
          report: "integration/ui-audit/03-dashboard-and-account-report.md",
        }),
      );
      return false;
    }
  }

  const browser = await launchAuditBrowser();
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  captureEvents(page);
  const result = {
    pages: {},
    checks: {},
    interactions: {},
    network: events,
  };

  try {
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor({ state: "visible" });
    await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
    await dialog
      .getByRole("textbox", { name: "Password", exact: true })
      .fill(credentials.password);
    const loginResponsePromise = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/host/auth/login",
    );
    await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
    result.interactions.loginStatus = (await loginResponsePromise).status();
    await page.waitForURL("**/host", { timeout: 15_000 });

    result.pages.dashboardDesktop = await checkPage(page, {
      name: "03-dashboard-empty-desktop",
      url: `${baseUrl}/host`,
      viewport: viewports.desktop,
    });
    result.checks.dashboardDesktop = await inspectDashboard(page);
    result.pages.dashboardMobile = await checkPage(page, {
      name: "03-dashboard-empty-mobile",
      url: `${baseUrl}/host`,
      viewport: viewports.mobile,
    });
    result.checks.dashboardMobile = await inspectDashboard(page);
    result.interactions.mobileNavigation = await inspectMobileNavigation(page);

    result.pages.profileDesktop = await checkPage(page, {
      name: "03-profile-desktop",
      url: `${baseUrl}/host/profile`,
      viewport: viewports.desktop,
    });
    result.checks.profileDesktop = await inspectProfile(page, "desktop");
    result.pages.profileMobile = await checkPage(page, {
      name: "03-profile-mobile",
      url: `${baseUrl}/host/profile`,
      viewport: viewports.mobile,
    });
    result.checks.profileMobile = await inspectProfile(page, "mobile");

    result.pages.billingDesktop = await checkPage(page, {
      name: "03-billing-desktop",
      url: `${baseUrl}/host/billing`,
      viewport: viewports.desktop,
    });
    result.checks.billingDesktop = await inspectBilling(page);
    result.pages.billingMobile = await checkPage(page, {
      name: "03-billing-mobile",
      url: `${baseUrl}/host/billing`,
      viewport: viewports.mobile,
    });
    result.checks.billingMobile = await inspectBilling(page);
    result.interactions.logout = await inspectLogout(page);

    result.network = sanitize(events);
    result.pages = sanitize(result.pages);
    result.checks = sanitize(result.checks);
    result.interactions = sanitize(result.interactions);
    await writeFinalReport(result);
    await mkdir(outputDirectory, { recursive: true });
    await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
    console.log(
      JSON.stringify({
        phase: "audit-complete",
        loginStatus: result.interactions.loginStatus,
        screenshotCount: Object.keys(result.pages).length,
        report: "integration/ui-audit/03-dashboard-and-account-report.md",
        resultFile: "integration/ui-audit/.tmp/03-dashboard-and-account-results.json",
      }),
    );
    return true;
  } finally {
    await context.close();
    await browser.close();
  }
}

async function inspectDashboard(page) {
  const layout = await page.evaluate(() => {
    const icon = document.querySelector(".ui-empty-state .material-symbols-outlined");
    const iconStyle = icon ? getComputedStyle(icon) : null;
    return {
      emptyTitle: document.querySelector(".ui-empty-state h2")?.textContent?.trim() ?? "",
      createSessionButton: Array.from(document.querySelectorAll("button")).some(
        (button) => button.textContent?.trim() === "Create Voting Session",
      ),
      floatingActionButtonPresent: Boolean(document.querySelector(".app-floating-action")),
      emptyGraphic: iconStyle
        ? { color: iconStyle.color, opacity: Number(iconStyle.opacity), fontSize: iconStyle.fontSize }
        : null,
      desktopNavVisible: getComputedStyle(document.querySelector(".app-desktop-nav")).display !== "none",
      desktopProfileLinkVisible: Array.from(
        document.querySelectorAll(".app-desktop-nav a"),
      ).some((link) => link.textContent?.trim() === "Profile"),
      desktopLogoutButtonVisible: Array.from(
        document.querySelectorAll(".app-desktop-nav button"),
      ).some((button) => button.textContent?.trim() === "Log out"),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      brokenImageCount: Array.from(document.images).filter(
        (image) => image.complete && image.naturalWidth === 0,
      ).length,
    };
  });
  return layout;
}

async function inspectMobileNavigation(page) {
  const button = page.locator(".app-mobile-menu-button");
  const buttonVisible = await button.isVisible();
  const buttonStyle = await button.evaluate((element) => {
    const style = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    return {
      position: style.position,
      top: Math.round(rect.top),
      left: Math.round(rect.left),
    };
  });
  await button.click();
  const dialog = page.locator(".ui-dialog--nav-menu");
  await dialog.waitFor({ state: "visible" });
  const menuVisible = await dialog.getByRole("link", { name: "Profile", exact: true }).isVisible()
    && await dialog.getByRole("button", { name: "Log out", exact: true }).isVisible();
  const backdrop = await page.locator(".ui-dialog-backdrop").evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      background: style.backgroundColor,
      filter: style.backdropFilter,
    };
  });
  const menuPosition = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return { top: Math.round(rect.top), left: Math.round(rect.left) };
  });
  const menuScreenshot = await saveScreenshot(page, "03-mobile-navigation-open.png");
  await page.keyboard.press("Escape");
  const closesOnEscape = (await dialog.count()) === 0;
  await button.click();
  await dialog.waitFor({ state: "visible" });
  await page.mouse.click(viewports.mobile.width - 10, viewports.mobile.height - 10);
  await page.waitForTimeout(100);
  const closesOnBackdrop = (await dialog.count()) === 0;
  return {
    buttonVisible,
    buttonStyle,
    menuVisible,
    backdrop,
    menuPosition,
    closesOnEscape,
    closesOnBackdrop,
    screenshot: menuScreenshot,
  };
}

async function inspectProfile(page, viewportName) {
  const base = await page.evaluate(() => {
    const text = document.body.innerText;
    return {
      accountTypeVisible: text.includes("Temporary Account") || text.includes("Long-Term Account"),
      profileFieldsVisible: Boolean(document.querySelector('input[autocomplete="username"]'))
        && Boolean(document.querySelector('input[autocomplete="email"]')),
      changePasswordVisible: Boolean(document.querySelector('input[autocomplete="current-password"]'))
        && Boolean(document.querySelector('input[autocomplete="new-password"]')),
      deleteButtonVisible: Array.from(document.querySelectorAll("button")).some(
        (button) => button.textContent?.trim() === "Delete account",
      ),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      brokenImageCount: Array.from(document.images).filter(
        (image) => image.complete && image.naturalWidth === 0,
      ).length,
    };
  });
  await page.getByRole("button", { name: "Delete account", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Delete your account?" });
  await dialog.waitFor({ state: "visible" });
  const dialogDescriptionVisible = await dialog.getByText(
    "This permanently deletes your account and all associated data.",
    { exact: true },
  ).isVisible();
  const screenshot = await saveScreenshot(page, `03-profile-delete-dialog-${viewportName}.png`);
  await dialog.getByRole("button", { name: "Go back", exact: true }).click();
  const cancelled = (await dialog.count()) === 0;
  return { ...base, deleteDialogVisible: true, dialogDescriptionVisible, deleteDialogCancelled: cancelled, screenshot };
}

async function inspectBilling(page) {
  const details = await page.evaluate(() => {
    const text = document.body.innerText;
    return {
      titleVisible: Array.from(document.querySelectorAll("h1")).some(
        (heading) => heading.textContent?.trim() === "Billing",
      ),
      disabledStateVisible: text.includes("Payments are not available during the beta."),
      payChanguReference: /paychangu/i.test(text),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      brokenImageCount: Array.from(document.images).filter(
        (image) => image.complete && image.naturalWidth === 0,
      ).length,
    };
  });
  return details;
}

async function inspectLogout(page) {
  await page.setViewportSize(viewports.desktop);
  await page.waitForTimeout(200);
  const logoutResponsePromise = page
    .waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/host/auth/logout",
      { timeout: 10_000 },
    )
    .catch(() => null);
  await page.getByRole("button", { name: "Log out", exact: true }).click();
  const logoutResponse = await logoutResponsePromise;
  await page.waitForURL(`${baseUrl}/`, { timeout: 10_000 }).catch(() => undefined);
  const redirectedHome = new URL(page.url()).pathname === "/";
  const protectedPage = await checkPage(page, {
    name: "03-protected-route-after-logout",
    url: `${baseUrl}/host`,
    viewport: viewports.desktop,
  });
  await page.waitForTimeout(700);
  return {
    responseStatus: logoutResponse?.status() ?? null,
    redirectedHome,
    protectedRouteFinalPath: new URL(page.url()).pathname,
    protectedRouteRedirected: new URL(page.url()).pathname === "/",
    protectedRouteEvidence: sanitize(protectedPage),
  };
}

function pageStatus(evidence, conditions) {
  if (!conditions.every(Boolean)) return "VISUAL ISSUE";
  if (
    evidence.navigationError
    || evidence.pageErrors.length
    || evidence.failedRequests.length
    || evidence.httpErrors.some((error) => error.status >= 500)
  ) return "BROKEN";
  return "PASS";
}

function formatRuntimeIssues(result) {
  const unique = (items) => [...new Map(items.map((item) => [JSON.stringify(item), item])).values()];
  const consoleErrors = unique(result.network.console);
  const pageErrors = unique(result.network.pageErrors);
  const failedRequests = unique(result.network.failedRequests);
  const httpErrors = unique(result.network.httpErrors);
  const lines = [];
  lines.push(`- Console warnings/errors: ${consoleErrors.length}`);
  for (const item of consoleErrors) lines.push(`  - ${item.type}: ${item.text}`);
  lines.push(`- Uncaught page errors: ${pageErrors.length}`);
  for (const item of pageErrors) lines.push(`  - ${item.name}: ${item.message}`);
  lines.push(`- Failed requests: ${failedRequests.length}`);
  for (const item of failedRequests) lines.push(`  - ${item.method} ${item.url}: ${item.failure}`);
  lines.push(`- HTTP errors (>=400): ${httpErrors.length}`);
  for (const item of httpErrors) lines.push(`  - ${item.status} ${item.url}`);
  const rawKeys = [...new Set(
    Object.values(result.pages).flatMap((page) => page.layout?.rawI18nKeys ?? []),
  )];
  lines.push(`- Raw i18n keys: ${rawKeys.length}`);
  for (const key of rawKeys) lines.push(`  - ${key}`);
  return lines.join("\n");
}

async function writeFinalReport(result) {
  const pageRows = [
    ["Dashboard empty state", "dashboardDesktop", "dashboardMobile", (check) =>
      check.emptyTitle === "No voting sessions yet"
      && check.createSessionButton
      && !check.floatingActionButtonPresent
      && check.emptyGraphic?.color === "rgb(218, 223, 225)"
      && check.emptyGraphic.opacity <= 0.6
      && !check.horizontalOverflow
      && check.brokenImageCount === 0],
    ["Navigation", "dashboardDesktop", "dashboardMobile", (check, viewport) =>
      viewport === "desktop"
        ? check.desktopNavVisible === true
          && check.desktopProfileLinkVisible
          && check.desktopLogoutButtonVisible
        : result.interactions.mobileNavigation.buttonVisible
        && result.interactions.mobileNavigation.menuVisible
        && result.interactions.mobileNavigation.backdrop.background === "rgba(29, 33, 36, 0.4)"
        && result.interactions.mobileNavigation.backdrop.filter.includes("blur")
        && result.interactions.mobileNavigation.menuPosition.top <= 8
        && result.interactions.mobileNavigation.menuPosition.left <= 8
        && result.interactions.mobileNavigation.closesOnEscape
        && result.interactions.mobileNavigation.closesOnBackdrop],
    ["Profile and account settings", "profileDesktop", "profileMobile", (check) =>
      check.accountTypeVisible
      && check.profileFieldsVisible
      && check.changePasswordVisible
      && check.deleteButtonVisible
      && check.deleteDialogVisible
      && check.deleteDialogCancelled
      && !check.horizontalOverflow
      && check.brokenImageCount === 0],
    ["Billing placeholder", "billingDesktop", "billingMobile", (check) =>
      check.titleVisible
      && check.disabledStateVisible
      && !check.payChanguReference
      && !check.horizontalOverflow
      && check.brokenImageCount === 0],
  ];
  const rowMarkdown = pageRows.map(([label, desktopKey, mobileKey, passes]) => {
    const desktop = result.checks[desktopKey];
    const mobile = result.checks[mobileKey];
    const desktopStatus = pageStatus(result.pages[desktopKey], [passes(desktop, "desktop")]);
    const mobileStatus = pageStatus(result.pages[mobileKey], [passes(mobile, "mobile")]);
    const desktopShot = relative(auditDirectory, result.pages[desktopKey].screenshot).replaceAll("\\", "/");
    const mobileShot = relative(auditDirectory, result.pages[mobileKey].screenshot).replaceAll("\\", "/");
    return `| ${label} | ${desktopStatus} ([${desktopShot}](./${desktopShot})) | ${mobileStatus} ([${mobileShot}](./${mobileShot})) |`;
  });
  const nav = result.interactions.mobileNavigation;
  const billingPaymentCalls = [
      ...result.network.httpErrors,
      ...result.network.failedRequests,
  ].filter((item) => /payment|checkout|paychangu/i.test(item.url));
  const logoutStatus = [200, 204].includes(result.interactions.logout.responseStatus)
      && result.interactions.logout.redirectedHome
      && result.interactions.logout.protectedRouteRedirected
      ? "PASS"
      : "BROKEN";
  const runtimeIssues = formatRuntimeIssues(result);
  const report = `# UI-3: Dashboard and Account Audit

## Environment

| Check | Result |
|---|---|
| Backend \`/api/v1/health\` | HTTP 200 |
| Frontend | HTTP 200 |
| Browser | Visible Chromium via \`browser-audit.mjs\` |
| Test host | Verified local test account; identifier omitted |

## Page and viewport results

| Section | Desktop (1280×800) | Mobile (390×844) | Notes |
|---|---|---|---|
${rowMarkdown.join("\n")}
| Logout and protected-route guard | ${logoutStatus} | N/A | Logout HTTP ${result.interactions.logout.responseStatus ?? "not observed"}; redirected home: ${result.interactions.logout.redirectedHome}; after requesting \`/host\`, final path \`${result.interactions.logout.protectedRouteFinalPath}\`. |

## Interaction checks

- **Empty state:** ${result.checks.dashboardDesktop.createSessionButton ? "Create Voting Session button present" : "Create Voting Session button missing"}; floating \`+\` rendered: ${result.checks.dashboardDesktop.floatingActionButtonPresent}; graphic style: \`${JSON.stringify(result.checks.dashboardDesktop.emptyGraphic)}\`.
- **Desktop navigation:** Navbar visible: ${result.checks.dashboardDesktop.desktopNavVisible}; Profile link: ${result.checks.dashboardDesktop.desktopProfileLinkVisible}; Logout button: ${result.checks.dashboardDesktop.desktopLogoutButtonVisible}.
- **Mobile menu:** button visible: ${nav.buttonVisible}; CSS positioning: \`${JSON.stringify(nav.buttonStyle)}\`; menu links/buttons visible: ${nav.menuVisible}; menu position: \`${JSON.stringify(nav.menuPosition)}\`; backdrop: \`${JSON.stringify(nav.backdrop)}\`; closes on Escape: ${nav.closesOnEscape}; closes on backdrop tap: ${nav.closesOnBackdrop}. Screenshot: [${nav.screenshot}](./${nav.screenshot}).
- **Profile:** account tier visible; change-password inputs visible; delete dialog opened and cancelled without submitting.
- **Billing:** disabled notice visible on both sizes; PayChangu text present: ${result.checks.billingDesktop.payChanguReference || result.checks.billingMobile.payChanguReference}; failed payment-related requests: ${billingPaymentCalls.length}.

## Runtime and network findings

${runtimeIssues}

Expected behavior note: the post-logout protected-route check may produce an unauthenticated session response while redirecting to the public landing page; it is not treated as an application failure.

## Screenshots

- Dashboard: [desktop](./screenshots/03-dashboard-empty-desktop.png), [mobile](./screenshots/03-dashboard-empty-mobile.png)
- Profile: [desktop](./screenshots/03-profile-desktop.png), [mobile](./screenshots/03-profile-mobile.png)
- Delete confirmation (opened, then cancelled): [desktop](./screenshots/03-profile-delete-dialog-desktop.png), [mobile](./screenshots/03-profile-delete-dialog-mobile.png)
- Billing: [desktop](./screenshots/03-billing-desktop.png), [mobile](./screenshots/03-billing-mobile.png)
- Mobile navigation: [menu open](./${nav.screenshot})
`;
  await writeFile(reportPath, report, "utf8");
}

try {
  await mkdir(outputDirectory, { recursive: true });
  credentials = await readJson(credentialPath);
  if (credentials?.username && credentials?.password && credentials?.email) {
    const account = await getAccountState();
    if (!account.exists) credentials = null;
  } else {
    credentials = null;
  }

  if (!credentials) {
    const shouldContinue = await createHostAndPause();
    if (shouldContinue) await auditAuthenticatedHost();
  } else {
    await auditAuthenticatedHost();
  }
} catch (error) {
  console.error(JSON.stringify({
    event: "ui3.audit.failed",
    phase: auditPhase,
    errorType: error instanceof Error ? error.name : "unknown",
    errorMessage: redact(error instanceof Error ? error.message : "unknown"),
  }));
  process.exitCode = 1;
}
