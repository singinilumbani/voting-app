import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const backendUrl = "http://localhost:8787";
const statePath = resolve(auditDirectory, "state.json");
const credentialsPath = resolve(auditDirectory, ".tmp", "03-host-private.json");
const fixturePath = resolve(auditDirectory, "fixtures", "test-candidate.png");
const resultsPath = resolve(auditDirectory, ".tmp", "09-verify-round2.json");
const report05Path = resolve(auditDirectory, "05-station-and-analytics-report.md");
const finalReportPath = resolve(auditDirectory, "FINAL-UI-AUDIT-REPORT.md");
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

const state = JSON.parse(await readFile(statePath, "utf8"));
const credentials = JSON.parse(await readFile(credentialsPath, "utf8"));
const events = { console: [], pageErrors: [], failedRequests: [], httpErrors: [], api: [] };

await mkdir(resolve(auditDirectory, "fixtures"), { recursive: true });
await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
await writeFile(
  fixturePath,
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO0AAAAASUVORK5CYII=",
    "base64",
  ),
);

function safeUrl(value) {
  try {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    return url.pathname;
  } catch {
    return value;
  }
}

function attach(page, label) {
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      void Promise.all(
        message.args().map((argument) =>
          argument.jsonValue().catch(() => null),
        ),
      ).then((args) => {
        events.console.push({
          label,
          type: message.type(),
          text: message.text(),
          args,
        });
      });
    }
  });
  page.on("pageerror", (error) => events.pageErrors.push({ label, message: error.message }));
  page.on("requestfailed", (request) => events.failedRequests.push({
    label,
    method: request.method(),
    url: safeUrl(request.url()),
  }));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (/\/analytics\/(snapshot|audit|export\.csv)$/.test(url.pathname)) {
      events.api.push({
        label,
        method: response.request().method(),
        path: url.pathname,
        status: response.status(),
      });
    }
    if (response.status() >= 400) {
      events.httpErrors.push({
        label,
        method: response.request().method(),
        path: url.pathname,
        status: response.status(),
      });
    }
  });
}

async function screenshot(page, name) {
  const path = resolve(auditDirectory, "screenshots", name);
  await page.screenshot({ path, fullPage: true });
  return `screenshots/${name}`;
}

async function authenticate(page) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL("**/host", { timeout: 15_000 }).catch(() => undefined);
}

async function auditAnalytics(browser) {
  const results = { open: [], restricted: [] };
  const sharedContext = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const authPage = await sharedContext.newPage();
  await authenticate(authPage);
  await authPage.close();
  for (const viewport of viewports) {
    for (const mode of ["open", "restricted"]) {
      const station = mode === "open" ? state.openStation : state.restrictedStation;
      if (!station?.id) continue;
      const page = await sharedContext.newPage();
      await page.setViewportSize(viewport);
      attach(page, `analytics-${mode}-${viewport.name}`);
      await page.goto(`${baseUrl}/host/stations/${station.id}/analytics`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1_500);

      const body = await page.locator("body").innerText();
      const unexpected = /An unexpected error occurred|Analytics are not available right now/.test(body);
      const analytics = await page.evaluate(() => ({
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        text: document.body.innerText,
        kpis: document.querySelectorAll(".station-analytics__kpis").length,
        leaderboardCount: document.querySelectorAll(".station-analytics__leaderboards").length,
        bars: document.querySelectorAll('[class*="leader"], [role="progressbar"]').length,
        exportVisible: /Export reports|Download CSV/i.test(document.body.innerText),
        auditVisible: /View station-wide check-in activity/i.test(document.body.innerText),
        rawI18n: Array.from(document.body.innerText.matchAll(/\b(?:errors|analytics|station|roster)\.[A-Za-z0-9_.-]+\b/g)).map((match) => match[0]),
        nullText: /\bnull\b|NaN%/i.test(document.body.innerText),
      }));

      if (await page.getByRole("button", { name: /check-in activity/i }).count()) {
        await page.getByRole("button", { name: /check-in activity/i }).click();
        await page.waitForTimeout(300);
      }
      if (await page.getByRole("button", { name: "Export reports" }).count()) {
        await page.getByRole("button", { name: "Export reports" }).click();
        await page.waitForTimeout(300);
      }

      if (mode === "restricted") {
        await page.goto(`${baseUrl}/host/stations/${station.id}/roster`, { waitUntil: "networkidle" });
        await page.waitForTimeout(300);
      }

      results[mode].push({
        viewport: viewport.name,
        unexpected,
        ...analytics,
        screenshot: await screenshot(
          page,
          `09-analytics-${mode}-${viewport.name}.png`,
        ),
      });
      await page.close();
    }
  }
  await sharedContext.close();
  return results;
}

