import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000000)
  .toString(36)
  .padStart(4, "0")}`;
const credentials = {
  username: `uiaudithost${stamp}`,
  email: `msiyawanthu+ui-audit-${stamp}@gmail.com`,
  password: `UiAudit!${Date.now().toString().slice(-6)}Zx`,
};

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block" });
const page = await context.newPage();
let status = null;
try {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await dialog
    .getByRole("button", { name: /Temporary Account|Long-Term Account/ })
    .first()
    .click();
  await dialog
    .getByRole("button", { name: "I understand, continue" })
    .click();
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog
    .getByRole("textbox", { name: "Email address" })
    .fill(credentials.email);
  await dialog
    .getByRole("textbox", { name: "Password", exact: true })
    .fill(credentials.password);
  await dialog
    .getByRole("textbox", { name: "Confirm password" })
    .fill(credentials.password);
  await dialog.getByRole("checkbox").check();

  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/host/auth/signup",
  );
  await dialog.getByRole("button", { name: "Create account" }).click();
  const response = await responsePromise;
  status = response.status();
  await page.waitForURL("**/verify-email-pending", { timeout: 15000 }).catch(
    () => undefined,
  );
  await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
  await page.screenshot({
    path: resolve(
      auditDirectory,
      "screenshots",
      "fresh-verification-pending-desktop.png",
    ),
    fullPage: true,
  });

  const statePath = resolve(auditDirectory, "state.json");
  let state = {};
  try {
    state = JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    state = {};
  }
  await writeFile(
    statePath,
    `${JSON.stringify(
      {
        ...state,
        ui2Host: {
          username: credentials.username,
          email: credentials.email,
        },
      },
      null,
      2,
    )}\n`,
    "utf8",
  );
} finally {
  await context.close();
  await browser.close();
}

console.log(`Fresh verification signup status: ${status}`);
