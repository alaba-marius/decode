/**
 * Capture reference screenshots and measurements for iOS iMessage lock screen notifications.
 * Uses messages-capture-lib.js to reach the lock screen WITHOUT entering a passcode,
 * in dark mode, waiting for notification cards to appear.
 *
 * Outputs:
 *   docs/ref-shots/messages-15-lock-ref.png
 *   docs/ref-src/messages-locknotifs-ref.json   (rects + computed styles)
 *   docs/ref-src/messages-locknotifs-css.json   (CSS rules for notification classes)
 */
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const {
  openReferenceAndUnlock,
  saveScreenshot,
  saveComputedStyles,
  saveRootVariables,
} = require('./messages-capture-lib');

// --- Lock screen capture helpers ---

/**
 * Set dark mode on the reference phone and verify.
 */
async function setDarkMode(page) {
  await page.evaluate(() => {
    if (window.setDark) { window.setDark(true); }
  });
  await page.waitForTimeout(500);
}

/**
 * Wait for lock notifications to appear. The reference shows the first card after ~700ms
 * and subsequent cards after ~4500ms each. We wait up to 10s for the first card and
 * longer for additional ones.
 */
async function waitForLockNotifs(page) {
  // Wait for first notification card
  await page.waitForSelector('#lockNotifs .notif', { timeout: 10000 });

  // Wait for second card (if present in reference data)
  await page.waitForFunction(() => {
    return document.querySelectorAll('#lockNotifs .notif').length >= 2;
  }, { timeout: 15000 }).catch(() => {
    // Only one card may appear depending on timing; that's OK for capture
    console.log('Only 1 notification card found after waiting');
  });

  console.log(`Found ${document.querySelectorAll('#lockNotifs .notif').length} notification cards`);
}

/**
 * Extract rects for lock screen elements.
 */
function extractRects($) {
  const rects = {};

  const lockNotifs = $('#lockNotifs');
  rects.lockNotifs = lockNotifs ? lockNotifs.getBoundingClientRect() : null;

  rects.lockClock = $('#lockTime')
    ? $('#lockTime').getBoundingClientRect()
    : null;

  rects.lockDate = $('#lockDate')
    ? $('#lockDate').getBoundingClientRect()
    : null;

  const cards = $$('.notif');
  rects.cards = cards.map(card => card.getBoundingClientRect());

  return rects;
}

/**
 * Extract computed styles for notification elements and sub-elements.
 */
function extractComputedStyles($) {
  const styles = {};
  const propsToCapture = [
    'background', 'background-color', 'backdrop-filter',
    'border', 'border-radius', 'border-color',
    'box-shadow', 'padding', 'margin',
    'gap', 'display', 'align-items', 'flex-direction',
    'width', 'height', 'min-width', 'min-height',
    'font-size', 'font-weight', 'font-family',
    'color', 'line-height', 'text-align',
    'opacity', 'transform', 'transition',
  ];

  // Card itself
  const card = $('.notif');
  if (card) {
    styles.card = {};
    const computed = window.getComputedStyle(card);
    propsToCapture.forEach(prop => {
      styles.card[prop] = computed.getPropertyValue(prop);
    });
  }

  // .n-top
  const nTop = $('.notif .n-top');
  if (nTop) {
    styles.nTop = {};
    const computed = window.getComputedStyle(nTop);
    propsToCapture.forEach(prop => {
      styles.nTop[prop] = computed.getPropertyValue(prop);
    });
  }

  // .n-top span (timestamp)
  const nTopSpan = $('.notif .n-top span');
  if (nTopSpan) {
    styles.nTopSpan = {};
    const computed = window.getComputedStyle(nTopSpan);
    propsToCapture.forEach(prop => {
      styles.nTopSpan[prop] = computed.getPropertyValue(prop);
    });
  }

  // .n-body
  const nBody = $('.notif .n-body');
  if (nBody) {
    styles.nBody = {};
    const computed = window.getComputedStyle(nBody);
    propsToCapture.forEach(prop => {
      styles.nBody[prop] = computed.getPropertyValue(prop);
    });
  }

  return styles;
}

