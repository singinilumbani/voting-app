import type { AppConfig } from '../config/env.js';
import type { Logger } from '../core/logger.js';
import { BrevoProvider, ConsoleProvider, MailjetProvider, ResendProvider } from '../emails/providers.js';
import type { EmailProvider, EmailProviderKey, EmailProviderResult, EmailMessage } from '../emails/types.js';
import { decryptEmailPayload, encryptEmailPayload } from '../emails/crypto.js';
import type { EmailRepository } from '../repositories/email.repository.js';
import {
  hostVerifyEmail,
  hostResetPassword,
  hostTemporaryPurgeWarning,
  hostInactivityWarning,
  votingInvitation
} from '../emails/templates/index.js';

export type HostEmailTemplateKey =
  | 'host.verify_email'
  | 'host.reset_password'
  | 'host.temporary_purge_warning'
  | 'host.inactivity_warning';

export interface EmailService {
  send(key: HostEmailTemplateKey, recipient: string, values: { link: string }): Promise<void>;
}

export class EmailDeliveryError extends Error {
  constructor() {
    super('Host email delivery failed');
    this.name = 'EmailDeliveryError';
  }
}

interface EmailTemplate {
  subject: string;
  body?: string;
  text: string;
  html: string;
}

const templates: Record<HostEmailTemplateKey, EmailTemplate> = {
  'host.verify_email': {
    subject: 'Verify your host account',
    body: 'Confirm your host account using this link: {{link}}',
    text: 'Confirm your host account using this link: {{link}}',
    html: '<p>Confirm your host account using this link: {{link}}</p>'
  },
  'host.reset_password': {
    subject: 'Reset your host password',
    body: 'Reset your host account password using this link: {{link}}',
    text: 'Reset your host account password using this link: {{link}}',
    html: '<p>Reset your host account password using this link: {{link}}</p>'
  },
  'host.temporary_purge_warning': {
    subject: 'Your temporary host account will be deleted soon',
    body: 'Your temporary host account and associated election data are scheduled for deletion in 48 hours. Review your account and export any reports you need: {{link}}',
    text: 'Your temporary host account and associated election data are scheduled for deletion in 48 hours. Review your account and export any reports you need: {{link}}',
    html: '<p>Your temporary host account and associated election data are scheduled for deletion in 48 hours.</p><p>{{link}}</p>'
  },
  'host.inactivity_warning': {
    subject: 'Your host account is inactive',
    body: 'Your host account has been inactive for five months. Log in within the next month to keep it active: {{link}}',
    text: 'Your host account has been inactive for five months. Log in within the next month to keep it active: {{link}}',
    html: '<p>Your host account has been inactive for five months. Log in within the next month to keep it active.</p><p>{{link}}</p>'
  }
};

export class ConsoleEmailService implements EmailService {
  constructor(private readonly logger: Logger) {}

  async send(
    key: HostEmailTemplateKey,
    recipient: string,
    values: { link: string }
  ): Promise<void> {
    void recipient;
    void values;
    this.logger.info({
      event: 'email.console',
      templateKey: key,
      subject: templates[key].subject,
      body: (templates[key].body ?? templates[key].text).replace('{{link}}', '[REDACTED]')
    });
  }
}

export class BrevoEmailService implements EmailService {
  constructor(
    private readonly apiKey: string,
    private readonly sender: string,
    private readonly logger: Logger,
    private readonly fetcher: typeof fetch = fetch
  ) {
    if (!apiKey) {
      throw new Error('BREVO_API_KEY is required for Brevo email delivery');
    }
  }

  async send(
    key: HostEmailTemplateKey,
    recipient: string,
    values: { link: string }
  ): Promise<void> {
    const template = templates[key];
    let response: Response;
    try {
      response = await this.fetcher('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': this.apiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          sender: { email: this.sender },
          to: [{ email: recipient }],
          subject: template.subject,
          textContent: (template.body ?? template.text).replace('{{link}}', values.link)
        })
      });
    } catch (error) {
      this.logger.error({
        event: 'email.brevo.delivery_failed',
        errorType: error instanceof Error ? error.name : 'unknown'
      });
      throw new EmailDeliveryError();
    }

    if (!response.ok) {
      this.logger.error({ event: 'email.brevo.delivery_failed', statusCode: response.status });
      throw new EmailDeliveryError();
    }
  }
}

export function createEmailService(
  config: AppConfig,
  logger: Logger,
  repository?: EmailRepository
): EmailService {
  if (repository) return new EmailDispatcherService(config, repository, logger);
  return new LegacyDispatcherEmailService(config, logger);
}

export class LegacyDispatcherEmailService implements EmailService {
  private readonly providers: Record<EmailProviderKey['provider'], EmailProvider>;

  constructor(
    private readonly config: AppConfig,
    private readonly logger: Logger,
    private readonly fetcher: typeof fetch = fetch
  ) {
    this.providers = {
      console: new ConsoleProvider(logger),
      brevo: new BrevoProvider(fetcher),
      resend: new ResendProvider(fetcher),
      mailjet: new MailjetProvider(fetcher)
    };
  }

