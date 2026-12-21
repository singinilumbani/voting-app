import { existsSync, closeSync, openSync, writeFileSync } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import net from "node:net";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const auditDirectory = resolve(here, "..");
const repoRoot = resolve(auditDirectory, "..", "..");
const backendDirectory = resolve(repoRoot, "backend");
const frontendDirectory = resolve(repoRoot, "frontend");
const backendEnvPath = resolve(backendDirectory, ".env.local");
const screenshotsDirectory = resolve(auditDirectory, "screenshots");
const temporaryDirectory = resolve(auditDirectory, ".tmp");
const resultsPath = resolve(temporaryDirectory, "15-auth-modal-results.json");
const baseUrl = "http://localhost:3000";
const INVALID_CREDENTIALS = "The username or password is incorrect.";
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];
const nodeBinDirectory = resolve(process.env.HOME ?? "/home/Leo", ".nvm/versions/node/v26.8.2/bin");
const chromePath = existsSync("/opt/google/chrome/chrome")
  ? "/opt/google/chrome/chrome"
  : "/usr/bin/google-chrome";

function delay(ms) {
  return new Promise((resolvePromise) => setTimeout(resolvePromise, ms));
}

function sanitizedMessage(value) {
  return String(value ?? "unknown")
    .replace(/((?:api[_-]?key|signature|token|password|secret|cookie)\s*[=:]\s*)[^\s&,;]+/giu, "$1[REDACTED]")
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

async function clickReal(page, locator) {
  await locator.scrollIntoViewIfNeeded().catch(() => undefined);
  const box = await locator.boundingBox();
  assert(box !== null, "Element did not have a clickable bounding box.");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

async function activeElementState(page) {
  return page.evaluate(() => {
    const element = document.activeElement;
    return {
      id: element instanceof HTMLElement ? element.id : null,
      tag: element?.tagName ?? null,
      name: element instanceof HTMLInputElement ? element.name : null,
    };
  });
}

async function typeReal(page, locator, text) {
  await clickReal(page, locator);
  await page.waitForTimeout(150);
  const id = await locator.getAttribute("id");
  const name = await locator.getAttribute("name");
  const activeBefore = await activeElementState(page);
  assert(
    activeBefore.id === id,
    `Focus did not land on the intended input (${activeBefore.id ?? "none"}).`,
  );
  const activeAfterEachCharacter = [];
  for (const character of text) {
    await page.keyboard.type(character);
    await page.waitForTimeout(20);
    const state = await activeElementState(page);
    activeAfterEachCharacter.push(state.id);
  }
  const activeAfter = await activeElementState(page);
  const focusStayed = activeAfterEachCharacter.every((activeId) => activeId === id);
  return { id, name, activeBefore, activeAfter, activeAfterEachCharacter, focusStayed };
}

async function invalidErrorState(scope) {
  const locator = scope.getByText(INVALID_CREDENTIALS, { exact: true });
  const count = await locator.count();
  let visible = false;
  for (let index = 0; index < count; index += 1) {
    if (await locator.nth(index).isVisible().catch(() => false)) visible = true;
  }
  return { count, visible };
}

async function countStepIndicator(dialog, stepNumber) {
  return dialog.evaluate((element, step) => {
    const needle = `step ${step} of 2`;
    const countNeedle = (value) => value.toLowerCase().split(needle).length - 1;
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    let domTextOccurrences = 0;
    let node = walker.nextNode();
    while (node) {
      domTextOccurrences += countNeedle(node.textContent ?? "");
      node = walker.nextNode();
    }
    const visibleTextOccurrences = countNeedle(element.innerText ?? "");
    const visibleLeafElementOccurrences = Array.from(element.querySelectorAll("*")).filter((candidate) => {
      if (candidate.children.length > 0) return false;
      const text = (candidate.textContent ?? "").toLowerCase();
      if (!text.includes(needle)) return false;
      const style = getComputedStyle(candidate);
      const rect = candidate.getBoundingClientRect();
      return style.display !== "none" && style.visibility !== "hidden" && rect.width > 0 && rect.height > 0;
    }).length;
    return { domTextOccurrences, visibleTextOccurrences, visibleLeafElementOccurrences };
  }, stepNumber);
}

async function inspectInputIds(dialog) {
  return dialog.evaluate((element) => {
    const inputs = Array.from(element.querySelectorAll("input")).map((input) => ({
      id: input.id,
      name: input.name,
      type: input.type,
      labelCount: input.labels ? input.labels.length : 0,
      labelFors: input.labels ? Array.from(input.labels).map((label) => label.htmlFor) : [],
    }));
    const focusableInputs = inputs.filter((input) => input.type !== "hidden");
    const ids = focusableInputs.map((input) => input.id);
    const labels = Array.from(element.querySelectorAll("label[for]")).map((label) => {
      const control = label.control;
      return {
        htmlFor: label.htmlFor,
        controlId: control instanceof HTMLElement ? control.id : null,
        controlName: control instanceof HTMLInputElement ? control.name : null,
        pointsToOwnInput: Boolean(control && control.id === label.htmlFor && element.contains(control)),
      };
    });
    const labelForValues = labels.map((label) => label.htmlFor);
    const domIds = Array.from(element.querySelectorAll("[id]")).map((node) => node.id);
    return {
      inputCount: inputs.length,
      focusableInputCount: focusableInputs.length,
      focusableInputsWithoutIds: focusableInputs.filter((input) => !input.id).map((input) => ({ name: input.name, type: input.type })),
      hiddenInputsWithoutIds: inputs.filter((input) => input.type === "hidden" && !input.id).map((input) => ({ name: input.name, type: input.type })),
      ids,
      uniqueIds: new Set(ids).size === ids.length,
      allFocusableInputsHaveIds: ids.every(Boolean),
      duplicateFocusableIds: ids.filter((id, index) => id && ids.indexOf(id) !== index),
      labels,
      labelsResolveToOwnInput: labels.every((label) => label.pointsToOwnInput),
      labelForValuesUnique: new Set(labelForValues).size === labelForValues.length,
      everyVisibleInputHasOneLabel: inputs
        .filter((input) => input.type !== "hidden")
        .every((input) => input.labelCount === 1),
      domIdCount: domIds.length,
      duplicateDomIds: domIds.filter((id, index) => domIds.indexOf(id) !== index),
    };
  });
}

async function verifySignupTyping(page, dialog) {
  const email = dialog.getByLabel("Email address", { exact: true });
  const username = dialog.getByLabel("Username", { exact: true });
  const ids = await inspectInputIds(dialog);
  const emailId = await email.getAttribute("id");
  const usernameId = await username.getAttribute("id");
  const initial = {
    email: await email.inputValue(),
    username: await username.inputValue(),
  };
  const emailFocus = await typeReal(page, email, "msiyawanthu+test@gmail.com");
  const afterEmail = {
    email: await email.inputValue(),
    username: await username.inputValue(),
    activeId: await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.id : null)),
  };
  const usernameFocus = await typeReal(page, username, "audituser");
  const afterUsername = {
    email: await email.inputValue(),
    username: await username.inputValue(),
    activeId: await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.id : null)),
  };
  return {
    ids,
    emailId,
    usernameId,
    initial,
    emailFocus,
    afterEmail,
    usernameFocus,
    afterUsername,
    passed: ids.uniqueIds === true
      && ids.allFocusableInputsHaveIds === true
      && ids.labelsResolveToOwnInput === true
      && ids.labelForValuesUnique === true
      && ids.everyVisibleInputHasOneLabel === true
      && ids.duplicateDomIds.length === 0
      && afterEmail.email === "msiyawanthu+test@gmail.com"
      && afterEmail.username === ""
      && afterEmail.activeId === emailId
      && emailFocus.focusStayed === true
      && afterUsername.username === "audituser"
      && afterUsername.email === "msiyawanthu+test@gmail.com"
      && afterUsername.activeId === usernameId
      && usernameFocus.focusStayed === true,
  };
}

