import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const baseUrl = "http://localhost:3000";
const state = JSON.parse(await readFile(resolve(auditDirectory, "state.json"), "utf8"));
const credentials = JSON.parse(await readFile(resolve(auditDirectory, ".tmp", "03-host-private.json"), "utf8"));
const pngPath = resolve(auditDirectory, "fixtures", "round4-test.png");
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
const consoleEvents = [];
const apiEvents = [];
const cloudinaryEvents = [];

page.on("console", (message) => {
  if (message.type() === "error" || message.type() === "warning") {
    Promise.all(message.args().map((argument) => argument.jsonValue().catch(() => null))).then((args) => {
      consoleEvents.push({ type: message.type(), text: message.text(), args });
    });
  }
});
page.on("response", async (response) => {
  const url = new URL(response.url());
  if (url.hostname.includes("cloudinary.com")) {
    let errorMessage = null;
    try {
      const body = await response.json();
      errorMessage = typeof body?.error?.message === "string"
        ? body.error.message
        : null;
    } catch {
      errorMessage = null;
    }
    cloudinaryEvents.push({
      path: url.pathname,
      status: response.status(),
      errorMessage,
    });
  }
  if (/\/roster\/export\.csv$|uploads\/sign/.test(url.pathname)) {
    apiEvents.push({
      method: response.request().method(),
      path: url.pathname,
      status: response.status(),
    });
  }
});

async function authenticate() {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  await page.waitForURL("**/host", { timeout: 15_000 }).catch(() => undefined);
}

async function rosterExport() {
  const stationId = state.restrictedStation?.id;
  if (!stationId) return null;
  await page.goto(`${baseUrl}/host/stations/${stationId}/roster`, { waitUntil: "networkidle" });
  const result = await page.evaluate(async (id) => {
    const response = await fetch(`/api/v1/host/stations/${id}/roster/export.csv`, {
      credentials: "include",
    });
    const text = await response.text();
    const lines = text.split(/\r?\n/).filter(Boolean);
    const formulaPrefixes = lines.flatMap((line) => line.split(","))
      .filter((cell) => /^[=+\-@\t\r]/.test(cell.replace(/^"|"$/g, "")));
    return {
      status: response.status,
      header: lines[0] ?? null,
      lineCount: lines.length,
      formulaPrefixes,
    };
  }, stationId);
  return result;
}

async function wrongTokenChecks() {
  const publicId = state.restrictedStation?.publicId;
  if (!publicId) return null;
  await page.goto(`${baseUrl}/s/${publicId}/vote`, { waitUntil: "networkidle" });
  const attempts = [];
  for (const email of ["unknown@example.test", "formula1@example.test"]) {
    const direct = await page.evaluate(async ({ publicId, email }) => {
      const response = await fetch(`/api/v1/public/stations/${publicId}/vote/enter`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, token: "TK-AAAA-BBBB-CCCC" }),
      });
      let body = null;
      try { body = await response.json(); } catch { body = null; }
      return {
        status: response.status,
        key: body?.error?.key ?? null,
      };
    }, { publicId, email });
    attempts.push(direct);
  }
  for (const email of ["unknown@example.test", "formula1@example.test"]) {
    const emailInput = page.getByRole("textbox", { name: /Registered email address|Email/i }).first();
    const tokenInput = page.getByRole("textbox", { name: /Voting token|Token/i }).first();
    if (await emailInput.count()) await emailInput.fill(email);
    if (await tokenInput.count()) await tokenInput.fill("TK-AAAA-BBBB-CCCC");
    const submit = page.getByRole("button", { name: /Enter voting|Sign in|Continue/i }).first();
    if (await submit.count()) await submit.click();
    await page.waitForTimeout(900);
    attempts.push({
      status: null,
      bodyText: (await page.locator("body").innerText()).slice(-700),
    });
  }
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", "11-restricted-generic-error-desktop.png"),
    fullPage: true,
  });
  return attempts;
}

async function cloudinaryChecks() {
  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  const resume = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resume.count()) await resume.getByRole("button", { name: "Discard draft" }).click();

  await page.getByRole("textbox", { name: "Group name" }).fill(`Round4 Cloudinary ${Date.now()}`);
  await page.getByRole("textbox", { name: "Description" }).fill("Round 4 cloudinary verification");
  await page.getByRole("radio", { name: /Open/ }).check();

  const logo = page.getByLabel("Choose group logo");
  let logoUploadStarted = false;
  if (await logo.count()) {
    logoUploadStarted = true;
    await logo.setInputFiles(pngPath);
    await page.waitForTimeout(1800);
  }

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("textbox", { name: "Category name" }).fill("Chairperson");
  await page.getByRole("button", { name: "Add category", exact: true }).click();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await page.getByRole("button", { name: "Add candidate to Chairperson" }).click();
  const dialog = page.getByRole("dialog", { name: "Add candidate" });
  await dialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
  const candidate = dialog.getByLabel("Choose candidate image");
  let candidateUploadStarted = false;
  if (await candidate.count()) {
    candidateUploadStarted = true;
    await candidate.setInputFiles(pngPath);
    await page.waitForTimeout(2500);
  }
  await page.screenshot({
    path: resolve(auditDirectory, "screenshots", "11-cloudinary-error-desktop.png"),
    fullPage: true,
  });
  return { logoUploadStarted, candidateUploadStarted };
}

try {
  await authenticate();
  const exportResult = await rosterExport();
  const restrictedStationId = state.restrictedStation?.id;
  const openRosterWrite = restrictedStationId
    ? await page.evaluate(async (stationId) => {
        const response = await fetch(`/api/v1/host/stations/${stationId}/roster/members`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            firstName: "Locked",
            lastName: "Check",
            email: "locked-check@example.test",
          }),
        });
        let body = null;
        try { body = await response.json(); } catch { body = null; }
        return { status: response.status, key: body?.error?.key ?? null };
      }, restrictedStationId)
    : null;
  const wrongToken = await wrongTokenChecks();
  const cloudinary = await cloudinaryChecks();
  await writeFile(
    resolve(auditDirectory, ".tmp", "11-round4-checks.json"),
    `${JSON.stringify({
      exportResult,
      openRosterWrite,
      wrongToken,
      cloudinary,
      cloudinaryEvents,
      apiEvents,
      consoleEvents,
    }, null, 2)}\n`,
    "utf8",
  );
} finally {
  await context.close();
  await browser.close();
}
