import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import { loadEnv } from '../env';

const env = loadEnv();
const OUT = resolve(import.meta.dirname, '..', 'screenshots');

/** The designed screens, in order. S01 and S02 are shown signed out, the rest as the demo admin. */
const SIGNED_OUT = [
  { id: 's01-sign-in', path: '/sign-in', heading: /sign in/i },
  { id: 's02-register', path: '/register', heading: /create/i },
];
const SIGNED_IN = [
  { id: 's03-discover', path: '/discover', heading: 'Disease catalogue' },
  {
    id: 's04-disease-profile',
    path: '/discover/huntingtons-disease',
    heading: "Huntington's disease",
  },
  { id: 's05-publications', path: '/publications', heading: null },
  { id: 's06-studies', path: '/studies', heading: 'Studies' },
  { id: 's07-dashboard', path: '/dashboard', heading: 'Dataset overview' },
  { id: 's08-ask', path: '/ask', heading: null },
  { id: 's09-ask-limits', path: '/ask/limits', heading: null },
  { id: 's10-workspace', path: '/workspace', heading: null },
  { id: 's11-ingestion-runs', path: '/admin/ingestion-runs', heading: null },
  { id: 's12-link-review', path: '/admin/link-review', heading: null },
  { id: 's13-account', path: '/account', heading: null },
  { id: 's14-datasets', path: '/admin/datasets', heading: 'Datasets' },
  { id: 's15-overview', path: '/overview', heading: null },
];

test.beforeAll(() => mkdirSync(OUT, { recursive: true }));

for (const screen of SIGNED_OUT) {
  test(`${screen.id} renders at 1440x900`, async ({ page }) => {
    await page.goto(screen.path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: resolve(OUT, `${screen.id}.png`) });
  });
}

test.describe('signed in as the demo administrator', () => {
  test.skip(
    !env['DEMO_ADMIN_EMAIL'],
    'DEMO_ADMIN_EMAIL is not set (run pnpm stack:init and pnpm stack:seed)',
  );

  test.beforeEach(async ({ page }) => {
    await page.goto('/sign-in');
    await page.getByLabel('Email').fill(env['DEMO_ADMIN_EMAIL'] ?? '');
    await page.getByLabel('Password').fill(env['DEMO_ADMIN_PASSWORD'] ?? '');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/discover/);
  });

  for (const screen of SIGNED_IN) {
    test(`${screen.id} renders at 1440x900`, async ({ page }) => {
      await page.goto(screen.path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      if (screen.heading)
        await expect(page.getByRole('heading', { name: screen.heading }).first()).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: resolve(OUT, `${screen.id}.png`) });
    });
  }
});
