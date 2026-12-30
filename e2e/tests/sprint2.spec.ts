/** Sprint 2 journeys: PB-12, PB-16, PB-17, PB-20, PB-21, PB-23 and PB-24 in the browser. */
import { expect, test } from '@playwright/test';
import { evidence, hasDemoAccounts, signIn } from '../helpers';

test.skip(!hasDemoAccounts, 'demo accounts are not set (pnpm stack:init, pnpm stack:seed)');

const ADMIN_PAGES = ['/admin/ingestion-runs', '/admin/link-review', '/admin/datasets'];

test('S2-E2E-01 a researcher sees no admin navigation and is refused', async ({ page }) => {
  await signIn(page, 'researcher');
  await expect(page.getByRole('link', { name: 'Ingestion runs' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Datasets' })).toHaveCount(0);
  for (const path of ADMIN_PAGES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'You do not have access' })).toBeVisible();
  }
  await evidence(page, 2, 's2-access-denied');
  for (const path of ['admin/import-runs', 'admin/links', 'admin/datasets']) {
    expect((await page.request.get(`/api/backend/${path}`)).status()).toBe(403);
  }
  const publish = await page.request.post('/api/backend/admin/datasets/publish', { data: {} });
  expect(publish.status()).toBe(403);
});

test('S2-E2E-02 run history shows source, times, counts and details', async ({ page }) => {
  await signIn(page, 'admin');
  await page.goto('/admin/ingestion-runs');
  await page
    .getByRole('button', { name: /Show details of IMP-/ })
    .first()
    .click();
  await expect(page.getByRole('heading', { name: /Run details/ })).toBeVisible();
  for (const label of ['Query sent', 'Finished', 'Record outcome', 'Source last revised']) {
    await expect(page.getByText(label, { exact: true })).toBeVisible();
  }
});

test('S2-E2E-03 an administrator queues an import and watches it finish', async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page, 'admin');
  await page.goto('/admin/ingestion-runs');
  const firstRun = page.getByRole('button', { name: /Show details of IMP-/ }).first();
  const before = await firstRun.textContent();

  await page.getByRole('button', { name: 'Run import' }).click();
  await page.getByLabel('Source').selectOption('clinicaltrials_gov');
  await page.getByLabel('Disease').selectOption('appendiceal-cancer');
  await page.getByRole('button', { name: 'Start import' }).click();
  await expect(page.getByText(/Import queued/)).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();

  await expect(async () => {
    await page.getByRole('button', { name: 'Refresh' }).click();
    await expect(firstRun).not.toHaveText(before ?? '', { timeout: 2000 });
    await expect(
      page
        .getByRole('row')
        .nth(1)
        .getByText(/Success|Partial/),
    ).toBeVisible({
      timeout: 2000,
    });
  }).toPass({ timeout: 120_000 });
  await firstRun.click();
  await expect(page.getByText(/\d+ new, \d+ updated, \d+ unchanged/)).toBeVisible();
  await evidence(page, 2, 's11-run-after-repeat-import');
});

