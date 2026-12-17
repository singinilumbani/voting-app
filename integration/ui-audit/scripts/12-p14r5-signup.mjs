import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const privatePath = resolve(auditDirectory, ".tmp", "12-p14r5-private.json");

const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000).toString(36)}`;
const credentials = {
  username: `uip14r5${stamp.replace(/[^a-z0-9]/giu, "").slice(-12)}`,
  email: `msiyawanthu+p14r5-${stamp}@gmail.com`,
  password: `UiP14R5!${stamp.slice(-8)}Zx9`,
};

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
let signupStatus = null;
let pendingUrl = null;

try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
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

  const responsePromise = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/v1/host/auth/signup",
    { timeout: 15_000 },
  ).catch(() => null);
  await dialog.getByRole("button", { name: "Create account" }).click();
  const response = await responsePromise;
  signupStatus = response?.status() ?? null;
  await page.waitForURL("**/verify-email-pending", { timeout: 20_000 }).catch(() => undefined);
  pendingUrl = page.url();

  await mkdir(resolve(auditDirectory, ".tmp"), { recursive: true });
  await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
  await writeFile(privatePath, `${JSON.stringify(credentials, null, 2)}\n`, "utf8");
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", "12-p14r5-verification-pending.png"),
    fullPage: true,
  });
} finally {
  await context.close();
  await browser.close();
}

console.log(JSON.stringify({
  signupStatus,
  pendingUrl,
  alias: `[EMAIL-ALIAS]@gmail.com`,
  username: credentials.username,
}));
