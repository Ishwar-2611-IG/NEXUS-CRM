import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const config = vi.hoisted(() => ({
  NODE_ENV: 'production',
  EMAIL_PROVIDER: 'brevo',
  BREVO_API_KEY: 'brevo-example-key',
  BREVO_FROM_EMAIL: 'sender@example.com',
  RESEND_API_KEY: 'resend-example-key',
  EMAIL_FROM: 'resend@example.com',
}));
vi.mock('../../config/env.js', () => ({ env: config }));
vi.mock('../../config/logger.js', () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { sendAccountEmail } from './account-email.js';

const send = () => sendAccountEmail('recipient@example.com', 'Verify', '<heading>', 'Confirm', 'https://example.com/verify?a=1&b=2', 'Verify');

describe('account email delivery', () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    config.NODE_ENV = 'production';
    config.EMAIL_PROVIDER = 'brevo';
    config.BREVO_API_KEY = 'brevo-example-key';
    fetchMock.mockReset().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('uses Brevo HTTPS with escaped HTML and verified sender', async () => {
    await send();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.brevo.com/v3/smtp/email');
    expect(options.headers).toEqual({ 'api-key': 'brevo-example-key', 'Content-Type': 'application/json' });
    expect(JSON.parse(options.body)).toMatchObject({
      sender: { email: 'sender@example.com', name: 'Nexus CRM' },
      to: [{ email: 'recipient@example.com' }],
      subject: 'Verify',
      htmlContent: expect.stringContaining('&lt;heading&gt;'),
    });
    expect(JSON.parse(options.body).htmlContent).toContain('a=1&amp;b=2');
  });

  it('keeps Resend selectable for rollback', async () => {
    config.EMAIL_PROVIDER = 'resend';
    await send();
    const [url, options] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.resend.com/emails');
    expect(options.headers.Authorization).toBe('Bearer resend-example-key');
    expect(JSON.parse(options.body).from).toBe('resend@example.com');
  });

  it('does not fall back or retry when Brevo rejects a send', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 });
    await expect(send()).rejects.toThrow('Email delivery failed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sanitizes network errors and avoids automatic retry', async () => {
    fetchMock.mockRejectedValue(new Error('sensitive provider detail'));
    await expect(send()).rejects.toThrow('Email delivery failed');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('fails closed when the selected provider is missing its key', async () => {
    config.BREVO_API_KEY = '';
    await expect(send()).rejects.toThrow('Email provider is not configured');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('does not send real emails during existing integration tests', async () => {
    config.NODE_ENV = 'test';
    await send();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
