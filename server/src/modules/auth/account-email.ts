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
  if (env.EMAIL_PROVIDER === 'brevo') {
    if (!env.BREVO_API_KEY || !env.BREVO_FROM_EMAIL) {
      throw new Error('Email provider is not configured');
    }
    await deliver('brevo', 'https://api.brevo.com/v3/smtp/email', {
      'api-key': env.BREVO_API_KEY,
      'Content-Type': 'application/json',
    }, {
      sender: { email: env.BREVO_FROM_EMAIL, name: 'Nexus CRM' },
      to: [{ email: to }],
      subject,
      htmlContent: html,
    });
    return;
  }
  if (env.RESEND_API_KEY && env.EMAIL_FROM) {
    await deliver('resend', 'https://api.resend.com/emails', {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    }, { from: env.EMAIL_FROM, to: [to], subject, html });
    return;
  }
  if (env.NODE_ENV === 'production') throw new Error('Email provider is not configured');
  logger.warn({ to, subject, actionUrl }, 'Development-only account email link');
}

async function deliver(
  provider: 'brevo' | 'resend',
  url: string,
  headers: Record<string, string>,
  payload: object,
) {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'POST',
      redirect: 'error',
      headers,
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10000),
    });
  } catch {
    logger.error({ provider }, 'Account email provider request failed');
    throw new Error('Email delivery failed');
  }
  if (!response.ok) {
    logger.error({ provider, status: response.status }, 'Account email delivery failed');
    throw new Error('Email delivery failed');
  }
}
