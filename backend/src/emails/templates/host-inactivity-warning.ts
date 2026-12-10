import { escapeHtml } from './escape.js';
export function hostInactivityWarning(values: { link: string }) {
  return { subject: 'Your host account is inactive', text: `Your host account is inactive. Log in within the next month: ${values.link}`, html: `<p>Your host account is inactive.</p><p><a href="${escapeHtml(values.link)}">Log in</a></p>` };
}
