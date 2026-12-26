import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
function escapeHtml(value: string) {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return value.replace(/[&<>"']/g, (c) => entities[c] ?? c);
}
export async function sendAccountEmail(
  to: string,
  subject: string,
  heading: string,
  body: string,
  actionUrl: string,
  actionLabel: string,
) {
  if (env.NODE_ENV === 'test') return;
  const html = `<div style="font-family:Arial,sans-serif;max-width:560px;margin:32px auto;padding:28px;border:1px solid #e5e7eb;border-radius:16px"><h2>${escapeHtml(heading)}</h2><p>${escapeHtml(body)}</p><p><a href="${escapeHtml(actionUrl)}" style="display:inline-block;padding:12px 18px;background:#526b55;color:white;text-decoration:none;border-radius:8px">${escapeHtml(actionLabel)}</a></p><p style="font-size:12px;color:#6b7280">If you did not request this, you can ignore this email.</p></div>`;
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      logger.error({ status: response.status }, 'Account email delivery failed');
      throw new Error('Email delivery failed');
    }
    return;
  }
  if (env.NODE_ENV === 'production') throw new Error('Email provider is not configured');
  logger.warn({ to, subject, actionUrl }, 'Development-only account email link');
}
