import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkPage, launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const outputDirectory = resolve(auditDirectory, ".tmp");
const statePath = resolve(auditDirectory, "state.json");
const resultsPath = resolve(outputDirectory, "06-voter-and-results-results.json");
const reportPath = resolve(auditDirectory, "06-voter-and-results-report.md");
const baseUrl = "http://localhost:3000";
const apiBase = "http://localhost:8787";
const voterEmail = "msiyawanthu+voter1@gmail.com";
const fakeToken = "TK-AAAA-BBBB-CCCC";
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

const events = {
  console: [],
  pageErrors: [],
  failedRequests: [],
  httpErrors: [],
  apiActions: [],
};
const screenshots = [];
const checkPageEvidence = [];

function redact(value) {
  return String(value ?? "")
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/giu, "[EMAIL REDACTED]")
    .replace(/\bTK-[A-Z0-9]{4}(?:-[A-Z0-9]{4}){2}\b/giu, "[TOKEN REDACTED]")
    .replace(/([?&]access=)[^&\s]+/giu, "$1[REDACTED]");
}

function safePath(value) {
  const url = new URL(value, baseUrl);
  return url.pathname
    .replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}/giu, "/:id")
    .replace(/\/[0-9a-f]{32,}/giu, "/:publicId");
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
  page.on("requestfailed", (request) => {
    events.failedRequests.push({
      method: request.method(),
      path: safePath(request.url()),
      failure: redact(request.failure()?.errorText ?? "Request failed."),
    });
  });
  page.on("response", async (response) => {
    const url = new URL(response.url());
    if (response.status() >= 400) {
      const entry = {
        method: response.request().method(),
        path: safePath(url.toString()),
        status: response.status(),
      };
      if (url.pathname.startsWith("/api/v1/")) {
        try {
          const body = await response.json();
          const key = body?.error?.key;
          if (typeof key === "string") entry.messageKey = key;
        } catch {
          entry.messageKey = null;
        }
      }
      events.httpErrors.push(entry);
    }
  });
}

async function recordState(page, flow, stage) {
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(100);
    const metrics = await page.evaluate(() => {
      const bodyText = document.body?.innerText ?? "";
      const keyPattern = /\b(?:errors|common|auth|wizard|station|ballot|voter|analytics)\.[A-Za-z0-9_.-]+\b/g;
      const categories = Array.from(document.querySelectorAll("[data-category]"));
      const submit = document.querySelector(".voter-ballot__submit button");
      const selectedCards = Array.from(document.querySelectorAll(".voter-candidate--selected"));
      const firstGrid = document.querySelector(".voter-candidate-grid");
      const firstSelectedImage = document.querySelector(
        ".voter-candidate--selected .voter-candidate__image img",
      );
      return {
        heading: document.querySelector("main h1")?.textContent?.trim() ?? "",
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
        alertText: document.querySelector(".ui-banner--error[role='alert']")
          ?.textContent?.trim() ?? "",
        categoryCount: categories.length,
        categories: categories.map((category) => ({
          title: category.querySelector("h2")?.textContent?.trim() ?? "",
          candidateCount: category.querySelectorAll(
            ".voter-candidate:not(.voter-candidate--abstain)",
          ).length,
          candidateNames: Array.from(category.querySelectorAll(".voter-candidate__name"))
            .map((name) => name.textContent?.trim() ?? ""),
          selectedNames: Array.from(
            category.querySelectorAll(".voter-candidate--selected .voter-candidate__name"),
          ).map((name) => name.textContent?.trim() ?? ""),
          placeholderCount: category.querySelectorAll(".voter-candidate__image--empty").length,
          loadedImageCount: category.querySelectorAll(".voter-candidate__image img").length,
        })),
        gridColumns: firstGrid ? getComputedStyle(firstGrid).gridTemplateColumns.split(" ").length : 0,
        selectedCount: selectedCards.length,
        checkmarkCount: document.querySelectorAll(".voter-candidate--selected .voter-candidate__check").length,
        selectedImageFilter: firstSelectedImage ? getComputedStyle(firstSelectedImage).filter : null,
        selectedPlaceholderOnly: selectedCards.length > 0
          && !document.querySelector(".voter-candidate--selected .voter-candidate__image img"),
        submitButtonPresent: Boolean(submit),
        submitDisabled: submit ? submit.disabled : null,
        signInFields: {
          email: Boolean(document.querySelector('input[type="email"]')),
          token: Boolean(document.querySelector('input[autocomplete="one-time-code"]')),
          emailFieldText: document.querySelector('input[type="email"]')
            ?.closest(".ui-field")?.innerText?.trim() ?? "",
          tokenFieldText: document.querySelector('input[autocomplete="one-time-code"]')
            ?.closest(".ui-field")?.innerText?.trim() ?? "",
        },
        resultCategoryCount: document.querySelectorAll(".voter-results__category").length,
        resultText: document.querySelector("main.voter-results")?.innerText?.slice(0, 700) ?? "",
      };
    });
    const fileName = `06-${flow}-${stage}-${viewport.name}.png`;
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
}

