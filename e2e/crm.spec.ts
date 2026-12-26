import { randomUUID, createHash } from 'node:crypto';
import { test, expect } from '@playwright/test';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

test('registers, verifies, signs in, manages a lead and signs out', async ({ page }) => {
  test.setTimeout(60000);
  const db = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
  });
  const email = `browser-${randomUUID()}@example.test`;
  const password = 'LocalBrowserTest123';
  try {
    await page.goto('/register');
    await page.getByLabel('Organization name').fill('Browser test workspace');
    await page.getByLabel('Your name').fill('Browser Tester');
    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(page.getByRole('status')).toContainText('Workspace created');

    // Supply a one-use verification link without sending external mail.
    const user = await db.user.findUniqueOrThrow({ where: { email } });
    const token = randomUUID();
    await db.accountToken.create({
      data: {
        userId: user.id,
        purpose: 'EMAIL_VERIFICATION',
        tokenHash: createHash('sha256').update(token).digest('hex'),
        expiresAt: new Date(Date.now() + 60000),
      },
    });
    await page.goto('/verify-email#token=' + token);
    await page.getByRole('button', { name: 'Verify email' }).click();
    await expect(page.getByRole('status')).toContainText('Email verified');
    await page.getByRole('link', { name: 'Back to sign in' }).click();
    await page.getByLabel('Work email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
    const openMenu = page.getByRole('button', { name: 'Open navigation' });
    if (await openMenu.isVisible()) await openMenu.click();
    await page.getByRole('link', { name: /Leads/ }).click();
    await page.getByRole('button', { name: 'Add lead' }).first().click();
    const form = page.getByRole('dialog');
    await form.getByLabel('First name').fill('Casey');
    await form.getByLabel('Last name').fill('Smith');
    await form.getByRole('button', { name: 'Create lead' }).click();
    await expect(page.getByRole('cell', { name: 'Casey' })).toBeVisible();
    await page.reload();
    await page.getByRole('button', { name: 'Edit lead' }).click();
    await form.getByLabel('Last name').fill('Stone');
    await form.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('cell', { name: 'Stone' })).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Archive lead' }).click();
    await expect(page.getByText('Nothing here yet')).toBeVisible();
    // Regression: archiving the only record on page 2 returns to page 1.
    await db.lead.createMany({ data: Array.from({ length: 51 }, (_, index) => ({
      orgId: user.orgId, firstName: 'Pagination', lastName: String(index),
      createdAt: new Date(Date.now() - index * 1000),
    })) });
    await page.reload();
    await expect(page.getByRole('cell', { name: 'Pagination' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Next', exact: true }).click();
    await expect(page.getByText(/Page 2/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Archive lead' })).toHaveCount(1);
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: 'Archive lead' }).click();
    await expect(page.getByText(/Page 1/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Archive lead' })).toHaveCount(50);

    // Regression: decimal amount is displayed instead of rounded away.
    if (await openMenu.isVisible()) await openMenu.click();
    await page.getByRole('link', { name: /Deals/ }).click();
    await page.getByRole('button', { name: 'Add deal' }).first().click();
    await form.getByLabel('Deal name').fill('Decimal regression');
    await form.getByLabel('Amount', { exact: false }).fill('1234.56');
    await form.getByRole('button', { name: 'Create deal' }).click();
    await expect(page.getByRole('cell', { name: /1,234\.56/ })).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/login$/);
  } finally {
    const user = await db.user.findUnique({ where: { email } });
    if (user) await db.organization.delete({ where: { id: user.orgId } });
    await db.$disconnect();
  }
});
