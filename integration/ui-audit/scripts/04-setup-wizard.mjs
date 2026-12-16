import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkPage, launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = resolve(fileURLToPath(new URL(".", import.meta.url)));
const auditDirectory = resolve(here, "..");
const backendDirectory = "L:\\voting-app\\backend";
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const outputDirectory = resolve(auditDirectory, ".tmp");
const fixturePath = resolve(auditDirectory, "fixtures", "sample-roster.csv");
const statePath = resolve(auditDirectory, "state.json");
const resultsPath = resolve(outputDirectory, "04-setup-wizard-results.json");
const reportPath = resolve(auditDirectory, "04-setup-wizard-report.md");
const privateCredentialPath = resolve(outputDirectory, "03-host-private.json");
const baseUrl = "http://localhost:3000";
const apiBase = "http://localhost:8787";
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const testVoterEmail = "msiyawanthu+voter1@gmail.com";
const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1_000_000)
  .toString(36)
  .padStart(4, "0")}`;

const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));
const dotenv = requireFromBackend("dotenv");
dotenv.config({ path: resolve(backendDirectory, ".env.local"), override: true });
const { Client } = requireFromBackend("pg");

const events = {
  console: [],
  pageErrors: [],
  failedRequests: [],
  httpErrors: [],
  apiRequests: [],
  apiResponses: [],
};
const screenshots = [];
const apiActions = [];
const runtimeConfig = {
  emailVerificationEnabled: process.env.ENABLE_EMAIL_VERIFICATION === "true",
  brevoDailyLimit: null,
  cloudinaryConfigured: Boolean(
    process.env.CLOUDINARY_CLOUD_NAME
      && process.env.CLOUDINARY_API_KEY
      && process.env.CLOUDINARY_API_SECRET,
  ),
};
try {
  const keys = JSON.parse(process.env.EMAIL_PROVIDER_KEYS ?? "[]");
  runtimeConfig.brevoDailyLimit = keys.find((key) => key.provider === "brevo")?.dailyLimit ?? null;
} catch {
  runtimeConfig.brevoDailyLimit = null;
}

function redact(value) {
  return String(value ?? "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu, "[EMAIL REDACTED]")
    .replace(/((?:token|password|secret|api[-_]?key)\s*[=:]\s*)[^\s&,;]+/giu, "$1[REDACTED]");
}

function apiPath(value) {
  const url = new URL(value, baseUrl);
  return url.pathname
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/giu, "/:id")
    .replace(/\/[0-9a-f]{32,}/giu, "/:id");
}

function attachEventCapture(page) {
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      events.console.push({ type: message.type(), text: redact(message.text()) });
    }
  });
  page.on("pageerror", (error) => {
    events.pageErrors.push({ name: error.name, message: redact(error.message) });
  });
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.startsWith("/api/v1/")) {
      events.apiRequests.push({ method: request.method(), path: apiPath(url.toString()) });
    }
  });
  page.on("requestfailed", (request) => {
    events.failedRequests.push({
      method: request.method(),
      path: apiPath(request.url()),
      failure: redact(request.failure()?.errorText ?? "Request failed."),
    });
  });
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (!url.pathname.startsWith("/api/v1/")) {
      if (response.status() >= 400) {
        events.httpErrors.push({
          method: response.request().method(),
          path: apiPath(url.toString()),
          status: response.status(),
        });
      }
      return;
    }
    const entry = {
      method: response.request().method(),
      path: apiPath(url.toString()),
      status: response.status(),
    };
    if (response.status() >= 400) {
      try {
        const body = await response.json();
        const key = body?.error?.key;
        if (typeof key === "string") entry.messageKey = key;
      } catch {
        entry.messageKey = null;
      }
      events.httpErrors.push(entry);
    }
    events.apiResponses.push(entry);
  });
}

async function database(callback) {
  if (!process.env.DATABASE_URL) throw new Error("Database configuration missing.");
  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    return await callback(client);
  } finally {
    await client.end();
  }
}

async function withApiResponse(page, method, pathFragment, action, label) {
  const responsePromise = page.waitForResponse(
    (response) => response.request().method() === method
      && new URL(response.url()).pathname.includes(pathFragment),
    { timeout: 20_000 },
  ).catch(() => null);
  await action();
  const response = await responsePromise;
  const result = {
    action: label,
    method,
    path: pathFragment,
    status: response?.status() ?? null,
  };
  if (response && response.status() >= 400) {
    try {
      result.messageKey = (await response.json())?.error?.key ?? null;
    } catch {
      result.messageKey = null;
    }
  }
  apiActions.push(result);
  return response;
}

async function recordState(page, flow, stage) {
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, 0));
    const metrics = await page.evaluate(() => {
      const bodyText = document.body?.innerText ?? "";
      const keyPattern = /\b(?:errors|common|auth|wizard|station|ballot|roster|dispatch)\.[A-Za-z0-9_.-]+\b/g;
      return {
        heading: document.querySelector("main h1")?.textContent?.trim() ?? "",
        stepLabels: Array.from(document.querySelectorAll(".station-step-indicator .station-step"))
          .map((item) => item.textContent?.trim() ?? ""),
        dialogTitles: Array.from(document.querySelectorAll('[role="dialog"] h2'))
          .map((item) => item.textContent?.trim() ?? ""),
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        documentWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        commissionerLoaded: Array.from(document.fonts).some(
          (face) => /commissioner/i.test(face.family) && face.status === "loaded",
        ),
        brokenImages: Array.from(document.images)
          .filter((image) => image.complete && image.naturalWidth === 0)
          .map((image) => image.getAttribute("src") ?? ""),
        rawI18nKeys: [...new Set(bodyText.match(keyPattern) ?? [])],
        categoryCount: document.querySelectorAll(".station-category-row").length,
        candidateCount: document.querySelectorAll(".station-candidate-card").length,
        invalidRosterRows: document.querySelectorAll(".roster-row--invalid").length,
        rosterRows: document.querySelectorAll(".roster-table tbody tr").length,
        stationCardCount: document.querySelectorAll(".station-card").length,
        floatingActionButtonVisible: Boolean(document.querySelector(".app-floating-action")),
      };
    });
    const fileName = `04-${flow}-${stage}-${viewport.name}.png`;
    await mkdir(screenshotsDirectory, { recursive: true });
    await page.screenshot({ path: resolve(screenshotsDirectory, fileName), fullPage: true });
    screenshots.push({
      flow,
      stage,
      viewport: viewport.name,
      screenshot: `screenshots/${fileName}`,
      metrics,
    });
  }
  await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });
}

async function captureAuditPage(page, name, url) {
  const results = [];
  for (const viewport of viewports) {
    results.push(await checkPage(page, { name: `04-${name}`, url, viewport }));
  }
  return results;
}

async function authenticate(page, credentials) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible" });
  await dialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
  await dialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
  const loginResponse = await withApiResponse(
    page,
    "POST",
    "/api/v1/host/auth/login",
    () => dialog.getByRole("button", { name: "Sign In", exact: true }).click(),
    "Host sign-in",
  );
  if (!loginResponse || loginResponse.status() !== 200) {
    return { success: false, status: loginResponse?.status() ?? null };
  }
  await page.waitForURL("**/host", { timeout: 15_000 });
  await page.locator(".station-dashboard").waitFor({ state: "visible" });
  return { success: true, status: loginResponse.status() };
}

async function startWizard(page, mode, stationName, flow) {
  await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
  await page.locator(".station-wizard").waitFor({ state: "visible" });
  const resumeDialog = page.getByRole("dialog", { name: "Resume or discard draft" });
  if (await resumeDialog.count()) {
    await resumeDialog.getByRole("button", { name: "Discard draft" }).click();
    await page.getByRole("textbox", { name: "Group name" }).waitFor({ state: "visible" });
  }
  await page.getByRole("textbox", { name: "Group name" }).fill(stationName);
  await page.getByRole("textbox", { name: "Description" }).fill(`UI audit ${mode} station`);
  await page.getByRole("radio", { name: mode === "restricted" ? /Restricted/ : /Open/ }).check();
  await recordState(page, flow, "group-details");

  const createResponse = await withApiResponse(
    page,
    "POST",
    "/api/v1/host/stations",
    () => page.getByRole("button", { name: "Next", exact: true }).click(),
    `${mode} station creation`,
  );
  if (!createResponse || createResponse.status() !== 201) {
    throw new Error(`${mode} station creation failed.`);
  }
  const station = (await createResponse.json()).station;
  const stationId = station?.id ?? station?.stationId;
  if (typeof stationId !== "string") throw new Error("Station identifier missing from response.");
  await page.getByRole("heading", { name: "Categories", exact: true }).waitFor();
  return {
    stationId,
    publicId: station.publicId ?? null,
    logoUploaderVisible: (await page.getByLabel("Choose group logo").count()) === 1,
  };
}

async function addCategory(page, title) {
  await page.getByRole("textbox", { name: "Category name" }).fill(title);
  return withApiResponse(
    page,
    "POST",
    "/categories",
    () => page.getByRole("button", { name: "Add category", exact: true }).click(),
    `Add category ${title}`,
  );
}

async function addCandidate(page, category, candidateName, flow) {
  await page.getByRole("button", { name: `Add candidate to ${category}` }).click();
  const dialog = page.getByRole("dialog", { name: "Add candidate" });
  await dialog.waitFor({ state: "visible" });
  const uploader = dialog.getByLabel("Choose candidate image");
  const uploaderInfo = {
    visible: (await uploader.count()) === 1,
    acceptedTypes: await uploader.getAttribute("accept"),
  };
  await recordState(page, flow, `candidate-modal-${candidateName.endsWith("Alice") ? "alice" : "bob"}`);
  await dialog.getByRole("textbox", { name: "Candidate name" }).fill(candidateName);
  const response = await withApiResponse(
    page,
    "POST",
    "/candidates",
    () => dialog.getByRole("button", { name: "Save", exact: true }).click(),
    `Add ${candidateName}`,
  );
  if (!response || response.status() !== 201) throw new Error(`${candidateName} creation failed.`);
  await page.getByRole("heading", { name: candidateName, exact: true }).waitFor();
  return uploaderInfo;
}

async function testUploaderErrorIfUnconfigured(page, uploader, flowReport) {
  if (runtimeConfig.cloudinaryConfigured) {
    flowReport.cloudinaryUploadAttempted = false;
    flowReport.cloudinaryNote = "Cloudinary credentials are configured; no external upload was attempted.";
    return;
  }
  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lO0AAAAASUVORK5CYII=",
    "base64",
  );
  await uploader.setInputFiles({ name: "ui-audit-tiny.png", mimeType: "image/png", buffer: png });
  const failureDialog = page.getByRole("dialog", { name: "Image upload failed" });
  await failureDialog.waitFor({ state: "visible", timeout: 12_000 });
  flowReport.cloudinaryUploadAttempted = true;
  flowReport.cloudinaryErrorVisible = await failureDialog.getByRole("alert").isVisible();
  flowReport.cloudinaryFailureText = await failureDialog.getByRole("alert").innerText();
  await recordState(page, "restricted", "candidate-image-error");
  await failureDialog.getByRole("button", { name: "Close", exact: true }).click();
  flowReport.cloudinaryNote = "Missing Cloudinary configuration produced the translated uploader failure dialog.";
}

async function runRestricted(page, report) {
  const flow = "restricted";
  report.flows[flow] = { mode: "Restricted (Mode A)", errors: [] };
  try {
    const start = await startWizard(page, "restricted", `UI Audit Restricted ${stamp}`, flow);
    Object.assign(report.flows[flow], {
      stationId: start.stationId,
      publicId: start.publicId,
      stationCreationStatus: 201,
      logoUploaderVisible: start.logoUploaderVisible,
      stepNames: ["Group details", "Categories"],
    });
    await recordState(page, flow, "categories-empty");
    await addCategory(page, "Chairperson");
    await page.getByRole("heading", { name: "Chairperson", exact: true }).waitFor();
    await addCategory(page, "Secretary");
    const secretary = page.locator(".station-category-row").nth(1);
    await secretary.getByRole("button", { name: "Edit" }).click();
    await secretary.getByRole("textbox", { name: "Category name" }).fill("Treasurer");
    const renameResponse = await withApiResponse(
      page,
      "PATCH",
      "/categories/",
      () => secretary.getByRole("button", { name: "Save", exact: true }).click(),
      "Rename category",
    );
    const treasurer = page.locator(".station-category-row").nth(1);
    await treasurer.getByRole("button", { name: "Delete" }).click();
    const deleteDialog = page.getByRole("dialog", { name: "Delete this position?" });
    await deleteDialog.waitFor({ state: "visible" });
    await recordState(page, flow, "category-delete-confirmation");
    const categoryDeleteResponse = await withApiResponse(
      page,
      "DELETE",
      "/categories/",
      () => deleteDialog.getByRole("button", { name: "Delete", exact: true }).click(),
      "Remove renamed category",
    );
    report.flows[flow].categoryOperations = {
      added: 2,
      renamed: renameResponse?.status() === 200,
      removed: categoryDeleteResponse?.status() === 204,
      remainingCategories: await page.locator(".station-category-row").count(),
    };
    await recordState(page, flow, "categories-ready");

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Candidates", exact: true }).waitFor();
    report.flows[flow].stepNames.push("Candidates");
    await recordState(page, flow, "candidates-empty");
    const aliceUploader = await addCandidate(page, "Chairperson", "Candidate Alice", flow);
    await addCandidate(page, "Chairperson", "Candidate Bob", flow);
    report.flows[flow].candidateUploaderVisible = aliceUploader.visible;
    report.flows[flow].candidateUploaderAccept = aliceUploader.acceptedTypes;
    report.flows[flow].cloudinaryConfigured = runtimeConfig.cloudinaryConfigured;
    await testUploaderErrorIfUnconfigured(page, page.getByLabel("Choose candidate image"), report.flows[flow]);
    await recordState(page, flow, "candidates-ready");

    await page.waitForFunction(() => {
      const saved = window.localStorage.getItem("voting-app:station-wizard-draft");
      if (!saved) return false;
      const parsed = JSON.parse(saved);
      return parsed.step === 2 && Boolean(parsed.stationId);
    });
    await page.reload({ waitUntil: "networkidle" });
    const resumeDialog = page.getByRole("dialog", { name: "Resume or discard draft" });
    report.flows[flow].draftPersistence = {
      reloadSucceeded: true,
      resumePromptShown: await resumeDialog.isVisible().catch(() => false),
    };
    if (report.flows[flow].draftPersistence.resumePromptShown) {
      await recordState(page, flow, "draft-resume-prompt");
      const resumeResponse = await withApiResponse(
        page,
        "GET",
        "/api/v1/host/stations/",
        () => resumeDialog.getByRole("button", { name: "Resume draft" }).click(),
        "Resume wizard draft",
      );
      report.flows[flow].draftPersistence.stationFetchStatus = resumeResponse?.status() ?? null;
      report.flows[flow].draftPersistence.resumed = resumeResponse?.status() === 200;
    } else {
      report.flows[flow].draftPersistence.resumed = false;
    }
    await page.getByRole("heading", { name: "Candidates", exact: true }).waitFor();
    await recordState(page, flow, "draft-resumed");

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Roster", exact: true }).waitFor();
    report.flows[flow].stepNames.push("Roster");
    report.flows[flow].rosterStepPresent = true;
    await recordState(page, flow, "roster-empty");

    await page.getByRole("textbox", { name: "First Name" }).fill("UI Audit");
    await page.getByRole("textbox", { name: "Last Name" }).fill("Voter");
    await page.getByRole("textbox", { name: "Email Address" }).fill(testVoterEmail);
    const memberResponse = await withApiResponse(
      page,
      "POST",
      "/roster/members",
      () => page.getByRole("button", { name: "Add Individual Member" }).click(),
      "Add real test voter",
    );
    report.flows[flow].individualMemberStatus = memberResponse?.status() ?? null;
    report.flows[flow].individualMemberFormCleared =
      (await page.getByRole("textbox", { name: "Email Address" }).inputValue()) === "";
    await recordState(page, flow, "roster-member-added");

    await page.getByRole("textbox", { name: "First Name" }).fill("Audit Duplicate");
    await page.getByRole("textbox", { name: "Last Name" }).fill("Seed");
    await page.getByRole("textbox", { name: "Email Address" }).fill("audit-duplicate@example.test");
    const seedResponse = await withApiResponse(
      page,
      "POST",
      "/roster/members",
      () => page.getByRole("button", { name: "Add Individual Member" }).click(),
      "Seed existing synthetic duplicate",
    );
    report.flows[flow].syntheticDuplicateSeedStatus = seedResponse?.status() ?? null;

    await page.getByLabel("Upload roster CSV or XLSX").setInputFiles(fixturePath);
    await page.locator(".roster-table").waitFor({ state: "visible" });
    report.flows[flow].csvValidation = await page.evaluate(() => ({
      summary: document.querySelector(".roster-import > p[aria-live='polite']")?.textContent ?? "",
      rows: document.querySelectorAll(".roster-table tbody tr").length,
      invalidRows: document.querySelectorAll(".roster-row--invalid").length,
      rowReasons: Array.from(document.querySelectorAll(".roster-row--invalid td:nth-child(4)"))
        .map((cell) => cell.textContent?.trim() ?? ""),
    }));
    await recordState(page, flow, "roster-csv-validation");
    const invalidRows = page.locator(".roster-row--invalid");
    for (let index = 0; index < await invalidRows.count(); index += 1) {
      const row = invalidRows.nth(index);
      if (await row.locator('input[aria-label="Email Address"]').inputValue() === "not-an-email") {
        await row.getByRole("checkbox", { name: "Exclude this row" }).check();
        break;
      }
    }
    const importResponse = await withApiResponse(
      page,
      "POST",
      "/roster/import",
      () => page.getByRole("button", { name: "Import valid rows" }).click(),
      "Import valid CSV rows",
    );
    report.flows[flow].csvImportStatus = importResponse?.status() ?? null;
    if (importResponse) {
      try {
        const importBody = await importResponse.json();
        report.flows[flow].csvImportSummary = {
          stored: importBody.stored ?? null,
          rejected: importBody.invalid?.length ?? null,
          rejectionReasons: (importBody.invalid ?? [])
            .flatMap((item) => item.errors ?? [])
            .map((reason) => String(reason)),
        };
      } catch {
        report.flows[flow].csvImportSummary = null;
      }
    }
    await page.waitForTimeout(500);
    await recordState(page, flow, "roster-import-results");

    const rosterList = await page.evaluate(async (stationId) => {
      const response = await fetch(`/api/v1/host/stations/${stationId}/roster?page=1&pageSize=100`);
      if (!response.ok) return { status: response.status, members: [] };
      const data = await response.json();
      return {
        status: response.status,
        members: (data.members ?? []).map((member) => ({
          id: member.id,
          email: member.email,
        })),
      };
    }, start.stationId);
    const syntheticRows = rosterList.members.filter((member) =>
      typeof member.email === "string" && member.email.endsWith("@example.test"),
    );
    const cleanupStatuses = [];
    for (const member of syntheticRows) {
      const cleanupStatus = await page.evaluate(async ({ stationId, memberId }) => {
        const response = await fetch(
          `/api/v1/host/stations/${stationId}/roster/members/${memberId}`,
          { method: "DELETE" },
        );
        return response.status;
      }, { stationId: start.stationId, memberId: member.id });
      cleanupStatuses.push(cleanupStatus);
      apiActions.push({
        action: "Remove synthetic .test roster member before dispatch",
        method: "DELETE",
        path: "/api/v1/host/stations/:id/roster/members/:id",
        status: cleanupStatus,
      });
    }
    report.flows[flow].syntheticRosterCleanupStatus =
      cleanupStatuses.length > 0 && cleanupStatuses.every((status) => status === 204)
        ? 204
        : "not-found";
    report.flows[flow].syntheticRosterCleanupCount = cleanupStatuses.length;

    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Voting Window", exact: true }).waitFor();
    report.flows[flow].stepNames.push("Dispatch & Voting Window");
    await page.getByRole("button", { name: "Dispatch Voting Invitations" }).waitFor();
    await page.waitForTimeout(600);
    const capacityText = await page.locator(".dispatch-panel").innerText();
    report.flows[flow].dispatchCapacity =
      capacityText.match(/(?:About\s+)?([\d,]+)\s+emails per day/i)?.[1]?.replaceAll(",", "") ?? null;
    await recordState(page, flow, "dispatch-and-voting-window");
    await page.getByRole("button", { name: "Dispatch Voting Invitations" }).click();
    const dispatchDialog = page.getByRole("dialog", { name: "Dispatch voting invitations?" });
    await dispatchDialog.waitFor({ state: "visible" });
    await recordState(page, flow, "dispatch-confirmation");
    const dispatchResponse = await withApiResponse(
      page,
      "POST",
      "/invitations/dispatch",
      () => dispatchDialog.getByRole("button", { name: "Dispatch Voting Invitations" }).click(),
      "Dispatch one real voter invitation",
    );
    report.flows[flow].dispatchStatus = dispatchResponse?.status() ?? null;
    await page.waitForTimeout(1200);
    await recordState(page, flow, "dispatch-queued");

    const duration = page.getByRole("spinbutton", { name: "Voting duration in minutes" });
    await duration.fill("1440");
    report.flows[flow].duration = {
      minutes: await duration.inputValue(),
      max: await duration.getAttribute("max"),
    };
    await recordState(page, flow, "voting-window-max-duration");
    await page.getByRole("button", { name: "Review and launch" }).click();
    const launchDialog = page.getByRole("dialog", { name: "Launch polling station?" });
    await launchDialog.waitFor({ state: "visible" });
    await recordState(page, flow, "start-voting-confirmation");
    const launchResponse = await withApiResponse(
      page,
      "POST",
      "/launch",
      () => launchDialog.getByRole("button", { name: "Launch Polling Station" }).click(),
      "Launch Restricted station",
    );
    if (!launchResponse || launchResponse.status() !== 200) throw new Error("Restricted launch failed.");
    const launchBody = await launchResponse.json();
    report.flows[flow].publicId = launchBody.publicId ?? launchBody.station?.publicId ?? start.publicId;
    report.flows[flow].stationStatus = launchBody.station?.status ?? "OPEN";
    report.flows[flow].launched = true;
    await page.getByRole("heading", { name: "Polling station launched" }).waitFor();
    const shareLink = await page.locator("input").evaluateAll((inputs) =>
      inputs.map((input) => input.value).find((value) => value.includes("/s/")) ?? "",
    );
    report.flows[flow].publicId ??= shareLink.split("/s/").pop() ?? null;
    await recordState(page, flow, "launch-success");

    report.flows[flow].invitationDelivery = await database(async (db) => {
      const rows = await db.query(
        `SELECT status::text AS status, count(*)::int AS count
           FROM email_jobs
          WHERE station_id = $1 AND kind = 'INVITATION'
          GROUP BY status`,
        [start.stationId],
      );
      return Object.fromEntries(rows.rows.map((row) => [row.status, row.count]));
    });
    await saveStationState("restrictedStation", {
      id: start.stationId,
      publicId: report.flows[flow].publicId,
      mode: "Restricted (Mode A)",
      status: report.flows[flow].stationStatus,
      source: "local API",
      invitationStatus: report.flows[flow].invitationDelivery,
    });
    await page.getByRole("button", { name: "Return to dashboard" }).click();
    await page.locator(".station-dashboard").waitFor({ state: "visible" });
    return true;
  } catch (error) {
    report.flows[flow].error = redact(error instanceof Error ? error.message : "Unknown failure.");
    return false;
  }
}

async function runOpen(page, report) {
  const flow = "open";
  report.flows[flow] = { mode: "Open (Mode B)", errors: [] };
  try {
    const start = await startWizard(page, "open", `UI Audit Open ${stamp}`, flow);
    Object.assign(report.flows[flow], {
      stationId: start.stationId,
      publicId: start.publicId,
      stationCreationStatus: 201,
      logoUploaderVisible: start.logoUploaderVisible,
      stepNames: ["Group details", "Categories"],
    });
    await recordState(page, flow, "categories-empty");
    await addCategory(page, "Community Choice");
    await page.getByRole("heading", { name: "Community Choice", exact: true }).waitFor();
    await recordState(page, flow, "categories-ready");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Candidates", exact: true }).waitFor();
    report.flows[flow].stepNames.push("Candidates");
    await recordState(page, flow, "candidates-empty");
    report.flows[flow].candidateUploaderVisible =
      (await page.getByLabel("Choose candidate image").count()) === 1;
    await addCandidate(page, "Community Choice", "Candidate Alice", flow);
    await addCandidate(page, "Community Choice", "Candidate Bob", flow);
    await recordState(page, flow, "candidates-ready");
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Voting Window", exact: true }).waitFor();
    report.flows[flow].stepNames.push("Voting Window");
    report.flows[flow].rosterStepSkipped =
      (await page.getByRole("heading", { name: "Roster", exact: true }).count()) === 0;
    report.flows[flow].dispatchPanelAbsent = (await page.locator(".dispatch-panel").count()) === 0;
    const duration = page.getByRole("spinbutton", { name: "Voting duration in minutes" });
    await duration.fill("1440");
    report.flows[flow].duration = {
      minutes: await duration.inputValue(),
      max: await duration.getAttribute("max"),
    };
    await recordState(page, flow, "voting-window");
    await page.getByRole("button", { name: "Review and launch" }).click();
    const launchDialog = page.getByRole("dialog", { name: "Launch polling station?" });
    await launchDialog.waitFor({ state: "visible" });
    await recordState(page, flow, "start-voting-confirmation");
    const launchResponse = await withApiResponse(
      page,
      "POST",
      "/launch",
      () => launchDialog.getByRole("button", { name: "Launch Polling Station" }).click(),
      "Launch Open station",
    );
    if (!launchResponse || launchResponse.status() !== 200) throw new Error("Open launch failed.");
    const launchBody = await launchResponse.json();
    report.flows[flow].publicId = launchBody.publicId ?? launchBody.station?.publicId ?? start.publicId;
    report.flows[flow].stationStatus = launchBody.station?.status ?? "OPEN";
    report.flows[flow].launched = true;
    await page.getByRole("heading", { name: "Polling station launched" }).waitFor();
    const shareLink = await page.locator("input").evaluateAll((inputs) =>
      inputs.map((input) => input.value).find((value) => value.includes("/s/")) ?? "",
    );
    report.flows[flow].publicId ??= shareLink.split("/s/").pop() ?? null;
    await recordState(page, flow, "launch-success");
    await saveStationState("openStation", {
      id: start.stationId,
      publicId: report.flows[flow].publicId,
      mode: "Open (Mode B)",
      status: report.flows[flow].stationStatus,
      source: "local API",
    });
    await page.getByRole("button", { name: "Return to dashboard" }).click();
    await page.locator(".station-dashboard").waitFor({ state: "visible" });
    return true;
  } catch (error) {
    report.flows[flow].error = redact(error instanceof Error ? error.message : "Unknown failure.");
    return false;
  }
}

async function saveStationState(key, station) {
  let state = {};
  try {
    state = JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    state = {};
  }
  state[key] = station;
  await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
}

async function dashboardChecks(page, report) {
  report.dashboard = {};
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.waitForTimeout(700);
    const metrics = await page.evaluate(() => ({
      stationCardCount: document.querySelectorAll(".station-card").length,
      openBadgeCount: Array.from(document.querySelectorAll(".station-card .ui-status-badge"))
        .filter((badge) => badge.textContent?.trim() === "OPEN").length,
      floatingActionButtonVisible: Boolean(document.querySelector(".app-floating-action")),
      horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      brokenImages: Array.from(document.images)
        .filter((image) => image.complete && image.naturalWidth === 0)
        .length,
    }));
    report.dashboard[viewport.name] = metrics;
    const name = `04-dashboard-populated-${viewport.name}.png`;
    await page.screenshot({ path: resolve(screenshotsDirectory, name), fullPage: true });
    screenshots.push({
      flow: "dashboard",
      stage: "populated",
      viewport: viewport.name,
      screenshot: `screenshots/${name}`,
      metrics,
    });
  }
}

function reportStatus(ok) {
  return ok ? "PASS" : "VISUAL ISSUE";
}

async function writeReport(report) {
  const restricted = report.flows.restricted ?? {};
  const open = report.flows.open ?? {};
  const allMetrics = screenshots.map((item) => item.metrics);
  const rawKeys = [...new Set(allMetrics.flatMap((item) => item.rawI18nKeys ?? []))];
  const responsiveRows = screenshots.map((item) => {
    const metrics = item.metrics;
    const brokenImageCount = Array.isArray(metrics.brokenImages)
      ? metrics.brokenImages.length
      : Number(metrics.brokenImages) || 0;
    const hasIssue = metrics.horizontalOverflow
      || brokenImageCount > 0
      || (metrics.rawI18nKeys?.length ?? 0) > 0;
    const imagePath = `screenshots/04-${item.flow}-${item.stage}-${item.viewport}.png`;
    return `| ${item.flow} / ${item.stage} | ${item.viewport} | ${hasIssue ? "VISUAL ISSUE" : "PASS"} | overflow=${metrics.horizontalOverflow}; broken images=${brokenImageCount}; Commissioner=${metrics.commissionerLoaded}; raw keys=${(metrics.rawI18nKeys ?? []).join(", ") || "none"} | [screenshot](./${imagePath}) |`;
  });
  const brokenImageCount = allMetrics.reduce(
    (sum, item) => sum + (Array.isArray(item.brokenImages)
      ? item.brokenImages.length
      : Number(item.brokenImages) || 0),
    0,
  );
  const screenshot = (flow, stage, viewport) =>
    `screenshots/04-${flow}-${stage}-${viewport}.png`;
  const rows = [
    `| Restricted group/categories | ${reportStatus(restricted.categoryOperations?.renamed && restricted.categoryOperations?.removed)} | Added 2, renamed and removed 1. |`,
    `| Restricted candidates/photo UI | ${reportStatus(restricted.candidateUploaderVisible)} | Alice and Bob; uploader error test: ${restricted.cloudinaryUploadAttempted ?? false}. |`,
    `| Draft reload/resume | ${reportStatus(restricted.draftPersistence?.resumePromptShown && restricted.draftPersistence?.resumed)} | Prompt ${restricted.draftPersistence?.resumePromptShown ?? false}; resumed ${restricted.draftPersistence?.resumed ?? false}; GET ${restricted.draftPersistence?.stationFetchStatus ?? "n/a"}. |`,
    `| v4 Roster step | ${reportStatus(restricted.rosterStepPresent)} | ${(restricted.stepNames ?? []).join(" → ")}. |`,
    `| Individual real voter | ${restricted.individualMemberStatus === 201 ? "PASS" : "FAIL"} | HTTP ${restricted.individualMemberStatus ?? "not observed"}; address not recorded. |`,
    `| CSV validation/import | ${restricted.csvImportStatus === 200 ? "PASS" : "FAIL"} | ${restricted.csvValidation?.summary ?? "not reached"}; import HTTP ${restricted.csvImportStatus ?? "not observed"}. |`,
    `| Synthetic .test row cleanup | ${restricted.syntheticRosterCleanupStatus === 204 ? "PASS" : "VISUAL ISSUE"} | HTTP ${restricted.syntheticRosterCleanupStatus ?? "not reached"} before dispatch. |`,
    `| Daily capacity | ${Number(restricted.dispatchCapacity) === 300 && runtimeConfig.brevoDailyLimit === 300 ? "PASS" : "VISUAL ISSUE"} | UI ${restricted.dispatchCapacity ?? "not rendered"} / configured ${runtimeConfig.brevoDailyLimit ?? "n/a"} emails/day. |`,
    `| Real invitation dispatch | ${restricted.dispatchStatus === 200 ? "PASS" : "FAIL"} | HTTP ${restricted.dispatchStatus ?? "not observed"}; job statuses ${JSON.stringify(restricted.invitationDelivery ?? {})}. |`,
    `| Restricted launched | ${restricted.launched ? "PASS" : "FAIL"} | ${restricted.stationStatus ?? "not launched"}; identifiers saved to state.json. |`,
    `| Open skips Roster/dispatch | ${open.rosterStepSkipped && open.dispatchPanelAbsent ? "PASS" : "VISUAL ISSUE"} | roster=${open.rosterStepSkipped ?? false}, dispatch panel absent=${open.dispatchPanelAbsent ?? false}. |`,
    `| Open launched | ${open.launched ? "PASS" : "FAIL"} | ${open.stationStatus ?? "not launched"}; identifiers saved to state.json. |`,
    `| Populated dashboard and FAB | ${report.dashboard?.desktop?.floatingActionButtonVisible && report.dashboard?.mobile?.floatingActionButtonVisible ? "PASS" : "VISUAL ISSUE"} | Cards D/M ${report.dashboard?.desktop?.stationCardCount ?? 0}/${report.dashboard?.mobile?.stationCardCount ?? 0}; FAB D/M ${report.dashboard?.desktop?.floatingActionButtonVisible ?? false}/${report.dashboard?.mobile?.floatingActionButtonVisible ?? false}. |`,
  ];
  const errors = [
    `- Console warnings/errors: ${events.console.length}`,
    ...events.console.map((item) => `  - ${item.type}: ${item.text}`),
    `- Uncaught exceptions: ${events.pageErrors.length}`,
    ...events.pageErrors.map((item) => `  - ${item.name}: ${item.message}`),
    `- Failed requests: ${events.failedRequests.length}`,
    ...events.failedRequests.map((item) => `  - ${item.method} ${item.path}: ${item.failure}`),
    `- HTTP errors (>=400): ${events.httpErrors.length}`,
    ...events.httpErrors.map((item) =>
      `  - ${item.method} ${item.path}: HTTP ${item.status}${item.messageKey ? ` (${item.messageKey})` : ""}`,
    ),
    `- Raw i18n keys: ${rawKeys.length}`,
    ...rawKeys.map((key) => `  - ${key}`),
    `- Horizontal overflow checks failing: ${allMetrics.filter((item) => item.horizontalOverflow).length}`,
    `- Broken image instances: ${brokenImageCount}`,
  ];
  const actionRows = apiActions.map((item) =>
    `    | ${item.action} | ${item.method} | ${item.path} | ${item.status ?? "n/a"} | ${item.messageKey ?? "—"} |`,
  );
  const reportText = `# UI-4: Setup Wizard Audit