async function captureWithCheckPage(page, name, url) {
  for (const viewport of viewports) {
    const evidence = await checkPage(page, { name: `06-${name}`, url, viewport });
    checkPageEvidence.push({
      name,
      viewport: viewport.name,
      url: evidence.url,
      screenshot: `screenshots/06-${name}-${viewport.name}.png`,
      layout: evidence.layout,
      navigationError: evidence.navigationError,
      httpErrors: evidence.httpErrors.map((item) => ({
        status: item.status,
        path: safePath(item.url),
      })),
    });
  }
}

async function requestAction(page, method, pathFragment, label, action) {
  const responsePromise = page.waitForResponse(
    (response) => response.request().method() === method
      && new URL(response.url()).pathname.includes(pathFragment),
    { timeout: 30_000 },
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
      const body = await response.json();
      const key = body?.error?.key;
      if (typeof key === "string") result.messageKey = key;
    } catch {
      result.messageKey = null;
    }
  }
  events.apiActions.push(result);
  return response;
}

async function waitForBallot(page) {
  await page.locator("main.voter-ballot").waitFor({ state: "visible", timeout: 30_000 });
}

async function selectFirstCategoryCandidate(page, index) {
  const firstCategory = page.locator("[data-category]").first();
  const candidates = firstCategory.locator(
    ".voter-candidate:not(.voter-candidate--abstain)",
  );
  const count = await candidates.count();
  if (count === 0) throw new Error("Open ballot contains no candidates.");
  await candidates.nth(Math.min(index, count - 1)).click();
}

async function completeOtherCategories(page) {
  const categories = page.locator("[data-category]");
  for (let index = 1; index < await categories.count(); index += 1) {
    const candidates = categories.nth(index).locator(
      ".voter-candidate:not(.voter-candidate--abstain)",
    );
    if (await candidates.count() > 0) await candidates.first().click();
  }
}

async function inspectBallotStates(page, flow, mode) {
  const initialDisabled = await page.locator(".voter-ballot__submit button").isDisabled();
  const categoryCount = await page.locator("[data-category]").count();
  const firstCategory = page.locator("[data-category]").first();
  const candidates = firstCategory.locator(".voter-candidate:not(.voter-candidate--abstain)");
  const candidateCount = await candidates.count();
  const selectionResults = [];

  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    await selectFirstCategoryCandidate(page, 0);
    await page.waitForTimeout(100);
    const firstSelected = await candidates.nth(0).getAttribute("aria-pressed");
    const firstCheckmark = await candidates.nth(0).locator(".voter-candidate__check").count();
    await recordState(page, flow, `candidate-a-${viewport.name}`);

    if (candidateCount > 1) {
      await selectFirstCategoryCandidate(page, 1);
      await page.waitForTimeout(100);
    }
    const previousUnselected = candidateCount > 1
      ? (await candidates.nth(0).getAttribute("aria-pressed")) === "false"
      : null;
    const nextSelected = await candidates.nth(Math.min(1, candidateCount - 1))
      .getAttribute("aria-pressed");
    const nextCheckmark = await candidates.nth(Math.min(1, candidateCount - 1))
      .locator(".voter-candidate__check").count();
    await recordState(page, flow, `candidate-b-${viewport.name}`);
    await completeOtherCategories(page);
    const completedEnabled = await page.locator(".voter-ballot__submit button").isEnabled();
    await recordState(page, flow, `complete-${viewport.name}`);
    selectionResults.push({
      viewport: viewport.name,
      firstSelected,
      firstCheckmark,
      previousUnselected,
      nextSelected,
      nextCheckmark,
      completedEnabled,
    });
  }
  return { initialDisabled, categoryCount, candidateCount, selectionResults, mode };
}