  async send(key: HostEmailTemplateKey, recipient: string, values: { link: string }): Promise<void> {
    const template = renderHostTemplate(key, values);
    const configured = this.config.emailProviderKeys[0];
    if (!configured) {
      await this.providers.console.send(
        { to: recipient, subject: template.subject, text: template.text, html: template.html, templateKey: key, priority: 'HOST' },
        { id: 'console', provider: 'console', apiKey: '', from: 'noreply@example.test', dailyLimit: 1000 }
      );
      return;
    }
    const result = await this.providers[configured.provider].send(
      { to: recipient, subject: template.subject, text: template.text, html: template.html, templateKey: key, priority: 'HOST' },
      configured
    );
    if (result.outcome !== 'SENT') throw new EmailDeliveryError();
  }
}

export interface EmailQueueJob {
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

export class EmailDispatcherService {
  private readonly providers: Record<EmailProviderKey['provider'], EmailProvider>;

  constructor(
    private readonly config: AppConfig,
    private readonly repository: EmailRepository,
    private readonly logger: Logger,
    private readonly fetcher: typeof fetch = fetch
  ) {
    this.providers = {
      console: new ConsoleProvider(logger),
      brevo: new BrevoProvider(fetcher),
      resend: new ResendProvider(fetcher),
      mailjet: new MailjetProvider(fetcher)
    };
  }

  async send(key: HostEmailTemplateKey, recipient: string, values: { link: string }): Promise<void> {
    const template = renderHostTemplate(key, values);
    await this.enqueue({
      kind: 'HOST',
      recipientReference: recipient,
      templateKey: key,
      payload: { link: values.link },
      priority: 'HOST',
      message: {
        to: recipient,
        subject: template.subject,
        text: template.text,
        html: template.html,
        templateKey: key,
        priority: 'HOST'
      }
    });
  }

  async enqueueInvitation(input: {
    stationId: string;
    recipientReference: string;
    recipient: string;
    groupName: string;
    votingLink: string;
    token: string;
    votingWindow: string;
  }): Promise<void> {
    const template = votingInvitation({
      groupName: input.groupName,
      votingLink: input.votingLink,
      token: input.token,
      votingWindow: input.votingWindow
    });
    await this.enqueue({
      kind: 'INVITATION',
      stationId: input.stationId,
      recipientReference: input.recipientReference,
      templateKey: 'roster.voting_invitation',
      payload: {
        token: input.token,
        recipient: input.recipient,
        groupName: input.groupName,
        votingLink: input.votingLink,
        votingWindow: input.votingWindow
      },
      priority: 'INVITATION',
      message: {
        to: input.recipient,
        subject: template.subject,
        text: template.text,
        html: template.html,
        templateKey: 'roster.voting_invitation',
        priority: 'INVITATION'
      }
    });
  }

  async processEmailQueue(batchSize = 20): Promise<{ sent: number; failed: number; retried: number }> {
    const bounded = Math.max(1, Math.min(batchSize, 20));
    const now = new Date();
    await this.syncKeyPool(now);
    const jobs = await this.repository.claimJobs(now, bounded);
    const result = { sent: 0, failed: 0, retried: 0 };
    for (const job of jobs) {
      const leaseUntil = new Date(now.getTime() + 60_000);
      const claimed = await this.repository.claimJob(job.id, now, leaseUntil);
      if (!claimed) continue;
      const secret = this.config.emailPayloadSecret;
      if (!secret) {
        await this.repository.permanentFailure(job.id, claimed.attempts + 1, 'errors.email.payload_secret_missing');
        if (claimed.kind === 'INVITATION') {
          await this.repository.failedInvitation(claimed.recipientReference, 'errors.email.payload_secret_missing');
        }
        result.failed += 1;
        continue;
      }

      let payload: { recipient?: string; link?: string; token?: string };
      try {
        payload = claimed.encryptedPayload
          ? await decryptEmailPayload(secret, claimed.encryptedPayload)
          : {};
      } catch {
        await this.repository.permanentFailure(job.id, claimed.attempts + 1, 'errors.email.payload_invalid');
        if (claimed.kind === 'INVITATION') {
          await this.repository.failedInvitation(claimed.recipientReference, 'errors.email.payload_invalid');
        }
        result.failed += 1;
        continue;
      }

      const recipient = payload.recipient ?? claimed.recipientReference;
      const template = renderQueueTemplate(claimed.templateKey, payload);
      const message: EmailMessage = {
        to: recipient,
        subject: template.subject,
        text: template.text,
        html: template.html,
        templateKey: claimed.templateKey,
        priority: claimed.kind === 'HOST' ? 'HOST' : 'INVITATION'
      };
      const sendResult = await this.sendWithFailover(message, now);
      if (sendResult.outcome === 'SENT') {
        await this.repository.sent(claimed.id);
        if (claimed.kind === 'INVITATION') {
          await this.repository.sentInvitation(claimed.recipientReference, now);
        }
        result.sent += 1;
      } else if (sendResult.outcome === 'PERMANENT_ERROR') {
        await this.repository.permanentFailure(claimed.id, claimed.attempts + 1, 'errors.email.permanent');
        if (claimed.kind === 'INVITATION') {
          await this.repository.failedInvitation(claimed.recipientReference, 'errors.email.permanent');
        }
        result.failed += 1;
      } else {
        const attempts = claimed.attempts + 1;
        if (attempts >= 5) {
          await this.repository.permanentFailure(claimed.id, attempts, 'errors.email.permanent');
          if (claimed.kind === 'INVITATION') {
            await this.repository.failedInvitation(claimed.recipientReference, 'errors.email.permanent');
          }
          result.failed += 1;
        } else {
          const delay = 60_000 * 2 ** (attempts - 1);
          await this.repository.temporaryFailure(claimed.id, attempts, new Date(now.getTime() + delay), 'errors.email.temporary');
          result.retried += 1;
        }
      }
    }
    return result;
  }

