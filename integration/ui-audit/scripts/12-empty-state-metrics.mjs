import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "12-p14r5-private.json"), "utf8"));
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

const browser = await launchAuditBrowser();
const results = [];
for (const viewport of viewports) {
  const context = await browser.newContext({ serviceWorkers: "block", viewport });
  const page = await context.newPage();
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL("**/host", { timeout: 15_000 }).catch(() => undefined);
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
      fabVisible: fab ? getComputedStyle(fab).display !== "none" && getComputedStyle(fab).visibility !== "hidden" : false,
      stationCards: document.querySelectorAll(".station-card").length,
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", `12-host-empty-${viewport.name}.png`),
    fullPage: true,
  });
  results.push({ viewport: viewport.name, ...metrics });
  await context.close();
}
await browser.close();
await writeFile(resolve(auditDirectory, ".tmp", "12-empty-state-metrics.json"), `${JSON.stringify(results, null, 2)}\n`, "utf8");
console.log(JSON.stringify(results));