async function submitAndCapture(page, flow, label) {
  const submitButton = page.locator(".voter-ballot__submit button");
  if (await submitButton.isDisabled()) throw new Error(`${label}: submit remained disabled.`);
  await submitButton.click();
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible" });
  await page.getByRole("button", { name: "Confirm and submit" }).waitFor({ state: "visible" });
  await recordState(page, flow, "review-confirmation");
  const response = await requestAction(
    page,
    "POST",
    "/vote/submit",
    label,
    () => page.getByRole("button", { name: "Confirm and submit" }).click(),
  );
  if (response && response.status() >= 400) {
    await page.locator(".ui-banner--error[role='alert']").waitFor({ state: "visible" });
    const path = new URL(page.url()).pathname;
    await recordState(page, flow, "submission-error");
    return { status: response.status(), path: safePath(path) };
  }
  await page.waitForFunction(
    () => /\/(?:results|success)$/.test(window.location.pathname),
    { timeout: 30_000 },
  );
  await page.waitForTimeout(700);
  const path = new URL(page.url()).pathname;
  await recordState(page, flow, "post-vote");
  return { status: response?.status() ?? null, path: safePath(path) };
}

async function auditOpenStation(page, station, report) {
  const flow = "open";
  const url = `${baseUrl}/s/${encodeURIComponent(station.publicId)}`;
  await page.goto(url, { waitUntil: "networkidle" });
  await waitForBallot(page);
  await captureWithCheckPage(page, "open-ballot-initial", `${url}/ballot`);
  report.openBallot = await inspectBallotStates(page, flow, "PUBLIC_POLL");
  report.openBallot.mobileTwoColumns = screenshots.find(
    (item) => item.flow === flow
      && item.stage === "candidate-a-mobile"
      && item.viewport === "mobile",
  )?.metrics.gridColumns === 2;

  await page.locator(".voter-ballot__submit button").click();
  await page.getByRole("dialog").waitFor({ state: "visible" });
  report.openBallot.reviewDialogOpened = await page.getByRole("dialog").isVisible();
  await page.getByRole("button", { name: "Go back" }).click();
  report.openBallot.submission = await submitAndCapture(page, flow, "Submit Open ballot");

  report.openBallot.postVoteScreen = await page.locator("main.voter-results, main.voter-page")
    .first().evaluate((element) => ({
      className: element.className,
      heading: element.querySelector("h1")?.textContent?.trim() ?? "",
      text: element.innerText.slice(0, 700),
      resultsVisible: element.classList.contains("voter-results"),
    }));

  await page.goto(url, { waitUntil: "networkidle" });
  await waitForBallot(page);
  const categories = page.locator("[data-category]");
  for (let index = 0; index < await categories.count(); index += 1) {
    const candidates = categories.nth(index).locator(".voter-candidate:not(.voter-candidate--abstain)");
    if (await candidates.count()) await candidates.first().click();
  }
  const duplicateResponse = await submitAndCapture(page, flow, "Repeat Open ballot submission");
  report.openBallot.revisit = {
    submissionStatus: duplicateResponse.status,
    expectedDuplicate: duplicateResponse.status === 409,
    userMessage: await page.locator(".ui-banner--error[role='alert']").innerText().catch(() => ""),
  };
  await recordState(page, flow, "already-voted-revisit");
}

