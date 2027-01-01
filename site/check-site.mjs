import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';

const root = new URL(process.argv[2]);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ colorScheme: 'light' });
  await page.route('**/*', route => {
    if (new URL(route.request().url()).origin === root.origin) return route.continue();
    return route.abort();
  });
  async function visit(url) {
    const response = await page.goto(url.href);
    assert.equal(response?.status(), 200, url.href);
    await page.evaluate(() => document.fonts.ready.then(() => true));
  }
  for (const width of [320, 375, 768, 1280]) {
    await page.setViewportSize({ width, height: 812 });
    await visit(root);
    const contentWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(contentWidth <= width, 'Page is ' + contentWidth + 'px at ' + width + 'px');
    if (width !== 375) continue;
    await page.keyboard.press('Tab');
    assert.equal(await page.locator(':focus').getAttribute('href'), '#main');
    await page.keyboard.press('Enter');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'main');
    const toggle = page.locator('header summary');
    await toggle.focus();
    await page.keyboard.press('Enter');
    assert.ok(await page.locator('header details nav[aria-label] a').first().isVisible());
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('nav:not([aria-label])').count(), 0);
    for (const table of await page.locator('table').all()) {
      assert.ok(await table.locator('th[scope=col]').count());
      assert.ok(await table.locator('th[scope=row]').count());
    }
    console.log('Keyboard navigation and mobile table semantics passed');
  }
} finally {
  await browser.close();
}
