import { afterEach, describe, expect, it, vi } from "vitest";

const { workerStart } = vi.hoisted(() => ({
  workerStart: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/mocks/browser", () => ({
  worker: { start: workerStart },
}));

import { startMockWorker } from "./mock-worker";

afterEach(() => {
  delete window.__voteAppMockWorkerStart;
  workerStart.mockReset();
  workerStart.mockResolvedValue(undefined);
  vi.resetModules();
});

describe("startMockWorker", () => {
  it("starts once across repeated calls and module reloads", async () => {
    await startMockWorker();
    vi.resetModules();
    const { startMockWorker: startAfterReload } = await import("./mock-worker");
    await startAfterReload();

    expect(workerStart).toHaveBeenCalledOnce();
    expect(workerStart).toHaveBeenCalledWith({
      onUnhandledFrame: "bypass",
    });
  });
});
