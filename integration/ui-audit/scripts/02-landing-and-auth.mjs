import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkPage, launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const outputDirectory = resolve(auditDirectory, ".tmp");
const baseUrl = "http://localhost:3000";
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const authRouteCandidates = [
  { path: "/forgot-password", name: "forgot-password" },
  { path: "/check-email", name: "check-email" },
  { path: "/reset-password", name: "reset-password" },
  { path: "/reset-success", name: "reset-success" },
  { path: "/reset-link-expired", name: "reset-link-expired" },
  { path: "/verify-email-pending", name: "verify-email-pending" },
  { path: "/verify-email", name: "verify-email-no-token" },
  { path: "/verify-email-verified", name: "verify-email-verified" },
  { path: "/verification-link-expired", name: "verification-link-expired" },
];
const routeIndex = JSON.parse(
  await readFile(resolve(auditDirectory, "routes.json"), "utf8"),
);
const discoveredRoutes = new Set(routeIndex.routes.map((entry) => entry.route));
const authRoutes = authRouteCandidates.filter((entry) =>
  discoveredRoutes.has(entry.path),
);

if (!discoveredRoutes.has("/")) {
  throw new Error("The landing route was not found in routes.json.");
}

const uniquePart = `${Date.now().toString(36)}${Math.floor(
  Math.random() * 1_000_000,
)
  .toString(36)
  .padStart(4, "0")}`;
const testCredentials = {
  username: `uiaudithost${uniquePart}`,
  email: `msiyawanthu+ui-audit-${uniquePart}@gmail.com`,
  password: `UiAudit!${Date.now().toString().slice(-6)}Zx`,
};
const wrongPassword = "Wrong!Pass9999";

function safeUrl(value) {
  try {
    const url = new URL(value);
    url.username = "";
    url.password = "";
    url.search = "";
    url.hash = "";
    return url.toString();
  } catch {
    return value;
  }
}

function redact(value) {
  let text = String(value ?? "");
  for (const secret of Object.values(testCredentials).concat(wrongPassword)) {
    if (secret) text = text.split(secret).join("[REDACTED]");
  }
  return text;
}

async function saveScreenshot(page, name) {
  const path = resolve(screenshotsDirectory, name);
  await mkdir(screenshotsDirectory, { recursive: true });
  await page.screenshot({ path, fullPage: true });
  return `screenshots/${name}`;
}

function captureEvents(page) {
  const events = {
    console: [],
    pageErrors: [],
    failedRequests: [],
    httpErrors: [],
    authApiRequests: [],
    authApiResponses: [],
  };
  const onConsole = (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      const location = message.location();
      events.console.push({
        type: message.type(),
        text: redact(message.text()),
        location: {
          url: location.url ? safeUrl(location.url) : "",
          lineNumber: location.lineNumber,
          columnNumber: location.columnNumber,
        },
      });
    }
  };
  const onPageError = (error) => {
    events.pageErrors.push({
      name: error.name,
      message: redact(error.message),
    });
  };
  const onRequestFailed = (request) => {
    events.failedRequests.push({
      url: safeUrl(request.url()),
      method: request.method(),
      failure: redact(
        request.failure()?.errorText ??
          "Request failed without an error message.",
      ),
    });
  };
  const onRequest = (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes("/api/v1/host/auth/")) {
      events.authApiRequests.push({
        path: url.pathname,
        method: request.method(),
      });
    }
  };
  const onResponse = (response) => {
    const url = new URL(response.url());
    if (url.pathname.includes("/api/v1/host/auth/")) {
      events.authApiResponses.push({
        path: url.pathname,
        method: response.request().method(),
        status: response.status(),
      });
    }
    if (response.status() >= 400) {
      events.httpErrors.push({
        url: safeUrl(response.url()),
        status: response.status(),
        statusText: response.statusText(),
        resourceType: response.request().resourceType(),
      });
    }
  };

  page.on("console", onConsole);
  page.on("pageerror", onPageError);
  page.on("request", onRequest);
  page.on("requestfailed", onRequestFailed);
  page.on("response", onResponse);
  return {
    events,
    detach() {
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
      page.off("request", onRequest);
      page.off("requestfailed", onRequestFailed);
      page.off("response", onResponse);
    },
  };
}

