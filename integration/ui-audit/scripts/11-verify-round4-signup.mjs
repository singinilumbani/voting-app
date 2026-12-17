import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const privatePath = resolve(auditDirectory, ".tmp", "11-p14-private.json");
const statePath = resolve(auditDirectory, "state.json");

let credentials;
try {
  credentials = JSON.parse(await readFile(privatePath, "utf8"));
} catch {
  const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000).toString(36)}`;
  credentials = {
    username: `ui-p14-${stamp}`,
    email: `msiyawanthu+p14-${stamp}@gmail.com`,
    password: `UiP14!${stamp.slice(-8)}Zx9`,
  };
}

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block", viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
let signupStatus = null;
let pendingUrl = null;
let validationState = [];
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
    .click()
    .catch(() => undefined);
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog.getByRole("textbox", { name: "Email address" }).fill(credentials.email);
  await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
  await dialog.getByRole("textbox", { name: "Confirm password" }).fill(credentials.password);
  await dialog.getByRole("checkbox").check();

  await page.waitForTimeout(300);
  validationState = await dialog.evaluate((element) =>
    Array.from(element.querySelectorAll("[aria-invalid='true'], [role='alert'], .auth-error"))
      .map((item) => item.textContent?.trim() ?? "")
      .filter(Boolean),
  );

  const signupResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/v1/host/auth/signup",
    { timeout: 10_000 },
  ).catch(() => null);
  await dialog.getByRole("button", { name: "Create account" }).click();
  const response = await signupResponse;
  signupStatus = response?.status() ?? null;
  await page.waitForURL("**/verify-email-pending", { timeout: 20_000 }).catch(() => undefined);
  pendingUrl = page.url();
  await mkdir(resolve(auditDirectory, "screenshots"), { recursive: true });
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", "11-p14-verification-pending.png"),
    fullPage: true,
  });

  await mkdir(resolve(auditDirectory, ".tmp"), { recursive: true });
  await writeFile(privatePath, `${JSON.stringify(credentials, null, 2)}\n`, "utf8");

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
        p14Host: {
          username: credentials.username,
          emailAliasDomain: "gmail",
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

console.log(JSON.stringify({
  signupStatus,
  pendingUrl,
  emailAlias: credentials.email.replace(/(.+)@(.+)/, "[EMAIL-ALIAS]@$2"),
  username: credentials.username,
  validationState,
  screenshot: "integration/ui-audit/screenshots/11-p14-verification-pending.png",
}));
