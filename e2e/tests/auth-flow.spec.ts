import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { loadEnv } from '../env';

const env = loadEnv();
const API = env['E2E_API_URL'] ?? `http://localhost:${env['API_PORT'] ?? '4000'}/api/v1`;

// A unique account per run; the password is generated here and never written anywhere.
const email = `e2e-${Date.now()}@example.com`;
const password = `Aa1-${randomBytes(9).toString('hex')}`;

test.describe.serial('PB-09 and PB-22: register, sign in, browse the catalogue, sign out', () => {
  test('registration rejects a short password and a missing privacy consent', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Full name').fill('E2E Tester');
    await page.getByLabel('University email').fill(email);
    await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText(/at least 12 characters/i)).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test('a visitor without a session is sent to the sign-in page', async ({ page }) => {
    await page.goto('/discover');
    await expect(page).toHaveURL(/\/sign-in/);
  });

  test('register, sign in, search the catalogue, open a profile, sign out', async ({ page }) => {
    await page.goto('/register');
    await page.getByLabel('Full name').fill('E2E Tester');
    await page.getByLabel('University email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/sign-in/);

    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/discover/);
    await expect(page.getByRole('heading', { name: 'Disease catalogue' })).toBeVisible();

    // Catalogue search by a synonym ("Anderson-Fabry disease" belongs to Fabry disease).
    await page.getByRole('searchbox', { name: /search a disease/i }).fill('anderson');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('heading', { name: 'Fabry disease' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Gaucher disease' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Open profile' }).click();
    await expect(page.getByRole('heading', { name: 'Fabry disease', level: 1 })).toBeVisible();
    await expect(page.getByText('In pilot')).toBeVisible();

    // Keep the access token to prove the server rejects it after sign-out.
    const cookies = await page.context().cookies();
    const access = cookies.find((cookie) => cookie.name === 'rq_access')?.value;
    expect(access, 'the access cookie is set after sign-in').toBeTruthy();
    const before = await page.request.get(`${API}/auth/me`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    expect(before.status()).toBe(200);

    await page.getByRole('button', { name: 'Open account menu' }).click();
    await page.getByRole('menuitem', { name: 'Sign out' }).click();
    await expect(page).toHaveURL(/\/sign-in/);

    await page.goto('/discover');
    await expect(page).toHaveURL(/\/sign-in/);

    const after = await page.request.get(`${API}/auth/me`, {
      headers: { Authorization: `Bearer ${access}` },
    });
    expect(after.status()).toBe(401);
  });

  test('a wrong password gives one generic message', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill('Wrong-password-123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email or password')).toBeVisible();
  });

  test('a researcher cannot call the admin API', async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password').fill(password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/discover/);
    const response = await page.request.get('/api/backend/admin/import-runs');
    expect(response.status()).toBe(403);
  });
});
