import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { checkPage, launchAuditBrowser } from "../lib/browser-audit.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const baseUrl = "http://localhost:3000";
const route = "/dev/components";
const outputDirectory = resolve(here, "..", ".tmp");
const screenshotsDirectory = resolve(here, "..", "screenshots");
const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

function safeUrl(value) {
  const url = new URL(value);
  url.search = "";
  url.hash = "";
  return url.toString();
}

async function saveInteractionScreenshot(page, name) {
  const path = resolve(screenshotsDirectory, name);
  await page.screenshot({ path, fullPage: true });
  return `screenshots/${name}`;
}

async function auditViewport(browser, viewport) {
  const page = await browser.newPage();
  const loadConsoleDetails = [];
  const onLoadConsole = (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      const location = message.location();
      loadConsoleDetails.push({
        type: message.type(),
        text: message.text(),
        location: {
          url: location.url ? safeUrl(location.url) : "",
          lineNumber: location.lineNumber,
          columnNumber: location.columnNumber,
        },
      });
    }
  };
  page.on("console", onLoadConsole);
  const result = await checkPage(page, {
    name: "components",
    url: `${baseUrl}${route}`,
    viewport,
  });
  page.off("console", onLoadConsole);
  result.consoleDetails = loadConsoleDetails;
  const interactionEvents = {
    console: [],
    pageErrors: [],
    failedRequests: [],
    httpErrors: [],
  };
  const onConsole = (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      interactionEvents.console.push({
        type: message.type(),
        text: message.text(),
      });
    }
  };
  const onPageError = (error) => {
    interactionEvents.pageErrors.push({
      name: error.name,
      message: error.message,
    });
  };
  const onRequestFailed = (request) => {
    interactionEvents.failedRequests.push({
      url: safeUrl(request.url()),
      method: request.method(),
      failure: request.failure()?.errorText ?? "Request failed without an error message.",
    });
  };
  const onResponse = (response) => {
    if (response.status() >= 400) {
      interactionEvents.httpErrors.push({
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
    const componentSheet = page.locator(".component-sheet");
    const routeLoaded = (await componentSheet.count()) > 0;
    const visualChecks = routeLoaded
      ? await page.evaluate(() => {
          const rootStyle = getComputedStyle(document.documentElement);
          const bodyStyle = getComputedStyle(document.body);
          const headings = Array.from(
            document.querySelectorAll("h1, h2, h3"),
          ).map((heading) => ({
            text: heading.innerText,
            fontFamily: getComputedStyle(heading).fontFamily,
          }));
          const colors = {
            platinum: rootStyle.getPropertyValue("--color-platinum").trim(),
            alabaster: rootStyle.getPropertyValue("--color-alabaster").trim(),
            pacific: rootStyle.getPropertyValue("--color-pacific").trim(),
            carbon: rootStyle.getPropertyValue("--color-carbon").trim(),
            ochre: rootStyle.getPropertyValue("--color-ochre").trim(),
            canvas: bodyStyle.backgroundColor,
            primaryButton: (() => {
              const button = document.querySelector(
                ".component-sheet__section .ui-button",
              );
              return button
                ? {
                    background: getComputedStyle(button).backgroundColor,
                    color: getComputedStyle(button).color,
                  }
                : null;
            })(),
            outlinedButton: (() => {
              const button = document.querySelector(".ui-button--outlined");
              return button
                ? {
                    border: getComputedStyle(button).borderTopColor,
                    background: getComputedStyle(button).backgroundColor,
                  }
                : null;
            })(),
            disabledButton: (() => {
              const button = document.querySelector(
                ".component-sheet__section .ui-button:disabled",
              );
              return button
                ? {
                    background: getComputedStyle(button).backgroundColor,
                    border: getComputedStyle(button).borderTopColor,
                  }
                : null;
            })(),
            cardSurface: (() => {
              const card = document.querySelector(".ui-card");
              return card
                ? {
                    background: getComputedStyle(card).backgroundColor,
                    image: getComputedStyle(card).backgroundImage,
                    border: getComputedStyle(card).borderTopColor,
                  }
                : null;
            })(),
            fieldSurface: (() => {
              const field = document.querySelector(".ui-field__control");
              return field
                ? {
                    background: getComputedStyle(field).backgroundColor,
                    border: getComputedStyle(field).borderTopColor,
                  }
                : null;
            })(),
            errorFieldBorder: (() => {
              const control = document.querySelector(
                ".ui-field__control--error",
              );
              return control
                ? getComputedStyle(control).borderTopColor
                : null;
            })(),
            errorText: (() => {
              const error = document.querySelector(".ui-field__error");
              return error
                ? getComputedStyle(error).color
                : null;
            })(),
            errorBanner: (() => {
              const banner = document.querySelector(".ui-banner--error");
              return banner
                ? {
                    background: getComputedStyle(banner).backgroundColor,
                    color: getComputedStyle(banner).color,
                  }
                : null;
            })(),
          };
          const materialIcons = Array.from(document.fonts)
            .filter((face) => /material symbols outlined/i.test(face.family))
            .map((face) => ({ family: face.family, status: face.status }));
          const clippedText = Array.from(document.querySelectorAll("body *"))
            .filter((element) => {
              if (element.children.length > 0 || !element.innerText?.trim()) {
                return false;
              }
              const style = getComputedStyle(element);
              const clipped =
                element.scrollWidth > element.clientWidth + 2 ||
                element.scrollHeight > element.clientHeight + 2;
              return (
                clipped &&
                (style.overflowX === "hidden" ||
                  style.overflowX === "clip" ||
                  style.overflowY === "hidden" ||
                  style.overflowY === "clip" ||
                  style.textOverflow === "ellipsis" ||
                  style.whiteSpace === "nowrap")
              );
            })
            .map((element) => ({
              text: element.innerText.trim().slice(0, 100),
              tag: element.tagName.toLowerCase(),
              className:
                typeof element.className === "string" ? element.className : "",
              clientWidth: element.clientWidth,
              scrollWidth: element.scrollWidth,
              clientHeight: element.clientHeight,
              scrollHeight: element.scrollHeight,
            }));
          const clippedInputs = Array.from(
            document.querySelectorAll("input"),
          )
            .filter((input) => input.value)
            .map((input) => {
              const style = getComputedStyle(input);
              const canvas = document.createElement("canvas");
              const context = canvas.getContext("2d");
              if (context) context.font = style.font;
              const textWidth = context?.measureText(input.value).width ?? 0;
              const availableWidth =
                input.clientWidth -
                Number.parseFloat(style.paddingLeft) -
                Number.parseFloat(style.paddingRight);
              return {
                label:
                  input.labels?.[0]?.innerText?.trim() ??
                  input.getAttribute("aria-label") ??
                  "",
                value: input.value,
                clientWidth: input.clientWidth,
                textWidth: Math.round(textWidth),
                availableWidth: Math.round(availableWidth),
                clipped: textWidth > availableWidth + 1,
              };
            })
            .filter((input) => input.clipped);

          return {
            bodyFontFamily: bodyStyle.fontFamily,
            headings,
            commissionerOnBody: /commissioner/i.test(bodyStyle.fontFamily),
            commissionerOnHeadings: headings.every((heading) =>
              /commissioner/i.test(heading.fontFamily),
            ),
            materialIcons,
            colors,
            clippedText,
            clippedInputs,
          };
        })
      : null;

    if (!routeLoaded) {
      return {
        viewport,
        routeLoaded,
        pageCheck: result,
        visualChecks,
        interactions: [],
        interactionEvents,
      };
    }

    const interactions = [];
    const sections = page.locator(".component-sheet__section");

    const buttonSection = sections.nth(0);
    const buttons = await buttonSection.locator("button").all();
    const buttonResults = [];
    for (const button of buttons) {
      const name =
        (await button.getAttribute("aria-label")) ??
        (await button.innerText()).trim();
      const disabled = await button.isDisabled();
      if (!disabled) await button.click();
      buttonResults.push({ name, disabled, clicked: !disabled });
    }
    interactions.push({ component: "buttons", controls: buttonResults });

    const fieldsSection = sections.nth(1);
    const fieldControl = fieldsSection.locator(".ui-field__control").first();
    const nameInput = fieldControl.locator("input");
    const fieldBeforeFocus = await fieldControl.evaluate(
      (element) => getComputedStyle(element).borderTopColor,
    );
    await nameInput.focus();
    await page.waitForTimeout(250);
    const focusState = await nameInput.evaluate((input) => {
      const control = input.closest(".ui-field__control");
      return {
        activeElement: document.activeElement === input,
        matchesFocusWithin: control?.matches(":focus-within") ?? false,
        borderColor: control
          ? getComputedStyle(control).borderTopColor
          : null,
        boxShadow: control ? getComputedStyle(control).boxShadow : null,
      };
    });
    const fieldAfterFocus = await fieldControl.evaluate(
      (element) => getComputedStyle(element).borderTopColor,
    );
    const floatingLabel = await fieldControl.locator("label").evaluate((label) => {
      const style = getComputedStyle(label);
      return {
        text: label.textContent?.trim() ?? "",
        position: style.position,
        top: style.top,
        fontSize: style.fontSize,
        visible: label.getBoundingClientRect().height > 0,
      };
    });
    await nameInput.fill("UI audit");
    interactions.push({
      component: "outlined text field",
      beforeFocusBorder: fieldBeforeFocus,
      afterFocusBorder: fieldAfterFocus,
      focusState,
      floatingLabel,
    });

    const passwordInput = fieldsSection.locator('input[type="password"]').first();
    const passwordBefore = await passwordInput.getAttribute("type");
    await fieldsSection.getByRole("button", { name: "Show password" }).click();
    const passwordVisibleType = await fieldsSection
      .locator(".ui-field__control")
      .nth(2)
      .locator("input")
      .getAttribute("type");
    await fieldsSection.getByRole("button", { name: "Hide password" }).click();
    const passwordAfter = await fieldsSection
      .locator(".ui-field__control")
      .nth(2)
      .locator("input")
      .getAttribute("type");
    interactions.push({
      component: "password visibility",
      initialType: passwordBefore,
      visibleType: passwordVisibleType,
      hiddenType: passwordAfter,
      visibleToggleFound: passwordVisibleType === "text",
      hiddenToggleFound: passwordAfter === "password",
    });

    const feedbackSection = sections.nth(3);
    const chip = feedbackSection.locator('.ui-chip[aria-pressed="true"]').first();
    const chipBefore = await chip.getAttribute("aria-pressed");
    await chip.click();
    const chipAfter = await chip.getAttribute("aria-pressed");
    interactions.push({
      component: "selected chip",
      beforeClick: chipBefore,
      afterClick: chipAfter,
      clickLeavesSelectionUnchanged: chipBefore === chipAfter,
    });

    const snackbarBeforeClick = await page.locator(".ui-snackbar").count();
    await feedbackSection.getByRole("button", { name: "Show snackbar" }).click();
    await page.waitForTimeout(100);
    const snackbarCount = await page.locator(".ui-snackbar").count();
    const snackbarScreenshot = await saveInteractionScreenshot(
      page,
      `components-${viewport.name}-snackbar.png`,
    );
    interactions.push({
      component: "snackbar",
      visibleBeforeClick: snackbarBeforeClick,
      visibleCount: snackbarCount,
      message: await page.locator(".ui-snackbar").first().innerText(),
      screenshot: snackbarScreenshot,
    });

    const tabsSection = sections.nth(4);
    const tabs = tabsSection.getByRole("tab");
    const tabCount = await tabs.count();
    const selectedBefore = await tabs
      .evaluateAll((items) =>
        items
          .filter((item) => item.getAttribute("aria-selected") === "true")
          .map((item) => item.textContent?.trim()),
      );
    if (tabCount > 1) await tabs.nth(1).click();
    const selectedAfter = await tabs
      .evaluateAll((items) =>
        items
          .filter((item) => item.getAttribute("aria-selected") === "true")
          .map((item) => item.textContent?.trim()),
      );
    const tabPanel = await page.getByRole("tabpanel").innerText();
    interactions.push({
      component: "tabs",
      selectedBefore,
      selectedAfter,
      activePanel: tabPanel,
    });

    const dialogSection = sections.nth(2);
    const dialogCases = [
      { trigger: "Open confirmation", kind: "confirmation" },
      { trigger: "Open notice", kind: "notice" },
      { trigger: "Open form", kind: "form" },
      { trigger: "Open typed confirmation", kind: "typed-confirmation" },
      { trigger: "Open bottom sheet", kind: "bottom-sheet" },
      { trigger: "Accessible modal", kind: "modal" },
    ];
    for (const dialogCase of dialogCases) {
      await dialogSection.getByRole("button", { name: dialogCase.trigger }).click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor({ state: "visible", timeout: 5000 });
      const dialogTitle = await dialog.locator("h2").innerText();
      const backdrop = page.locator(".ui-dialog-backdrop");
      const backdropFilter = await backdrop.evaluate(
        (element) => getComputedStyle(element).backdropFilter,
      );
      const dialogBounds = await dialog.evaluate((element) => {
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
      let screenshot = null;
      if (dialogCase.kind === "bottom-sheet" || dialogCase.kind === "modal") {
        screenshot = await saveInteractionScreenshot(
          page,
          `components-${viewport.name}-${dialogCase.kind}.png`,
        );
      }
      await page.keyboard.press("Escape");
      let escapeTimeout = null;
      try {
        await dialog.waitFor({ state: "detached", timeout: 1500 });
      } catch (error) {
        escapeTimeout = error instanceof Error ? error.message : String(error);
      }
      interactions.push({
        component: dialogCase.kind,
        title: dialogTitle,
        backdropFilter,
        dialogBounds,
        closedByEscape: (await page.getByRole("dialog").count()) === 0,
        escapeTimeout,
        screenshot,
      });
    }

    const finalViewport = await page.evaluate(() => ({
      innerWidth: window.innerWidth,
      documentWidth: document.documentElement.scrollWidth,
      bodyWidth: document.body.scrollWidth,
      innerHeight: window.innerHeight,
      documentHeight: document.documentElement.scrollHeight,
    }));

    return {
      viewport,
      routeLoaded,
      pageCheck: result,
      visualChecks,
      interactions,
      interactionEvents,
      finalViewport,
    };
  } finally {
    page.off("console", onConsole);
    page.off("pageerror", onPageError);
    page.off("requestfailed", onRequestFailed);
    page.off("response", onResponse);
    await page.close();
  }
}

const browser = await launchAuditBrowser();
try {
  const report = {
    route,
    baseUrl,
    generatedAt: new Date().toISOString(),
    viewports: [],
  };
  for (const viewport of viewports) {
    report.viewports.push(await auditViewport(browser, viewport));
  }

  await mkdir(outputDirectory, { recursive: true });
  const resultsPath = resolve(outputDirectory, "01-components-results.json");
  await writeFile(resultsPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
  console.log(`Audit results written to ${resultsPath}`);
  for (const viewportResult of report.viewports) {
    console.log(
      `${viewportResult.viewport.name}: routeLoaded=${viewportResult.routeLoaded}, screenshot=${viewportResult.pageCheck.screenshot}`,
    );
  }
} finally {
  await browser.close();
}