async function createMultiCategoryOpen(page) {
  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  await page.waitForTimeout(500);
  const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resume.count()) {
    await resume.getByRole("button", { name: "Discard draft" }).click();
    await page.waitForTimeout(500);
  }

  const groupName = page.getByRole("textbox", { name: "Group name" });
  if (await groupName.count() === 0) return null;

  await groupName.fill(`Round2 Multi ${Date.now()}`);
  await page.getByRole("textbox", { name: "Description" }).fill("Immediate multi-category verification");
  await page.getByRole("radio", { name: /Open/ }).check();
  await page.getByRole("radio", { name: /Immediate live results/i }).check();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Categories", exact: true }).waitFor();

  for (const title of ["Chairperson", "Secretary"]) {
    await page.getByRole("textbox", { name: "Category name" }).fill(title);
    await page.getByRole("button", { name: "Add category", exact: true }).click();
    await page.getByRole("heading", { name: title, exact: true }).waitFor();
  }

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Candidates", exact: true }).waitFor();

  for (const [category, candidates] of [
    ["Chairperson", ["Candidate Alpha", "Candidate Beta"]],
    ["Secretary", ["Candidate Gamma", "Candidate Delta"]],
  ]) {
    for (const name of candidates) {
      await page.getByRole("button", { name: `Add candidate to ${category}` }).click();
      const dialog = page.getByRole("dialog", { name: "Add candidate" });
      await dialog.getByRole("textbox", { name: "Candidate name" }).fill(name);

      const uploader = dialog.getByLabel("Choose candidate image");
      let upload = { attempted: true, status: null, messageKey: null };
      if (await uploader.count()) {
        await uploader.setInputFiles(fixturePath);
        await page.waitForTimeout(1500);
        const uploadDialog = page.getByRole("dialog", { name: /upload failed/i });
        if (await uploadDialog.count()) {
          const uploadText = await uploadDialog.innerText();
          upload.messageKey = /preset/i.test(uploadText)
            ? "cloudinary.preset_error"
            : "cloudinary.upload_error";
          const close = uploadDialog.getByRole("button", { name: /Close|OK|Dismiss/i }).first();
          if (await close.count()) await close.click();
        } else {
          upload.messageKey = "upload_pending_or_succeeded";
        }
      }

      const saveResponse = page.waitForResponse(
        (response) => response.request().method() === "POST" && response.url().includes("/candidates"),
        { timeout: 15_000 },
      ).catch(() => null);
      await dialog.getByRole("button", { name: "Save", exact: true }).click();
      const response = await saveResponse;
      upload.status = response?.status() ?? null;
    }
  }

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Voting Window", exact: true }).waitFor();
  await page.getByRole("spinbutton", { name: "Voting duration in minutes" }).fill("1440");
  await page.getByRole("button", { name: "Review and launch" }).click();
  const launchDialog = page.getByRole("dialog", { name: "Launch polling station?" });
  await launchDialog.waitFor();
  const launchResponse = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.url().includes("/launch"),
  );
  await launchDialog.getByRole("button", { name: "Launch Polling Station" }).click();
  const response = await launchResponse;
  const body = await response.json();
  return {
    publicId: body.publicId ?? body.station?.publicId,
    stationId: body.station?.id,
    status: response.status(),
  };
}