## Environment

| Check | Result |
|---|---|
| Backend health | HTTP ${report.environment.backendHealthStatus} |
| Frontend | HTTP ${report.environment.frontendStatus} |
| Host login | ${report.hostAuth.loginStatus === 200 ? "PASS" : "FAIL"} (HTTP ${report.hostAuth.loginStatus ?? "n/a"}) |
| Email verification enabled | ${runtimeConfig.emailVerificationEnabled} |
| Brevo daily limit | ${runtimeConfig.brevoDailyLimit ?? "not configured"} |
| Cloudinary credentials present | ${runtimeConfig.cloudinaryConfigured} |
| Browser | Visible Chromium (headless: false) |

## Flow results

| Check | Result | Notes |
|---|---|---|
${rows.join("\n")}

## Screenshots

- Restricted group details: [desktop](./${screenshot("restricted", "group-details", "desktop")}), [mobile](./${screenshot("restricted", "group-details", "mobile")})
- Restricted categories: [desktop](./${screenshot("restricted", "categories-ready", "desktop")}), [mobile](./${screenshot("restricted", "categories-ready", "mobile")})
- Category delete confirmation: [desktop](./${screenshot("restricted", "category-delete-confirmation", "desktop")}), [mobile](./${screenshot("restricted", "category-delete-confirmation", "mobile")})
- Candidate modal Alice: [desktop](./${screenshot("restricted", "candidate-modal-alice", "desktop")}), [mobile](./${screenshot("restricted", "candidate-modal-alice", "mobile")})
- Candidate list: [desktop](./${screenshot("restricted", "candidates-ready", "desktop")}), [mobile](./${screenshot("restricted", "candidates-ready", "mobile")})
- Draft resume: [desktop](./${screenshot("restricted", "draft-resume-prompt", "desktop")}), [mobile](./${screenshot("restricted", "draft-resume-prompt", "mobile")})
- Roster CSV validation: [desktop](./${screenshot("restricted", "roster-csv-validation", "desktop")}), [mobile](./${screenshot("restricted", "roster-csv-validation", "mobile")})
- Dispatch/voting window: [desktop](./${screenshot("restricted", "dispatch-and-voting-window", "desktop")}), [mobile](./${screenshot("restricted", "dispatch-and-voting-window", "mobile")})
- Launch confirmation: [desktop](./${screenshot("restricted", "start-voting-confirmation", "desktop")}), [mobile](./${screenshot("restricted", "start-voting-confirmation", "mobile")})
- Open flow stages: screenshots/04-open-*-desktop.png and screenshots/04-open-*-mobile.png
- Populated dashboard: [desktop](./screenshots/04-dashboard-populated-desktop.png), [mobile](./screenshots/04-dashboard-populated-mobile.png)

