declare global {
  interface Window {
    __voteAppMockWorkerStart?: Promise<void>;
  }
}

export async function startMockWorker(): Promise<void> {
  if (typeof window === "undefined") return;
  if (window.__voteAppMockWorkerStart) {
    return window.__voteAppMockWorkerStart;
  }

  const startPromise = import("@/mocks/browser")
    .then(async ({ worker }) => {
      await worker.start({ onUnhandledFrame: "bypass" });
    })
    .catch((error: unknown) => {
      if (window.__voteAppMockWorkerStart === startPromise) {
        delete window.__voteAppMockWorkerStart;
      }
      throw error;
    });
  window.__voteAppMockWorkerStart = startPromise;
  return startPromise;
}