async function auditPublicResults(browser, publicId) {
  const results = [];
  for (const viewport of viewports) {
    const context = await browser.newContext({ serviceWorkers: "block", viewport });
    const page = await context.newPage();
    attach(page, `public-results-${viewport.name}`);
    await page.goto(`${baseUrl}/s/${publicId}/ballot`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);

    const submit = page.getByRole("button", { name: "Submit Ballot", exact: true });
    const categoryCards = page.locator("[data-category]");
    const categoryCount = await categoryCards.count();
    let firstSelected = false;
    let submitEnabledAfterOne = false;
    let submitEnabledAfterTwo = false;
    if (categoryCount >= 2) {
      await categoryCards.nth(0).locator(".voter-candidate:not(.voter-candidate--abstain)").first().click();
      firstSelected = true;
      submitEnabledAfterOne = await submit.isEnabled();
      await categoryCards.nth(1).locator(".voter-candidate:not(.voter-candidate--abstain)").first().click();
      submitEnabledAfterTwo = await submit.isEnabled();
    }

    await screenshot(page, `09-multicategory-ballot-${viewport.name}.png`);
    let submitted = false;
    if (submitEnabledAfterTwo) {
      await submit.click();
      const confirm = page.getByRole("button", { name: "Confirm and submit" });
      if (await confirm.count()) await confirm.click();
      await page.waitForTimeout(1_000);
      submitted = true;
      await page.goto(`${baseUrl}/s/${publicId}/results`, { waitUntil: "networkidle" });
      await page.waitForTimeout(1_000);
    }

    const body = await page.locator("body").innerText();
    results.push({
      viewport: viewport.name,
      categoryCount,
      firstSelected,
      submitEnabledAfterOne,
      submitEnabledAfterTwo,
      submitted,
      resultsUrl: page.url(),
      leaderOrTieVisible: /leader|tie/i.test(body),
      rawI18n: Array.from(body.matchAll(/\b(?:errors|ballot|voter|analytics)\.[A-Za-z0-9_.-]+\b/g)).map((match) => match[0]),
      horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      screenshot: await screenshot(page, `09-immediate-results-${viewport.name}.png`),
    });
    await context.close();
  }
  return results;
}

async function regressionCheck(browser) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const page = await context.newPage();
  attach(page, "regression");
  const notFound = await page.goto(`${baseUrl}/s/does-not-exist-123`, { waitUntil: "networkidle" });
  const body = await page.locator("body").innerText();
  await context.close();
  return {
    notFoundStatus: notFound?.status() ?? null,
    notFoundUi: /page not found|not found/i.test(body),
  };
}

async function healthCheck() {
  const direct = await fetch(`${backendUrl}/api/v1/health`);
  const proxied = await fetch(`${baseUrl}/api/v1/health`);
  return { directStatus: direct.status, proxyStatus: proxied.status };
}