/**
 * Extract app icon info by calling the reference nicon() output.
 */
function extractIconInfo(page) {
  return page.evaluate(() => {
    const iconInfo = [];
    document.querySelectorAll('#lockNotifs .notif').forEach(card => {
      const svg = card.querySelector('svg');
      if (svg) {
        iconInfo.push({
          outerHTML: svg.outerHTML,
          viewBox: svg.getAttribute('viewBox'),
          width: svg.getAttribute('width'),
          height: svg.getAttribute('height'),
        });
      }
    });
    return iconInfo;
  });
}

/**
 * Extract CSS rules for notification-related selectors.
 */
function extractCssRules() {
  const rules = [];
  const selectors = [
    '.notif', '.n-top', '.n-top span', '.n-body',
    '.n-main', '#lockNotifs', '.lock-notifs',
  ];

  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules || []) {
        if (rule.type === CSSRule.STYLE_RULE) {
          if (selectors.some(sel => rule.selectorText.includes(sel))) {
            rules.push({
              selector: rule.selectorText,
              cssText: rule.style.cssText,
            });
          }
        }
      }
    } catch (e) {
      // Cross-origin stylesheets may throw — skip
    }
  }

  return { selectors, rules };
}

/**
 * Take a phone-only screenshot (not full page) focused on the lock screen.
 */
async function savePhoneScreenshot(page, filepath) {
  const dir = path.dirname(filepath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  // Screenshot just the phone element for a clean phone-sized capture
  const phone = await page.$('#phone');
  if (phone) {
    await phone.screenshot({ path: filepath });
  } else {
    await page.screenshot({ path: filepath });
  }
  console.log(`Screenshot saved: ${filepath}`);
  return filepath;
}

/**
 * Save JSON data to file.
 */
function saveJson(data, filepath) {
  const dir = path.dirname(filepath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2));
  console.log(`Data saved: ${filepath}`);
  return filepath;
}

// --- Main capture flow ---

