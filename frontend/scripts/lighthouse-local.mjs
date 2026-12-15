import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { resolve } from "node:path";

const appUrl =
  process.env.LIGHTHOUSE_APP_URL ?? "http://localhost:3000";
const routes = [
  { name: "landing", path: "/" },
  { name: "voter-sign-in", path: "/s/lighthouse/vote" },
  { name: "open-ballot", path: "/s/lighthouse/ballot" },
];
const outputDir = resolve(process.cwd(), ".lighthouse");
mkdirSync(outputDir, { recursive: true });

const dev =
  process.env.LIGHTHOUSE_SERVER === "external"
    ? null
    : spawn(
        "pnpm",
        ["dev"],
        {
          cwd: process.cwd(),
          shell: true,
          env: {
            ...process.env,
            NEXT_PUBLIC_ENV: "staging",
            NEXT_PUBLIC_API_MODE: "direct",
            NEXT_PUBLIC_API_URL:
              process.env.PLAYWRIGHT_API_BASE ?? "http://localhost:8787",
            MOCK_PUBLIC_CONFIG: "1",
          },
          stdio: "inherit",
        },
      );

async function waitForServer() {
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(appUrl);
      if (response.ok) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 1_000));
  }
  throw new Error(`Local server did not become ready at ${appUrl}`);
}

async function main() {
  await waitForServer();
  const scores = {};
  for (const route of routes) {
    const outputPath = resolve(outputDir, `${route.name}.json`);
    rmSync(outputPath, { force: true });
    const result = spawnSync(
      "pnpm",
      [
        "dlx",
        "lighthouse@12.8.2",
        `${appUrl}${route.path}`,
        "--output=json",
        `--output-path=${outputPath}`,
        "--chrome-flags=--headless=new --no-sandbox",
        "--only-categories=performance,accessibility,best-practices,seo",
        "--quiet",
      ],
      {
        cwd: process.cwd(),
        shell: true,
        encoding: "utf8",
        env: process.env,
      },
    );
    if (result.status !== 0) {
      console.error(
        `Lighthouse UNVERIFIED for ${route.path}: ${result.stderr?.trim() || "Lighthouse could not run."}`,
      );
      continue;
    }
    try {
      const report = JSON.parse(readFileSync(outputPath, "utf8"));
      scores[route.name] = Object.fromEntries(
        Object.entries(report.categories).map(([key, value]) => [
          key,
          Math.round(value.score * 100),
        ]),
      );
    } catch (error) {
      console.error(
        `Lighthouse UNVERIFIED for ${route.path}: ${error instanceof Error ? error.message : "invalid report"}`,
      );
    }
  }
  console.log(JSON.stringify(scores, null, 2));
  dev?.kill("SIGTERM");
}

main().catch((error) => {
  dev?.kill("SIGTERM");
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