test('S2-E2E-04 review a link, publish it, and researchers see the new version', async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await signIn(page, 'admin');
  await page.goto('/admin/link-review');
  const badge = page.getByText(/^[\d,]+ pending$/);
  const pending = Number((await badge.textContent())?.split(' ')[0]?.replaceAll(',', ''));
  const approve = page.getByRole('button', { name: /^Approve link:/ }).first();
  const linkName = (await approve.getAttribute('aria-label'))!.replace('Approve link: ', '');
  await approve.click();
  await expect(page.getByText(/^Approved link:/)).toBeVisible();
  await expect(badge).toHaveText(`${(pending - 1).toLocaleString('en-GB')} pending`);
  await evidence(page, 2, 's12-after-approval');

  await page.getByRole('link', { name: 'Reviewed' }).click();
  await expect(page.getByRole('button', { name: `Reject link: ${linkName}` })).toBeVisible();
  await expect(page.getByText(/Demo Admin,/).first()).toBeVisible();
  await evidence(page, 2, 's12-reviewed');

  const publishNewVersion = async (note: string): Promise<string> => {
    await page.goto('/admin/datasets');
    await page.getByRole('button', { name: 'Publish new version' }).click();
    await page.getByLabel('Note (optional)').fill(note);
    await page.getByRole('button', { name: 'Publish', exact: true }).click();
    const done = page.getByText(/^Dataset v\d+ is now published/);
    await expect(done).toBeVisible({ timeout: 60_000 });
    return (await done.textContent())!.match(/v\d+/)![0];
  };

  const researcher = await browser.newContext();
  const view = await researcher.newPage();
  await signIn(view, 'researcher');
  await view.goto('/publications');
  const oldLine = (await view.getByText(/^Dataset v\d+, published/).textContent())!;
  const oldVersion = oldLine.match(/v\d+/)![0];

  await page.goto('/admin/datasets');
  await evidence(page, 2, 'datasets-preview-before-publish');
  const version = await publishNewVersion('Browser test: one link approved');
  expect(version).not.toBe(oldVersion);
  await expect(page.getByRole('button', { name: 'Publish new version' })).toBeDisabled();
  await evidence(page, 2, 'datasets-after-publish');

  // A page still asking for the old version is moved to the new one and told so.
  await view.goto(`/publications?version=${oldVersion}&page=2`);
  await expect(view.getByText('A newer dataset has been published')).toBeVisible();
  await expect(view.getByText(new RegExp(`^Dataset ${version}, published`))).toBeVisible();
  await researcher.close();

  // Put the link back so the test leaves the evidence as it found it.
  await page.goto('/admin/link-review?status=reviewed');
  await page.getByRole('button', { name: `Reject link: ${linkName}` }).click();
  await expect(page.getByText(/^Rejected link:/)).toBeVisible();
  await publishNewVersion('Browser test: link rejected again');
});

test('S2-E2E-05 synonym search and not-in-pilot state', async ({ page }) => {
  await signIn(page, 'researcher');
  const box = page.getByRole('searchbox', { name: /search a disease/i });
  await box.fill('anderson fabry');
  await box.press('Enter');
  await expect(page.getByRole('heading', { name: 'Fabry disease' })).toBeVisible();
  await expect(page.getByText(/Matched: /)).toBeVisible();
  await box.fill('malaria');
  await box.press('Enter');
  await expect(page.getByText('“malaria” is not in the pilot')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open profile' })).toHaveCount(0);
  await evidence(page, 2, 's03-not-in-pilot');
  await page.goto('/discover/malaria');
  await expect(page.getByRole('heading', { name: 'This topic is not in the pilot' })).toBeVisible();
});

test('S2-E2E-06 a profile links publications and studies to their sources', async ({ page }) => {
  await signIn(page, 'researcher');
  await page.goto('/discover/huntingtons-disease');
  await page.getByRole('tab', { name: 'Publications' }).click();
  await page.getByRole('tabpanel').getByRole('row').nth(1).getByRole('button').click();
  const popover = page.getByRole('dialog');
  await expect(popover.getByRole('link', { name: 'Open original source' })).toHaveAttribute(
    'href',
    /^https:\/\/europepmc\.org\//,
  );
  await evidence(page, 2, 's04-publication-evidence');
  await popover.getByRole('link', { name: 'View full record' }).click();
  await expect(page).toHaveURL(/\/publications\?disease=huntingtons-disease&selected=/);
  await expect(page.getByRole('complementary', { name: 'Publication detail' })).toBeVisible();

  await page.goto('/discover/huntingtons-disease?tab=studies');
  const source = page.getByRole('link', { name: /ClinicalTrials.gov record NCT/ }).first();
  await expect(source).toHaveAttribute('href', /^https:\/\/clinicaltrials\.gov\/study\/NCT\d{8}$/);
  await evidence(page, 2, 's04-studies-tab');
});