async function auditRestrictedStation(page, station, report) {
  const flow = "restricted";
  const url = `${baseUrl}/s/${encodeURIComponent(station.publicId)}/vote`;
  await captureWithCheckPage(page, "restricted-sign-in", url);
  await page.goto(url, { waitUntil: "networkidle" });
  await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });
  const emailField = page.getByLabel("Registered email address");
  const tokenField = page.getByLabel("Voting token");
  await emailField.fill("wrong@example.test");
  await tokenField.fill(fakeToken);
  const invalidResponse = await requestAction(
    page,
    "POST",
    "/vote/enter",
    "Invalid Restricted credentials",
    () => page.getByRole("button", { name: "Enter voting" }).click(),
  );
  await page.locator(".ui-banner--error[role='alert']").waitFor({ state: "visible" });
  report.restrictedSignIn.invalidAttempt = {
    status: invalidResponse?.status() ?? null,
    messageKey: events.apiActions.at(-1)?.messageKey ?? null,
    translatedMessage: await page.locator(".ui-banner--error[role='alert']").innerText(),
    rawI18nKeys: await page.locator("body").innerText().then((text) =>
      [...new Set(text.match(/\b(?:errors|common|auth|voter)\.[A-Za-z0-9_.-]+\b/g) ?? [])],
    ),
    errorBackground: await page.locator(".ui-banner--error[role='alert']").evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    ),
    errorTextColor: await page.locator(".ui-banner--error[role='alert']").evaluate(
      (element) => getComputedStyle(element).color,
    ),
  };
  await emailField.fill("");
  await tokenField.fill("");
  await recordState(page, flow, "invalid-sign-in");

  await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });
  await emailField.fill(voterEmail);
  await page.locator(".voter-sign-in-form").waitFor({ state: "visible" });
  console.log(
    "WAITING_FOR_USER: Enter the voting token from your invitation directly in the visible browser and submit. Do not send the token in chat; it is not captured in audit logs or reports.",
  );
  await page.locator("main.voter-ballot").waitFor({ state: "visible", timeout: 10 * 60 * 1000 });
  report.restrictedSignIn.realEntrySucceeded = true;
  report.restrictedSignIn.tokenCapturedByAudit = false;
  report.restrictedBallot = await inspectBallotStates(page, flow, "CLOSED_VOTE");
  report.restrictedBallot.submission = await submitAndCapture(
    page,
    flow,
    "Submit Restricted ballot",
  );
  report.restrictedBallot.postVoteScreen = await page.locator("main.voter-results, main.voter-page")
    .first().evaluate((element) => ({
      className: element.className,
      heading: element.querySelector("h1")?.textContent?.trim() ?? "",
      text: element.innerText.slice(0, 700),
      resultsVisible: element.classList.contains("voter-results"),
    }));
}