  async estimatedDailyCapacity(): Promise<number> {
    const rows = await this.repository.listKeys();
    return rows.reduce(
      (sum, row) => sum + Math.max(0, row.dailyLimit - row.sentInWindow),
      0
    );
  }

  private async enqueue(input: {
    kind: 'HOST' | 'INVITATION';
    stationId?: string;
    recipientReference: string;
    templateKey: string;
    payload: unknown;
    priority: 'HOST' | 'INVITATION';
    message: EmailMessage;
  }): Promise<void> {
    const secret = this.config.emailPayloadSecret;
    if (!secret) throw new EmailDeliveryError();
    await this.syncKeyPool(new Date());
    await this.repository.enqueue({
      kind: input.kind,
      ...(input.stationId ? { stationId: input.stationId } : {}),
      recipientReference: input.recipientReference,
      templateKey: input.templateKey,
      encryptedPayload: await encryptEmailPayload(secret, input.payload),
      priority: input.priority === 'HOST' ? 0 : 1,
      status: 'QUEUED',
      attempts: 0,
      nextAttemptAt: new Date()
    });
  }

  private async syncKeyPool(now: Date): Promise<void> {
    await this.repository.syncKeys(
      this.config.emailProviderKeys.map((key) => ({
        id: key.id,
        provider: key.provider.toUpperCase() as 'BREVO' | 'RESEND' | 'MAILJET' | 'CONSOLE',
        dailyLimit: key.dailyLimit,
        sentInWindow: 0,
        windowStartedAt: now,
        enabled: true
      }))
    );
  }

  private async sendWithFailover(message: EmailMessage, now: Date): Promise<EmailProviderResult> {
    const rows = await this.repository.listKeys();
    const configured = new Map(this.config.emailProviderKeys.map((key) => [key.id, key]));
    const candidates = rows
      .filter((row) => row.enabled)
      .filter((row) => !row.cooldownUntil || row.cooldownUntil <= now)
      .filter((row) => row.sentInWindow < row.dailyLimit)
      .sort((left, right) =>
        left.sentInWindow / left.dailyLimit - right.sentInWindow / right.dailyLimit
      );

    for (const row of candidates) {
      const key = configured.get(row.id);
      if (!key) continue;
      const result = await this.providers[key.provider].send(message, key);
      if (result.outcome === 'SENT') {
        await this.repository.incrementKey(row.id, now);
        return result;
      }
      if (result.outcome === 'RATE_LIMITED') {
        const cooldown = result.retryAfterSeconds
          ? new Date(now.getTime() + result.retryAfterSeconds * 1000)
          : nextUtcMidnight(now);
        await this.repository.markKeyCooldown(row.id, cooldown);
        continue;
      }
      if (result.outcome === 'PERMANENT_ERROR') return result;
      return result;
    }
    return { outcome: 'TEMPORARY_ERROR' };
  }
}

function renderHostTemplate(key: HostEmailTemplateKey, values: { link: string }) {
  switch (key) {
    case 'host.verify_email':
      return hostVerifyEmail(values);
    case 'host.reset_password':
      return hostResetPassword(values);
    case 'host.temporary_purge_warning':
      return hostTemporaryPurgeWarning(values);
    case 'host.inactivity_warning':
      return hostInactivityWarning(values);
  }
}

function renderQueueTemplate(
  templateKey: string,
  payload: { link?: string; token?: string; groupName?: string; votingLink?: string; votingWindow?: string }
): EmailTemplate {
  switch (templateKey) {
    case 'host.verify_email':
      return hostVerifyEmail({ link: payload.link ?? '' });
    case 'host.reset_password':
      return hostResetPassword({ link: payload.link ?? '' });
    case 'host.temporary_purge_warning':
      return hostTemporaryPurgeWarning({ link: payload.link ?? '' });
    case 'host.inactivity_warning':
      return hostInactivityWarning({ link: payload.link ?? '' });
    case 'roster.voting_invitation':
      return votingInvitation({
        groupName: payload.groupName ?? '',
        votingLink: payload.votingLink ?? '',
        token: payload.token ?? '',
        votingWindow: payload.votingWindow ?? ''
      });
    default:
      return { subject: 'Email', text: '', html: '' };
  }
}

function nextUtcMidnight(now: Date): Date {
  const midnight = new Date(now);
  midnight.setUTCHours(24, 0, 0, 0);
  return midnight;
}
