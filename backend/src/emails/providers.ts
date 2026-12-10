import type { EmailMessage, EmailProvider, EmailProviderKey, EmailProviderResult } from './types.js';

function classify(response: Response, retryAfter?: number): EmailProviderResult {
  if (response.status === 429) return { outcome: 'RATE_LIMITED', retryAfterSeconds: retryAfter };
  if (response.status >= 500) return { outcome: 'TEMPORARY_ERROR', retryAfterSeconds: retryAfter };
  if (response.status >= 400) return { outcome: 'PERMANENT_ERROR' };
  return { outcome: 'SENT' };
}

function retryAfter(response: Response): number | undefined {
  const value = response.headers.get('retry-after');
  if (!value) return undefined;
  const seconds = Number(value);
  return Number.isFinite(seconds) && seconds >= 0 ? seconds : undefined;
}

async function fetchResult(fetcher: typeof fetch, url: string, init: RequestInit): Promise<EmailProviderResult> {
  let response: Response;
  try {
    response = await fetcher(url, init);
  } catch {
    return { outcome: 'TEMPORARY_ERROR' };
  }
  return classify(response, retryAfter(response));
}

export class BrevoProvider implements EmailProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}
  send(message: EmailMessage, key: EmailProviderKey) {
    return fetchResult(this.fetcher, 'https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key.apiKey, 'content-type': 'application/json' },
      body: JSON.stringify({
        sender: { email: key.from },
        to: [{ email: message.to }],
        subject: message.subject,
        textContent: message.text,
        htmlContent: message.html
      })
    });
  }
}

export class ResendProvider implements EmailProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}
  send(message: EmailMessage, key: EmailProviderKey) {
    return fetchResult(this.fetcher, 'https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        authorization: `Bearer ${key.apiKey}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        from: key.from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html
      })
    });
  }
}

export class MailjetProvider implements EmailProvider {
  constructor(private readonly fetcher: typeof fetch = fetch) {}
  send(message: EmailMessage, key: EmailProviderKey): Promise<EmailProviderResult> {
    if (!key.apiSecret) return Promise.resolve({ outcome: 'PERMANENT_ERROR' as const });
    return fetchResult(this.fetcher, 'https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: {
        authorization: `Basic ${base64Encode(`${key.apiKey}:${key.apiSecret}`)}`,
        'content-type': 'application/json'
      },
      body: JSON.stringify({
        Messages: [{
          From: { Email: key.from },
          To: [{ Email: message.to }],
          Subject: message.subject,
          TextPart: message.text,
          HTMLPart: message.html
        }]
      })
    });
  }
}

export class ConsoleProvider implements EmailProvider {
  constructor(private readonly logger?: { info: (value: Record<string, unknown>) => void }) {}
  send(message: EmailMessage): Promise<EmailProviderResult> {
    this.logger?.info({ event: 'email.console', templateKey: message.templateKey });
    return Promise.resolve({ outcome: 'SENT' });
  }
}

function base64Encode(value: string): string {
  const bytes = new TextEncoder().encode(value);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
