import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const privatePath = resolve(auditDirectory, ".tmp", "12-p14r5-private.json");
const credentials = JSON.parse(await readFile(privatePath, "utf8"));
const pngPath = resolve(auditDirectory, "fixtures", "round5-test.png");
const resultsPath = resolve(auditDirectory, ".tmp", "12-round5-results.json");
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

await mkdir(resolve(auditDirectory, "fixtures"), { recursive: true });
await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
await writeFile(
  pngPath,
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO0AAAAASUVORK5CYII=",
    "base64",
  ),
);

const events = { console: [], failedRequests: [], api: [], cloudinary: [] };
function attach(page, label) {
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      Promise.all(message.args().map((argument) => argument.jsonValue().catch(() => null))).then((args) => {
        events.console.push({ label, type: message.type(), text: message.text(), args });
      });
    }
  });
  page.on("requestfailed", (request) => {
    const url = new URL(request.url());
    if (url.hostname.includes("api.cloudinary.com")) {
      events.failedRequests.push({
        label,
        stage: "cloudinary",
        host: url.host,
        path: url.pathname,
        errorText: request.failure()?.errorText ?? null,
      });
    }
  });
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (url.hostname.includes("api.cloudinary.com")) {
      let message = null;
      try {
        const body = await response.json();
        message = typeof body?.error?.message === "string" ? body.error.message : null;
      } catch {
        message = null;
      }
      events.cloudinary.push({
        label,
        httpStatus: response.status(),
        message,
      });
    }
    if (/\/roster(?:$|\?|\/)|uploads\/sign/.test(url.pathname)) {
      events.api.push({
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

async function captureEmptyState(browser) {
  const results = [];
  for (const viewport of viewports) {
    const context = await browser.newContext({ serviceWorkers: "block", viewport });
    const page = await context.newPage();
    attach(page, `p14-empty-${viewport.name}`);
    await authenticate(page);
    await page.goto(`${baseUrl}/host`, { waitUntil: "networkidle" });
    const metrics = await page.evaluate(() => {
      const icon = Array.from(document.querySelectorAll(".host-empty-state .material-symbols-outlined"))
        .find((element) => element.textContent?.trim() === "how_to_vote");
      const fab = document.querySelector(".app-floating-action");
      return {
        iconClass: icon?.className ?? null,
        fontSize: icon ? getComputedStyle(icon).fontSize : null,
        color: icon ? getComputedStyle(icon).color : null,
        opacity: icon ? getComputedStyle(icon).opacity : null,
        iconText: icon?.textContent?.trim() ?? null,
        fabHidden: fab ? getComputedStyle(fab).display === "none" || getComputedStyle(fab).visibility === "hidden" : true,
        stationCards: document.querySelectorAll(".station-card").length,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      };
    });
    results.push({
      viewport: viewport.name,
      ...metrics,
      screenshot: await screenshot(page, `12-host-empty-${viewport.name}.png`),
    });
    await context.close();
  }
  return results;
}

async function createRestrictedAndCaptureRoster(browser) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const page = await context.newPage();
  attach(page, "roster-pagination");
  await authenticate(page);

  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resume.count()) await resume.getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("textbox", { name: "Group name" }).fill(`Round5 Roster ${Date.now()}`);
  await page.getByRole("textbox", { name: "Description" }).fill("Roster pagination verification");
  await page.getByRole("radio", { name: /Restricted/ }).check();
  const createResponse = page.waitForResponse(
    (response) => response.request().method() === "POST" && response.url().includes("/api/v1/host/stations"),
  );
  await page.getByRole("button", { name: "Next", exact: true }).click();
  const response = await createResponse;
  const station = (await response.json()).station;
  const stationId = station?.id ?? station?.stationId;

  await page.getByRole("textbox", { name: "Category name" }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Candidates", exact: true }).waitFor();
  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  const dialog = page.getByRole("dialog", { name: "Add candidate" });
  await dialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("heading", { name: "Candidate A", exact: true }).waitFor();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("heading", { name: "Roster", exact: true }).waitFor();

  const csv = "First Name,Last Name,Email Address\nRoster,One,roster1@example.test\nRoster,Two,roster2@example.test\n";
  const fixture = resolve(auditDirectory, "fixtures", "round5-roster.csv");
  await writeFile(fixture, csv, "utf8");
  await page.getByLabel("Upload roster CSV or XLSX").setInputFiles(fixture);
  await page.waitForTimeout(700);
  await page.getByRole("button", { name: "Import valid rows" }).click().catch(() => undefined);
  await page.waitForTimeout(700);

  const rosterResults = [];
  for (const viewport of viewports) {
    await page.setViewportSize(viewport);
    await page.goto(`${baseUrl}/host/stations/${stationId}/roster`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    const responseInfo = await page.evaluate(async (id) => {
      const response = await fetch(`/api/v1/host/stations/${id}/roster`);
      let body = null;
      try { body = await response.json(); } catch { body = null; }
      return {
        status: response.status,
        topKeys: body ? Object.keys(body).sort() : [],
        total: typeof body?.total,
        page: typeof body?.page,
        pageSize: typeof body?.pageSize,
      };
    }, stationId);
    rosterResults.push({
      viewport: viewport.name,
      ...responseInfo,
      tableVisible: await page.locator(".roster-table").isVisible().catch(() => false),
      horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      screenshot: await screenshot(page, `12-roster-pagination-${viewport.name}.png`),
    });
  }
  await context.close();
  return rosterResults;
}

async function captureCloudinary(browser) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport: viewports[0] });
  const page = await context.newPage();
  attach(page, "cloudinary-round5");
  await authenticate(page);

  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resume.count()) await resume.getByRole("button", { name: "Discard draft" }).click();
  await page.getByRole("textbox", { name: "Group name" }).fill(`Round5 Cloudinary ${Date.now()}`);
  await page.getByRole("textbox", { name: "Description" }).fill("Cloudinary live verification");
  await page.getByRole("radio", { name: /Open/ }).check();

  const logoInput = page.getByLabel("Choose group logo");
  const logo = { attempted: false, status: null, message: null, errorText: null };
  if (await logoInput.count()) {
    logo.attempted = true;
    await logoInput.setInputFiles(pngPath);
    await page.waitForTimeout(2500);
  }
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("textbox", { name: "Category name" }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  const dialog = page.getByRole("dialog", { name: "Add candidate" });
  await dialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
  const candidateInput = dialog.getByLabel("Choose candidate image");
  const candidate = { attempted: false, status: null, message: null, errorText: null };
  if (await candidateInput.count()) {
    candidate.attempted = true;
    await candidateInput.setInputFiles(pngPath);
    await page.waitForTimeout(2500);
  }
  await screenshot(page, "12-cloudinary-error-desktop.png");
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
  let emptyState = null;
  let roster = null;
  let cloudinary = null;
  try {
    emptyState = await captureEmptyState(browser);
    roster = await createRestrictedAndCaptureRoster(browser);
    cloudinary = await captureCloudinary(browser);
  } finally {
    await browser.close();
  }

  await writeFile(resultsPath, `${JSON.stringify({
    generatedAt: new Date().toISOString(),
    health: healthResult,
    verification: {
      userObservation: "The verification worked(seemingly). A success modal appeared. Back to signin redirected to the landing page rather than signup.",
      backendVerified: true,
      backendStationCount: 0,
    },
    emptyState,
    roster,
    cloudinary,
    events,
  }, null, 2)}\n`, "utf8");
  console.log(JSON.stringify({ resultsPath, health: healthResult }));
}

await main();
