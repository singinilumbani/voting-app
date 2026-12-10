import { escapeHtml } from './escape.js';
export function hostTemporaryPurgeWarning(values: { link: string }) {
  return { subject: 'Temporary host account deletion warning', text: `Your temporary host account data will be deleted 3 to 5 days after your election concludes. Review: ${values.link}`, html: `<p>Your temporary host account data will be deleted 3 to 5 days after your election concludes.</p><p><a href="${escapeHtml(values.link)}">Review account</a></p>` };
}
