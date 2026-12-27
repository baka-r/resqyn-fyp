import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { loadEnv } from './env';

export const env = loadEnv();
export const hasDemoAccounts = Boolean(env['DEMO_ADMIN_EMAIL'] && env['DEMO_RESEARCHER_EMAIL']);

export type Who = 'admin' | 'researcher';
type Cookies = Awaited<ReturnType<ReturnType<Page['context']>['cookies']>>;

// One sign-in per account and worker: the auth service limits repeated sign-ins.
const sessions = new Map<Who, Cookies>();

export async function signIn(page: Page, who: Who): Promise<void> {
  const saved = sessions.get(who);
  if (saved) {
    await page.context().addCookies(saved);
    await page.goto('/discover');
    if (page.url().includes('/discover')) return;
    sessions.delete(who);
  }
  const prefix = who === 'admin' ? 'DEMO_ADMIN' : 'DEMO_RESEARCHER';
  await page.goto('/sign-in');
  await page.getByLabel('Email').fill(env[`${prefix}_EMAIL`] ?? '');
  await page.getByLabel('Password').fill(env[`${prefix}_PASSWORD`] ?? '');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/discover/);
  sessions.set(who, await page.context().cookies());
}

/** Saves a screenshot as sprint test evidence. */
export async function evidence(page: Page, sprint: 2 | 3, name: string): Promise<void> {
  const dir = resolve(
    import.meta.dirname,
    '..',
    'docs',
    'sprints',
    `sprint-${sprint}`,
    'evidence',
    'screenshots',
  );
  mkdirSync(dir, { recursive: true });
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: resolve(dir, `${name}.png`) });
}
