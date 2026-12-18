import { expect, test } from '@playwright/test';

async function login(page, email, password, next = 'index.html') {
  await page.goto(`/login.html?${next ? `next=${encodeURIComponent(next)}` : ''}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.locator('#authSubmit').click();
  await page.waitForURL((url) => url.pathname.endsWith(next.split('?')[0]));
}

async function logout(page) {
  await page.locator('[data-logout]').click();
  await page.waitForURL((url) => url.pathname.endsWith('/index.html') || url.pathname === '/');
}

test('student reports an item, another claims it, owner approves and resolves it', async ({ page }) => {
  const title = `E2E wallet ${Date.now()}`;

  await login(page, 'maya@campus.edu', 'student123', 'report.html?type=lost');
  await expect(page.locator('#reportForm')).toBeVisible();
  await page.locator('#title').fill(title);
  await page.locator('#category').selectOption('Bags');
  await page.locator('#location').selectOption('Library');
  await page.locator('#description').fill('Brown leather wallet with a student bus pass inside.');
  await page.locator('#submitBtn').click();
  await page.waitForURL(/item\.html\?id=/);
  const itemUrl = new URL(page.url());
  const itemPath = `${itemUrl.pathname.split('/').pop()}${itemUrl.search}`;
  await expect(page.locator('h1')).toContainText(title);

  await logout(page);

  await login(page, 'daniel@campus.edu', 'student123', itemPath);
  await expect(page.locator('#claimForm')).toBeVisible();
  await page.locator('#claimMsg').fill('It has my bus pass inside and a small tear on the left seam.');
  await page.getByRole('button', { name: 'Send claim' }).click();
  await expect(page.getByText('Your claim is awaiting a response from the poster.')).toBeVisible();

  await logout(page);

  await login(page, 'maya@campus.edu', 'student123', itemPath);
  await expect(page.locator('[data-approve]')).toBeVisible();
  await page.locator('[data-approve]').click();
  await expect(page.getByText('Claim approved', { exact: true }).first()).toBeVisible();

  await page.locator('[data-resolve]').click();
  await expect(page.getByText('Returned', { exact: true }).first()).toBeVisible();
  await expect(page.locator('[data-reopen]')).toBeVisible();
});