async function capturePage(page, viewport, name, path) {
  const pageCheck = await checkPage(page, {
    name,
    url: `${baseUrl}${path}`,
    viewport,
  });
  if (path === "/verify-email") await page.waitForTimeout(400);

  const pageState = await page.evaluate(() => {
    const text = document.body?.innerText ?? "";
    const i18nPattern =
      /\b(?:errors|common|auth|wizard|station|ballot)\.[A-Za-z0-9_.-]+\b/g;
    return {
      title: document.title,
      headings: Array.from(document.querySelectorAll("h1, h2")).map(
        (heading) => heading.textContent?.trim() ?? "",
      ),
      visibleText: text.slice(0, 900),
      rawI18nKeys: [...new Set(text.match(i18nPattern) ?? [])],
      horizontalOverflow:
        document.documentElement.scrollWidth > window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      viewportWidth: window.innerWidth,
    };
  });

  let redirectedScreenshot = null;
  const finalPath = new URL(page.url()).pathname;
  if (path === "/verify-email" && finalPath !== path) {
    redirectedScreenshot = await saveScreenshot(
      page,
      `verify-email-redirect-${viewport.name}.png`,
    );
  }

  return {
    route: path,
    finalPath,
    pageCheck,
    pageState,
    redirectedScreenshot,
  };
}

async function captureLandingDetails(page) {
  return page.evaluate(() => {
    const text = document.body?.innerText ?? "";
    const hero = document.querySelector(".landing-hero");
    const children = hero ? Array.from(hero.children) : [];
    return {
      heroCopy: hero?.innerText ?? "",
      signInSignUpCtas: Array.from(
        document.querySelectorAll("button"),
      ).filter((button) => button.innerText.includes("Sign In / Sign Up"))
        .length,
      footerLinks: Array.from(document.querySelectorAll("footer a")).map(
        (link) => link.textContent?.trim() ?? "",
      ),
      modeLabels: ["Restricted", "Open (Mode A)", "Open (Mode B)", "Mode A", "Mode B"]
        .filter((label) => text.includes(label)),
      v3LabelMatches: ["Voter registration", "Approval queue", "Mobile-only"]
        .filter((label) => new RegExp(label, "i").test(text)),
      heroColumns: children.map((child) => {
        const rect = child.getBoundingClientRect();
        return {
          left: Math.round(rect.left),
          top: Math.round(rect.top),
          right: Math.round(rect.right),
          bottom: Math.round(rect.bottom),
          width: Math.round(rect.width),
        };
      }),
    };
  });
}

async function dialogDetails(page) {
  const dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 5000 });
  const title = await dialog.locator("h2").innerText();
  const text = await dialog.innerText();
  const dimensions = await dialog.evaluate((element) => {
    const rect = element.getBoundingClientRect();
    return {
      left: Math.round(rect.left),
      top: Math.round(rect.top),
      right: Math.round(rect.right),
      bottom: Math.round(rect.bottom),
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      scrollHeight: element.scrollHeight,
      clientHeight: element.clientHeight,
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
    };
  });
  return {
    title,
    text: redact(text),
    retentionMentions: {
      threeToFiveDays: (text.match(/3–5 days/g) ?? []).length,
      sevenDays: (text.match(/\b7 days\b/gi) ?? []).length,
    },
    dimensions,
    scrollable:
      dimensions.scrollHeight > dimensions.clientHeight ||
      dimensions.scrollWidth > dimensions.clientWidth,
  };
}

async function openAuthDialog(page) {
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  await page.getByRole("dialog").waitFor({ state: "visible", timeout: 5000 });
}

