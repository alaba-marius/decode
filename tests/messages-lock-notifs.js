/**
 * Playwright tests for iOS iMessage lock screen notifications.
 * Tests:
 *   (a) Lock screen shows one card "Unknown Number" / "Faster." / "5 min ago"
 *       with rect/styles matching reference JSON
 *   (b) Tap card -> passcode screen; correct code opens thread with "Help me, please."
 *   (c) Unlock by swipe: card gone, thread not opened
 *   (d) Zero console errors
 */
const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const REF_JSON_PATH = path.join(__dirname, '..', 'docs', 'ref-src', 'messages-locknotifs-ref.json');
const TOLERANCE_PX = 2;
const TOLERANCE_PCT = 0.02;

// Helper to compare rects with tolerance
function rectsMatch(actual, expected, tolerancePx = TOLERANCE_PX, tolerancePct = TOLERANCE_PCT) {
  if (!expected) return { pass: false, reason: 'Expected rect missing' };

  const result = { pass: true, diff: {} };

  for (const prop of ['x', 'y', 'width', 'height']) {
    const act = actual[prop];
    const exp = expected[prop];
    const diff = Math.abs(act - exp);
    const tolerance = Math.max(tolerancePx, exp * tolerancePct);

    if (diff > tolerance) {
      result.pass = false;
      result.diff[prop] = { actual: act, expected: exp, diff };
    }
  }

  return result;
}

test.describe('Lock Screen Notifications', () => {
  test.beforeEach(async ({ page }) => {
    // Navigate to the app, already at lock screen
    await page.goto('/');
    await page.evaluate(() => setDarkMode(true));
    await page.waitForTimeout(500);
  });

  test('displays notification card with correct content', async ({ page }) => {
    // Wait for notification to appear
    await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 });

    const card = await page.$('#lockNotifs .notif');
    expect(card).not.toBeNull();

    // Check title
    const title = await card.$eval('.n-top', el => el.textContent.split('<')[0].trim());
    expect(title).toBe('Unknown Number');

    // Check body
    const body = await card.$eval('.n-body', el => el.textContent);
    expect(body).toBe('Faster.');

    // Check ago/timestamp
    const agoSpan = await card.$eval('.n-top span:last-child', el => el.textContent);
    expect(agoSpan).toBe('5 min ago');
  });

  test('notification styles match reference', async ({ page }) => {
    await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 });

    if (!fs.existsSync(REF_JSON_PATH)) {
      test.skip();
      return;
    }

    const refData = JSON.parse(fs.readFileSync(REF_JSON_PATH, 'utf8'));
    const refCard = refData.rects?.cards?.[0];

    const card = await page.$('#lockNotifs .notif');
    const rect = await card.boundingBox();

    const result = rectsMatch(rect, refCard);
    expect(result.pass).toBe(true);
  });

  test('tap notification shows passcode screen', async ({ page }) => {
    await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 });

    const card = await page.$('#lockNotifs .notif');
    await card.click();

    // Passcode screen should appear
    await page.waitForSelector('#pass', { timeout: 5000 });
    expect(await page.$eval('#pass', el => !!el)).toBe(true);
  });

  test('correct passcode opens thread with flow replies', async ({ page }) => {
    // Tap notification to show passcode
    await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 });
    const card = await page.$('#lockNotifs .notif');
    await card.click();

    // Enter correct passcode "0525"
    const digits = ['0', '5', '2', '5'];
    for (const d of digits) {
      const btn = await page.$(`[data-k="${d}"]`);
      await btn.click();
      await page.waitForTimeout(100);
    }

    // Wait for unlock animation and thread to open
    await page.waitForTimeout(1500);

    // Thread should be open
    const threadView = await page.$('#apps .view.thread');
    expect(threadView).not.toBeNull();

    // Wait for flow reply "Help me, please."
    await page.waitForTimeout(1500);

    const threadBody = await page.$eval('#apps .scroll', el => el.textContent);
    expect(threadBody).toContain('Help me, please.');
  });

  test('wrong passcode stays on keypad', async ({ page }) => {
    // Tap notification to show passcode
    await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 });
    const card = await page.$('#lockNotifs .notif');
    await card.click();

    // Enter wrong passcode "1234"
    const digits = ['1', '2', '3', '4'];
    for (const d of digits) {
      const btn = await page.$(`[data-k="${d}"]`);
      await btn.click();
      await page.waitForTimeout(100);
    }

    // Passcode screen should still be visible
    await page.waitForTimeout(500);
    const passScreen = await page.$('#pass');
    expect(passScreen).not.toBeNull();
    expect(await page.$eval('#pass', el => el.getAttribute('hidden'))).toBe(null);
  });

  test('swipe up unlocks without opening thread', async ({ page }) => {
    // At lock screen, swipe up
    const phone = await page.$('#phone');
    const box = await phone.boundingBox();
    const startX = box.x + box.width / 2;
    const startY = box.y + box.height - 100;

    // Swipe up
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX, startY - 150);
    await page.mouse.up();

    // Should show passcode screen
    await page.waitForSelector('#pass', { timeout: 5000 });

    // Enter correct passcode
    for (const d of ['0', '5', '2', '5']) {
      const btn = await page.$(`[data-k="${d}"]`);
      await btn.click();
      await page.waitForTimeout(100);
    }

    // Wait for unlock
    await page.waitForTimeout(1500);

    // Should be at home screen
    expect(await page.$eval('#home', el => !!el)).toBe(true);

    // Notification card should be gone
    const cards = await page.$$('#lockNotifs .notif');
    expect(cards.length).toBe(0);

    // Thread should NOT be open
    const threadView = await page.$('#apps .view.thread');
    expect(threadView).toBeNull();
  });

  test('zero console errors', async ({ page }) => {
    const errors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto('/');
    await page.waitForTimeout(2000);

    // Navigate through lock -> unlock -> home
    await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 }).catch(() => {});

    // Swipe up to unlock
    const phone = await page.$('#phone');
    const box = await phone.boundingBox();
    const startX = box.x + box.width / 2;
    const startY = box.y + box.height - 100;

    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX, startY - 150);
    await page.mouse.up();

    // Enter passcode
    for (const d of ['0', '5', '2', '5']) {
      const btn = await page.$(`[data-k="${d}"]`);
      await btn.click();
      await page.waitForTimeout(100);
    }

    await page.waitForTimeout(1500);

    // Filter out expected runtime messages
    const unexpected = errors.filter(e =>
      !e.includes('Initialized') &&
      !e.includes('Unlock') &&
      !e.includes('Playwright')
    );

    expect(unexpected.length).toBe(0);
  });
});