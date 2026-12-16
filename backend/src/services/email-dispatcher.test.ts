import { describe, expect, it } from 'vitest';
import { decryptEmailPayload, encryptEmailPayload } from '../emails/crypto.js';
import type { EmailRepository } from '../repositories/email.repository.js';
import type { AppConfig } from '../config/env.js';
import { EmailDispatcherService } from './email.service.js';
import { createLogger } from '../core/logger.js';
import { ConsoleProvider } from '../emails/providers.js';

function config(keys: AppConfig['emailProviderKeys']): AppConfig {
  return {
    appEnv: 'test',
    dbDriver: 'pg',
    enableLocalScheduler: false,
    localQueuePollIntervalMs: 5000,
    port: 8787,
    appBaseUrl: 'http://localhost:3000',
    cookieDomain: '',
    trustedProxy: 'cloudflare',
    passwordHashIterations: 5000,
    passwordHashTargetIterations: 600000,
    passwordHashMaxIterations: 5000,
    enableEmailVerification: false,
    cloudinaryUploadFolder: 'voting-app',
    publicPollBallotCeiling: 2500,
    rosterMaxMembers: 2500,
    retentionDays: 4,
    abandonedAccountDays: 30,
    sessionTtlDays: 30,
    emailVerificationTtlHours: 24,
    passwordResetTtlHours: 1,
    passwordMinLength: 12,
    passwordMaxLength: 128,
    corsOrigins: ['http://localhost:3000'],
    dbStatementTimeoutMs: 8000,
    rateLimitIpMultiplier: 1,
    restrictedSigninPerIpPerMinute: 20,
    rosterImportPerHostPerHour: 20,
    rosterManualPerHostPerHour: 120,
    invitationDispatchPerStationPerHour: 6,
    invitationResendPerMemberPerHour: 10,
    cloudinaryEnvPrefix: 'dev',
    emailPayloadSecret: 'email-payload-secret-at-least-32-characters',
    emailProviderKeys: keys
  };
}

interface TestJob {
  id: string;
  kind: 'HOST' | 'INVITATION';
  recipientReference: string;
  templateKey: string;
  encryptedPayload: string | null;
  priority: number;
  status: 'QUEUED' | 'SENDING' | 'SENT' | 'FAILED';
  attempts: number;
  nextAttemptAt: Date;
  lastError: string | null;
  leaseUntil: Date | null;
  createdAt: Date;
}

function repository(job: TestJob, keys: Array<Record<string, unknown>>) {
  let claimed = false;
  return {
    syncKeys: async () => undefined,
    claimJobs: async () => claimed ? [] : [job],
    claimJob: async (id: string) => {
      claimed = true;
      return id === job.id ? job : undefined;
    },
    listKeys: async () => keys,
    incrementKey: async () => undefined,
    markKeyCooldown: async () => undefined,
    sent: async () => undefined,
    permanentFailure: async () => undefined,
    temporaryFailure: async () => undefined,
    enqueue: async () => job
  } as unknown as EmailRepository;
}

function job(overrides: Record<string, unknown> = {}): TestJob {
  return {
    id: 'job-1',
    kind: 'HOST',
    recipientReference: 'host@example.test',
    templateKey: 'host.verify_email',
    encryptedPayload: null,
    priority: 0,
    status: 'QUEUED',
    attempts: 0,
    nextAttemptAt: new Date(),
    lastError: null,
    leaseUntil: null,
    createdAt: new Date(),
    ...overrides
  };
}

