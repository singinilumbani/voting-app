import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const frontendDirectory = resolve(here, "..", "..", "..", "frontend");
const requireFromFrontend = createRequire(resolve(frontendDirectory, "package.json"));
const { chromium } = requireFromFrontend("@playwright/test");
const screenshotDirectory = resolve(here, "..", "screenshots");

function safeUrl(value) {
  try {
    const url = new URL(value);
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return value;
  }
}

function safeFilename(value) {
  const filename = String(value).replace(/[^a-zA-Z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  if (!filename) {
    throw new Error("Screenshot names must contain at least one filename-safe character.");
  }
  return filename;
}

function getViewport(viewport) {
  if (!viewport || typeof viewport !== "object") {
    throw new TypeError("viewport must include a name, width, and height.");
  }

  const { name, width, height } = viewport;
  if (!Number.isInteger(width) || width < 1 || !Number.isInteger(height) || height < 1) {
    throw new TypeError("viewport width and height must be positive integers.");
  }

  return {
    label: safeFilename(name || `${width}x${height}`),
    dimensions: { width, height },
  };
}

export function launchAuditBrowser(options = {}) {
  return chromium.launch({ ...options, headless: false });
}

export async function checkPage(page, { name, url, viewport }) {
  if (!name || !url) {
    throw new TypeError("checkPage requires both name and url.");
  }

  const { label: viewportName, dimensions } = getViewport(viewport);
  const evidence = {
    name,
    url: safeUrl(url),
    viewport: { name: viewportName, ...dimensions },
    console: [],
    pageErrors: [],
    failedRequests: [],
    httpErrors: [],
    navigationError: null,
  };

  const onConsole = (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      evidence.console.push({ type: message.type(), text: message.text() });
    }
  };
  const onPageError = (error) => {
    evidence.pageErrors.push({ name: error.name, message: error.message, stack: error.stack });
  };
  const onRequestFailed = (request) => {
    evidence.failedRequests.push({
      url: safeUrl(request.url()),
      method: request.method(),
      failure: request.failure()?.errorText ?? "Request failed without an error message.",
    });
  };
  const onResponse = (response) => {
    if (response.status() >= 400) {
      evidence.httpErrors.push({
        url: safeUrl(response.url()),
        status: response.status(),
        statusText: response.statusText(),
        resourceType: response.request().resourceType(),
      });
    }
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("requestfailed", onRequestFailed);
  page.on("response", onResponse);

  try {
    await page.setViewportSize(dimensions);
    try {
      await page.goto(url, { waitUntil: "networkidle" });
    } catch (error) {
      evidence.navigationError = error instanceof Error ? error.message : String(error);
    }

    evidence.layout = await page.evaluate(() => {
      const bodyText = document.body?.innerText ?? "";
      const i18nKeyPattern = /\b(?:errors|common|auth|wizard|station|ballot)\.[A-Za-z0-9_.-]+\b/g;
      const commissionerFaces = Array.from(document.fonts)
        .filter((face) => /commissioner/i.test(face.family))
        .map((face) => ({ family: face.family, status: face.status }));

      return {
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
        brokenImages: Array.from(document.images)
          .filter((image) => image.complete && image.naturalWidth === 0)
          .map((image) => image.getAttribute("src") ?? ""),
        commissionerLoaded: commissionerFaces.some((face) => face.status === "loaded"),
        commissionerFaces,
        rawI18nKeys: [...new Set(bodyText.match(i18nKeyPattern) ?? [])],
      };
    });

    const screenshotPath = resolve(
      screenshotDirectory,
      `${safeFilename(name)}-${viewportName}.png`,
    );
    await mkdir(screenshotDirectory, { recursive: true });
    await page.screenshot({ path: screenshotPath, fullPage: true });
    evidence.screenshot = screenshotPath;
    return evidence;
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("requestfailed", onRequestFailed);
    page.off("response", onResponse);
  }
}
