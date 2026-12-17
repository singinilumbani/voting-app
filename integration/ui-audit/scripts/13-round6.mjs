import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const temporaryDirectory = resolve(auditDirectory, ".tmp");
const fixturePath = resolve(auditDirectory, "fixtures", "round6-test.png");
const resultsPath = resolve(temporaryDirectory, "13-round6-results.json");
const baseUrl = "http://localhost:3000";
const credentialsPath = resolve(temporaryDirectory, "12-p14r5-private.json");
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

function crc32(buffer) {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuffer = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crcInput = Buffer.concat([typeBuffer, data]);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(crcInput));
  return Buffer.concat([length, typeBuffer, data, checksum]);
}

function createFixture() {
  const width = 400;
  const height = 400;
  const image = Buffer.alloc(height * (width * 4 + 1));
  for (let y = 0; y < height; y += 1) {
    const rowOffset = y * (width * 4 + 1);
    image[rowOffset] = 0;
    for (let x = 0; x < width; x += 1) {
      const offset = rowOffset + 1 + x * 4;
      const right = x >= width / 2;
      const bottom = y >= height / 2;
      image[offset] = right ? (bottom ? 245 : 34) : (bottom ? 19 : 23);
      image[offset + 1] = right ? (bottom ? 158 : 197) : (bottom ? 94 : 80);
      image[offset + 2] = right ? (bottom ? 11 : 94) : (bottom ? 130 : 166);
      image[offset + 3] = 255;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  header[10] = 0;
  header[11] = 0;
  header[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(image)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

function sanitizedMessage(value) {
  return String(value ?? "unknown")
    .replace(/((?:api[_-]?key|signature|token|password|secret)\s*[=:]\s*)[^\s&,;]+/giu, "$1[REDACTED]")
    .replace(/[A-Za-z0-9_-]{40,}/gu, "[REDACTED]");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function collectRawI18nKeys(page, result) {
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const keys = bodyText.match(
    /\b(?:errors|common|auth|wizard|station|ballot|roster|dispatch)\.[A-Za-z0-9_.-]+\b/gu,
  ) ?? [];
  result.regression.rawI18nKeys = [...new Set([...result.regression.rawI18nKeys, ...keys])];
}

async function waitForUploader(page) {
  await page.waitForFunction(
    () => document.querySelector(".station-image-uploader [role='status']") === null,
    undefined,
    { timeout: 45_000 },
  );
}

async function waitForUploadOutcome(page, result, baselines) {
  const deadline = Date.now() + 45_000;
  while (Date.now() < deadline) {
    const signObserved = result.cloudinarySignResponses.length > baselines.sign;
    const cloudinaryObserved = result.cloudinaryResponses.length > baselines.cloudinary;
    const cloudinaryFailureCount = result.requestFailures.filter(
      (item) => item.host === "api.cloudinary.com",
    ).length;
    const failureObserved = cloudinaryFailureCount > baselines.requestFailures
      || result.cloudinaryFailureLogs.length > baselines.failureLogs;
    if (signObserved && (cloudinaryObserved || failureObserved)) break;
    await page.waitForTimeout(100);
  }
  const signObserved = result.cloudinarySignResponses.length > baselines.sign;
  const cloudinaryObserved = result.cloudinaryResponses.length > baselines.cloudinary;
  const cloudinaryFailureCount = result.requestFailures.filter(
    (item) => item.host === "api.cloudinary.com",
  ).length;
  const failureObserved = cloudinaryFailureCount > baselines.requestFailures
    || result.cloudinaryFailureLogs.length > baselines.failureLogs;
  assert(signObserved && (cloudinaryObserved || failureObserved), "Upload outcome was not observed within 45 seconds.");
  await waitForUploader(page);
}

async function main() {
  await mkdir(screenshotsDirectory, { recursive: true });
  await mkdir(temporaryDirectory, { recursive: true });
  await writeFile(fixturePath, createFixture());

  const credentials = JSON.parse(await readFile(credentialsPath, "utf8"));
  const result = {
    browser: "Chromium (headless: false)",
    health: { directStatus: null, proxyStatus: null },
    authRoutes: [],
    station: {
      creationStatus: null,
      logoUpload: { attempted: false },
      candidateUpload: { attempted: false },
      launchStatus: null,
    },
    ballot: [],
    regression: {
      notFoundStatus: null,
      faviconStatus: null,
      favicon404s: 0,
      duplicateMswWarnings: 0,
      rawI18nKeys: [],
      paramsWarnings: [],
    },
    rateLimit429Count: 0,
    cloudinarySignResponses: [],
    cloudinaryResponses: [],
    requestFailures: [],
    cloudinaryFailureLogs: [],
    errors: [],
  };
  let browser;
  let context;
  let page;
  let stationId = null;
  let publicId = null;

  try {
    const [directHealth, proxyHealth] = await Promise.all([
      fetch("http://127.0.0.1:8787/api/v1/health"),
      fetch(`${baseUrl}/api/v1/health`),
    ]);
    result.health = {
      directStatus: directHealth.status,
      proxyStatus: proxyHealth.status,
    };
    assert(directHealth.status === 200 && proxyHealth.status === 200, "Health checks did not both return HTTP 200.");

    browser = await launchAuditBrowser({ headless: false });
    context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: viewports[0].width, height: viewports[0].height },
    });
    page = await context.newPage();
    page.on("response", async (response) => {
      const url = new URL(response.url());
      if (response.status() === 429) result.rateLimit429Count += 1;
      if (url.pathname === "/favicon.ico" && response.status() === 404) {
        result.regression.favicon404s += 1;
      }
      if (/\/uploads\/sign$/.test(url.pathname)) {
        let body = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }
        result.cloudinarySignResponses.push({
          httpStatus: response.status(),
          overwriteType: body?.overwrite === null ? "null" : typeof body?.overwrite,
          topLevelKeys: body && typeof body === "object" ? Object.keys(body).sort() : [],
        });
      }
      if (url.hostname === "api.cloudinary.com") {
        let message = null;
        try {
          const body = await response.json();
          if (typeof body?.error?.message === "string") {
            message = sanitizedMessage(body.error.message);
          }
        } catch {
          message = null;
        }
        result.cloudinaryResponses.push({
          httpStatus: response.status(),
          message,
        });
      }
    });
    page.on("requestfailed", (request) => {
      const url = new URL(request.url());
      result.requestFailures.push({
        host: url.host,
        path: url.pathname,
        errorText: sanitizedMessage(request.failure()?.errorText ?? "unknown"),
      });
    });
    page.on("console", async (message) => {
      const text = message.text();
      if (message.type() === "warning" && /(?:searchParams|params).*(?:Suspense|suspend)|(?:Suspense|suspend).*(?:searchParams|params)/iu.test(text)) {
        result.regression.paramsWarnings.push(sanitizedMessage(text));
      }
      if (/duplicate.*MSW|MSW.*duplicate/iu.test(text)) {
        result.regression.duplicateMswWarnings += 1;
      }
      if (text.includes("[cloudinary-upload-failed]")) {
        const values = await Promise.all(
          message.args().map((argument) => argument.jsonValue().catch(() => null)),
        );
        const detail = values.find((value) => value && typeof value === "object");
        result.cloudinaryFailureLogs.push({
          stage: typeof detail?.stage === "string" ? detail.stage : null,
          httpStatus: typeof detail?.httpStatus === "number" ? detail.httpStatus : null,
          message: typeof detail?.message === "string" ? sanitizedMessage(detail.message) : null,
        });
      }
    });

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      for (const route of ["/verify-email-verified", "/reset-success"]) {
        await page.goto(`${baseUrl}${route}`, { waitUntil: "networkidle" });
        const link = page.getByRole("link", { name: "Back to sign in", exact: true });
        await link.waitFor({ state: "visible" });
        await link.click();
        await page.waitForURL("**/?auth=signin");
        const dialog = page.getByRole("dialog");
        const username = dialog.getByRole("textbox", { name: "Username" });
        const password = dialog.getByRole("textbox", { name: "Password", exact: true });
        const signInButton = dialog.getByRole("button", { name: "Sign In", exact: true });
        const check = {
          route,
          viewport: viewport.name,
          url: new URL(page.url()).pathname + new URL(page.url()).search,
          dialogVisible: await dialog.isVisible(),
          usernameVisible: await username.isVisible(),
          passwordVisible: await password.isVisible(),
          signInMode: await signInButton.isVisible(),
        };
        check.passed = check.url === "/?auth=signin"
          && check.dialogVisible
          && check.usernameVisible
          && check.passwordVisible
          && check.signInMode;
        result.authRoutes.push(check);
        assert(check.passed, `Back to Sign In did not open the Sign In dialog from ${route} on ${viewport.name}.`);
        await collectRawI18nKeys(page, result);
        if (route === "/verify-email-verified") {
          await page.screenshot({
            path: resolve(screenshotsDirectory, `13-back-to-signin-${viewport.name}.png`),
            fullPage: true,
          });
        }
      }
    }

    await page.setViewportSize({ width: viewports[0].width, height: viewports[0].height });
    await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
    const authDialog = page.getByRole("dialog");
    await authDialog.getByRole("textbox", { name: "Username" }).fill(credentials.username);
    await authDialog.getByRole("textbox", { name: "Password", exact: true }).fill(credentials.password);
    const loginResponsePromise = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/host/auth/login",
      { timeout: 15_000 },
    );
    await authDialog.getByRole("button", { name: "Sign In", exact: true }).click();
    const loginResponse = await loginResponsePromise;
    assert(loginResponse.status() === 200, `Saved verified-host sign-in returned HTTP ${loginResponse.status()}.`);
    await page.waitForURL("**/host", { timeout: 15_000 });

    await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
    await page.locator(".station-wizard").waitFor({ state: "visible" });
    const resumeDialog = page.getByRole("dialog", { name: "Resume or discard draft" });
    if (await resumeDialog.count()) {
      await resumeDialog.getByRole("button", { name: "Resume draft" }).click();
      await page.locator(".station-wizard").waitFor({ state: "visible" });
      assert(
        await page.getByRole("heading", { name: "Categories", exact: true }).count() === 1,
        "An existing wizard draft was present but not at the expected Categories step.",
      );
    } else {
      await page.getByRole("textbox", { name: "Group name" }).fill(`Round6 Cloudinary ${Date.now()}`);
      await page.getByRole("textbox", { name: "Description" }).fill("Round 6 Cloudinary and ballot verification");
      await page.getByRole("radio", { name: /Open/ }).check();
      const createResponsePromise = page.waitForResponse(
        (response) => response.request().method() === "POST"
          && new URL(response.url()).pathname === "/api/v1/host/stations",
        { timeout: 20_000 },
      );
      await page.getByRole("button", { name: "Next", exact: true }).click();
      const createResponse = await createResponsePromise;
      result.station.creationStatus = createResponse.status();
      assert(createResponse.status() === 201, `Open station creation returned HTTP ${createResponse.status()}.`);
      const createBody = await createResponse.json();
      stationId = createBody?.station?.id ?? createBody?.station?.stationId ?? null;
      assert(typeof stationId === "string", "The created station ID was missing.");
      await page.getByRole("heading", { name: "Categories", exact: true }).waitFor();
    }

    const logoInput = page.getByLabel("Choose group logo");
    result.station.logoUpload.attempted = await logoInput.count() === 1;
    assert(result.station.logoUpload.attempted, "The group-logo file input was not found.");
    const logoBaselines = {
      sign: result.cloudinarySignResponses.length,
      cloudinary: result.cloudinaryResponses.length,
      requestFailures: result.requestFailures.filter((item) => item.host === "api.cloudinary.com").length,
      failureLogs: result.cloudinaryFailureLogs.length,
    };
    await logoInput.setInputFiles(fixturePath);
    await waitForUploadOutcome(page, result, logoBaselines);
    await page.waitForTimeout(50);
    result.station.logoUpload.previewVisible =
      await page.locator(".station-image-preview").count() > 0;
    const logoFailureDialog = page.getByRole("dialog", { name: "Image upload failed" });
    result.station.logoUpload.failureDialog =
      await logoFailureDialog.isVisible().catch(() => false);
    if (result.station.logoUpload.failureDialog) {
      await page.screenshot({
        path: resolve(screenshotsDirectory, "13-cloudinary-error-desktop.png"),
        fullPage: true,
      });
      await logoFailureDialog.getByRole("button", { name: "Close", exact: true }).click();
    }

    await page.getByRole("textbox", { name: "Category name" }).fill("Community Choice");
    const categoryResponsePromise = page.waitForResponse(
      (response) => response.request().method() === "POST"
        && new URL(response.url()).pathname.includes("/categories"),
      { timeout: 15_000 },
    );
    await page.getByRole("button", { name: "Add category", exact: true }).click();
    const categoryResponse = await categoryResponsePromise;
    assert(categoryResponse.status() === 201, `Category creation returned HTTP ${categoryResponse.status()}.`);
    await page.getByRole("heading", { name: "Community Choice", exact: true }).waitFor();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await page.getByRole("heading", { name: "Candidates", exact: true }).waitFor();

    await page.getByRole("button", { name: "Add candidate to Community Choice" }).click();
    let candidateDialog = page.getByRole("dialog", { name: "Add candidate" });
    await candidateDialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate A");
    const candidateInput = candidateDialog.getByLabel("Choose candidate image");
    result.station.candidateUpload.attempted = await candidateInput.count() === 1;
    assert(result.station.candidateUpload.attempted, "The candidate-image file input was not found.");
    const candidateBaselines = {
      sign: result.cloudinarySignResponses.length,
      cloudinary: result.cloudinaryResponses.length,
      requestFailures: result.requestFailures.filter((item) => item.host === "api.cloudinary.com").length,
      failureLogs: result.cloudinaryFailureLogs.length,
    };
    await candidateInput.setInputFiles(fixturePath);
    await waitForUploadOutcome(page, result, candidateBaselines);
    await page.waitForTimeout(50);
    result.station.candidateUpload.previewVisible =
      await candidateDialog.locator(".station-image-preview").count() > 0;
    const candidateFailureDialog = page.getByRole("dialog", { name: "Image upload failed" });
    result.station.candidateUpload.failureDialog =
      await candidateFailureDialog.isVisible().catch(() => false);
    if (result.station.candidateUpload.failureDialog) {
      await page.screenshot({
        path: resolve(screenshotsDirectory, "13-cloudinary-error-desktop.png"),
        fullPage: true,
      });
      await candidateFailureDialog.getByRole("button", { name: "Close", exact: true }).click();
    }
    await candidateDialog.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("heading", { name: "Candidate A", exact: true }).waitFor();

    await page.getByRole("button", { name: "Add candidate to Community Choice" }).click();
    candidateDialog = page.getByRole("dialog", { name: "Add candidate" });
    await candidateDialog.getByRole("textbox", { name: "Candidate name" }).fill("Candidate B");
    await candidateDialog.getByRole("button", { name: "Save", exact: true }).click();
    await page.getByRole("heading", { name: "Candidate B", exact: true }).waitFor();
    await collectRawI18nKeys(page, result);

    const signResponses = result.cloudinarySignResponses;
    const logoSign = signResponses[0] ?? null;
    const candidateSign = signResponses[1] ?? null;
    result.station.logoUpload.sign = logoSign;
    result.station.candidateUpload.sign = candidateSign;
    result.station.logoUpload.cloudinary = result.cloudinaryResponses[0] ?? null;
    result.station.candidateUpload.cloudinary = result.cloudinaryResponses[1] ?? null;
    result.station.logoUpload.failureLog = result.cloudinaryFailureLogs[0] ?? null;
    result.station.candidateUpload.failureLog = result.cloudinaryFailureLogs[1] ?? null;

    const bothUploadsSucceeded = result.station.logoUpload.cloudinary?.httpStatus === 200
      && result.station.candidateUpload.cloudinary?.httpStatus === 200;
    if (bothUploadsSucceeded) {
      await page.screenshot({
        path: resolve(screenshotsDirectory, "13-cloudinary-upload-success-desktop.png"),
        fullPage: true,
      });
      await page.getByRole("button", { name: "Next", exact: true }).click();
      await page.getByRole("heading", { name: "Voting Window", exact: true }).waitFor();
      const reviewButton = page.getByRole("button", { name: "Review and launch", exact: true });
      if (await reviewButton.count() === 0) {
        await page.getByRole("button", { name: "Review and launch" }).click();
      } else {
        await reviewButton.click();
      }
      const launchDialog = page.getByRole("dialog", { name: "Launch polling station?" });
      await launchDialog.waitFor({ state: "visible" });
      const launchResponsePromise = page.waitForResponse(
        (response) => response.request().method() === "POST"
          && new URL(response.url()).pathname.endsWith("/launch"),
        { timeout: 20_000 },
      );
      await launchDialog.getByRole("button", { name: "Launch Polling Station" }).click();
      const launchResponse = await launchResponsePromise;
      result.station.launchStatus = launchResponse.status();
      assert(launchResponse.status() === 200, `Station launch returned HTTP ${launchResponse.status()}.`);
      const launchBody = await launchResponse.json();
      publicId = launchBody?.publicId ?? launchBody?.station?.publicId ?? null;
      assert(typeof publicId === "string", "The launched station public ID was missing.");

      for (const viewport of viewports) {
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.goto(`${baseUrl}/s/${encodeURIComponent(publicId)}/ballot`, { waitUntil: "networkidle" });
        const candidateA = page.locator(".voter-candidate").filter({ hasText: "Candidate A" }).first();
        const candidateB = page.locator(".voter-candidate").filter({ hasText: "Candidate B" }).first();
        await candidateA.waitFor({ state: "visible", timeout: 20_000 });
        await candidateB.waitFor({ state: "visible", timeout: 20_000 });
        await candidateA.locator("img").waitFor({ state: "attached" });
        await page.waitForFunction(() => {
          const button = Array.from(document.querySelectorAll(".voter-candidate"))
            .find((item) => item.textContent?.includes("Candidate A"));
          const image = button?.querySelector("img");
          return Boolean(image?.complete);
        }, undefined, { timeout: 30_000 });
        const imageBeforeSelection = await candidateA.locator("img").evaluate((image) => ({
          complete: image.complete,
          naturalWidth: image.naturalWidth,
        }));
        await candidateA.click();
        await page.waitForFunction(() => {
          const button = Array.from(document.querySelectorAll(".voter-candidate"))
            .find((item) => item.textContent?.includes("Candidate A"));
          return button?.getAttribute("aria-pressed") === "true"
            && Boolean(button.querySelector(".voter-candidate__check"));
        });
        const selectedStyle = await candidateA.locator("img").evaluate((image) => ({
          filter: getComputedStyle(image).filter,
          backdropFilter: getComputedStyle(image).backdropFilter,
        }));
        const ballotResult = {
          viewport: viewport.name,
          imageComplete: imageBeforeSelection.complete,
          naturalWidth: imageBeforeSelection.naturalWidth,
          brokenImages: await page.locator("img").evaluateAll((images) =>
            images.filter((image) => image.complete && image.naturalWidth === 0).length,
          ),
          checkmarkVisible: await candidateA.locator(".voter-candidate__check").count() > 0,
          selectedStyle,
        };
        const blurRadius = [...selectedStyle.filter, selectedStyle.backdropFilter]
          .join(" ")
          .match(/blur\(([\d.]+)px\)/iu)?.[1];
        ballotResult.blurApplied = Number(blurRadius) > 0;
        await page.screenshot({
          path: resolve(screenshotsDirectory, `13-ballot-photo-blur-${viewport.name}.png`),
          fullPage: true,
        });
        await collectRawI18nKeys(page, result);
        await candidateB.click();
        await page.waitForFunction(() => {
          const cards = Array.from(document.querySelectorAll(".voter-candidate"));
          const a = cards.find((item) => item.textContent?.includes("Candidate A"));
          const b = cards.find((item) => item.textContent?.includes("Candidate B"));
          return a?.getAttribute("aria-pressed") === "false"
            && b?.getAttribute("aria-pressed") === "true";
        });
        ballotResult.candidateAUnselectedAfterB = await candidateA.getAttribute("aria-pressed") === "false";
        ballotResult.passed = ballotResult.imageComplete
          && ballotResult.naturalWidth > 0
          && ballotResult.brokenImages === 0
          && ballotResult.checkmarkVisible
          && ballotResult.blurApplied
          && ballotResult.candidateAUnselectedAfterB;
        result.ballot.push(ballotResult);
      }
    } else {
      await page.screenshot({
        path: resolve(screenshotsDirectory, "13-cloudinary-error-desktop.png"),
        fullPage: true,
      });
    }

    const favicon = await page.request.get(`${baseUrl}/favicon.ico`);
    result.regression.faviconStatus = favicon.status();
    if (favicon.status() === 404) result.regression.favicon404s += 1;
    const notFoundResponse = await page.goto(
      `${baseUrl}/s/does-not-exist-123`,
      { waitUntil: "networkidle" },
    );
    result.regression.notFoundStatus = notFoundResponse?.status() ?? null;
    await collectRawI18nKeys(page, result);
  } catch (error) {
    result.errors.push(sanitizedMessage(error instanceof Error ? error.message : "Unknown test failure."));
  } finally {
    if (page) {
      await context?.close().catch(() => undefined);
    }
    await browser?.close().catch(() => undefined);
    await writeFile(resultsPath, `${JSON.stringify({
      ...result,
      stationIdPresent: typeof stationId === "string",
      publicIdPresent: typeof publicId === "string",
    }, null, 2)}\n`, "utf8");
  }

  console.log(JSON.stringify({
    health: result.health,
    authRoutes: result.authRoutes,
    station: result.station,
    ballot: result.ballot,
    regression: result.regression,
    rateLimit429Count: result.rateLimit429Count,
    cloudinarySignResponses: result.cloudinarySignResponses,
    cloudinaryResponses: result.cloudinaryResponses,
    requestFailures: result.requestFailures,
    cloudinaryFailureLogs: result.cloudinaryFailureLogs,
    errors: result.errors,
  }));
  if (result.errors.length > 0) process.exitCode = 1;
}

await main();