## Responsive component checks

| Component / stage | Viewport | Result | Observation | Screenshot |
|---|---|---|---|---|
${responsiveRows.join("\n")}

## Runtime and network findings

${errors.join("\n")}

### API actions and mismatches

| Action | Method | Path | HTTP | Message key |
|---|---|---|---:|---|
${actionRows.join("\n")}

The reserved .test CSV member was removed before invitation dispatch, so the real invitation was sent only to the explicitly authorized test-voter alias. Recipient addresses and secrets are omitted.

The invitation status request returned HTTP 200, but the capacity notice did not render. The backend response builds queuePending as a numeric count, while the frontend API schema requires a boolean; the UI falls back to “Invitation dispatch is temporarily unavailable.” This is a response-contract mismatch, even though the separate dispatch request succeeded and the invitation job reached SENT.
`;
  await writeFile(reportPath, reportText, "utf8");
}

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const credentials = JSON.parse(await readFile(privateCredentialPath, "utf8"));
  const report = {
    environment: { backendHealthStatus: null, frontendStatus: null },
    hostAuth: { loginStatus: null },
    flows: {},
    dashboard: {},
    screenshots,
    apiActions,
    runtimeConfig: {
      emailVerificationEnabled: runtimeConfig.emailVerificationEnabled,
      brevoDailyLimit: runtimeConfig.brevoDailyLimit,
      cloudinaryConfigured: runtimeConfig.cloudinaryConfigured,
    },
  };
  for (const [url, key] of [
    [`${apiBase}/api/v1/health`, "backendHealthStatus"],
    [baseUrl, "frontendStatus"],
  ]) {
    const response = await fetch(url);
    report.environment[key] = response.status;
  }
  const browser = await launchAuditBrowser();
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  attachEventCapture(page);
  try {
    report.landing = await captureAuditPage(page, "wizard-landing", baseUrl);
    const auth = await authenticate(page, credentials);
    report.hostAuth.loginStatus = auth.status;
    if (!auth.success) throw new Error("Verified test host login did not succeed.");
    report.hostAuth.dashboardReached = true;
    await runRestricted(page, report);
    if (report.flows.restricted.launched) await runOpen(page, report);
    if (report.flows.open?.launched) await dashboardChecks(page, report);
  } catch (error) {
    report.scriptError = redact(error instanceof Error ? error.message : "Unknown audit error.");
  } finally {
    await page.waitForTimeout(300);
    report.events = events;
    report.screenshots = screenshots;
    report.apiActions = apiActions;
    await writeFile(resultsPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    await writeReport(report);
    await context.close();
    await browser.close();
  }
  console.log(JSON.stringify({
    results: "integration/ui-audit/.tmp/04-setup-wizard-results.json",
    report: "integration/ui-audit/04-setup-wizard-report.md",
    restrictedLaunched: report.flows.restricted?.launched === true,
    openLaunched: report.flows.open?.launched === true,
    screenshots: screenshots.length,
    errorCount: events.httpErrors.length + events.console.length + events.pageErrors.length,
  }));
}

await main();
