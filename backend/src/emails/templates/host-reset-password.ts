import { escapeHtml } from './escape.js';
export function hostResetPassword(values: { link: string }) {
  return { subject: 'Reset your host password', text: `Reset your host password: ${values.link}`, html: `<p>Reset your host password:</p><p><a href="${escapeHtml(values.link)}">Reset password</a></p>` };
}
