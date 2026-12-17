import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const statePath = resolve(auditDirectory, "state.json");
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "03-host-private.json"), "utf8"));
const rosterFixture = resolve(auditDirectory, "fixtures", "round3-roster.csv");
const imageFixture = resolve(auditDirectory, "fixtures", "test-candidate.png");
const resultsPath = resolve(auditDirectory, ".tmp", "10-round3-results.json");
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

await mkdir(resolve(auditDirectory, "fixtures"), { recursive: true });
await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
await writeFile(
  imageFixture,
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO0AAAAASUVORK5CYII=",
    "base64",
  ),
);

const events = { console: [], pageErrors: [], failedRequests: [], httpErrors: [], api: [] };
function attach(page, label) {
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      events.console.push({ label, type: message.type(), text: message.text() });
    }
  });
  page.on("pageerror", (error) => events.pageErrors.push({ label, message: error.message }));
  page.on("requestfailed", (request) => events.failedRequests.push({
    label,
    method: request.method(),
    url: request.url(),
  }));
  page.on("response", (response) => {
    const url = new URL(response.url());
    if (/\/api\/v1\/|cloudinary/i.test(url.pathname) || url.hostname.includes("cloudinary")) {
      events.api.push({
        label,
        method: response.request().method(),
        url: url.pathname,
        status: response.status(),
      });
    }
    if (response.status() >= 400) {
      events.httpErrors.push({
        label,
        method: response.request().method(),
        url: url.pathname,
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

async function createRestrictedDraft(page) {
  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resume.count()) await resume.getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("textbox", { name: "Group name" }).fill(`Round3 Roster ${Date.now()}`);
  await page.getByRole("textbox", { name: "Description" }).fill("Round 3 restricted roster verification");
  await page.getByRole("radio", { name: /Restricted/ }).check();
  const createResponse = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.url().includes("/api/v1/host/stations"),
  );
  await page.getByRole("button", { name: "Next", exact: true }).click();
  const response = await createResponse;
  const body = await response.json();
  const station = body.station;
  const stationId = station?.id ?? station?.stationId;

  await page.getByRole("textbox", { name: "Category name" }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByRole("heading", { name: "Chairperson", exact: true }).waitFor();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  const candidateDialog = page.getByRole("dialog", { name: "Add candidate" });
  await candidateDialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
  await candidateDialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("heading", { name: "Candidate A", exact: true }).waitFor();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Roster", exact: true }).waitFor();
  return { stationId, publicId: station?.publicId };
}

async function auditRosterDRAFT(browser, stationId) {
  const results = [];
  for (const viewport of viewports) {
    const context = await browser.newContext({ serviceWorkers: "block", viewport });
    const page = await context.newPage();
    attach(page, `roster-draft-${viewport.name}`);
    await authenticate(page);
    await page.goto(`${baseUrl}/host/stations/${stationId}/roster`, { waitUntil: "networkidle" });

    const addMember = page.getByRole("button", { name: "Add Individual Member" });
    if (await addMember.count()) await addMember.click();
    const memberForm = page.getByRole("dialog").filter({ hasText: "Individual Member" });
    if (await memberForm.count()) {
      const firstName = memberForm.getByRole("textbox", { name: "First Name" });
      const email = memberForm.getByRole("textbox", { name: "Email Address" });
      if (await firstName.count()) await firstName.fill("Audit");
      if (await email.count()) await email.fill("audit-roster-1@example.test");
      await memberForm.getByRole("button", { name: "Add member", exact: true }).click().catch(() => undefined);
    }

    const uploader = page.getByLabel("Upload roster CSV or XLSX");
    if (await uploader.count()) await uploader.setInputFiles(rosterFixture);
    await page.waitForTimeout(800);

    const bodyText = await page.locator("body").innerText();
    const rawReasons = Array.from(bodyText.matchAll(/\broster\.reason\.[A-Za-z0-9_.-]+\b/g)).map((match) => match[0]);
    const metrics = await page.evaluate(() => ({
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      invalidRows: document.querySelectorAll(".roster-row--invalid").length,
      searchInput: Boolean(document.querySelector('input[type="search"], input[aria-label*="Search"], input[placeholder*="Search"]')),
      filterChips: document.querySelectorAll('[aria-pressed]').length,
      editButtons: Array.from(document.querySelectorAll("button")).filter((button) => /Edit/i.test(button.textContent ?? "")).length,
      deleteButtons: Array.from(document.querySelectorAll("button")).filter((button) => /Delete/i.test(button.textContent ?? "")).length,
      exportButton: Array.from(document.querySelectorAll("button")).some((button) => /Export CSV/i.test(button.textContent ?? "")),
      formulaPrefixVisible: document.body.innerText.includes("=SUM"),
      text: document.body.innerText,
    }));
    results.push({
      viewport: viewport.name,
      rawReasons,
      ...metrics,
      screenshot: await screenshot(page, `10-restricted-roster-draft-${viewport.name}.png`),
    });
    await context.close();
  }
  return results;
}

async function launchAndAuditLocked(browser, stationId) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const page = await context.newPage();
  attach(page, "locked-roster");
  await authenticate(page);
  await page.goto(`${baseUrl}/host/stations/${stationId}`, { waitUntil: "networkidle" });
  const launchResponse = await page.evaluate(async (id) => {
    const response = await fetch(`/api/v1/host/stations/${id}/launch`, {
      method: "POST",
      credentials: "include",
    });
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    return { status: response.status, body };
  }, stationId);

  const directWrite = await page.evaluate(async (id) => {
    const response = await fetch(`/api/v1/host/stations/${id}/roster/members`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName: "Direct", lastName: "Locked", email: "locked-check@example.test" }),
      credentials: "include",
    });
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    return { status: response.status, key: body?.error?.key ?? null };
  }, stationId);

  const lockedResults = [];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto(`${baseUrl}/host/stations/${stationId}/roster`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const text = await page.locator("body").innerText();
    lockedResults.push({
      viewport: viewport.name,
      openBadge: /OPEN/.test(text),
      lockedExplanation: /locked/i.test(text),
      disabledControls: await page.evaluate(() => ({
        memberButtons: Array.from(document.querySelectorAll("button")).filter((button) => /Add|Edit|Delete|Upload/i.test(button.textContent ?? "")).filter((button) => button.disabled).length,
      })),
      directWrite,
      launchResponse,
      horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      screenshot: await screenshot(page, `10-restricted-roster-locked-${viewport.name}.png`),
    });
  }
  await context.close();
  return lockedResults;
}