async function captureLockScreen() {
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    // iPhone 15 Pro size
    viewport: { width: 430, height: 932 },
  });
  const page = await context.newPage();

  try {
    // Step 1: Open reference and unlock to home screen
    await openReferenceAndUnlock(page);

    // Step 2: Go to lock screen WITHOUT entering passcode
    // The reference site starts at lock screen (data-ctx="lock")
    // We need to navigate back to the lock screen from home
    const phone = await page.$('#phone');
    const ctx = await phone.getAttribute('data-ctx');
    console.log(`Current context: ${ctx}`);

    if (ctx !== 'lock') {
      // Press power button to go back to lock screen
      await page.evaluate(() => {
        if (window.setCtx) setCtx('lock');
      });
      await page.waitForSelector('#phone[data-ctx="lock"]', { timeout: 5000 });
      console.log('Navigated to lock screen');
    }

    // Step 3: Set dark mode
    await setDarkMode(page);

    // Step 4: Wait for notification cards to appear
    await waitForLockNotifs(page);

    // Step 5: Capture screenshot
    const screenshotPath = path.join(
      __dirname, '..', 'docs', 'ref-shots', 'messages-15-lock-ref.png'
    );
    await savePhoneScreenshot(page, screenshotPath);

    // Step 6: Extract rects
    const rects = await page.evaluate(() => {
      const rects = {};
      const lockNotifs = document.querySelector('#lockNotifs');
      rects.lockNotifs = lockNotifs
        ? lockNotifs.getBoundingClientRect().toJSON()
        : null;
      rects.lockClock = document.querySelector('#lockTime')
        ? document.querySelector('#lockTime').getBoundingClientRect().toJSON()
        : null;
      rects.lockDate = document.querySelector('#lockDate')
        ? document.querySelector('#lockDate').getBoundingClientRect().toJSON()
        : null;
      const cards = Array.from(document.querySelectorAll('#lockNotifs .notif'));
      rects.cards = cards.map(card =>
        card.getBoundingClientRect().toJSON()
      );
      return rects;
    });

    // Step 7: Extract computed styles
    const styles = await page.evaluate(() => {
      const styles = {};
      const propsToCapture = [
        'background', 'background-color', 'backdrop-filter',
        'border', 'border-radius', 'border-color',
        'box-shadow', 'padding', 'margin',
        'gap', 'display', 'align-items', 'flex-direction',
        'width', 'height', 'min-width', 'min-height',
        'font-size', 'font-weight', 'font-family',
        'color', 'line-height', 'text-align',
        'opacity', 'transform', 'transition',
      ];

      const capture = (el, key) => {
        if (!el) return;
        const computed = window.getComputedStyle(el);
        styles[key] = {};
        propsToCapture.forEach(prop => {
          styles[key][prop] = computed.getPropertyValue(prop);
        });
      };

      capture(document.querySelector('.notif'), 'card');
      capture(document.querySelector('.notif .n-top'), 'nTop');
      capture(document.querySelector('.notif .n-top span'), 'nTopSpan');
      capture(document.querySelector('.notif .n-body'), 'nBody');

      return styles;
    });

    // Step 8: Extract icon info
    const iconInfo = await page.evaluate(() => {
      const iconInfo = [];
      document.querySelectorAll('#lockNotifs .notif').forEach(card => {
        const svg = card.querySelector('svg');
        if (svg) {
          iconInfo.push({
            outerHTML: svg.outerHTML,
            viewBox: svg.getAttribute('viewBox'),
            width: svg.getAttribute('width'),
            height: svg.getAttribute('height'),
          });
        }
      });
      return iconInfo;
    });

    // Step 9: Extract CSS rules
    const cssData = await page.evaluate(() => {
      const selectors = [
        '.notif', '.n-top', '.n-top span', '.n-body',
        '.n-main', '#lockNotifs', '.lock-notifs',
      ];
      const rules = [];
      for (const sheet of document.styleSheets) {
        try {
          for (const rule of sheet.cssRules || []) {
            if (rule.type === CSSRule.STYLE_RULE) {
              if (selectors.some(sel => rule.selectorText.includes(sel))) {
                rules.push({
                  selector: rule.selectorText,
                  cssText: rule.style.cssText,
                });
              }
            }
          }
        } catch (e) {
          // Cross-origin stylesheets may throw — skip
        }
      }
      return { selectors, rules };
    });

    // Step 10: Save reference JSON
    const refData = {
      rects,
      computedStyles: styles,
      iconInfo,
      cssRules: cssData,
    };

    const jsonPath = path.join(
      __dirname, '..', 'docs', 'ref-src', 'messages-locknotifs-ref.json'
    );
    saveJson(refData, jsonPath);

    // Step 11: Save CSS rules JSON
    const cssPath = path.join(
      __dirname, '..', 'docs', 'ref-src', 'messages-locknotifs-css.json'
    );
    saveJson(cssData, cssPath);

    // Step 12: Save root variables for context
    await saveRootVariables(page, 'messages-locknotifs-root-vars');

    console.log('\n=== Capture complete ===');
    console.log(`Screenshot: ${screenshotPath}`);
    console.log(`Reference data: ${jsonPath}`);
    console.log(`CSS rules: ${cssPath}`);

  } catch (err) {
    console.error('Capture failed:', err.message);
    throw err;
  } finally {
    await browser.close();
  }
}

// Run if invoked directly
if (require.main === module) {
  captureLockScreen().catch(err => {
    console.error(err);
    process.exit(1);
  });
}

module.exports = {
  captureLockScreen,
  setDarkMode,
  waitForLockNotifs,
  extractRects,
  extractComputedStyles,
  extractIconInfo,
  extractCssRules,
  savePhoneScreenshot,
  saveJson,
};
