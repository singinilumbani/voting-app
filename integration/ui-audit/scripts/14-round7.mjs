import { existsSync, closeSync, openSync, writeFileSync } from "node:fs";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import net from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { deflateSync } from "node:zlib";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const repoRoot = resolve(auditDirectory, "..", "..");
const backendDirectory = resolve(repoRoot, "backend");
const frontendDirectory = resolve(repoRoot, "frontend");
const backendEnvPath = resolve(backendDirectory, ".env.local");
const frontendEnvPath = resolve(frontendDirectory, ".env.local");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const temporaryDirectory = resolve(auditDirectory, ".tmp");
const fixturePath = resolve(auditDirectory, "fixtures", "round6-test.png");
const resultsPath = resolve(temporaryDirectory, "14-round7-results.json");
const credentialsPath = resolve(temporaryDirectory, "14-round7-private.json");
const baseUrl = "http://localhost:3000";
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const nodeBinDirectory = resolve(process.env.HOME ?? "/home/Leo", ".nvm/versions/node/v26.8.2/bin");
const chromePath = existsSync("/opt/google/chrome/chrome")
  ? "/opt/google/chrome/chrome"
  : "/usr/bin/google-chrome";
const requireFromBackend = createRequire(resolve(backendDirectory, "package.json"));

function delay(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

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

function parseEnvText(text) {
  const values = new Map();
  for (const line of text.split(/\r?\n/u)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const equals = trimmed.indexOf("=");
    if (equals < 0) continue;
    let value = trimmed.slice(equals + 1).trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    values.set(trimmed.slice(0, equals).trim(), value);
  }
  return values;
}

function withRateLimitMultiplier(originalBytes, multiplier) {
  const text = originalBytes.toString("utf8");
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/u);
  let found = false;
  const updated = lines.map((line) => {
    if (/^\s*RATE_LIMIT_IP_MULTIPLIER\s*=/u.test(line)) {
      found = true;
      return `RATE_LIMIT_IP_MULTIPLIER=${multiplier}`;
    }
    return line;
  });
  let next = updated.join(eol);
  if (!found) {
    if (next.length > 0 && !next.endsWith(eol)) next += eol;
    next += `RATE_LIMIT_IP_MULTIPLIER=${multiplier}`;
  }
  return Buffer.from(next, "utf8");
}

function isPortOpen(port) {
  return new Promise((resolvePromise) => {
    const socket = net.connect({ host: "127.0.0.1", port });
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolvePromise(value);
    };
    socket.once("connect", () => finish(true));
    socket.once("error", () => finish(false));
    socket.setTimeout(1000, () => finish(false));
  });
}

async function waitForPortClosed(port, timeoutMs = 10_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await isPortOpen(port))) return true;
    await delay(200);
  }
  return !(await isPortOpen(port));
}

async function waitForHealth(url, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  let lastStatus = null;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      lastStatus = response.status;
      if (response.status === 200) return lastStatus;
    } catch {
      lastStatus = null;
    }
    await delay(500);
  }
  throw new Error(`Server health check timed out (${lastStatus ?? "no response"}).`);
}

function encodePublicId(publicId) {
  return publicId
    .split("/")
    .filter((segment) => segment.length > 0)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function buildDeliveryUrl(cloudName, publicId, transform) {
  return `https://res.cloudinary.com/${encodeURIComponent(cloudName)}/image/upload/t_${transform}/${encodePublicId(publicId)}`;
}

function transformSegmentOf(url) {
  const segments = new URL(url).pathname.split("/").filter(Boolean);
  const uploadIndex = segments.indexOf("upload");
  if (uploadIndex < 0) return { segment: "missing-upload", safe: false };
  const raw = segments[uploadIndex + 1] ?? "";
  if (!raw) return { segment: "empty", safe: false };
  if (/^t_[a-z0-9_]+$/iu.test(raw)) return { segment: raw, safe: true };
  return { segment: "raw", safe: false };
}

async function collectRawI18nKeys(page, result) {
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const keys = bodyText.match(
    /\b(?:errors|common|auth|wizard|station|ballot|roster|dispatch)\.[A-Za-z0-9_.-]+\b/gu,
  ) ?? [];
  result.partA.rawI18nKeys = [...new Set([...result.partA.rawI18nKeys, ...keys])];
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
      (item) => item.target === "api.cloudinary.com",
    ).length;
    const failureObserved = cloudinaryFailureCount > baselines.requestFailures;
    if (signObserved && (cloudinaryObserved || failureObserved)) break;
    await page.waitForTimeout(100);
  }
  const signObserved = result.cloudinarySignResponses.length > baselines.sign;
  const cloudinaryObserved = result.cloudinaryResponses.length > baselines.cloudinary;
  const cloudinaryFailureCount = result.requestFailures.filter(
    (item) => item.target === "api.cloudinary.com",
  ).length;
  const failureObserved = cloudinaryFailureCount > baselines.requestFailures;
  assert(signObserved && (cloudinaryObserved || failureObserved), "Upload outcome was not observed within 45 seconds.");
  await waitForUploader(page);
}