async function verifySignInTyping(page, dialog) {
  const username = dialog.getByLabel("Username", { exact: true });
  const password = dialog.getByLabel("Password", { exact: true });
  const usernameId = await username.getAttribute("id");
  const passwordId = await password.getAttribute("id");
  const usernameFocus = await typeReal(page, username, "focususer");
  const passwordFocus = await typeReal(page, password, "FocusPass123!");
  const values = {
    username: await username.inputValue(),
    password: await password.inputValue(),
    activeId: await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.id : null)),
  };
  return {
    usernameId,
    passwordId,
    usernameFocus,
    passwordFocus,
    values,
    passed: values.username === "focususer"
      && values.password === "FocusPass123!"
      && values.activeId === passwordId
      && usernameFocus.focusStayed === true
      && passwordFocus.focusStayed === true,
  };
}

async function verifyForgotTyping(page) {
  const email = page.getByLabel("Email address", { exact: true });
  const emailId = await email.getAttribute("id");
  const focus = await typeReal(page, email, "msiyawanthu+test@gmail.com");
  const values = {
    email: await email.inputValue(),
    activeId: await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.id : null)),
  };
  return {
    emailId,
    focus,
    values,
    passed: values.email === "msiyawanthu+test@gmail.com"
      && values.activeId === emailId
      && focus.focusStayed === true,
  };
}

