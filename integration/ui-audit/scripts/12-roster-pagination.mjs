import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const state = JSON.parse(await readFile(resolve(auditDirectory, "state.json"), "utf8"));
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "03-host-private.json"), "utf8"));
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const stationId = state.restrictedStation?.id;
if (!stationId) throw new Error("Restricted station missing.");

const browser = await launchAuditBrowser();
const results = [];
for (const viewport of viewports) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport });
  const page = await context.newPage();
  const zodIssues = [];
  page.on("console", (message) => {
    if (message.type() === "error" && /API response schema validation failed/i.test(message.text())) {
      void Promise.all(message.args().map((argument) => argument.jsonValue().catch(() => null))).then((args) => {
        zodIssues.push(...(Array.isArray(args[1]) ? args[1] : []));
      });
    }
  });
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL("**/host", { timeout: 15_000 }).catch(() => undefined);
  await page.goto(`${baseUrl}/host/stations/${stationId}/roster`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const responseInfo = await page.evaluate(async (id) => {
    const response = await fetch(`/api/v1/host/stations/${id}/roster`);
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    return {
      status: response.status,
      topKeys: body ? Object.keys(body).sort() : [],
      types: body ? {
        members: typeof body.members,
        counts: typeof body.counts,
        total: typeof body.total,
        page: typeof body.page,
        pageSize: typeof body.pageSize,
      } : null,
    };
  }, stationId);
  await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", `12-roster-pagination-${viewport.name}.png`),
    fullPage: true,
  });
  results.push({
    viewport: viewport.name,
    ...responseInfo,
    tableVisible: await page.locator(".roster-table").isVisible().catch(() => false),
    horizontalOverflow: await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
    zodIssues,
  });
  await context.close();
}
await browser.close();
await writeFile(resolve(auditDirectory, ".tmp", "12-roster-pagination.json"), `${JSON.stringify(results, null, 2)}\n`, "utf8");
console.log(JSON.stringify(results));