async function sampleCard(cardLocator) {
  return cardLocator.evaluate((button) => {
    const layer = button.querySelector(".voter-candidate__image");
    const image = button.querySelector("img");
    const check = button.querySelector(".voter-candidate__check");
    const layerStyle = layer ? getComputedStyle(layer) : null;
    const checkRect = check?.getBoundingClientRect() ?? null;
    return {
      ariaPressed: button.getAttribute("aria-pressed"),
      selectedClass: button.classList.contains("voter-candidate--selected"),
      layerPresent: Boolean(layer),
      layerDataTestId: layer?.getAttribute("data-testid") ?? null,
      layerFilter: layerStyle?.filter ?? null,
      layerBackdropFilter: layerStyle?.backdropFilter ?? null,
      imageFilter: image ? getComputedStyle(image).filter : null,
      imageBackdropFilter: image ? getComputedStyle(image).backdropFilter : null,
      buttonFilter: getComputedStyle(button).filter,
      checkPresent: Boolean(check),
      checkVisible: Boolean(checkRect && checkRect.width > 0 && checkRect.height > 0),
      checkFilter: check ? getComputedStyle(check).filter : null,
      checkBackdropFilter: check ? getComputedStyle(check).backdropFilter : null,
    };
  });
}

function blurRadii(style) {
  const source = `${style.layerFilter ?? ""} ${style.layerBackdropFilter ?? ""}`;
  const radii = [];
  for (const match of source.matchAll(/blur\(([\d.]+)px\)/giu)) {
    radii.push(Number(match[1]));
  }
  return radii;
}

function maxBlurRadius(style) {
  const radii = blurRadii(style);
  return radii.length > 0 ? Math.max(...radii) : 0;
}

function probeImage(page, url) {
  return page.evaluate(
    (src) =>
      new Promise((resolvePromise) => {
        const image = new Image();
        let settled = false;
        const finish = (loaded) => {
          if (settled) return;
          settled = true;
          resolvePromise({
            loaded,
            complete: image.complete,
            naturalWidth: image.naturalWidth,
            naturalHeight: image.naturalHeight,
          });
        };
        image.onload = () => finish(true);
        image.onerror = () => finish(false);
        image.src = src;
        setTimeout(() => finish(false), 30_000);
      }),
    url,
  );
}

async function stopServerProcess(child) {
  if (!child || child.exitCode !== null || typeof child.pid !== "number") return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    try {
      child.kill("SIGTERM");
    } catch {
      // ignore
    }
  }
  const deadline = Date.now() + 5_000;
  while (Date.now() < deadline && child.exitCode === null) {
    await delay(100);
  }
  if (child.exitCode === null) {
    try {
      process.kill(-child.pid, "SIGKILL");
    } catch {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
    }
    await delay(300);
  }
}

async function queryStation(envValues, publicId) {
  const { Client } = requireFromBackend("pg");
  const connectionString = envValues.get("DATABASE_URL");
  assert(typeof connectionString === "string" && connectionString.length > 0, "DATABASE_URL is missing.");
  const client = new Client({ connectionString });
  await client.connect();
  try {
    const stationResult = await client.query(
      "select id, logo_public_id from polling_stations where public_id=$1",
      [publicId],
    );
    if (stationResult.rowCount !== 1) return null;
    const station = stationResult.rows[0];
    const candidatesResult = await client.query(
      "select c.name, c.cloudinary_public_id from candidates c join categories cat on cat.id=c.category_id where cat.polling_station_id=$1 order by c.name",
      [station.id],
    );
    return {
      id: station.id,
      logoPublicId: station.logo_public_id,
      candidates: candidatesResult.rows.map((row) => ({
        name: row.name,
        cloudinaryPublicId: row.cloudinary_public_id,
      })),
    };
  } finally {
    await client.end();
  }
}

