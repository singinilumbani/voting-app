import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const backendDirectory = resolve(auditDirectory, "..", "..", "backend");
const baseUrl = "http://localhost:3000";

const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const dotenv = requireFromBackend("dotenv");
dotenv.config({ path: resolve(backendDirectory, ".env.local") });

const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000000)
  .toString(36)
  .padStart(4, "0")}`;
const credentials = {
  username: `uiaudithost${stamp}`,
  email: `msiyawanthu+ui-audit-${stamp}@gmail.com`,
  password: `UiAudit!${Date.now().toString().slice(-6)}Zx`,
};

function fromBase64(value) {
  return Buffer.from(value, "base64");
}

async function decryptPayload(secret, payload) {
  const [ivText, cipherText, ...extra] = payload.split(".");
  if (!ivText || !cipherText || extra.length) throw new Error("Invalid payload.");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(secret),
  );
  const key = await crypto.subtle.importKey(
    "raw",
    digest,
    { name: "AES-GCM" },
    false,
    ["decrypt"],
  );
  const decrypted = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: fromBase64(ivText) },
    key,
    fromBase64(cipherText),
  );
  return JSON.parse(new TextDecoder().decode(decrypted));
}

const browser = await launchAuditBrowser();
const context = await browser.newContext({ serviceWorkers: "block" });
const page = await context.newPage();
const report = {
  signupStatus: null,
  verificationStatus: null,
  wrongPasswordStatus: null,
  loginStatus: null,
  dashboardReached: false,
};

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

  const signupResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/host/auth/signup",
  );
  await dialog.getByRole("button", { name: "Create account" }).click();
  const signup = await signupResponse;
  report.signupStatus = signup.status();

  if (report.signupStatus === 202) {
    const { Client } = requireFromBackend("pg");
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    let token = null;
    try {
      const result = await db.query(
        `SELECT encrypted_payload
           FROM email_jobs
          WHERE template_key = 'host.verify_email'
            AND status = 'QUEUED'
          ORDER BY created_at DESC
          LIMIT 1`,
      );
      if (result.rows[0]?.encrypted_payload) {
        const payload = await decryptPayload(
          process.env.EMAIL_PAYLOAD_SECRET,
          result.rows[0].encrypted_payload,
        );
        token = new URL(payload.link).searchParams.get("token");
      }
    } finally {
      await db.end();
    }

    if (!token) throw new Error("Verification token was not available.");

    const verifyResponse = await fetch(
      `http://localhost:8787/api/v1/host/auth/verify-email?token=${encodeURIComponent(token)}`,
    );
    report.verificationStatus = verifyResponse.status;
  }

  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const signin = page.getByRole("dialog");
  await signin.waitFor({ state: "visible" });
  await signin
    .getByRole("textbox", { name: "Username" })
    .fill(credentials.username);
  const passwordInput = signin.getByRole("textbox", {
    name: "Password",
    exact: true,
  });
  await passwordInput.fill(`Wrong!${credentials.password}`);
  const wrongResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/host/auth/login",
  );
  await signin.getByRole("button", { name: "Sign In", exact: true }).click();
  report.wrongPasswordStatus = (await wrongResponse).status();
  await page.waitForTimeout(500);

  await signin
    .getByRole("textbox", { name: "Username" })
    .fill(credentials.username);
  await passwordInput.fill(credentials.password);
  const loginResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/v1/host/auth/login",
  );
  await signin.getByRole("button", { name: "Sign In", exact: true }).click();
  report.loginStatus = (await loginResponse).status();
  await page.waitForURL("**/host", { timeout: 15000 }).catch(() => undefined);
  await page.waitForTimeout(500);
  report.dashboardReached =
    new URL(page.url()).pathname === "/host";

  await mkdir(resolve(auditDirectory, ".tmp"), { recursive: true });
  await writeFile(
    resolve(auditDirectory, ".tmp", "02-email-login-verified-results.json"),
    `${JSON.stringify(report, null, 2)}\n`,
    "utf8",
  );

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

console.log(JSON.stringify(report));