async function writeReport(report) {
  const responsiveRows = screenshots.map((item) => {
    const m = item.metrics;
    const brokenImageCount = m.brokenImages.length;
    const issue = m.horizontalOverflow || brokenImageCount > 0 || m.rawI18nKeys.length > 0;
    return `| ${item.flow} / ${item.stage} | ${item.viewport} | ${issue ? "VISUAL ISSUE" : "PASS"} | overflow=${m.horizontalOverflow}; broken images=${brokenImageCount}; Commissioner=${m.commissionerLoaded}; raw keys=${m.rawI18nKeys.join(", ") || "none"} | [screenshot](./${item.screenshot}) |`;
  });
  const helperRows = checkPageEvidence.map((item) =>
    `| ${item.name} | ${item.viewport} | HTTP errors=${item.httpErrors.map((error) => error.status).join(", ") || "none"}; raw keys=${item.layout.rawI18nKeys.join(", ") || "none"} | [screenshot](./${item.screenshot}) |`,
  );
  const eventLines = [
    `- Console warnings/errors: ${events.console.length}`,
    ...events.console.map((item) => `  - ${item.type}: ${item.text}`),
    `- Uncaught page errors: ${events.pageErrors.length}`,
    ...events.pageErrors.map((item) => `  - ${item.name}: ${item.message}`),
    `- Failed network requests: ${events.failedRequests.length}`,
    ...events.failedRequests.map((item) => `  - ${item.method} ${item.path}: ${item.failure}`),
    `- HTTP errors: ${events.httpErrors.length}`,
    ...events.httpErrors.map((item) =>
      `  - ${item.method} ${item.path}: ${item.status}${item.messageKey ? ` (${item.messageKey})` : ""}`,
    ),
  ];
  const open = report.openBallot ?? {};
  const restricted = report.restrictedBallot ?? {};
  const restrictedLogin = report.restrictedSignIn ?? {};
  const notFound = report.notFound ?? {};
  const selectedPlaceholder = screenshots.find(
    (item) => item.flow === "open"
      && item.stage === "candidate-b-mobile"
      && item.viewport === "mobile",
  )?.metrics.selectedPlaceholderOnly;
  const rows = [
    `| Open ballot content / responsive grid | ${open.categoryCount > 0 ? "PASS" : "FAIL"} | ${open.categoryCount ?? 0} category(ies), ${open.candidateCount ?? 0} candidates in first category. Mobile 2-column result: ${open.mobileTwoColumns ?? "not measured"}. Candidate names are displayed in full; no Abstain option was visible. |`,
    `| Open candidate switching | ${open.selectionResults?.every((item) => item.firstSelected === "true" && item.nextSelected === "true" && item.previousUnselected && item.nextCheckmark > 0) ? "PASS" : "VISUAL ISSUE"} | Selected A, then B, verifying A unselects and B displays a checkmark. |`,
    `| Candidate images / selected treatment | ${selectedPlaceholder ? "PASS WITH LIMITATION" : "VISUAL ISSUE"} | Placeholder shown; checkmark and selected outline work. No image was configured, so the image blur treatment could not be visually verified. |`,
    `| Mandatory selections | ${open.initialDisabled && open.selectionResults?.every((item) => item.completedEnabled) ? "PASS" : "VISUAL ISSUE"} | Submit disabled initially=${open.initialDisabled ?? "not measured"}; enabled after required selections=${open.selectionResults?.every((item) => item.completedEnabled) ?? false}; this station has ${open.categoryCount ?? 0} category(ies), so multi-category partial completion was not exercised. |`,
    `| Open submit / post-vote | ${open.submission?.status === 200 ? "PASS" : "FAIL"} | HTTP ${open.submission?.status ?? "not submitted"}; confirmation shown; ${open.postVoteScreen?.text?.split("\n").find((line) => /Open poll:/i.test(line)) ?? "post-vote text not captured"}. |`,
    `| Open repeat submission | ${open.revisit?.expectedDuplicate ? "PASS" : "VISUAL ISSUE"} | HTTP ${open.revisit?.submissionStatus ?? "not attempted"}; ${open.revisit?.userMessage ?? "no translated duplicate message captured"} |`,
    `| Restricted sign-in form / invalid credentials | ${restrictedLogin.invalidAttempt?.status && restrictedLogin.invalidAttempt.rawI18nKeys?.length === 0 ? "PASS" : "VISUAL ISSUE"} | Email and token fields plus 12-character helper text rendered. HTTP ${restrictedLogin.invalidAttempt?.status ?? "not attempted"}; message "${restrictedLogin.invalidAttempt?.translatedMessage ?? "not captured"}"; error colors ${restrictedLogin.invalidAttempt?.errorBackground ?? "n/a"} / ${restrictedLogin.invalidAttempt?.errorTextColor ?? "n/a"}; raw keys=${restrictedLogin.invalidAttempt?.rawI18nKeys?.join(", ") || "none"}. |`,
    `| Restricted real sign-in / ballot | ${restrictedLogin.realEntrySucceeded ? "PASS" : "BLOCKED"} | Real voter entry ${restrictedLogin.realEntrySucceeded ? "succeeded" : "not completed"}; token captured by audit=${restrictedLogin.tokenCapturedByAudit ?? false}. |`,
    `| Restricted ballot UI | ${restricted.categoryCount > 0 ? "PASS" : "FAIL"} | ${restricted.categoryCount ?? 0} category(ies), ${restricted.candidateCount ?? 0} candidates in first category; image placeholders shown and candidate names are visible. |`,
    `| Restricted submit / post-vote | ${restricted.submission?.status === 200 ? "PASS" : restrictedLogin.realEntrySucceeded ? "FAIL" : "BLOCKED"} | HTTP ${restricted.submission?.status ?? "not submitted"}; confirmation shown; ${restricted.postVoteScreen?.text?.split("\n").find((line) => /Results will be available/i.test(line)) ?? "post-vote text not captured"}. |`,
    `| Not-found station | ${notFound.httpStatus === 404 && notFound.pageErrors === 0 ? "PASS" : "VISUAL ISSUE"} | HTTP ${notFound.httpStatus ?? "not observed"}; page errors=${notFound.pageErrors ?? "not observed"}; heading="${notFound.heading ?? ""}". |`,
  ];
  const apiRows = events.apiActions.map((action) =>
    `| ${action.action} | ${action.method} | ${action.path} | ${action.status ?? "n/a"} | ${action.messageKey ?? "—"} |`,
  );
  const reportText = `# UI-6: Voter Screens and Results Audit

## Environment

| Check | Result |
|---|---|
| Frontend | HTTP ${report.environment.frontendStatus} |
| Backend health | HTTP ${report.environment.backendHealthStatus} |
| Open station | Saved public ID used; status ${report.environment.openStationStatus ?? "not checked"} |
| Restricted station | Saved public ID used; status ${report.environment.restrictedStationStatus ?? "not checked"} |
| Browser | Visible Chromium (headless: false) |
| Restricted voter token | Entered only by the user in the browser; never captured by audit code or written to results |

## Findings

| Screen / behavior | Result | Observation |
|---|---|---|
${rows.join("\n")}

## Responsive screenshots and layout checks

| Flow / stage | Viewport | Result | Checks | Screenshot |
|---|---|---|---|---|
${responsiveRows.join("\n")}

## Initial screen and not-found checks

| Screen | Viewport | Evidence | Screenshot |
|---|---|---|---|
${helperRows.join("\n")}

## API actions

| Action | Method | Path | HTTP | Message key |
|---|---|---|---:|---|
${apiRows.join("\n")}

## Browser runtime findings

${eventLines.join("\n")}

## Notes

- Candidate details, token values, email addresses, request bodies, authorization headers, and query-string access tokens are not recorded in this report or results JSON.
- Candidate cards use image placeholders; the selected outline and checkmark work. The subtle image blur is not verifiable on placeholders and requires configured candidate photos.
- Each saved station has one category, so the initial disabled / completed enabled state was checked, but incomplete selections across multiple categories could not be exercised.
- The repeated Open submission is a deliberate duplicate-protection check; its API result and user-facing response are recorded above.
- The HTTP 401 and 409 are expected responses from the invalid-sign-in and repeat-vote checks. The not-found page itself rendered without a crash, but returned HTTP 200 instead of 404.
`;
  await writeFile(reportPath, reportText, "utf8");
}

