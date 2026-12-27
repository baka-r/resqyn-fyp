/** Sprint 3 journeys: PB-19, PB-25, PB-26, PB-27, PB-28, PB-30 and PB-31 in the browser. */
import { expect, test, type Page } from '@playwright/test';
import { evidence, hasDemoAccounts, signIn } from '../helpers';

test.skip(!hasDemoAccounts, 'demo accounts are not set (pnpm stack:init, pnpm stack:seed)');
test.beforeEach(async ({ page }) => signIn(page, 'researcher'));

const count = async (page: Page): Promise<number> => {
  const text = await page.getByText(/matching the active filters/).textContent();
  if (text!.startsWith('No ')) return 0;
  return Number(/of ([\d,]+)/.exec(text!)![1]!.replaceAll(',', ''));
};
const detail = (page: Page, kind: 'Publication' | 'Study') =>
  page.getByRole('complementary', { name: `${kind} detail` });
const rows = (page: Page) => page.locator('tbody tr');

test('S3-E2E-01 filter publications, then clear the filters', async ({ page }) => {
  await page.goto('/publications');
  const all = await count(page);
  await page.getByLabel('Disease', { exact: true }).selectOption('fabry-disease');
  await expect(page).toHaveURL(/disease=fabry-disease/);
  await expect.poll(() => count(page)).toBeLessThan(all);
  const fabry = await count(page);

  await page.getByRole('button', { name: /^Year:/ }).click();
  await page.getByLabel('From year').selectOption('2024');
  await page.getByLabel('To year').selectOption('2025');
  await page.getByRole('button', { name: 'Apply years' }).click();
  await expect(page).toHaveURL(/yearFrom=2024&yearTo=2025/);
  await expect(page.getByRole('button', { name: 'Year: 2024 - 2025' })).toBeVisible();
  await expect.poll(() => count(page)).toBeLessThan(fabry);
  for (const year of await page.locator('tbody tr td:nth-child(2)').allTextContents()) {
    expect(['2024', '2025']).toContain(year);
  }
  await evidence(page, 3, 's05-filtered');

  await page.getByRole('link', { name: 'Clear filters' }).first().click();
  await expect(page).toHaveURL(/\/publications$/);
  await expect.poll(() => count(page)).toBe(all);
});

test('S3-E2E-02 the end year cannot precede the start year', async ({ page }) => {
  await page.goto('/publications');
  await page.getByRole('button', { name: /^Year:/ }).click();
  await page.getByLabel('From year').selectOption('2025');
  await page.getByLabel('To year').selectOption('2020');
  await expect(page.getByText('The end year is before the start year.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Apply years' })).toBeDisabled();
});

test('S3-E2E-03 paging keeps the filters and never repeats a record', async ({ page }) => {
  await page.goto('/publications?disease=huntingtons-disease');
  const first = await rows(page).locator('a').allTextContents();
  await page.getByRole('link', { name: 'Next' }).click();
  await expect(page).toHaveURL(/disease=huntingtons-disease&version=v\d+&page=2/);
  await expect(page.getByText(/page 2 of/)).toBeVisible();
  const second = await rows(page).locator('a').allTextContents();
  expect(second.filter((title) => first.includes(title))).toEqual([]);
  await page.getByRole('link', { name: 'Previous' }).click();
  await expect(page.getByText(/page 1 of/)).toBeVisible();
  expect(await rows(page).locator('a').allTextContents()).toEqual(first);
});

test('S3-E2E-04 a publication shows identifiers, source and abstract availability', async ({
  page,
}) => {
  await page.goto('/publications?disease=huntingtons-disease');
  await rows(page).nth(1).locator('a').click();
  await expect(page).toHaveURL(/selected=/);
  const panel = detail(page, 'Publication');
  const title = await rows(page).nth(1).locator('a').textContent();
  await expect(panel.getByRole('heading', { level: 2 })).toHaveText(title!);
  await expect(
    panel.getByRole('link', { name: /PMID \d+ \(opens in a new tab\)/ }),
  ).toHaveAttribute('href', /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/$/);
  await expect(panel.getByText('Huntington', { exact: false }).first()).toBeVisible();
  await expect(panel.getByText(/Abstract from the source|Abstract unavailable/)).toBeVisible();
  await expect(panel.getByRole('link', { name: 'Open original source' })).toBeVisible();
  await evidence(page, 3, 's05-detail');
});

