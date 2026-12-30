/**
 * Selenium WebDriver journeys for the core Sprint 2 and Sprint 3 flows, run against the local
 * Docker stack with `pnpm test:selenium`. SELENIUM_BROWSER picks the browser (default: MicrosoftEdge).
 * Selenium Manager fetches the matching driver when none is on PATH.
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { after, before, describe, it } from 'node:test';
import { Builder, By, Key, until } from 'selenium-webdriver';
import chrome from 'selenium-webdriver/chrome.js';
import edge from 'selenium-webdriver/edge.js';

const env = { ...readEnv(), ...process.env };
const BASE = env.E2E_BASE_URL ?? `http://localhost:${env.WEB_PORT ?? '3000'}`;
const BROWSER = env.SELENIUM_BROWSER ?? 'MicrosoftEdge';
const EVIDENCE = new URL('../../docs/sprints/sprint-3/evidence/selenium/', import.meta.url);
const WAIT = 20_000;

function readEnv() {
  try {
    const text = readFileSync(new URL('../../.env', import.meta.url), 'utf8');
    return Object.fromEntries(
      text.split(/\r?\n/).flatMap((line) => {
        const match = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
        return match ? [[match[1], match[2]]] : [];
      }),
    );
  } catch {
    return {};
  }
}

let driver;

const found = (locator) => driver.wait(until.elementLocated(locator), WAIT);
const visible = async (locator) => {
  const element = await found(locator);
  await driver.wait(until.elementIsVisible(element), WAIT);
  return element;
};
/** A server-rendered control does nothing until React has attached its handlers to it. */
const interactive = async (locator) => {
  const element = await found(locator);
  await driver.wait(
    () =>
      driver.executeScript(
        "return Object.keys(arguments[0]).some((key) => key.startsWith('__reactProps'))",
        element,
      ),
    WAIT,
  );
  return element;
};
const byText = (tag, text) => By.xpath(`//${tag}[contains(normalize-space(.), "${text}")]`);
const urlContains = (part) => driver.wait(until.urlContains(part), WAIT);
const shot = async (name) =>
  writeFileSync(new URL(`${name}.png`, EVIDENCE), await driver.takeScreenshot(), 'base64');

async function signIn(prefix) {
  await driver.manage().deleteAllCookies();
  await driver.get(`${BASE}/sign-in`);
  await (await interactive(By.css('input[type="email"]'))).sendKeys(env[`${prefix}_EMAIL`]);
  await driver
    .findElement(By.css('input[type="password"]'))
    .sendKeys(env[`${prefix}_PASSWORD`], Key.ENTER);
  await urlContains('/discover');
}

before(async () => {
  mkdirSync(EVIDENCE, { recursive: true });
  const arguments_ = ['--headless=new', '--window-size=1440,900'];
  const builder = new Builder()
    .forBrowser(BROWSER)
    .setEdgeOptions(new edge.Options().addArguments(...arguments_))
    .setChromeOptions(new chrome.Options().addArguments(...arguments_));
  driver = await builder.build();
});

after(async () => {
  await driver?.quit();
});

describe('researcher journeys', () => {
  before(() => signIn('DEMO_RESEARCHER'));

  it('SEL-01 (PB-23) a synonym finds its disease; an unknown name is "not in the pilot"', async () => {
    await driver.get(`${BASE}/discover`);
    await (await visible(By.id('disease-search'))).sendKeys('anderson fabry', Key.ENTER);
    await urlContains('q=anderson');
    await visible(byText('h2', 'Fabry disease'));
    await driver.get(`${BASE}/discover?q=malaria`);
    await visible(byText('h2', 'is not in the pilot'));
  });

  it('SEL-02 (PB-24, PB-26) a profile shows coverage with sources', async () => {
    await driver.get(`${BASE}/discover/huntingtons-disease`);
    await (await interactive(byText('button[@role="tab"]', 'Coverage'))).click();
    const table = await visible(By.xpath('//table[caption[text()="Coverage by source"]]'));
    const text = await table.getText();
    assert.match(text, /Europe PMC/);
    assert.match(text, /ClinicalTrials\.gov/);
    await shot('sel-02-coverage');
  });

  it('SEL-03 (PB-25, PB-27, PB-28, PB-19) filter publications and open the original source', async () => {
    await driver.get(`${BASE}/publications?disease=huntingtons-disease`);
    // The filter is a transparent native select under a styled chip, which WebDriver does not
    // treat as clickable: focus it and type the option name, as a keyboard user does.
    const level = await interactive(By.id('filter-textLevel'));
    await driver.executeScript('arguments[0].focus()', level);
    await driver.actions().sendKeys('Abstract only').perform();
    await urlContains('textLevel=abstract');
    await urlContains('disease=huntingtons-disease');
    const panel = await visible(By.css('aside[aria-label="Publication detail"]'));
    const source = await panel.findElement(By.linkText('Open original source'));
    assert.match(await source.getAttribute('href'), /^https:\/\/europepmc\.org\//);
    assert.match(await panel.getText(), /PMID|DOI|PMCID/);
    await shot('sel-03-publication');
  });

  it('SEL-04 (PB-30, PB-31) a study shows its NCT ID and labelled fields', async () => {
    await driver.get(`${BASE}/studies?type=OBSERVATIONAL`);
    const panel = await visible(By.css('aside[aria-label="Study detail"]'));
    const text = await panel.getText();
    assert.match(text, /NCT\d{8}/);
    assert.match(text, /Observational/);
    assert.match(text, /Start date/);
    await shot('sel-04-study');
  });

  it('SEL-05 (PB-25) a page number that cannot be used is reported, not shown as empty', async () => {
    await driver.get(`${BASE}/publications?page=0`);
    await visible(byText('h2', 'These filters are not valid'));
  });

  it('SEL-06 (PB-12) a researcher is refused on the admin pages', async () => {
    for (const path of ['ingestion-runs', 'link-review', 'datasets']) {
      await driver.get(`${BASE}/admin/${path}`);
      await visible(byText('h2', 'You do not have access'));
    }
    await shot('sel-06-access-denied');
  });
});

describe('administrator journeys', () => {
  before(() => signIn('DEMO_ADMIN'));

  it('SEL-07 (PB-17) the run history opens a run with its counts', async () => {
    await driver.get(`${BASE}/admin/ingestion-runs`);
    await (await interactive(By.css('button[aria-label^="Show details of IMP-"]'))).click();
    await visible(byText('h2', 'Run details'));
    await visible(byText('dt', 'Record outcome'));
    await shot('sel-07-run');
  });

  it('SEL-08 (PB-20, PB-21) the review queue and the dataset history are shown', async () => {
    await driver.get(`${BASE}/admin/link-review`);
    await visible(By.css('button[aria-label^="Approve link:"]'));
    await driver.get(`${BASE}/admin/datasets`);
    await visible(byText('h2', 'Version history'));
    await visible(byText('span', 'Current'));
    await shot('sel-08-datasets');
  });
});