async function main() {
  await mkdir(screenshotsDirectory, { recursive: true });
  await mkdir(temporaryDirectory, { recursive: true });
  await writeFile(fixturePath, createFixture());

  const result = {
    startedAt: new Date().toISOString(),
    browser: `Chromium visible (headless: false) via ${chromePath}`,
    health: { directStatus: null, proxyStatus: null },
    environment: {
      appEnv: null,
      originalRateLimitMultiplier: null,
      temporaryRateLimitMultiplier: 20,
      rateLimitRestored: false,
      portsClosedAfterStop: false,
    },
    partA: {
      favicon: { status: null, contentType: null, bytes: null, icoMagic: null },
      notFoundStatus: null,
      favicon404s: 0,
      duplicateMswWarnings: 0,
      paramsWarnings: [],
      rawI18nKeys: [],
      passed: false,
    },
    partB: {
      freshHostSignup: { status: null, verificationRequired: null, emailVerificationEnabled: null },
      station: {
        creationStatus: null,
        launchStatus: null,
        publicIdPresent: false,
        logoPublicIdPresent: false,
        candidateAPublicIdPresent: false,
        logoUpload: { sign: null, cloudinary: null },
        candidateUpload: { sign: null, cloudinary: null },
      },
      deliveryProbes: {
        groupLogo: null,
        candidateThumb: null,
        placeholder: null,
      },
      resCloudinaryResponses: [],
      ballot: [],
      passed: false,
      status: "FAIL",
    },
    cloudinarySignResponses: [],
    cloudinaryResponses: [],
    requestFailures: [],
    rateLimit429Count: 0,
    errors: [],
  };

  let originalEnvBytes = null;
  let envModified = false;
  let backendProcess = null;
  let frontendProcess = null;
  let browser = null;
  let context = null;
  let page = null;
  let currentUploadStage = null;
  let emailVerificationEnabled = null;
  let generatedCredentials = null;
  let createdStation = null;

  function restoreEnvSync() {
    if (originalEnvBytes && envModified) {
      writeFileSync(backendEnvPath, originalEnvBytes);
      envModified = false;
    }
  }

  for (const signal of ["SIGINT", "SIGTERM"]) {
    process.once(signal, () => {
      restoreEnvSync();
      for (const child of [backendProcess, frontendProcess]) {
        if (child && typeof child.pid === "number") {
          try {
            process.kill(-child.pid, "SIGKILL");
          } catch {
            // ignore
          }
        }
      }
      process.exit(130);
    });
  }

  try {
    originalEnvBytes = await readFile(backendEnvPath);
    const originalEnvValues = parseEnvText(originalEnvBytes.toString("utf8"));
    assert(originalEnvValues.get("APP_ENV") === "development", "APP_ENV must be development.");
    result.environment.appEnv = originalEnvValues.get("APP_ENV");
    const originalMultiplier = originalEnvValues.get("RATE_LIMIT_IP_MULTIPLIER");
    result.environment.originalRateLimitMultiplier = originalMultiplier === undefined ? "absent" : originalMultiplier;
    emailVerificationEnabled = originalEnvValues.get("ENABLE_EMAIL_VERIFICATION") === "true";
    result.partB.freshHostSignup.emailVerificationEnabled = emailVerificationEnabled;

    await writeFile(backendEnvPath, withRateLimitMultiplier(originalEnvBytes, 20));
    envModified = true;
    const modifiedValues = parseEnvText((await readFile(backendEnvPath)).toString("utf8"));
    assert(modifiedValues.get("RATE_LIMIT_IP_MULTIPLIER") === "20", "Temporary rate-limit multiplier was not applied.");

    const frontendEnvValues = parseEnvText(await readFile(frontendEnvPath, "utf8"));
    const cloudName = frontendEnvValues.get("NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME");
    assert(typeof cloudName === "string" && cloudName.length > 0, "Cloudinary cloud name is missing.");

    const childEnvironment = {
      ...process.env,
      PATH: `${nodeBinDirectory}:${process.env.PATH ?? ""}`,
      PASSWORD_HASH_MAX_ITERATIONS: process.env.PASSWORD_HASH_MAX_ITERATIONS ?? "100000",
    };

    const backendLog = openSync(resolve(temporaryDirectory, "14-backend.log"), "w");
    backendProcess = spawn("pnpm", ["--dir", backendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", backendLog, backendLog],
    });
    closeSync(backendLog);

    const frontendLog = openSync(resolve(temporaryDirectory, "14-frontend.log"), "w");
    frontendProcess = spawn("pnpm", ["--dir", frontendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", frontendLog, frontendLog],
    });
    closeSync(frontendLog);

    const directHealthStatus = await waitForHealth("http://127.0.0.1:8787/api/v1/health");
    const proxyHealthStatus = await waitForHealth(`${baseUrl}/api/v1/health`);
    result.health = {
      directStatus: directHealthStatus,
      proxyStatus: proxyHealthStatus,
    };
    assert(directHealthStatus === 200 && proxyHealthStatus === 200, "Health checks did not both return HTTP 200.");
    await waitForHealth(baseUrl, 120_000).catch(() => undefined);

    browser = await launchAuditBrowser({ executablePath: chromePath });
    context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: viewports[0].width, height: viewports[0].height },
    });
    page = await context.newPage();

    page.on("response", async (response) => {
      const url = new URL(response.url());
      if (response.status() === 429) result.rateLimit429Count += 1;
      if (url.pathname === "/favicon.ico" && response.status() === 404) {
        result.partA.favicon404s += 1;
      }
      if (/\/uploads\/sign$/u.test(url.pathname)) {
        let body = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }
        result.cloudinarySignResponses.push({
          stage: currentUploadStage,
          httpStatus: response.status(),
          overwriteType: body?.overwrite === null ? "null" : typeof body?.overwrite,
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
          stage: currentUploadStage,
          httpStatus: response.status(),
          errorMessage: message,
        });
      }
      if (url.hostname === "res.cloudinary.com") {
        const headers = response.headers();
        const transform = transformSegmentOf(response.url());
        const pathname = url.pathname;
        let requestKind = "other";
        if (pathname.includes("/branding/logo")) {
          requestKind = "group_logo";
        } else if (transform.segment === "t_ballot_card_placeholder") {
          requestKind = "placeholder";
        } else if (transform.segment === "t_ballot_card_thumb") {
          requestKind = "candidate_thumb";
        }
        result.partB.resCloudinaryResponses.push({
          requestKind,
          transformationSegment: transform.safe ? transform.segment : transform.segment,
          httpStatus: response.status(),
          xCldError: headers["x-cld-error"] ? sanitizedMessage(headers["x-cld-error"]) : null,
        });
      }
    });
    page.on("requestfailed", (request) => {
      const url = new URL(request.url());
      if (url.hostname === "res.cloudinary.com") {
        const transform = transformSegmentOf(request.url());
        result.requestFailures.push({
          target: "res.cloudinary.com",
          transformationSegment: transform.safe ? transform.segment : transform.segment,
          errorText: sanitizedMessage(request.failure()?.errorText ?? "unknown"),
        });
      } else if (url.hostname === "api.cloudinary.com") {
        result.requestFailures.push({
          target: "api.cloudinary.com",
          errorText: sanitizedMessage(request.failure()?.errorText ?? "unknown"),
        });
      } else if (/\/uploads\/sign$/u.test(url.pathname)) {
        result.requestFailures.push({
          target: "/uploads/sign",
          errorText: sanitizedMessage(request.failure()?.errorText ?? "unknown"),
        });
      }
    });
    page.on("console", (message) => {
      const text = message.text();
      if (message.type() === "warning" && /(?:searchParams|params).*(?:Suspense|suspend)|(?:Suspense|suspend).*(?:searchParams|params)/iu.test(text)) {
        result.partA.paramsWarnings.push(sanitizedMessage(text));
      }
      if (/duplicate.*MSW|MSW.*duplicate/iu.test(text)) {
        result.partA.duplicateMswWarnings += 1;
      }
    });

    // Part A: direct favicon, not-found route, and page-level warning/raw-key checks.
    const faviconResponse = await fetch(`${baseUrl}/favicon.ico`);
    const faviconBuffer = Buffer.from(await faviconResponse.arrayBuffer());
    const faviconContentType = faviconResponse.headers.get("content-type");
    result.partA.favicon = {
      status: faviconResponse.status,
      contentType: faviconContentType,
      bytes: faviconBuffer.length,
      icoMagic: faviconBuffer.length >= 4
        ? faviconBuffer.subarray(0, 4).toString("hex").replace(/(..)/gu, "$1 ").trim()
        : null,
    };

    const notFoundResponse = await page.goto(`${baseUrl}/s/does-not-exist-123`, { waitUntil: "networkidle" });
    result.partA.notFoundStatus = notFoundResponse?.status() ?? null;
    await collectRawI18nKeys(page, result);

    const faviconTypeOk = typeof faviconContentType === "string"
      && /^(?:image\/x-icon|image\/vnd\.microsoft\.icon)\b/iu.test(faviconContentType);
    result.partA.passed = faviconResponse.status === 200
      && faviconTypeOk
      && faviconBuffer.length > 0
      && result.partA.notFoundStatus === 404
      && result.partA.favicon404s === 0
      && result.partA.duplicateMswWarnings === 0
      && result.partA.paramsWarnings.length === 0
      && result.partA.rawI18nKeys.length === 0;

    // Part B: fresh host signup (email verification disabled -> no email triggered).
    const stamp = `${Date.now().toString(36)}${Math.floor(Math.random() * 1000).toString(36)}`;
    generatedCredentials = {
      username: `uir7audit${stamp}`.slice(0, 40),
      email: `msiyawanthu+ui-audit-r7-${stamp}@gmail.com`,
      password: `UiR7Audit!${stamp.slice(-8)}Zx9`,
    };
    await writeFile(credentialsPath, `${JSON.stringify(generatedCredentials, null, 2)}\n`, { encoding: "utf8", mode: 0o600 });
    await chmod(credentialsPath, 0o600).catch(() => undefined);

    await page.goto(baseUrl, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
    const authDialog = page.getByRole("dialog");
    await authDialog.waitFor({ state: "visible" });
    await authDialog.getByRole("button", { name: "Sign Up", exact: true }).click();
    await authDialog.getByRole("button", { name: /Temporary Account|Long-Term Account/ }).first().click();
    await authDialog.getByRole("button", { name: "I understand, continue" }).click();
    await authDialog.getByRole("textbox", { name: "Username" }).fill(generatedCredentials.username);
    await authDialog.getByRole("textbox", { name: "Email address" }).fill(generatedCredentials.email);
    await authDialog.getByRole("textbox", { name: "Password", exact: true }).fill(generatedCredentials.password);
    await authDialog.getByRole("textbox", { name: "Confirm password" }).fill(generatedCredentials.password);
    await authDialog.getByRole("checkbox").check();
    const signupResponsePromise = page.waitForResponse(
      (response) => new URL(response.url()).pathname === "/api/v1/host/auth/signup",
      { timeout: 20_000 },
    );
    await authDialog.getByRole("button", { name: "Create account" }).click();
    const signupResponse = await signupResponsePromise;
    result.partB.freshHostSignup.status = signupResponse.status();
    let signupBody = null;
    try {
      signupBody = await signupResponse.json();
    } catch {
      signupBody = null;
    }
    result.partB.freshHostSignup.verificationRequired = signupResponse.status() === 202 || Boolean(signupBody?.verificationRequired);
    assert(signupResponse.status() === 201 && result.partB.freshHostSignup.verificationRequired === false, "Fresh host signup did not return an authenticated 201 response.");
    await page.waitForURL((url) => new URL(url).pathname.startsWith("/host"), { timeout: 30_000 });
    await collectRawI18nKeys(page, result);

    await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
    await page.locator(".station-wizard").waitFor({ state: "visible" });
    const resumeDialog = page.getByRole("dialog", { name: "Resume or discard draft" });
    if (await resumeDialog.count()) {
      await resumeDialog.getByRole("button", { name: "Discard draft" }).click().catch(() => undefined);
      await page.goto(`${baseUrl}/host/stations/new`, { waitUntil: "networkidle" });
      await page.locator(".station-wizard").waitFor({ state: "visible" });
    }
    await page.getByRole("textbox", { name: "Group name" }).fill(`Round7 Cloudinary ${Date.now()}`);
    await page.getByRole("textbox", { name: "Description" }).fill("Round 7 Cloudinary delivery, ballot blur, and favicon verification");
    await page.getByRole("radio", { name: /Open/ }).check();
    const createResponsePromise = page.waitForResponse(
      (response) => response.request().method() === "POST"
        && new URL(response.url()).pathname === "/api/v1/host/stations",
      { timeout: 20_000 },
    );
    await page.getByRole("button", { name: "Next", exact: true }).click();
    const createResponse = await createResponsePromise;
    result.partB.station.creationStatus = createResponse.status();
    assert(createResponse.status() === 201, `Open station creation returned HTTP ${createResponse.status()}.`);
    const createBody = await createResponse.json();
    const stationId = createBody?.station?.id ?? createBody?.station?.stationId ?? null;
    assert(typeof stationId === "string", "The created station ID was missing.");
    await page.getByRole("heading", { name: "Categories", exact: true }).waitFor();

    const logoInput = page.getByLabel("Choose group logo");
    assert(await logoInput.count() === 1, "The group-logo file input was not found.");
    currentUploadStage = "logo";
    const logoBaselines = {
      sign: result.cloudinarySignResponses.length,
      cloudinary: result.cloudinaryResponses.length,
      requestFailures: result.requestFailures.filter((item) => item.target === "api.cloudinary.com").length,
    };
    await logoInput.setInputFiles(fixturePath);
    await waitForUploadOutcome(page, result, logoBaselines);
    await page.waitForTimeout(100);
    currentUploadStage = null;
    const logoFailureDialog = page.getByRole("dialog", { name: "Image upload failed" });
    if (await logoFailureDialog.isVisible().catch(() => false)) {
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
    assert(await candidateInput.count() === 1, "The candidate-image file input was not found.");
    currentUploadStage = "candidate";
    const candidateBaselines = {
      sign: result.cloudinarySignResponses.length,
      cloudinary: result.cloudinaryResponses.length,
      requestFailures: result.requestFailures.filter((item) => item.target === "api.cloudinary.com").length,
    };
    await candidateInput.setInputFiles(fixturePath);
    await waitForUploadOutcome(page, result, candidateBaselines);
    await page.waitForTimeout(100);
    currentUploadStage = null;
    const candidateFailureDialog = page.getByRole("dialog", { name: "Image upload failed" });
    if (await candidateFailureDialog.isVisible().catch(() => false)) {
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

    result.partB.station.logoUpload.sign = result.cloudinarySignResponses.find((item) => item.stage === "logo") ?? null;
    result.partB.station.logoUpload.cloudinary = result.cloudinaryResponses.find((item) => item.stage === "logo") ?? null;
    result.partB.station.candidateUpload.sign = result.cloudinarySignResponses.find((item) => item.stage === "candidate") ?? null;
    result.partB.station.candidateUpload.cloudinary = result.cloudinaryResponses.find((item) => item.stage === "candidate") ?? null;

    await page.screenshot({
      path: resolve(screenshotsDirectory, "14-cloudinary-upload-success-desktop.png"),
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
    result.partB.station.launchStatus = launchResponse.status();
    assert(launchResponse.status() === 200, `Station launch returned HTTP ${launchResponse.status()}.`);
    const launchBody = await launchResponse.json();
    const publicId = launchBody?.publicId ?? launchBody?.station?.publicId ?? null;
    assert(typeof publicId === "string", "The launched station public ID was missing.");
    result.partB.station.publicIdPresent = true;

    await page.waitForTimeout(500);
    const stationRecord = await queryStation(modifiedValues, publicId);
    assert(stationRecord !== null, "The launched station was not found in the database.");
    createdStation = { id: stationRecord.id, publicId };
    await page.goto(baseUrl, { waitUntil: "networkidle" });
    const candidateA = stationRecord.candidates.find((candidate) => candidate.name === "Candidate A") ?? null;
    const candidateB = stationRecord.candidates.find((candidate) => candidate.name === "Candidate B") ?? null;
    result.partB.station.logoPublicIdPresent = typeof stationRecord.logoPublicId === "string" && stationRecord.logoPublicId.length > 0;
    result.partB.station.candidateAPublicIdPresent = typeof candidateA?.cloudinaryPublicId === "string" && candidateA.cloudinaryPublicId.length > 0;

    const logoPublicId = stationRecord.logoPublicId;
    const candidateAPublicId = candidateA?.cloudinaryPublicId ?? null;

    if (logoPublicId) {
      const logoUrl = buildDeliveryUrl(cloudName, logoPublicId, "ballot_card_thumb");
      const logoProbeBefore = result.partB.resCloudinaryResponses.length;
      const probe = await probeImage(page, logoUrl);
      await page.waitForTimeout(150);
      const matched = result.partB.resCloudinaryResponses.slice(logoProbeBefore).find((item) => item.requestKind === "group_logo") ?? null;
      result.partB.deliveryProbes.groupLogo = {
        ...probe,
        transformationSegment: transformSegmentOf(logoUrl).segment,
        response: matched,
      };
    }
    if (candidateAPublicId) {
      const thumbUrl = buildDeliveryUrl(cloudName, candidateAPublicId, "ballot_card_thumb");
      const thumbProbeBefore = result.partB.resCloudinaryResponses.length;
      const thumbProbe = await probeImage(page, thumbUrl);
      await page.waitForTimeout(150);
      const thumbMatched = result.partB.resCloudinaryResponses.slice(thumbProbeBefore).find((item) => item.requestKind === "candidate_thumb") ?? null;
      result.partB.deliveryProbes.candidateThumb = {
        ...thumbProbe,
        transformationSegment: transformSegmentOf(thumbUrl).segment,
        response: thumbMatched,
      };
      const placeholderUrl = buildDeliveryUrl(cloudName, candidateAPublicId, "ballot_card_placeholder");
      const placeholderProbeBefore = result.partB.resCloudinaryResponses.length;
      const placeholderProbe = await probeImage(page, placeholderUrl);
      await page.waitForTimeout(150);
      const placeholderMatched = result.partB.resCloudinaryResponses.slice(placeholderProbeBefore).find((item) => item.requestKind === "placeholder") ?? null;
      result.partB.deliveryProbes.placeholder = {
        ...placeholderProbe,
        transformationSegment: transformSegmentOf(placeholderUrl).segment,
        response: placeholderMatched,
      };
    }

    assert(candidateB !== null, "Candidate B was not found on the launched station.");
    const cdp = await context.newCDPSession(page);

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await cdp.send("Network.clearBrowserCache").catch(() => undefined);
      await page.goto(baseUrl, { waitUntil: "domcontentloaded" });
      await page.evaluate(() => localStorage.clear()).catch(() => undefined);
      await page.goto(`${baseUrl}/s/${encodeURIComponent(publicId)}/ballot`, { waitUntil: "networkidle" });
      const candidateALocator = page.locator(".voter-candidate").filter({ hasText: "Candidate A" }).first();
      const candidateBLocator = page.locator(".voter-candidate").filter({ hasText: "Candidate B" }).first();
      await candidateALocator.waitFor({ state: "visible", timeout: 20_000 });
      await candidateBLocator.waitFor({ state: "visible", timeout: 20_000 });
      await candidateALocator.locator("img").waitFor({ state: "attached", timeout: 20_000 });
      await page.waitForFunction(() => {
        const button = Array.from(document.querySelectorAll(".voter-candidate"))
          .find((item) => item.textContent?.includes("Candidate A"));
        const image = button?.querySelector("img");
        return Boolean(image?.complete);
      }, undefined, { timeout: 30_000 }).catch(() => undefined);
      await page.waitForFunction(() => {
        const button = Array.from(document.querySelectorAll(".voter-candidate"))
          .find((item) => item.textContent?.includes("Candidate A"));
        const image = button?.querySelector("img");
        return Boolean(image?.complete && image.naturalWidth > 0);
      }, undefined, { timeout: 20_000 }).catch(() => undefined);

      const candidateImage = await candidateALocator.locator("img").evaluate((image) => {
        const rawSrc = image.getAttribute("src") ?? "";
        const currentSrc = image.currentSrc ?? "";
        let decodedCloudinaryUrl = "";
        try {
          const parsed = new URL(rawSrc, window.location.href);
          if (parsed.pathname === "/_next/image") {
            decodedCloudinaryUrl = parsed.searchParams.get("url") ?? "";
          } else if (parsed.hostname === "res.cloudinary.com") {
            decodedCloudinaryUrl = parsed.toString();
          }
        } catch {
          decodedCloudinaryUrl = "";
        }
        let decodedTransform = null;
        let decodedDoubleSlash = null;
        let decodedBareTransform = null;
        let decodedExpectedTransform = false;
        if (decodedCloudinaryUrl) {
          try {
            const decoded = new URL(decodedCloudinaryUrl);
            const segments = decoded.pathname.split("/").filter(Boolean);
            const uploadIndex = segments.indexOf("upload");
            decodedTransform = uploadIndex >= 0 ? segments[uploadIndex + 1] ?? "" : "";
            decodedDoubleSlash = decoded.pathname.includes("//");
            decodedBareTransform = decodedTransform === "ballot_card_thumb"
              || decodedTransform === "ballot_card_placeholder";
            decodedExpectedTransform = decodedCloudinaryUrl.includes("/t_ballot_card_thumb/");
          } catch {
            decodedTransform = null;
          }
        }
        return {
          complete: image.complete,
          naturalWidth: image.naturalWidth,
          naturalHeight: image.naturalHeight,
          rawSrcContainsExpectedTransform: rawSrc.includes("/t_ballot_card_thumb/"),
          rawSrcEncodedTransform: rawSrc.includes("%2Ft_ballot_card_thumb%2F"),
          currentSrcScheme: currentSrc.startsWith("data:") ? "data" : (currentSrc ? new URL(currentSrc, window.location.href).pathname : ""),
          decodedCloudinaryUrlPresent: decodedCloudinaryUrl.length > 0,
          decodedTransform,
          decodedDoubleSlash,
          decodedBareTransform,
          decodedExpectedTransform,
        };
      });

      const brokenImages = await page.locator("img").evaluateAll((images) =>
        images.filter((image) => image.complete && image.naturalWidth === 0).length,
      );
      const laneLogoState = await page.evaluate(() => {
        const images = Array.from(document.images).filter((image) => {
          const src = image.currentSrc || image.getAttribute("src") || "";
          return src.includes("/branding/logo") || src.includes("logo");
        });
        return {
          count: images.length,
          allLoaded: images.every((image) => image.complete && image.naturalWidth > 0),
          naturalWidths: images.map((image) => image.naturalWidth),
        };
      });

      const styleBefore = await sampleCard(candidateALocator);
      if (viewport.name === "desktop") {
        await page.screenshot({
          path: resolve(screenshotsDirectory, "14-ballot-photo-loaded-desktop.png"),
          fullPage: true,
        });
      }
      await candidateALocator.click();
      await page.waitForFunction(() => {
        const button = Array.from(document.querySelectorAll(".voter-candidate"))
          .find((item) => item.textContent?.includes("Candidate A"));
        return button?.getAttribute("aria-pressed") === "true"
          && Boolean(button.querySelector(".voter-candidate__check"));
      }, undefined, { timeout: 10_000 });
      await page.waitForTimeout(400);
      const styleSelectedA = await sampleCard(candidateALocator);
      const selectedLayerMatches = await candidateALocator.evaluate((button) => {
        const layer = button.querySelector(".voter-candidate__image");
        return {
          exactSelectorPresent: Boolean(button.matches("button.voter-candidate--selected") && layer),
          selector: "button.voter-candidate--selected .voter-candidate__image",
          dataTestId: layer?.getAttribute("data-testid") ?? null,
          filter: layer ? getComputedStyle(layer).filter : null,
          backdropFilter: layer ? getComputedStyle(layer).backdropFilter : null,
        };
      });
      await page.screenshot({
        path: resolve(screenshotsDirectory, `14-ballot-photo-blur-${viewport.name}.png`),
        fullPage: true,
      });

      await candidateBLocator.click();
      await page.waitForFunction(() => {
        const cards = Array.from(document.querySelectorAll(".voter-candidate"));
        const a = cards.find((item) => item.textContent?.includes("Candidate A"));
        const b = cards.find((item) => item.textContent?.includes("Candidate B"));
        return a?.getAttribute("aria-pressed") === "false"
          && b?.getAttribute("aria-pressed") === "true"
          && !a.querySelector(".voter-candidate__check")
          && Boolean(b.querySelector(".voter-candidate__check"));
      }, undefined, { timeout: 10_000 });
      await page.waitForTimeout(400);
      const styleAfterB_A = await sampleCard(candidateALocator);
      const styleAfterB_B = await sampleCard(candidateBLocator);

      const beforeBlur = maxBlurRadius(styleBefore);
      const selectedBlur = maxBlurRadius(styleSelectedA);
      const afterBlur = maxBlurRadius(styleAfterB_A);
      const ballotResult = {
        viewport: viewport.name,
        candidateA: {
          complete: candidateImage.complete,
          naturalWidth: candidateImage.naturalWidth,
          naturalHeight: candidateImage.naturalHeight,
          src: candidateImage,
        },
        brokenImages,
        groupLogoOnBallot: laneLogoState,
        checkmarkVisibleOnSelectedA: styleSelectedA.checkPresent && styleSelectedA.checkVisible,
        exactBlurElement: selectedLayerMatches,
        styles: {
          beforeSelection: styleBefore,
          selectedA: styleSelectedA,
          afterSelectingB_candidateA: styleAfterB_A,
          afterSelectingB_candidateB: styleAfterB_B,
        },
        blur: {
          beforeRadiusPx: beforeBlur,
          selectedARadiusPx: selectedBlur,
          afterSelectingBRadiusPx: afterBlur,
        },
        candidateASelectionCleared: styleAfterB_A.ariaPressed === "false"
          && styleAfterB_A.selectedClass === false
          && styleAfterB_A.checkPresent === false
          && afterBlur === 0,
        candidateBSelected: styleAfterB_B.ariaPressed === "true"
          && styleAfterB_B.selectedClass === true
          && styleAfterB_B.checkPresent === true
          && styleAfterB_B.checkVisible === true,
        passed: candidateImage.complete === true
          && candidateImage.naturalWidth > 0
          && brokenImages === 0
          && candidateImage.decodedCloudinaryUrlPresent === true
          && candidateImage.decodedTransform === "t_ballot_card_thumb"
          && candidateImage.decodedExpectedTransform === true
          && candidateImage.decodedDoubleSlash === false
          && candidateImage.decodedBareTransform === false
          && (laneLogoState.count === 0 || laneLogoState.allLoaded === true)
          && styleSelectedA.checkPresent === true
          && styleSelectedA.checkVisible === true
          && selectedLayerMatches.exactSelectorPresent === true
          && selectedBlur > 0
          && styleAfterB_A.ariaPressed === "false"
          && styleAfterB_A.selectedClass === false
          && styleAfterB_A.checkPresent === false
          && afterBlur === 0
          && styleAfterB_B.ariaPressed === "true"
          && styleAfterB_B.selectedClass === true
          && styleAfterB_B.checkPresent === true,
      };
      result.partB.ballot.push(ballotResult);
      await collectRawI18nKeys(page, result);
    }

    const deliveryResponses = result.partB.resCloudinaryResponses;
    const has401Or404 = deliveryResponses.some((item) => item.httpStatus === 401 || item.httpStatus === 404);
    const allDelivery200 = deliveryResponses.length > 0
      && deliveryResponses.every((item) => item.httpStatus === 200 && item.xCldError === null);
    const allRequestFailuresClear = result.requestFailures.length === 0;
    const allUploadsOk = result.partB.station.logoUpload.sign?.httpStatus === 200
      && result.partB.station.logoUpload.sign?.overwriteType === "boolean"
      && result.partB.station.logoUpload.cloudinary?.httpStatus === 200
      && result.partB.station.candidateUpload.sign?.httpStatus === 200
      && result.partB.station.candidateUpload.sign?.overwriteType === "boolean"
      && result.partB.station.candidateUpload.cloudinary?.httpStatus === 200;
    const probeOk = result.partB.deliveryProbes.groupLogo?.complete === true
      && result.partB.deliveryProbes.groupLogo?.naturalWidth > 0
      && result.partB.deliveryProbes.candidateThumb?.complete === true
      && result.partB.deliveryProbes.candidateThumb?.naturalWidth > 0
      && result.partB.deliveryProbes.placeholder?.complete === true
      && result.partB.deliveryProbes.placeholder?.naturalWidth > 0;
    const bothBallotsPassed = result.partB.ballot.length === viewports.length
      && result.partB.ballot.every((item) => item.passed === true);
    const requiredKinds = new Set(deliveryResponses.map((item) => item.requestKind));
    const kindsPresent = requiredKinds.has("group_logo")
      && requiredKinds.has("candidate_thumb")
      && requiredKinds.has("placeholder");
    const partBPassed = result.partB.freshHostSignup.status === 201
      && result.partB.station.creationStatus === 201
      && result.partB.station.launchStatus === 200
      && result.partB.station.publicIdPresent
      && result.partB.station.logoPublicIdPresent
      && result.partB.station.candidateAPublicIdPresent
      && allUploadsOk
      && kindsPresent
      && allDelivery200
      && allRequestFailuresClear
      && probeOk
      && bothBallotsPassed;

    result.partB.passed = partBPassed;
    result.partB.status = partBPassed ? "PASS" : (has401Or404 || !allDelivery200 ? "BLOCKED" : "FAIL");
  } catch (error) {
    result.errors.push(sanitizedMessage(error instanceof Error ? error.message : "Unknown test failure."));
  } finally {
    if (page) {
      await context?.close().catch(() => undefined);
    }
    await browser?.close().catch(() => undefined);

    if (originalEnvBytes) {
      await writeFile(backendEnvPath, originalEnvBytes);
      envModified = false;
      const restoredBytes = await readFile(backendEnvPath);
      result.environment.rateLimitRestored = Buffer.compare(restoredBytes, originalEnvBytes) === 0;
    }

    await stopServerProcess(backendProcess);
    await stopServerProcess(frontendProcess);
    const backendClosed = await waitForPortClosed(8787);
    const frontendClosed = await waitForPortClosed(3000);
    result.environment.portsClosedAfterStop = backendClosed && frontendClosed;

    if (result.partA.rawI18nKeys.length > 0) result.partA.passed = false;
    if (createdStation && generatedCredentials) {
      try {
        const statePath = resolve(auditDirectory, "state.json");
        const state = JSON.parse(await readFile(statePath, "utf8"));
        state.r7Host = {
          username: generatedCredentials.username,
          email: generatedCredentials.email,
        };
        state.r7OpenStation = {
          id: createdStation.id,
          publicId: createdStation.publicId,
          mode: "Open (Mode B)",
          status: "OPEN",
          source: "local API",
        };
        await writeFile(statePath, `${JSON.stringify(state, null, 2)}\n`, "utf8");
      } catch {
        // State update is best-effort and never blocks cleanup.
      }
    }

    await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }

  console.log(JSON.stringify(result));
  console.log(`RATE_LIMIT_RESTORED: ${result.environment.rateLimitRestored ? "YES" : "NO"}`);
  if (result.errors.length > 0) process.exitCode = 1;
}

await main();