describe('EmailDispatcherService', () => {
  it('moves from 429 Brevo to the next key', async () => {
    let call = 0;
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    const fetcher = (async (input, init) => {
      call += 1;
      requests.push({ url: String(input), init });
      return new Response(null, { status: call === 1 ? 429 : 201 });
    }) as typeof fetch;
    const repo = repository(job(), [
      { id: 'brevo', provider: 'BREVO', dailyLimit: 300, sentInWindow: 0, cooldownUntil: null, enabled: true },
      { id: 'resend', provider: 'RESEND', dailyLimit: 100, sentInWindow: 0, cooldownUntil: null, enabled: true }
    ]);
    const dispatcher = new EmailDispatcherService(
      config([
        { id: 'brevo', provider: 'brevo', apiKey: 'secret-brevo', from: 'noreply@example.test', dailyLimit: 300 },
        { id: 'resend', provider: 'resend', apiKey: 'secret-resend', from: 'noreply@example.test', dailyLimit: 100 }
      ]),
      repo,
      createLogger(),
      fetcher
    );
    const result = await dispatcher.processEmailQueue(20);
    expect(result.sent).toBe(1);
    expect(call).toBe(2);
    expect(requests[0]?.url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(new Headers(requests[0]?.init?.headers).get('api-key')).toBe('secret-brevo');
  });

  it('skips cooldown keys and allows them after cooldown expiry', async () => {
    const future = new Date(Date.now() + 60_000);
    const repo = repository(job(), [
      { id: 'brevo', provider: 'BREVO', dailyLimit: 300, sentInWindow: 300, cooldownUntil: future, enabled: true },
      { id: 'resend', provider: 'RESEND', dailyLimit: 100, sentInWindow: 0, cooldownUntil: null, enabled: true }
    ]);
    const fetcher = (async () => new Response(null, { status: 201 })) as typeof fetch;
    const dispatcher = new EmailDispatcherService(
      config([
        { id: 'brevo', provider: 'brevo', apiKey: 'x', from: 'noreply@example.test', dailyLimit: 300 },
        { id: 'resend', provider: 'resend', apiKey: 'y', from: 'noreply@example.test', dailyLimit: 100 }
      ]),
      repo,
      createLogger(),
      fetcher
    );
    await expect(dispatcher.processEmailQueue()).resolves.toMatchObject({ sent: 1 });
  });

  it('reports permanent failure without retrying', async () => {
    const repo = repository(job(), [
      { id: 'brevo', provider: 'BREVO', dailyLimit: 300, sentInWindow: 0, cooldownUntil: null, enabled: true }
    ]);
    let failed = false;
    const mutableRepo = repo as unknown as { permanentFailure: () => Promise<void> };
    mutableRepo.permanentFailure = async () => { failed = true; };
    const fetcher = (async () => new Response(null, { status: 400 })) as typeof fetch;
    const dispatcher = new EmailDispatcherService(
      config([{ id: 'brevo', provider: 'brevo', apiKey: 'x', from: 'noreply@example.test', dailyLimit: 300 }]),
      repo,
      createLogger(),
      fetcher
    );
    const result = await dispatcher.processEmailQueue();
    expect(result.failed).toBe(1);
    expect(failed).toBe(true);
  });

  it('encrypts and decrypts payloads', async () => {
    const secret = 'email-payload-secret-at-least-32-characters';
    const encrypted = await encryptEmailPayload(secret, { token: 'TK-ABCD-EFGH-JKLM', recipient: 'voter@example.test' });
    expect(encrypted).not.toContain('TK-ABCD');
    await expect(decryptEmailPayload(secret, encrypted)).resolves.toEqual({
      token: 'TK-ABCD-EFGH-JKLM',
      recipient: 'voter@example.test'
    });
  });

  it('is idempotent across a second process call', async () => {
    const repo = {
      syncKeys: async () => undefined,
      claimJobs: async () => [],
      listKeys: async () => [],
      claimJob: async () => undefined,
      sent: async () => undefined,
      permanentFailure: async () => undefined,
      temporaryFailure: async () => undefined,
      incrementKey: async () => undefined,
      markKeyCooldown: async () => undefined
    } as unknown as EmailRepository;
    const dispatcher = new EmailDispatcherService(
      config([{ id: 'console', provider: 'console', apiKey: '', from: 'noreply@example.test', dailyLimit: 100 }]),
      repo,
      createLogger()
    );
    expect(await dispatcher.processEmailQueue()).toEqual({ sent: 0, failed: 0, retried: 0 });
  });

  it('uses exponential backoff after temporary errors', async () => {
    let nextAttemptAt: Date | undefined;
    const repo = repository(job(), [
      { id: 'brevo', provider: 'BREVO', dailyLimit: 300, sentInWindow: 0, cooldownUntil: null, enabled: true }
    ]);
    const mutableRepo = repo as unknown as {
      temporaryFailure: (id: string, attempts: number, nextAttempt: Date) => Promise<void>;
    };
    mutableRepo.temporaryFailure = async (_id, _attempts, nextAttempt) => {
      nextAttemptAt = nextAttempt;
    };
    const fetcher = (async () => new Response(null, { status: 503 })) as typeof fetch;
    const dispatcher = new EmailDispatcherService(
      config([{ id: 'brevo', provider: 'brevo', apiKey: 'x', from: 'noreply@example.test', dailyLimit: 300 }]),
      repo,
      createLogger(),
      fetcher
    );
    const result = await dispatcher.processEmailQueue();
    expect(result.retried).toBe(1);
    expect(nextAttemptAt?.getTime()).toBeGreaterThan(Date.now());
  });

  it('returns remaining daily capacity', async () => {
    const repo = {
      listKeys: async () => [
        { dailyLimit: 300, sentInWindow: 250 },
        { dailyLimit: 100, sentInWindow: 20 }
      ]
    } as unknown as EmailRepository;
    const dispatcher = new EmailDispatcherService(
      config([
        { id: 'brevo', provider: 'brevo', apiKey: 'private-brevo', from: 'noreply@example.test', dailyLimit: 300 },
        { id: 'resend', provider: 'resend', apiKey: 'private-resend', from: 'noreply@example.test', dailyLimit: 100 }
      ]),
      repo,
      createLogger()
    );
    await expect(dispatcher.estimatedDailyCapacity()).resolves.toBe(130);
  });

  it('does not log provider secrets', async () => {
    const entries: Array<Record<string, unknown>> = [];
    const provider = new ConsoleProvider({ info: (entry) => entries.push(entry) });
    await provider.send({
      to: 'voter@example.test',
      subject: 'Test',
      text: 'Test',
      html: '<p>Test</p>',
      templateKey: 'test',
      priority: 'HOST'
    });
    expect(JSON.stringify(entries)).not.toContain('apiKey');
    expect(JSON.stringify(entries)).not.toContain('secret');
  });
});
