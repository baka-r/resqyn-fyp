/** The shared shell: grouped navigation, the icon rail and the Ctrl K search. */
import { expect, test } from '@playwright/test';
import { hasDemoAccounts, signIn } from '../helpers';

test.skip(!hasDemoAccounts, 'demo accounts are not set (pnpm stack:init, pnpm stack:seed)');

test('NAV the sidebar collapses to a rail and stays that way', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/overview');
  await page.getByRole('button', { name: 'Collapse sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Expand sidebar' })).toBeVisible();

  await page.getByRole('button', { name: /^Administration/ }).click();
  await page
    .getByRole('dialog', { name: 'Administration' })
    .getByRole('link', { name: /Datasets/ })
    .click();
  await expect(page).toHaveURL(/\/admin\/datasets/);

  await page.getByRole('button', { name: 'Expand sidebar' }).click();
  await expect(page.getByRole('button', { name: 'Collapse sidebar' })).toBeVisible();
});

test('NAV a researcher is offered no administration', async ({ page }) => {
  await signIn(page, 'researcher');
  await page.goto('/overview');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Administration' })).toHaveCount(0);
});

test('SEARCH Ctrl K finds a disease and opens its profile from the keyboard', async ({ page }) => {
  await signIn(page, 'researcher');
  await page.goto('/overview');
  await page.keyboard.press('Control+k');
  const search = page.getByRole('combobox', { name: 'Search diseases, papers and studies' });
  await expect(search).toBeFocused();
  await search.fill('fabry');
  await expect(page.getByRole('option', { name: /Fabry disease profile/ })).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/discover\/fabry-disease/);
  await expect(page.getByRole('dialog')).toHaveCount(0);
});