async function collectRawI18nKeys(page, result) {
  const bodyText = await page.locator("body").innerText().catch(() => "");
  const keys = bodyText.match(
    /\b(?:errors|common|auth|wizard|station|ballot|roster|dispatch)\.[A-Za-z0-9_.-]+\b/gu,
  ) ?? [];
  result.regression.rawI18nKeys = [...new Set([...result.regression.rawI18nKeys, ...keys])];
}

async function runAuthUx1(page, viewport, result) {
  const data = {
    deepLinkOpened: false,
    signInStatus: null,
    signInError: null,
    signInErrorInsideDialog: false,
    step1CountFromError: null,
    step1Error: null,
    noticeError: null,
    step2CountFromError: null,
    step2Error: null,
    reopenedSignInError: null,
    secondSignInStatus: null,
    forgotPasswordUrl: null,
    forgotPasswordError: null,
    forgotPasswordDialogClosed: false,
    forgotTyping: null,
  };

  await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
  let dialog = page.getByRole("dialog");
  await dialog.waitFor({ state: "visible", timeout: 20_000 });
  data.deepLinkOpened = await dialog.getByRole("heading", { name: "Sign In", exact: true }).isVisible();

  await typeReal(page, dialog.getByLabel("Username", { exact: true }), "dummyuser");
  await typeReal(page, dialog.getByLabel("Password", { exact: true }), "WrongPass123!");
  const firstLoginResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/v1/host/auth/login",
    { timeout: 20_000 },
  );
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  const firstLogin = await firstLoginResponse;
  data.signInStatus = firstLogin.status();
  await dialog.getByRole("alert").waitFor({ state: "visible", timeout: 10_000 });
  data.signInError = await invalidErrorState(dialog);
  data.signInErrorInsideDialog = (await dialog.getByText(INVALID_CREDENTIALS, { exact: true }).count()) > 0;
  if (viewport.name === "desktop") {
    await page.screenshot({ path: resolve(screenshotsDirectory, "15-auth-signin-error-desktop.png") });
  }

  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible" });
  data.step1CountFromError = await countStepIndicator(dialog, 1);
  data.step1Error = await invalidErrorState(dialog);
  if (viewport.name === "desktop") {
    await page.screenshot({ path: resolve(screenshotsDirectory, "15-auth-signup-step1-no-error-desktop.png") });
  }

  await dialog.getByRole("button", { name: /Long-Term Account/u }).click();
  await dialog.getByRole("heading", { name: "Long-Term Account notice", exact: true }).waitFor({ state: "visible" });
  data.noticeError = await invalidErrorState(dialog);
  await dialog.getByRole("button", { name: "I understand, continue", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 2 of 2", exact: true }).waitFor({ state: "visible" });
  data.step2CountFromError = await countStepIndicator(dialog, 2);
  data.step2Error = await invalidErrorState(dialog);

  await page.keyboard.press("Escape");
  await page.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible" });
  data.reopenedSignInError = await invalidErrorState(dialog);

  await typeReal(page, dialog.getByLabel("Username", { exact: true }), "dummyuser");
  await typeReal(page, dialog.getByLabel("Password", { exact: true }), "WrongPass123!");
  const secondLoginResponse = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/v1/host/auth/login",
    { timeout: 20_000 },
  );
  await dialog.getByRole("button", { name: "Sign In", exact: true }).click();
  const secondLogin = await secondLoginResponse;
  data.secondSignInStatus = secondLogin.status();
  await dialog.getByRole("alert").waitFor({ state: "visible", timeout: 10_000 });

  await dialog.getByRole("link", { name: "Forgot password?", exact: true }).click();
  await page.waitForURL("**/forgot-password", { timeout: 15_000 });
  data.forgotPasswordUrl = new URL(page.url()).pathname;
  data.forgotPasswordDialogClosed = (await page.getByRole("dialog").count()) === 0;
  data.forgotPasswordError = await invalidErrorState(page);
  data.forgotTyping = await verifyForgotTyping(page);
  await collectRawI18nKeys(page, result);

  data.passed = data.deepLinkOpened === true
    && data.signInStatus === 401
    && data.signInError.visible === true
    && data.signInErrorInsideDialog === true
    && data.step1Error.visible === false
    && data.noticeError.visible === false
    && data.step2Error.visible === false
    && data.reopenedSignInError.visible === false
    && data.secondSignInStatus === 401
    && data.forgotPasswordUrl === "/forgot-password"
    && data.forgotPasswordError.visible === false
    && data.forgotPasswordDialogClosed === true
    && data.forgotTyping.passed === true;
  return data;
}

