export type EmailPriority = 'HOST' | 'INVITATION';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html: string;
  templateKey: string;
  priority: EmailPriority;
}

export type EmailProviderResult =
  | { outcome: 'SENT' }
  | { outcome: 'RATE_LIMITED'; retryAfterSeconds?: number }
  | { outcome: 'TEMPORARY_ERROR'; retryAfterSeconds?: number }
  | { outcome: 'PERMANENT_ERROR' };

export interface EmailProvider {
  send(message: EmailMessage, key: EmailProviderKey): Promise<EmailProviderResult>;
}

export interface EmailProviderKey {
  id: string;
  provider: 'brevo' | 'resend' | 'mailjet' | 'console';
  apiKey: string;
  apiSecret?: string;
  from: string;
  dailyLimit: number;
}