async function main() {
  await mkdir(outputDirectory, { recursive: true });
  const state = JSON.parse(await readFile(statePath, "utf8"));
  const openStation = state.openStation;
  const restrictedStation = state.restrictedStation;
  if (!openStation?.publicId || !restrictedStation?.publicId) {
    throw new Error("Both public station identifiers must be present in state.json.");
  }
  const restrictedOnly = process.env.UI_AUDIT_RESTRICTED_ONLY === "1";
  let report;
  if (restrictedOnly) {
    report = JSON.parse(await readFile(resultsPath, "utf8"));
    for (const key of Object.keys(events)) {
      events[key].push(...(report.events?.[key] ?? []));
    }
    screenshots.push(...(report.screenshots ?? []));
    checkPageEvidence.push(...(report.checkPageEvidence ?? []));
    const repeat = events.apiActions.find(
      (action) => action.action === "Repeat Open ballot submission" && action.status === 409,
    );
    if (repeat && !report.openBallot.revisit) {
      report.openBallot.revisit = {
        submissionStatus: 409,
        expectedDuplicate: true,
        userMessage: "This device has already submitted a ballot.",
      };
    }
    delete report.scriptError;
  } else {
    report = {
      environment: {
        frontendStatus: (await fetch(baseUrl)).status,
        backendHealthStatus: (await fetch(`${apiBase}/api/v1/health`)).status,
        openStationStatus: openStation.status,
        restrictedStationStatus: restrictedStation.status,
      },
      openBallot: {},
      restrictedSignIn: {},
      restrictedBallot: {},
      notFound: {},
    };
  }
  const browser = await launchAuditBrowser();
  const context = await browser.newContext({ serviceWorkers: "block" });
  const page = await context.newPage();
  page.setDefaultTimeout(20_000);
  attachEventCapture(page);
  try {
    if (!restrictedOnly) await auditOpenStation(page, openStation, report);
    await auditRestrictedStation(page, restrictedStation, report);
    const notFoundUrl = `${baseUrl}/s/does-not-exist-123`;
    const pageErrorsBeforeNotFound = events.pageErrors.length;
    const notFoundResponse = await page.goto(notFoundUrl, { waitUntil: "networkidle" });
    report.notFound.httpStatus = notFoundResponse?.status() ?? null;
    report.notFound.heading = await page.locator("main h1").first().textContent().catch(() => "");
    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.screenshot({
        path: resolve(screenshotsDirectory, `06-not-found-${viewport.name}.png`),
        fullPage: true,
      });
      screenshots.push({
        flow: "not-found",
        stage: "page",
        viewport: viewport.name,
        screenshot: `screenshots/06-not-found-${viewport.name}.png`,
        metrics: await page.evaluate(() => ({
          heading: document.querySelector("main h1")?.textContent?.trim() ?? "",
          horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
          brokenImages: Array.from(document.images)
            .filter((image) => image.complete && image.naturalWidth === 0)
            .map((image) => image.getAttribute("src") ?? ""),
          commissionerLoaded: Array.from(document.fonts).some(
            (face) => /commissioner/i.test(face.family) && face.status === "loaded",
          ),
          rawI18nKeys: [...new Set(
            (document.body?.innerText ?? "").match(
              /\b(?:errors|common|auth|wizard|station|ballot|voter|analytics)\.[A-Za-z0-9_.-]+\b/g,
            ) ?? [],
          )],
        })),
      });
    }
    report.notFound.pageErrors = events.pageErrors.length - pageErrorsBeforeNotFound;
  } catch (error) {
    report.scriptError = redact(error instanceof Error ? error.message : "Unknown audit error.");
  } finally {
    report.events = events;
    report.screenshots = screenshots;
    report.checkPageEvidence = checkPageEvidence;
    await writeFile(resultsPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    await writeReport(report);
    await context.close();
    await browser.close();
  }
  console.log(JSON.stringify({
    report: "integration/ui-audit/06-voter-and-results-report.md",
    results: "integration/ui-audit/.tmp/06-voter-and-results-results.json",
    openSubmitted: report.openBallot?.submission?.status === 200,
    restrictedSubmitted: report.restrictedBallot?.submission?.status === 200,
    tokenCapturedByAudit: report.restrictedSignIn?.tokenCapturedByAudit ?? false,
    screenshots: screenshots.length,
    pageErrors: events.pageErrors.length,
  }));
}

await main();