test('S3-E2E-05 title-only records say the abstract is unavailable', async ({ page }) => {
  await page.goto('/publications?textLevel=title_only');
  await expect(detail(page, 'Publication').getByText(/Abstract unavailable/)).toBeVisible();
});

test('S3-E2E-06 studies: filters, not-applicable phase and identifiers', async ({ page }) => {
  await page.goto('/studies?disease=huntingtons-disease');
  await page.getByLabel('Type', { exact: true }).selectOption('OBSERVATIONAL');
  await expect(page).toHaveURL(/type=OBSERVATIONAL/);
  await page.getByLabel('Phase', { exact: true }).selectOption('NA');
  await expect(page).toHaveURL(/phase=NA/);
  const panel = detail(page, 'Study');
  await expect(panel.getByText('Not applicable')).toBeVisible();
  await expect(panel.getByRole('link', { name: /NCT\d{8} \(opens in a new tab\)/ })).toBeVisible();
  await evidence(page, 3, 's06-observational');
  await panel.getByRole('tab', { name: 'Identifiers' }).click();
  await expect(panel.getByText('Source record')).toBeVisible();
  await expect(panel.getByText('Dataset', { exact: true })).toBeVisible();
});

test('S3-E2E-07 switching record type keeps the disease', async ({ page }) => {
  await page.goto('/publications?disease=gaucher-disease');
  await page.getByRole('link', { name: 'Clinical studies' }).click();
  await expect(page).toHaveURL(/\/studies\?disease=gaucher-disease$/);
  await expect(page.getByText(/Registered studies linked to Gaucher disease/)).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'Gaucher disease' }).click();
  await expect(page).toHaveURL(/\/discover\/gaucher-disease/);
});

test('S3-E2E-08 invalid, empty, unavailable and not-in-pilot are told apart', async ({ page }) => {
  await page.goto('/publications?yearFrom=abc');
  await expect(page.getByText('These filters are not valid')).toBeVisible();
  await evidence(page, 3, 's05-invalid-filters');

  await page.goto('/publications?q=zzzzqqqq');
  await expect(page.getByText(/No publications match the active filters\./)).toBeVisible();
  await expect(detail(page, 'Publication')).toHaveCount(0);
  await evidence(page, 3, 's05-empty');

  await page.goto('/studies?selected=00000000-0000-4000-8000-000000000000');
  await expect(
    detail(page, 'Study').getByText(/not available in the current dataset/),
  ).toBeVisible();

  await page.goto('/studies?disease=malaria');
  await expect(page.getByText('This topic is not in the pilot')).toBeVisible();

  await page.goto('/publications?page=9999');
  await expect(page.getByText('This page is past the last result.')).toBeVisible();
});

test('S3-E2E-09 coverage lists sources, dates and missing fields', async ({ page }) => {
  await page.goto('/publications?disease=huntingtons-disease');
  await page.getByRole('link', { name: "Coverage for Huntington's disease" }).click();
  await expect(page.getByRole('tab', { name: 'Coverage' })).toHaveAttribute(
    'aria-selected',
    'true',
  );
  const panel = page.getByRole('tabpanel');
  await expect(panel.getByRole('table', { name: 'Coverage by source' })).toContainText(
    'Europe PMC',
  );
  await expect(
    panel.getByRole('table', { name: 'Missing and non-applicable fields' }),
  ).toContainText(/Not reported|Unavailable|Not applicable/);
  await evidence(page, 3, 's04-coverage');
});

test('S3-E2E-10 the export holds the filtered list', async ({ page }) => {
  await page.goto('/studies?disease=gaucher-disease');
  const total = await count(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Export list' }).click(),
  ]);
  const stream = await download.createReadStream();
  let csv = '';
  for await (const chunk of stream) csv += String(chunk);
  const lines = csv.trim().split(/\r?\n/);
  expect(lines[0]).toContain('NCT ID');
  expect(lines[0]).toContain('Source');
  expect(lines.length - 1).toBeGreaterThanOrEqual(total);

  // Unfiltered, the list is longer than any one request returns: nothing may be cut off.
  await page.goto('/publications');
  const all = await count(page);
  const full = await page.request.get('/api/export/publications');
  expect((await full.text()).trim().split(/\r?\n/).length - 1).toBeGreaterThanOrEqual(all);
});