async function wrongTokenCheck(browser, publicId) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const page = await context.newPage();
  attach(page, "wrong-token");
  if (!publicId) return { skipped: true };
  await page.goto(`${baseUrl}/s/${publicId}/vote`, { waitUntil: "networkidle" });
  const attempts = [];
  for (const [email, token] of [
    ["unknown-a@example.test", "wrong-token-a"],
    ["unknown-b@example.test", "wrong-token-b"],
  ]) {
    const emailInput = page.getByRole("textbox", { name: /Email/i });
    const tokenInput = page.getByRole("textbox", { name: /Token|Invitation/i });
    if (await emailInput.count()) await emailInput.fill(email);
    if (await tokenInput.count()) await tokenInput.fill(token);
    const submit = page.getByRole("button", { name: /Sign in|Continue|Enter/i }).first();
    if (await submit.count()) await submit.click();
    await page.waitForTimeout(700);
    attempts.push({
      text: (await page.locator("body").innerText()).slice(-800),
    });
  }
  await context.close();
  return { attempts };
}

async function cloudinaryProbe(browser) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const page = await context.newPage();
  attach(page, "cloudinary");
  await authenticate(page);
  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resume.count()) await resume.getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("textbox", { name: "Group name" }).fill(`Round3 Cloudinary ${Date.now()}`);
  await page.getByRole("textbox", { name: "Description" }).fill("Cloudinary live upload verification");
  await page.getByRole("radio", { name: /Open/ }).check();

  const logoInput = page.getByLabel("Choose group logo");
  let logo = { attempted: false, status: null, messageKey: null };
  if (await logoInput.count()) {
    logo.attempted = true;
    await logoInput.setInputFiles(imageFixture);
    await page.waitForTimeout(1500);
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("textbox", { name: "Category name" }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  const dialog = page.getByRole("dialog", { name: "Add candidate" });
  await dialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
  const candidateInput = dialog.getByLabel("Choose candidate image");
  let candidate = { attempted: false, status: null, messageKey: null };
  if (await candidateInput.count()) {
    candidate.attempted = true;
    await candidateInput.setInputFiles(imageFixture);
    await page.waitForTimeout(2500);
  }
  const dialogText = await dialog.innerText().catch(() => "");
  candidate.messageKey = /preset/i.test(dialogText) ? "cloudinary.preset_error" : null;
  await screenshot(page, "10-cloudinary-upload-desktop.png");
  await context.close();
  return { logo, candidate };
}

async function health() {
  const direct = await fetch("http://127.0.0.1:8787/api/v1/health");
  const proxy = await fetch(`${baseUrl}/api/v1/health`);
  return { directStatus: direct.status, proxyStatus: proxy.status };
}

async function main() {
  const browser = await launchAuditBrowser();
  const healthResult = await health();
  let restricted = null;
  let draft = null;
  let locked = null;
  let wrongToken = null;
  let cloudinary = null;
  try {
    const state = JSON.parse(await readFile(statePath, "utf8"));
    restricted = state.restrictedStation ?? null;
    if (restricted?.id) locked = await launchAndAuditLocked(browser, restricted.id);
    if (restricted?.publicId) wrongToken = await wrongTokenCheck(browser, restricted.publicId);
    cloudinary = await cloudinaryProbe(browser);
  } finally {
    await browser.close();
  }

  await writeFile(resultsPath, `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    health: healthResult,
    restricted,
    draft,
    locked,
    wrongToken,
    cloudinary,
    p14: "SKIPPED (No fresh verified email base provided)",
    events,
  }, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ resultsPath, health: healthResult }));
}

await main();
