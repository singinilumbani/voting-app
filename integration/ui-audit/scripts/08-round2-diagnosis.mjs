import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const state = JSON.parse(await readFile(resolve(auditDirectory, "state.json"), "utf8"));
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "03-host-private.json"), "utf8"));
const backendEnv = await readFile(resolve(auditDirectory, "..", "..", "backend", ".env.local"), "utf8").catch(() => "");
const emailVerificationEnabled = /^ENABLE_EMAIL_VERIFICATION\s*=\s*true\s*$/m.test(backendEnv);

function shape(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) {
    return value.length ? [`array:${shape(value[0])}`] : ["array"];
  }
  if (typeof value === "object") {
    const output = {};
    for (const [key, child] of Object.entries(value)) output[key] = shape(child);
    return output;
  }
  return typeof value;
}

function sanitizeText(value) {
  return String(value)
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu, "[EMAIL]")
    .replace(/(?:token|password|cookie|secret)\s*[:=]\s*[^\s&,;]+/giu, "[REDACTED]");
}

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const consoleEvents = [];
const failedRequests = [];
const apiRecords = [];

page.on("console", (message) => {
  if (message.type() === "error" || message.type() === "warning") {
    consoleEvents.push({
      type: message.type(),
      text: sanitizeText(message.text()),
    });
  }
});
page.on("pageerror", (error) => {
  consoleEvents.push({ type: "pageerror", text: sanitizeText(error.message) });
});
page.on("requestfailed", (request) => {
  failedRequests.push({
    method: request.method(),
    url: new URL(request.url()).pathname,
    failure: sanitizeText(request.failure()?.errorText ?? "failed"),
  });
});
page.on("response", async (response) => {
  const url = new URL(response.url());
  if (!url.pathname.includes("/analytics/")) return;
  let body = null;
  try {
    if (url.pathname.endsWith(".csv")) body = await response.text();
    else body = await response.json();
  } catch {
    body = null;
  }
  apiRecords.push({
    method: response.request().method(),
    url: url.pathname,
    status: response.status(),
    shape: typeof body === "string"
      ? { type: "text/csv", lineCount: body.split(/\r?\n/).length }
      : shape(body),
    errorKey: body?.error?.key ?? null,
  });
});

await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
const dialog = page.getByRole("dialog");
await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
await page.waitForURL("**/host", { timeout: 15_000 }).catch(() => undefined);

const stationId = state.openStation?.id;
if (!stationId) throw new Error("No saved Open station identifier.");
await page.goto(`${baseUrl}/host/stations/${stationId}/analytics`, { waitUntil: "networkidle" });
await page.waitForTimeout(2_000);

const auditButton = page.getByRole("button", { name: /check-in activity/i }).first();
if (await auditButton.count()) {
  await auditButton.click();
  await page.waitForTimeout(500);
}
const exportButton = page.getByRole("button", { name: /Export reports/i }).first();
if (await exportButton.count()) {
  await exportButton.click();
  const downloadButton = page.getByRole("button", { name: /Download CSV|CSV/i }).first();
  if (await downloadButton.count()) await downloadButton.click();
  await page.waitForTimeout(500);
}

const browserBody = await page.locator("body").innerText();
await page.screenshot({
  path: resolve(auditDirectory, "screenshots", "08-live-analytics-desktop.png"),
  fullPage: true,
});

await context.close();
await browser.close();

const screenshot08 = "screenshots/08-live-analytics-desktop.png";
const results = {
  generatedAt: new Date().toISOString(),
  stationId,
  browserViewport: "1280x800",
  emailVerificationEnabled,
  apiRecords,
  consoleEvents: consoleEvents.filter((event) =>
    /analytics|zod|issue|error|unexpected|snapshot|audit/i.test(event.text)
  ).slice(-30),
  failedRequests,
  renderedText: sanitizeText(browserBody).slice(0, 2500),
  screenshot: screenshot08,
};

await mkdir(resolve(auditDirectory, ".tmp"), { recursive: true });
await writeFile(
  resolve(auditDirectory, ".tmp", "08-round2-diagnosis.json"),
  `${JSON.stringify(results, null, 2)}\n`,
  "utf8",
);
