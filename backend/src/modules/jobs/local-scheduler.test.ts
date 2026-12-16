import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Logger } from '../../core/logger.js';
import { LocalScheduler } from './local-scheduler.js';

function createLogger(): Logger {
  return {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn()
  };
}

describe('LocalScheduler', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('runs an enabled development job shortly after startup and on its interval', async () => {
    vi.useFakeTimers();
    const runJob = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const scheduler = new LocalScheduler({
      appEnv: 'development',
      enabled: true,
      pollIntervalMs: 5000,
      runJob,
      logger: createLogger()
    });

    expect(scheduler.start()).toBe(true);
    await vi.advanceTimersByTimeAsync(1000);
    expect(runJob).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(4000);
    expect(runJob).toHaveBeenCalledTimes(2);
    await scheduler.stop();
  });

  it('does not start when disabled and rejects unsafe environments', () => {
    const runJob = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const logger = createLogger();
    const disabled = new LocalScheduler({
      appEnv: 'development',
      enabled: false,
      pollIntervalMs: 5000,
      runJob,
      logger
    });

    expect(disabled.start()).toBe(false);
    expect(() =>
      new LocalScheduler({
        appEnv: 'staging',
        enabled: true,
        pollIntervalMs: 5000,
        runJob,
        logger
      })
    ).toThrow();
    expect(() =>
      new LocalScheduler({
        appEnv: 'production',
        enabled: true,
        pollIntervalMs: 5000,
        runJob,
        logger
      })
    ).toThrow();
    expect(runJob).not.toHaveBeenCalled();
  });

  it('skips overlapping ticks while a job is still running', async () => {
    vi.useFakeTimers();
    const resolveJobs: Array<() => void> = [];
    const runJob = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          resolveJobs.push(resolve);
        })
    );
    const scheduler = new LocalScheduler({
      appEnv: 'development',
      enabled: true,
      pollIntervalMs: 5000,
      runJob,
      logger: createLogger()
    });

    scheduler.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(runJob).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(5000);
    expect(runJob).toHaveBeenCalledTimes(1);

    resolveJobs[0]?.();
    await vi.advanceTimersByTimeAsync(4000);
    expect(runJob).toHaveBeenCalledTimes(2);
    resolveJobs[1]?.();
    await scheduler.stop();
  });

  it('logs only a safe error code and clears timers on stop after a failed tick', async () => {
    vi.useFakeTimers();
    const logger = createLogger();
    const runJob = vi.fn<() => Promise<void>>().mockRejectedValue(new Error('sensitive detail'));
    const scheduler = new LocalScheduler({
      appEnv: 'development',
      enabled: true,
      pollIntervalMs: 5000,
      runJob,
      logger
    });

    scheduler.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(logger.error).toHaveBeenCalledWith({
      event: 'jobs.local_scheduler.failed',
      errorCode: 'errors.internal'
    });

    await scheduler.stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