async function fieldErrors(dialog) {
  return dialog.evaluate((element) =>
    Array.from(element.querySelectorAll(".ui-field__error")).map((node) => node.textContent ?? ""),
  );
}

async function openSignupStepTwo(page, accountTypeLabel) {
  await page.goto(baseUrl, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Sign In / Sign Up" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible" });
  await dialog.getByRole("button", { name: "Sign Up", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 1 of 2", exact: true }).waitFor({ state: "visible" });
  const step1Count = await countStepIndicator(dialog, 1);
  const step1FieldErrorsOnArrival = await fieldErrors(dialog);
  await dialog.getByRole("button", { name: new RegExp(accountTypeLabel, "u") }).click();
  await dialog.getByRole("heading", { name: new RegExp(`${accountTypeLabel} notice`, "u") }).waitFor({ state: "visible" });
  await dialog.getByRole("button", { name: "I understand, continue", exact: true }).click();
  await dialog.getByRole("heading", { name: "Step 2 of 2", exact: true }).waitFor({ state: "visible" });
  const step2Count = await countStepIndicator(dialog, 2);
  const step2FieldErrorsOnArrival = await fieldErrors(dialog);
  return {
    dialog,
    step1Count,
    step2Count,
    step1FieldErrorsOnArrival,
    step2FieldErrorsOnArrival,
  };
}

async function runUx2AndUx3(page, viewport, result) {
  const accountTypes = [
    { key: "LONG_TERM", label: "Long-Term Account" },
    { key: "TEMPORARY", label: "Temporary Account" },
  ];
  const data = {
    step1Counts: [],
    step2Counts: [],
    fieldErrorsOnArrival: [],
    typing: [],
  };

  for (const accountType of accountTypes) {
    const {
      dialog,
      step1Count,
      step2Count,
      step1FieldErrorsOnArrival,
      step2FieldErrorsOnArrival,
    } = await openSignupStepTwo(page, accountType.label);
    data.step1Counts.push({ accountType: accountType.key, ...step1Count });
    data.step2Counts.push({ accountType: accountType.key, ...step2Count });
    data.fieldErrorsOnArrival = data.fieldErrorsOnArrival ?? [];
    data.fieldErrorsOnArrival.push({
      accountType: accountType.key,
      step1: step1FieldErrorsOnArrival,
      step2: step2FieldErrorsOnArrival,
    });
    if (viewport.name === "desktop" && accountType.key === "LONG_TERM") {
      await page.screenshot({ path: resolve(screenshotsDirectory, "15-auth-signup-step2-desktop.png") });
    }
    if (viewport.name === "mobile" && accountType.key === "LONG_TERM") {
      await page.screenshot({ path: resolve(screenshotsDirectory, "15-auth-signup-step2-mobile.png") });
    }
    const typing = await verifySignupTyping(page, dialog);
    data.typing.push({ accountType: accountType.key, ...typing });
    await collectRawI18nKeys(page, result);
    if (viewport.name === "desktop" && accountType.key === "LONG_TERM") {
      await page.screenshot({ path: resolve(screenshotsDirectory, "15-auth-email-typing-desktop.png") });
    }
    await page.keyboard.press("Escape");
    await page.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  }

  await page.goto(`${baseUrl}/?auth=signin`, { waitUntil: "networkidle" });
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("heading", { name: "Sign In", exact: true }).waitFor({ state: "visible" });
  data.signInTyping = await verifySignInTyping(page, dialog);
  await page.keyboard.press("Escape");

  data.passed = data.step1Counts.every((count) => count.visibleTextOccurrences <= 1 && count.domTextOccurrences <= 1)
    && data.step2Counts.every((count) => count.visibleTextOccurrences === 1 && count.domTextOccurrences === 1 && count.visibleLeafElementOccurrences === 1)
    && data.typing.every((typing) => typing.passed === true)
    && data.signInTyping.passed === true;
  return data;
}

async function main() {
  await mkdir(screenshotsDirectory, { recursive: true });
  await mkdir(temporaryDirectory, { recursive: true });

  const result = {
    startedAt: new Date().toISOString(),
    browser: `Chromium visible (headless: false) via ${chromePath}`,
    viewports,
    health: { directStatus: null, proxyStatus: null },
    environment: {
      appEnv: null,
      emailVerificationEnabled: null,
      originalRateLimitMultiplier: null,
      temporaryRateLimitMultiplier: 20,
      rateLimitRestored: false,
      portsClosedAfterStop: false,
      passwordHashConfig: null,
      backendRuntimeOverride: {
        applied: false,
        fileEdited: false,
        reason: "Reported before startup; no backend/.env.local hash setting was changed.",
      },
    },
    authUx1: [],
    authUx2AndUx3: [],
    regression: {
      consoleErrors: [],
      pageErrors: [],
      intentional401Responses: 0,
      suspenseWarnings: [],
      rawI18nKeys: [],
      overflow: [],
      passed: false,
    },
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
    result.environment.emailVerificationEnabled = originalEnvValues.get("ENABLE_EMAIL_VERIFICATION") === "true";
    const originalMultiplier = originalEnvValues.get("RATE_LIMIT_IP_MULTIPLIER");
    result.environment.originalRateLimitMultiplier = originalMultiplier === undefined ? "absent" : originalMultiplier;

    const configuredIterations = Number(originalEnvValues.get("PASSWORD_HASH_ITERATIONS"));
    const configuredMaxIterations = Number(originalEnvValues.get("PASSWORD_HASH_MAX_ITERATIONS"));
    const effectiveMaxIterations = Number.isFinite(configuredMaxIterations) && configuredMaxIterations > 0
      ? configuredMaxIterations
      : 5000;
    const hashConfigInconsistent = Number.isFinite(configuredIterations)
      && configuredIterations > effectiveMaxIterations;
    result.environment.passwordHashConfig = {
      inconsistent: hashConfigInconsistent,
      maxIterationsConfigured: Number.isFinite(configuredMaxIterations) && configuredMaxIterations > 0,
      runtimeOverrideApplied: hashConfigInconsistent,
      fileEdited: false,
    };
    result.environment.backendRuntimeOverride.applied = hashConfigInconsistent;
    if (hashConfigInconsistent) {
      result.environment.backendRuntimeOverride.reason =
        "backend/.env.local configures PASSWORD_HASH_ITERATIONS above the effective PASSWORD_HASH_MAX_ITERATIONS (schema default applies because the max is not set). Backend was started with a process-level PASSWORD_HASH_MAX_ITERATIONS matching the configured iterations; no file was edited.";
    }

    await writeFile(backendEnvPath, withRateLimitMultiplier(originalEnvBytes, 20));
    envModified = true;
    const modifiedEnvValues = parseEnvText((await readFile(backendEnvPath)).toString("utf8"));
    assert(modifiedEnvValues.get("RATE_LIMIT_IP_MULTIPLIER") === "20", "Temporary rate-limit multiplier was not applied.");

    const childEnvironment = {
      ...process.env,
      PATH: `${nodeBinDirectory}:${process.env.PATH ?? ""}`,
    };
    if (hashConfigInconsistent) {
      childEnvironment.PASSWORD_HASH_MAX_ITERATIONS = String(configuredIterations);
    }

    const backendLog = openSync(resolve(temporaryDirectory, "15-backend.log"), "w");
    backendProcess = spawn("pnpm", ["--dir", backendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", backendLog, backendLog],
    });
    closeSync(backendLog);

    const frontendLog = openSync(resolve(temporaryDirectory, "15-frontend.log"), "w");
    frontendProcess = spawn("pnpm", ["--dir", frontendDirectory, "dev"], {
      cwd: repoRoot,
      env: childEnvironment,
      detached: true,
      stdio: ["ignore", frontendLog, frontendLog],
    });
    closeSync(frontendLog);

    const directHealthStatus = await waitForHealth("http://127.0.0.1:8787/api/v1/health");
    const proxyHealthStatus = await waitForHealth(`${baseUrl}/api/v1/health`);
    result.health = { directStatus: directHealthStatus, proxyStatus: proxyHealthStatus };
    assert(directHealthStatus === 200 && proxyHealthStatus === 200, "Health checks did not both return HTTP 200.");
    await waitForHealth(baseUrl, 120_000).catch(() => undefined);

    browser = await launchAuditBrowser({ executablePath: chromePath });
    context = await browser.newContext({
      serviceWorkers: "block",
      viewport: { width: viewports[0].width, height: viewports[0].height },
    });
    page = await context.newPage();
    page.setDefaultTimeout(60_000);
    page.setDefaultNavigationTimeout(120_000);

    page.on("response", (response) => {
      if (response.status() === 429) result.rateLimit429Count += 1;
      if (response.status() === 401) result.regression.intentional401Responses += 1;
    });
    page.on("pageerror", (error) => {
      result.regression.pageErrors.push(sanitizedMessage(error.message));
    });
    page.on("console", (message) => {
      const text = sanitizedMessage(message.text());
      if (message.type() === "error") {
        result.regression.consoleErrors.push(text);
      }
      if (message.type() === "warning" && /(?:searchParams|params).*(?:Suspense|suspend)|(?:Suspense|suspend).*(?:searchParams|params)/iu.test(text)) {
        result.regression.suspenseWarnings.push(text);
      }
    });

    for (const viewport of viewports) {
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      const ux1 = await runAuthUx1(page, viewport, result);
      result.authUx1.push({ viewport: viewport.name, ...ux1 });

      const ux2AndUx3 = await runUx2AndUx3(page, viewport, result);
      result.authUx2AndUx3.push({ viewport: viewport.name, ...ux2AndUx3 });

      await page.goto(baseUrl, { waitUntil: "networkidle" });
      const overflow = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth,
      }));
      result.regression.overflow.push({ viewport: viewport.name, ...overflow });
      await collectRawI18nKeys(page, result);
    }

    const expected401ConsoleErrors = result.regression.consoleErrors.filter((text) =>
      /401|unauthorized|invalid.credentials|host\/auth\/login/iu.test(text)
    );
    const unexpectedConsoleErrors = result.regression.consoleErrors.filter((text) =>
      !/401|unauthorized|invalid.credentials|host\/auth\/login/iu.test(text)
    );
    result.regression.expected401ConsoleErrors = expected401ConsoleErrors;
    result.regression.unexpectedConsoleErrors = unexpectedConsoleErrors;

    const authUx1Passed = result.authUx1.length === viewports.length && result.authUx1.every((item) => item.passed === true);
    const authUx2AndUx3Passed = result.authUx2AndUx3.length === viewports.length
      && result.authUx2AndUx3.every((item) => item.passed === true);
    const mobileOverflow = result.regression.overflow.find((item) => item.viewport === "mobile");
    result.regression.passed = unexpectedConsoleErrors.length === 0
      && result.regression.pageErrors.length === 0
      && result.regression.suspenseWarnings.length === 0
      && result.regression.rawI18nKeys.length === 0
      && mobileOverflow?.horizontalOverflow === false;
    result.authUx1Passed = authUx1Passed;
    result.authUx2AndUx3Passed = authUx2AndUx3Passed;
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

    await writeFile(resultsPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  }

  console.log(JSON.stringify(result));
  console.log(`RATE_LIMIT_RESTORED: ${result.environment.rateLimitRestored ? "YES" : "NO"}`);
  if (result.errors.length > 0) process.exitCode = 1;
}

await main();