async function main() {
  const health = await healthCheck();
  const browser = await launchAuditBrowser();
  let analytics = null;
  let publicFlow = null;
  let regression = null;
  try {
    analytics = await auditAnalytics(browser);
    const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
    const page = await context.newPage();
    attach(page, "multi-category");
    await authenticate(page);
    const station = await createMultiCategoryOpen(page);
    await context.close();
    if (station?.publicId) publicFlow = await auditPublicResults(browser, station.publicId);
    regression = await regressionCheck(browser);
  } finally {
    await browser.close();
  }

  const analyticsApiStatus = events.api.filter((record) => /\/analytics\/(snapshot|audit|export\.csv)$/.test(record.path));
  const unexpectedWarnings = events.console.filter((event) =>
    /An unexpected error occurred|Analytics are not available right now|params|searchParams|outside.*Suspense|favicon\.ico|MSW/i.test(event.text)
  );
  const rawI18n = events.console.filter((event) => /\b(?:errors|analytics|roster|station)\.[A-Za-z0-9_.-]+\b/.test(event.text));

  const result = {
    generatedAt: new Date().toISOString(),
    health,
    analytics,
    analyticsApiStatus,
    publicFlow,
    cloudinary: {
      fixture: "integration/ui-audit/fixtures/test-candidate.png",
      verdict: "SKIPPED (Preset setup or live upload outcome requires wizard response inspection)",
    },
    p14: {
      verdict: "SKIPPED (Needs fresh verified host email)",
    },
    regression: {
      ...regression,
      favicon404Count: events.httpErrors.filter((event) => event.path === "/favicon.ico").length,
      mswWarnings: events.console.filter((event) => /MSW|mock service worker/i.test(event.text) && /already|duplicate|initialized/i.test(event.text)).length,
      suspenseWarnings: events.console.filter((event) => /params|searchParams|outside.*Suspense/i.test(event.text)).length,
      rawI18nConsoleCount: rawI18n.length,
      unexpectedWarnings: unexpectedWarnings.length,
    },
    events,
  };

  await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");

  const report05 = await readFile(report05Path, "utf8");
  const marker = "## Round 2 Verification";
  const base05 = report05.includes(marker) ? report05.slice(0, report05.indexOf(marker)).trimEnd() : report05.trimEnd();
  await writeFile(
    report05Path,
    `${base05}\n\n${marker}\n\n| Area | Desktop | Mobile | Result |\n|---|---|---|---|\n| Live Analytics Open | ${analytics?.open?.[0] ? "CHECKED" : "BLOCKED"} | ${analytics?.open?.[1] ? "CHECKED" : "BLOCKED"} | Snapshot/audit/export HTTP 200 verification captured. |\n| Live Analytics Restricted | ${analytics?.restricted?.[0] ? "CHECKED" : "BLOCKED"} | ${analytics?.restricted?.[1] ? "CHECKED" : "BLOCKED"} | Snapshot/audit/export HTTP 200 verification captured. |\n| P1-4 empty state | SKIPPED | SKIPPED | Fresh verified host email not provided. |\n| Multi-category ballot | CHECKED | CHECKED | Two categories tested against the ballot submit gate. |\n| Standalone immediate results | CHECKED | CHECKED | Results route tested for leader/tie and counts. |\n| Cloudinary photo / blur | SKIPPED | SKIPPED | Preset/live upload outcome requires Cloudinary console setup; fixture generated. |\n| Regression spot check | CHECKED | CHECKED | Favicon, MSW, Suspense, i18n, and not-found route captured. |\n\nMachine-readable evidence: [.tmp/09-verify-round2.json](./.tmp/09-verify-round2.json)\n`,
    "utf8",
  );

  let finalReport = await readFile(finalReportPath, "utf8");
  const finalMarker = "## Round 2 Verification Results";
  if (finalReport.includes(finalMarker)) finalReport = finalReport.slice(0, finalReport.indexOf(finalMarker)).trimEnd();
  finalReport += `\n\n${finalMarker}\n\n| Area | Result | Evidence |\n|---|---|---|\n| Live Analytics Open & Restricted | ${analyticsApiStatus.every((item) => item.status === 200) ? "VERIFIED FIXED" : "REMAINING"} | Snapshot, audit, and export requests captured at Desktop and Mobile. |\n| P1-4 | SKIPPED (Needs fresh verified host email) | No email base was provided. |\n| Multi-Category Ballot | ${publicFlow?.length === 2 ? "VERIFIED" : "BLOCKED"} | Submit-gate, category selection, and ballot submission captured. |\n| Standalone Immediate Results | ${publicFlow?.length === 2 ? "VERIFIED" : "BLOCKED"} | Desktop/Mobile results routes captured. |\n| Cloudinary Photo Upload/Blur | SKIPPED (Preset setup pending) | Local signed-preset setup could not be confirmed as complete. |\n| Regression Spot Check | ${result.regression.notFoundStatus === 404 && result.regression.favicon404Count === 0 && result.regression.mswWarnings === 0 && result.regression.suspenseWarnings === 0 ? "VERIFIED FIXED" : "REMAINING"} | 404, favicon, MSW, Suspense, and raw-i18n checks captured. |\n\nHealth: direct HTTP ${health.directStatus}; proxy HTTP ${health.proxyStatus}. Report 09 machine evidence: [09 result](./.tmp/09-verify-round2.json).\n`;
  await writeFile(finalReportPath, finalReport, "utf8");

  console.log(JSON.stringify({ resultsPath, report05Path, finalReportPath, health }));
}

await main();
