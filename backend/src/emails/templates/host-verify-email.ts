import { escapeHtml } from './escape.js';
export function hostVerifyEmail(values: { link: string }) {
  return { subject: 'Verify your host account', text: `Verify your host account: ${values.link}`, html: `<p>Verify your host account:</p><p><a href="${escapeHtml(values.link)}">Verify email</a></p>` };
}