async function inspectSignupOptions(page, viewport, options = {}) {
  const screenshots = [];
  const result = { signInScreenshot: null, tierChoiceScreenshot: null, notices: [] };
  await openAuthDialog(page);
  result.signInScreenshot = await saveScreenshot(
    page,
    `auth-signin-${viewport.name}.png`,
  );
  await page.getByRole("button", { name: "Sign Up", exact: true }).click();
  result.tierChoiceScreenshot = await saveScreenshot(
    page,
    `auth-tier-choice-${viewport.name}.png`,
  );

  for (const tier of [
    { name: "Temporary Account", screenshot: "temporary" },
    { name: "Long-Term Account", screenshot: "long-term" },
  ]) {
    await page.getByRole("button", { name: new RegExp(tier.name) }).click();
    const details = await dialogDetails(page);
    details.accountType = tier.name;
    details.screenshot = await saveScreenshot(
      page,
      `auth-${tier.screenshot}-notice-${viewport.name}.png`,
    );
    result.notices.push(details);
    await page.getByRole("button", { name: "Go back" }).click();
    await page.getByRole("heading", { name: "Step 1 of 2" }).waitFor({
      state: "visible",
    });
  }

  await page
    .getByRole("button", { name: /Temporary Account/ })
    .click();
  const temporaryNotice = await dialogDetails(page);
  await page.getByRole("button", { name: "I understand, continue" }).click();
  await page.getByRole("heading", { name: "Step 2 of 2" }).waitFor({
    state: "visible",
  });

  result.signupNotice = temporaryNotice;
  result.signupFormScreenshot = await saveScreenshot(
    page,
    `auth-signup-form-${viewport.name}.png`,
  );
  if (options.validateEmptyForm) {
    const apiRequestCountBefore = options.authEvents.events.authApiRequests
      .filter((request) => request.path.endsWith("/signup"))
      .length;
    await page.getByRole("button", { name: "Create account" }).click();
    await page.waitForTimeout(100);
    const validation = await page.evaluate(() => {
      const errorText = Array.from(
        document.querySelectorAll(".ui-field__error, .auth-terms-error"),
      ).map((element) => element.textContent?.trim() ?? "");
      const errorField = document.querySelector(".ui-field__control--error");
      const errorMessage = document.querySelector(".ui-field__error");
      const termsError = document.querySelector(".auth-terms-error");
      return {
        errorText,
        errorFieldBorder: errorField
          ? getComputedStyle(errorField).borderTopColor
          : null,
        errorMessageColor: errorMessage
          ? getComputedStyle(errorMessage).color
          : null,
        errorMessageBackground: errorMessage
          ? getComputedStyle(errorMessage).backgroundColor
          : null,
        termsContainerClass: termsError?.className ?? null,
        errorFieldCount: document.querySelectorAll(
          ".ui-field__control--error",
        ).length,
      };
    });
    const apiRequestCountAfter = options.authEvents.events.authApiRequests
      .filter((request) => request.path.endsWith("/signup"))
      .length;
    result.emptyFormValidation = {
      ...validation,
      preventedSignupRequest: apiRequestCountAfter === apiRequestCountBefore,
    };
    result.validationScreenshot = await saveScreenshot(
      page,
      `auth-signup-validation-${viewport.name}.png`,
    );
  }

  const passwordInput = page
    .getByRole("textbox", { name: "Password" })
    .first();
  const passwordInitialType = await passwordInput.getAttribute("type");
  await page.getByRole("button", { name: "Show password" }).first().click();
  const passwordVisibleType = await passwordInput.getAttribute("type");
  await page.getByRole("button", { name: "Hide password" }).first().click();
  const passwordHiddenType = await passwordInput.getAttribute("type");
  result.signupPasswordToggle = {
    initialType: passwordInitialType,
    visibleType: passwordVisibleType,
    hiddenType: passwordHiddenType,
    works:
      passwordInitialType === "password" &&
      passwordVisibleType === "text" &&
      passwordHiddenType === "password",
  };

  if (options.submitSignup) {
    await page.getByRole("textbox", { name: "Username" }).fill(
      testCredentials.username,
    );
    await page.getByRole("textbox", { name: "Email address" }).fill(
      testCredentials.email,
    );
    await passwordInput.fill(testCredentials.password);
    await page
      .getByRole("textbox", { name: "Confirm password" })
      .fill(testCredentials.password);
    await page.getByRole("checkbox").check();
    const signupResponsesBefore = options.authEvents.events.authApiResponses
      .filter((response) => response.path.endsWith("/signup"))
      .length;
    await page.getByRole("button", { name: "Create account" }).click();
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const dialogVisible = (await page.getByRole("dialog").count()) > 0;
      const signupResponseCount = options.authEvents.events.authApiResponses
        .filter((response) => response.path.endsWith("/signup"))
        .length;
      const finalPath = new URL(page.url()).pathname;
      if (
        !dialogVisible ||
        signupResponseCount > signupResponsesBefore ||
        finalPath === "/host" ||
        finalPath === "/verify-email-pending"
      ) {
        break;
      }
      await page.waitForTimeout(250);
    }
    const finalPath = new URL(page.url()).pathname;
    result.signupOutcome = {
      finalPath,
      dialogStillOpen: (await page.getByRole("dialog").count()) > 0,
      verificationPending: finalPath === "/verify-email-pending",
      dashboardReached: finalPath === "/host",
      alerts: (await page.locator(".auth-error").allInnerTexts()).map(redact),
      apiRequests: options.authEvents.events.authApiRequests.filter(
        (request) => request.path.endsWith("/signup"),
      ),
      apiResponses: options.authEvents.events.authApiResponses.filter(
        (response) => response.path.endsWith("/signup"),
      ),
    };
  }

  return result;
}

