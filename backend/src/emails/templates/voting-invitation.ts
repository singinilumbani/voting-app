import { escapeHtml } from './escape.js';
export function votingInvitation(values: {
  groupName: string;
  votingLink: string;
  token: string;
  votingWindow: string;
}) {
  const subject = `Voting invitation: ${values.groupName}`;
  const text = `Group: ${values.groupName}\nVoting link: ${values.votingLink}\nToken: ${values.token}\nVoting window: ${values.votingWindow}\nDo not share this token.`;
  const html = `<p>Group: ${escapeHtml(values.groupName)}</p><p><a href="${escapeHtml(values.votingLink)}">Open voting</a></p><p>Token: ${escapeHtml(values.token)}</p><p>Voting window: ${escapeHtml(values.votingWindow)}</p><p><strong>Do not share this token.</strong></p>`;
  return { subject, text, html };
}
