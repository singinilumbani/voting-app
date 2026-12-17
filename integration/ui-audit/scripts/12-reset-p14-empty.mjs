import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "12-p14r5-private.json"), "utf8"));

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
await page.goto(baseUrl, { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
const dialog = page.getByRole("dialog");
await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
await page.waitForURL("**/host", { timeout: 15_000 }).catch(() => undefined);

const deleted = await page.evaluate(async () => {
  const listResponse = await fetch("/api/v1/host/stations", { credentials: "include" });
  const listBody = await listResponse.json();
  const stations = Array.isArray(listBody?.stations) ? listBody.stations : [];
  const results = [];
  for (const station of stations) {
    const id = station.id ?? station.stationId;
    if (!id) continue;
    const response = await fetch(`/api/v1/host/stations/${id}`, {
      method: "DELETE",
      credentials: "include",
    });
    results.push({ status: response.status });
  }
  return results;
});

const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const results = [];
for (const viewport of viewports) {
  await page.setViewportSize(viewport);
  await page.goto(`${baseUrl}/host`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const metrics = await page.evaluate(() => {
    const icon = Array.from(document.querySelectorAll(".host-empty-state .material-symbols-outlined"))
      .find((element) => element.textContent?.trim() === "how_to_vote");
    const fab = document.querySelector(".app-floating-action");
    return {
      iconClass: icon?.className ?? null,
      fontSize: icon ? getComputedStyle(icon).fontSize : null,
      color: icon ? getComputedStyle(icon).color : null,
      opacity: icon ? getComputedStyle(icon).opacity : null,
      fabVisible: fab ? getComputedStyle(fab).display !== "none" && getComputedStyle(fab).visibility !== "hidden" : false,
      stationCards: document.querySelectorAll(".station-card").length,
      emptyTextVisible: /No voting sessions yet/i.test(document.body.innerText),
    };
  });
  await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", `12-host-empty-${viewport.name}.png`),
    fullPage: true,
  });
  results.push({ viewport: viewport.name, ...metrics });
}

await writeFile(resolve(auditDirectory, ".tmp", "12-empty-state-metrics.json"), `${JSON.stringify(results, null, 2)}\n`, "utf8");
await context.close();
await browser.close();
console.log(JSON.stringify({ deleted, results }));
