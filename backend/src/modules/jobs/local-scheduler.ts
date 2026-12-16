import type { AppConfig } from '../../config/env.js';
import type { Logger } from '../../core/logger.js';

export interface LocalSchedulerOptions {
  appEnv: AppConfig['appEnv'];
  enabled: boolean;
  pollIntervalMs: number;
  runJob: () => Promise<void>;
  logger: Logger;
  startupDelayMs?: number;
}

export class LocalScheduler {
  private readonly startupDelayMs: number;
  private intervalTimer: ReturnType<typeof setInterval> | undefined;
  private startupTimer: ReturnType<typeof setTimeout> | undefined;
  private active = false;
  private isRunning = false;
  private inFlight: Promise<void> | undefined;

  constructor(private readonly options: LocalSchedulerOptions) {
    this.startupDelayMs = options.startupDelayMs ?? 1000;

    if (!Number.isInteger(options.pollIntervalMs) || options.pollIntervalMs < 1000) {
      throw new Error('LOCAL_QUEUE_POLL_INTERVAL_MS must be an integer of at least 1000');
    }
    if (options.enabled && (options.appEnv === 'staging' || options.appEnv === 'production')) {
      throw new Error('ENABLE_LOCAL_SCHEDULER is not allowed in staging or production');
    }
  }

  start(): boolean {
    if (!this.options.enabled) return false;
    if (this.active) return true;

    this.active = true;
    this.startupTimer = setTimeout(() => {
      this.startupTimer = undefined;
      this.runTick();
    }, this.startupDelayMs);
    this.intervalTimer = setInterval(() => this.runTick(), this.options.pollIntervalMs);
    return true;
  }

  async stop(): Promise<void> {
    this.active = false;
    if (this.startupTimer !== undefined) {
      clearTimeout(this.startupTimer);
      this.startupTimer = undefined;
    }
    if (this.intervalTimer !== undefined) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = undefined;
    }
    await this.inFlight;
  }

  private runTick(): void {
    if (!this.active || this.isRunning) return;

    this.isRunning = true;
    this.inFlight = Promise.resolve()
      .then(() => this.options.runJob())
      .catch(() => {
        this.options.logger.error({
          event: 'jobs.local_scheduler.failed',
          errorCode: 'errors.internal'
        });
      })
      .finally(() => {
        this.isRunning = false;
        this.inFlight = undefined;
      });
  }
}