async function inspectSignin(page, viewport, authEvents, options = {}) {
  await page.goto(`${baseUrl}/`);
  await openAuthDialog(page);
  const result = {
    screenshot: await saveScreenshot(page, `auth-signin-check-${viewport.name}.png`),
    passwordToggle: null,
    wrongPassword: null,
    successfulLogin: null,
  };

  const passwordInput = page.getByRole("textbox", { name: "Password" });
  await page.getByRole("button", { name: "Show password" }).click();
  const visibleType = await passwordInput.getAttribute("type");
  await page.getByRole("button", { name: "Hide password" }).click();
  const hiddenType = await passwordInput.getAttribute("type");
  result.passwordToggle = {
    visibleType,
    hiddenType,
    works: visibleType === "text" && hiddenType === "password",
  };

  await page.getByRole("textbox", { name: "Username" }).fill(
    testCredentials.username,
  );
  await passwordInput.fill(wrongPassword);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  let wrongPasswordAlert = "";
  try {
    await page.locator(".auth-error").waitFor({
      state: "visible",
      timeout: 15000,
    });
    wrongPasswordAlert = await page.locator(".auth-error").innerText();
  } catch (error) {
    result.wrongPasswordWaitError = redact(
      error instanceof Error ? error.message : String(error),
    );
  }
  const errorStyle = await page.evaluate(() => {
    const alert = document.querySelector(".auth-error");
    return alert
      ? {
          text: alert.textContent?.trim() ?? "",
          color: getComputedStyle(alert).color,
          background: getComputedStyle(alert).backgroundColor,
        }
      : null;
  });
  result.wrongPassword = {
    message: redact(wrongPasswordAlert),
    translated:
      Boolean(wrongPasswordAlert) &&
      !/\b(?:errors|common|auth|wizard|station|ballot)\.[A-Za-z0-9_.-]+\b/.test(
        wrongPasswordAlert,
      ),
    style: errorStyle,
    authResponses: authEvents.events.authApiResponses.filter(
      (response) => response.path.endsWith("/login"),
    ),
  };

  if ((await page.getByRole("dialog").count()) > 0) {
    await page.getByRole("textbox", { name: "Username" }).fill("");
    await passwordInput.fill("");
    result.wrongPassword.screenshot = await saveScreenshot(
      page,
      `auth-signin-error-${viewport.name}.png`,
    );
  }

  if (options.trySuccessfulLogin) {
    await page.getByRole("textbox", { name: "Username" }).fill(
      testCredentials.username,
    );
    await passwordInput.fill(testCredentials.password);
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    for (let attempt = 0; attempt < 80; attempt += 1) {
      const currentPath = new URL(page.url()).pathname;
      if (
        currentPath === "/host" ||
        currentPath === "/verify-email-pending" ||
        (await page.locator(".auth-error").count()) > 0
      ) {
        break;
      }
      await page.waitForTimeout(250);
    }
    const finalPath = new URL(page.url()).pathname;
    result.successfulLogin = {
      finalPath,
      dashboardReached: finalPath === "/host",
      verificationPending: finalPath === "/verify-email-pending",
      alerts: (await page.getByRole("alert").allInnerTexts()).map(redact),
      authResponses: authEvents.events.authApiResponses.filter(
        (response) => response.path.endsWith("/login"),
      ),
    };
  }

  return result;
}

