/** Automated WCAG checks (axe) on every screen, and the layout on a phone and a tablet. */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { evidence, hasDemoAccounts, signIn } from '../helpers';

test.skip(!hasDemoAccounts, 'demo accounts are not set (pnpm stack:init, pnpm stack:seed)');

const SCREENS = [
  '/overview',
  '/discover',
  '/discover?q=malaria',
  '/discover/huntingtons-disease',
  '/discover/huntingtons-disease?tab=coverage',
  '/publications?disease=huntingtons-disease',
  '/publications?yearFrom=abc',
  '/studies',
  '/dashboard',
  '/ask',
  '/ask/limits',
  '/workspace',
  '/account',
  '/admin/ingestion-runs',
  '/admin/link-review',
  '/admin/link-review?status=reviewed',
  '/admin/datasets',
];

async function violations(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return result.violations.map((violation) => ({
    id: violation.id,
    impact: violation.impact,
    nodes: violation.nodes.length,
    example: violation.nodes[0]?.target.join(' '),
  }));
}

const REPORT = resolve(
  import.meta.dirname,
  '..',
  '..',
  'docs/sprints/sprint-3/evidence/axe-report.json',
);

// A failed test restarts the worker, so the report is merged on disk rather than held in memory.
function record(path: string, found: unknown): void {
  const report = existsSync(REPORT)
    ? (JSON.parse(readFileSync(REPORT, 'utf8')) as Record<string, unknown>)
    : {};
  report[path] = found;
  writeFileSync(REPORT, `${JSON.stringify(report, null, 2)}\n`);
}

for (const path of SCREENS) {
  test(`A11Y ${path}`, async ({ page }) => {
    await signIn(page, 'admin');
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
    const found = await violations(page);
    record(path, found);
    expect(found).toEqual([]);
  });
}

for (const path of ['/sign-in', '/register', '/forgot-password']) {
  test(`A11Y signed out ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    const found = await violations(page);
    record(path, found);
    expect(found).toEqual([]);
  });
}

const SIZES = [
  { name: 'phone', width: 390, height: 844 },
  { name: 'tablet', width: 768, height: 1024 },
] as const;

for (const size of SIZES) {
  test(`RESP ${size.name}: no sideways scrolling and the menu works`, async ({ page }) => {
    await page.setViewportSize(size);
    await signIn(page, 'admin');
    for (const path of SCREENS) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect({ path, overflow }).toEqual({ path, overflow: 0 });
    }
    await page.goto('/publications?disease=huntingtons-disease');
    await expect(page.locator('tbody tr').first()).toBeVisible();
    await evidence(page, 3, `responsive-${size.name}-publications`);
    // Phones open a drawer from the bottom bar; tablets have the icon rail with flyouts.
    const trigger = size.name === 'phone' ? 'Open navigation' : 'Evidence';
    await page.getByRole('button', { name: trigger }).click();
    const menu = page.getByRole('dialog', {
      name: size.name === 'phone' ? 'Navigation' : 'Evidence',
    });
    await evidence(page, 3, `responsive-${size.name}-menu`);
    await menu.getByRole('link', { name: 'Studies' }).click();
    await expect(page).toHaveURL(/\/studies/);
    await expect(menu).toHaveCount(0);
  });
}

test('KEYBOARD the skip link and filters are reachable without a mouse', async ({ page }) => {
  await signIn(page, 'researcher');
  await page.goto('/publications');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.getByRole('searchbox', { name: 'Search within publications' }).focus();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('combobox', { name: 'Disease' })).toBeFocused();
});
