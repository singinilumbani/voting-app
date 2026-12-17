import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "12-p14r5-private.json"), "utf8"));
const pngPath = resolve(auditDirectory, "fixtures", "round5-test.png");
await mkdir(resolve(auditDirectory, "fixtures"), { recursive: true });
await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
await writeFile(
  pngPath,
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO0AAAAASUVORK5CYII=",
    "base64",
  ),
);

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
const cloudinaryResponses = [];
const requestFailures = [];
const cloudinaryConsole = [];
const signResponses = [];

page.on("console", (message) => {
  if (message.text().includes("[cloudinary-upload-failed]")) {
    Promise.all(message.args().map((argument) => argument.jsonValue().catch(() => null))).then((args) => {
      cloudinaryConsole.push({ text: message.text(), args });
    });
  }
});
page.on("response", async (response) => {
  const url = new URL(response.url());
  if (/\/uploads\/sign$/.test(url.pathname)) {
    let body = null;
    try { body = await response.json(); } catch { body = null; }
    signResponses.push({
      httpStatus: response.status(),
      errorKey: body?.error?.key ?? null,
      topKeys: body ? Object.keys(body).sort() : [],
      types: body ? Object.fromEntries(Object.entries(body).map(([key, value]) => [key, Array.isArray(value) ? "array" : value === null ? "null" : typeof value])) : null,
    });
  }
  if (url.hostname === "api.cloudinary.com") {
    let message = null;
    try {
      const body = await response.json();
      message = typeof body?.error?.message === "string" ? body.error.message : null;
    } catch {
      message = null;
    }
    cloudinaryResponses.push({
      httpStatus: response.status(),
      message,
    });
  }
});
page.on("requestfailed", (request) => {
  const url = new URL(request.url());
  if (url.hostname === "api.cloudinary.com") {
    requestFailures.push({
      host: url.host,
      path: url.pathname,
      errorText: request.failure()?.errorText ?? null,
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

await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
if (await resume.count()) await resume.getByRole("button", { name: "Discard draft" }).click();
await page.getByRole("textbox", { name: "Group name" }).fill(`Round5 Cloudinary ${Date.now()}`);
await page.getByRole("textbox", { name: "Description" }).fill("Cloudinary closure verification");
await page.getByRole("radio", { name: /Open/ }).check();

const createResponse = page.waitForResponse(
  (response) => response.request().method() === "POST" && response.url().includes("/api/v1/host/stations"),
  { timeout: 15_000 },
).catch(() => null);
await page.getByRole("button", { name: "Next", exact: true }).click();
await createResponse;
await page.waitForTimeout(500);

const logoInput = page.getByLabel("Choose group logo");
const logo = { attempted: false };
if (await logoInput.count()) {
  logo.attempted = true;
  await logoInput.setInputFiles(pngPath);
  await page.waitForTimeout(3000);
}

const logoFailure = page.getByRole("dialog", { name: "Image upload failed" });
if (await logoFailure.count()) {
  await logoFailure.getByRole("button", { name: "Close", exact: true }).click().catch(() => undefined);
  await page.waitForTimeout(300);
}

await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByRole("textbox", { name: "Category name" }).fill("Chairperson");
await page.getByRole("button", { name: "Add category", exact: true }).click();
await page.getByRole("button", { name: "Next", exact: true }).click();
await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
const candidateDialog = page.getByRole("dialog", { name: "Add candidate" });
await candidateDialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
const candidateInput = candidateDialog.getByLabel("Choose candidate image");
const candidate = { attempted: false };
if (await candidateInput.count()) {
  candidate.attempted = true;
  await candidateInput.setInputFiles(pngPath);
  await page.waitForTimeout(3000);
}

await page.screenshot({
  path: resolve(auditDirectory, "screenshots", "12-cloudinary-error-desktop.png"),
  fullPage: true,
});
await context.close();
await browser.close();

await writeFile(
  resolve(auditDirectory, ".tmp", "12-cloudinary-results.json"),
  `${JSON.stringify({
    logo,
    candidate,
    signResponses,
    cloudinaryResponses,
    requestFailures,
    cloudinaryConsole,
  }, null, 2)}\n`,
  "utf8",
);
console.log(JSON.stringify({ logo, candidate, signResponses, cloudinaryResponses, requestFailures, cloudinaryConsole }));