async function inspectLandingAndSignup(browser, viewport, options = {}) {
  const context = await browser.newContext(
    options.submitSignup ? { serviceWorkers: "block" } : {},
  );
  const page = await context.newPage();
  const pageReports = [];
  const authEvents = captureEvents(page);

  try {
    const landing = await capturePage(page, viewport, "landing", "/");
    landing.details = await captureLandingDetails(page);
    pageReports.push(landing);

    const signup = await inspectSignupOptions(page, viewport, {
      authEvents,
      validateEmptyForm: true,
      submitSignup: options.submitSignup,
    });
    if (options.submitSignup) {
      await context.clearCookies();
      const signin = await inspectSignin(page, viewport, authEvents, {
        trySuccessfulLogin: true,
      });
      return {
        pageReports,
        signup,
        signin,
        interactionEvents: authEvents.events,
      };
    }

    await page.keyboard.press("Escape");
    const signInCloseVerified = (await page.getByRole("dialog").count()) === 0;
    pageReports.push({ route: "auth-signin", signInCloseVerified });
    return {
      pageReports,
      signup,
      interactionEvents: authEvents.events,
    };
  } finally {
    authEvents.detach();
    await context.close();
  }
}

async function inspectAuthRoutes(browser, viewport) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const results = [];
  try {
    for (const route of authRoutes) {
      const result = await capturePage(
        page,
        viewport,
        route.name,
        route.path,
      );
      if (route.path === "/forgot-password" && viewport.name === "desktop") {
        try {
          await page
            .getByRole("textbox", { name: "Email address" })
            .fill(testCredentials.email);
          await page
            .getByRole("button", { name: "Send reset link", exact: true })
            .click();
          await page.waitForTimeout(1_500);
          result.forgotPasswordSubmission = {
            submittedEmailAlias: testCredentials.email,
            finalPath: new URL(page.url()).pathname,
            visibleText: redact(await page.locator("body").innerText()),
          };
          await saveScreenshot(
            page,
            "auth-forgot-password-submitted-desktop.png",
          );
        } catch (error) {
          result.forgotPasswordSubmission = {
            error: redact(
              error instanceof Error ? error.message : String(error),
            ),
          };
        }
      }
      results.push(result);
    }
    return results;
  } finally {
    await context.close();
  }
}

const browser = await launchAuditBrowser();
try {
  const report = {
    baseUrl,
    route: "/",
    authRoutes: authRoutes.map(({ path }) => path),
    viewports: [],
    notes: {
      emailing: "Brevo configuration is audited separately; the browser runner does not print secrets or verification tokens.",
      credentials: "The username and test email alias are stored in integration/ui-audit/state.json; the password is retained only by the browser run.",
      authBackend: "The signup/sign-in browser context blocks service workers so local backend authentication is exercised directly.",
      brevoConfiguration: "Brevo key-pool JSON is valid, but ENABLE_EMAIL_VERIFICATION=false and EMAIL_PROVIDER=console in the current backend environment.",
    },
  };
  await mkdir(outputDirectory, { recursive: true });
  const resultsPath = resolve(outputDirectory, "02-landing-and-auth-results.json");

  for (const viewport of viewports) {
    const submitSignup = viewport.name === "desktop";
    const landingAndAuth = await inspectLandingAndSignup(
      browser,
      viewport,
      { submitSignup },
    );
    const authPageRenders = await inspectAuthRoutes(browser, viewport);
    report.viewports.push({
      viewport,
      landingAndAuth,
      authPageRenders,
    });
    await writeFile(resultsPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  }

  const statePath = resolve(auditDirectory, "state.json");
  let existingState = {};
  try {
    existingState = JSON.parse(await readFile(statePath, "utf8"));
  } catch {
    existingState = {};
  }
  await writeFile(
    statePath,
    `${JSON.stringify(
      {
        ...existingState,
        ui2Host: {
          username: testCredentials.username,
          email: testCredentials.email,
        },
      },
      null,
      2,
    )}\n`,
    "utf8",
  );

  console.log(`Audit results written to ${resultsPath}`);
  for (const item of report.viewports) {
    const signup = item.landingAndAuth.signup.signupOutcome;
    console.log(
      `${item.viewport.name}: ${item.authPageRenders.length} auth routes rendered; signup outcome=${signup?.finalPath ?? "not submitted"}`,
    );
  }
} finally {
  await browser.close();
}
