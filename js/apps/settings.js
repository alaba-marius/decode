// js/apps/settings.js
// Settings app — rewritten to exactly match reference at https://antons-phone.pages.dev/
// Bugs fixed:
// 1. Icon/label alignment - .set-ico 30x30 grid centered, SVG 19x19
// 2. Gesture bar tap/swipe-up closes Settings - uses global closeApp()
// 3. Language screen - native names, blue checkmark (I.tick 22x22), back button, centered title
// 4. Wallpaper row/sub-view REMOVED - reference has no Wallpaper
// 5. Bluetooth screen - push-in animation, solid nav, green switch, device rows with status, bt-h/bt-foot
// 6. General parity - chevron 8x13, row-main flex-row space-between, switch 51x31, grouped bg

import { $, q, qa, setHTML, show, hide, addClass, removeClass, toggleClass, hasClass, setPhoneContext, setDarkMode, setWallpaper, showToast, setTheme } from '../core/render.js';
import { get, set } from '../core/storage.js';
import { playClick } from '../core/audio.js';

// State
let selectedLanguage = 'fil'; // default to Filipino (intentional rebuild difference)
let bluetoothEnabled = false; // story: phone was picked up, headphones are no longer connected
let restartSure = false;

// View stack for push/pop animations
let viewStack = [];
let viewTransitionBusy = false;

/**
 * Push a new view onto the stack with push-in animation.
 * @param {string} html - HTML string for the new view
 * @param {Function} wireFn - Function to wire event handlers for the new view
 */
function pushView(html, wireFn) {
  if (viewTransitionBusy) return;
  const apps = $('apps');
  if (!apps) return;

  viewTransitionBusy = true;

  const newView = document.createElement('div');
  newView.innerHTML = html.trim();
  const viewEl = newView.firstElementChild;
  viewEl.classList.add('push-in');

  // The current top view gets push-under
  if (viewStack.length > 0) {
    viewStack[viewStack.length - 1].classList.add('push-under');
  }

  apps.appendChild(viewEl);
  viewStack.push(viewEl);

  // Wire the new view
  if (wireFn) wireFn(viewEl);

  // Clean up animation classes after transition
  setTimeout(() => {
    viewEl.classList.remove('push-in');
    if (viewStack.length > 1) {
      viewStack[viewStack.length - 2].classList.remove('push-under');
    }
    viewTransitionBusy = false;
  }, 420);
}

/**
 * Pop the top view with pop-out animation.
 */
function popView() {
  if (viewTransitionBusy || viewStack.length <= 1) return;
  viewTransitionBusy = true;

  const topView = viewStack[viewStack.length - 1];
  const underView = viewStack[viewStack.length - 2];

  topView.classList.add('pop-out');
  underView.classList.add('pop-reveal');

  setTimeout(() => {
    topView.remove();
    viewStack.pop();
    underView.classList.remove('pop-reveal');
    viewTransitionBusy = false;
  }, 340);
}

/**
 * Reset view stack to just the main view.
 * Called by renderMainView to ensure settingsApp() always opens on main view.
 */
function resetViewStack(mainViewEl) {
  // Remove all views except the main view
  while (viewStack.length > 1) {
    viewStack.pop().remove();
  }
  viewStack[0] = mainViewEl;
  viewTransitionBusy = false;
}

// Language options - native names as in reference
const LANGS = [
  ['es', 'Español'],
  ['en', 'English'],
  ['ko', '한국어'],
  ['id', 'Bahasa Indonesia'],
  ['fil', 'Filipino']
];

// Bluetooth devices - hardcoded as in reference
const D = [
  { n: 'Headphones', on: false },
  { n: "Xin's Earbuds v1", on: false },
  { n: "Xin's Earbuds v2", on: false }
];

// SVG Icons (from reference I object)
const I = {
  plane: `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M21 15.5v-1.8l-7.5-4.6V4a1.5 1.5 0 0 0-3 0v5.1L3 13.7v1.8l7.5-2.3V18l-2 1.5V21l3.5-1 3.5 1v-1.5l-2-1.5v-4.8z"/></svg>`,
  wifiI: `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 18.5 9.8 16.2a3.2 3.2 0 0 1 4.4 0zM6.9 13.3a7.3 7.3 0 0 1 10.2 0l-1.5 1.5a5.2 5.2 0 0 0-7.2 0zM4 10.4a11.4 11.4 0 0 1 16 0l-1.5 1.5a9.3 9.3 0 0 0-13 0z"/></svg>`,
  bt: `<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="none" d="m7 7.5 9.5 9L12 21V3l4.5 4.5-9.5 9"/></svg>`,
  globe: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path fill="none" stroke="currentColor" stroke-width="1.7" d="M3 12h18M12 3c2.5 2.7 3.7 5.7 3.7 9s-1.2 6.3-3.7 9c-2.5-2.7-3.7-5.7-3.7-9S9.5 5.7 12 3z"/></svg>`,
  tick: `<svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7"/></svg>`,
  chevL: `<svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M10 2 2 10.5 10 19"/></svg>`,
  chevR: `<svg class="chev" viewBox="0 0 8 13"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M1.5 1.5 6.5 6.5 1.5 11.5"/></svg>`
};

/**
 * Launch the Settings app.
 * Called from app.js openApp('settings').
 */
export function settingsApp() {
  const apps = $('apps');
  if (!apps) return;

  // Load persisted state
  loadState();

  // Build main view
  renderMainView();

  // Show apps container
  apps.hidden = false;
  setPhoneContext('app');
}

/**
 * Load persisted settings from localStorage.
 */
function loadState() {
  const savedLang = get('phone-lang'); // Reference uses 'phone-lang'
  if (savedLang && LANGS.some(([code]) => code === savedLang)) {
    selectedLanguage = savedLang;
  }
  const savedBT = get('bluetoothOn');
  if (savedBT !== null) {
    bluetoothEnabled = savedBT;
  }
}

/**
 * Save settings to localStorage.
 */
function saveState() {
  set('phone-lang', selectedLanguage); // Reference uses 'phone-lang'
  set('bluetoothOn', bluetoothEnabled);
}

/**
 * Render the main Settings view.
 */
function renderMainView() {
  const apps = $('apps');
  if (!apps) return;

  restartSure = false;

  // Get current language label
  const currentLangLabel = LANGS.find(([code]) => code === selectedLanguage)?.[1] || 'Filipino';

  const html = `
    <div class="view grouped" data-view="settings-main">
      <header class="nav">
        <div class="nav-row">
          <div class="nav-l"></div>
          <div class="nav-t">Settings</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="scroll">
        <h1 class="large-title">Settings</h1>

        <!-- Profile Card -->
        <div class="group">
          <div class="row" style="padding:10px 16px">
            <span class="av" style="width:58px;height:58px;border-radius:50%;background:var(--fill);display:grid;place-items:center;overflow:hidden;">
              <img src="assets/images/avatar-Xinyu.jpg" alt="Xinyu" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">
            </span>
            <div style="flex:1">
              <b style="font-size:20px;font-weight:600">Zhou Xinyu</b>
              <div class="row-sub">Account & Password</div>
            </div>
          </div>
        </div>

        <!-- Group 1: Airplane, Wi-Fi, Bluetooth -->
        <div class="group" style="margin-top:22px">
          <div class="row">
            <span class="set-ico" style="background:#ff9500">${I.plane}</span>
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Airplane Mode</span>
              <button class="switch" data-air aria-label="Airplane Mode"></button>
            </div>
          </div>
          <div class="row">
            <span class="set-ico" style="background:#0a84ff">${I.wifiI}</span>
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Wi-Fi</span>
              <span class="row-sub">mamalasin_magconnect ${I.chevR}</span>
            </div>
          </div>
          <button class="row" data-bt>
            <span class="set-ico" style="background:#0a84ff">${I.bt}</span>
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Bluetooth</span>
              <span class="row-sub"><span data-bt-value>${bluetoothEnabled ? 'On' : 'Off'}</span> ${I.chevR}</span>
            </div>
          </button>
        </div>

        <!-- Group 2: Restart Story, Dark Mode, Language -->
        <div class="group" style="margin-top:22px">
          <button class="row" data-reset>
            <span class="set-ico" style="background:#ff3b30">↺</span>
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Restart Story</span>
              ${I.chevR}
            </div>
          </button>
          <button class="row" data-darkmode>
            <span class="set-ico" style="background:#5856d6"><svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 3a9 9 0 1 0 9 9c0-.46-.04-.92-.1-1.36a5.389 5.389 0 0 1-4.4 2.26 5.403 5.403 0 0 1-3.14-9.8c-.44-.06-.9-.1-1.36-.1Z"/></svg></span>
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between"><span>Dark Mode</span><span class="row-sub"><span data-dark-value>${get('darkMode', false) ? 'On' : 'Off'}</span> ${I.chevR}</span></div>
          </button>
          <button class="row" data-lang>
            <span class="set-ico" style="background:#8e8e93">${I.globe}</span>
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Language</span>
              <span class="row-sub">${currentLangLabel} ${I.chevR}</span>
            </div>
          </button>
        </div>
      </div>
    </div>
  `;

  setHTML(apps, html);
  const mainView = apps.querySelector('[data-view="settings-main"]');
  resetViewStack(mainView);
  wireMainView();
}

/**
 * Wire event handlers for main view.
 */
function wireMainView() {
  const apps = $('apps');
  if (!apps) return;

  // Airplane Mode toggle (UI only - no theme coupling)
  const airToggle = apps.querySelector('[data-air]');
  if (airToggle) {
    airToggle.addEventListener('click', (e) => {
      e.stopPropagation();
      playClick();
      toggleAirplaneMode();
    });
  }

  // Wi-Fi row (not clickable in reference - just shows network name)
  // No click handler needed - matches reference

  // Bluetooth row
  const btRow = apps.querySelector('[data-bt]');
  if (btRow) {
    btRow.addEventListener('click', () => {
      playClick();
      renderBluetoothView();
    });
  }

  // Restart Story (double-tap confirmation)
  const resetRow = apps.querySelector('[data-reset]');
  if (resetRow) {
    resetRow.addEventListener('click', () => {
      playClick();
      handleRestartStory(resetRow);
    });
  }

  // Language row
  const langRow = apps.querySelector('[data-lang]');
  if (langRow) {
    langRow.addEventListener('click', () => {
      playClick();
      renderLanguageView();
    });
  }

  // Dark Mode row
  const darkModeRow = apps.querySelector('[data-darkmode]');
  if (darkModeRow) {
    darkModeRow.addEventListener('click', () => {
      playClick();
      renderDarkModeView();
    });
  }

  // Nav scroll: .nav gets .solid when scrollTop > 36
  const scrollEl = apps.querySelector('.scroll');
  const navEl = apps.querySelector('.nav');
  if (scrollEl && navEl) {
    scrollEl.addEventListener('scroll', () => {
      navEl.classList.toggle('solid', scrollEl.scrollTop > 36);
    });
  }
}

/**
 * Toggle Airplane Mode — UI only (no theme coupling).
 */
function toggleAirplaneMode() {
  const airToggle = q('[data-air]');
  if (!airToggle) return;

  airToggle.classList.toggle('on');
}

/**
 * Handle Restart Story double-tap confirmation.
 * First tap: shows "Sure? Tap again" in icon area, sets data-sure="1"
 * Second tap: clears localStorage (drb:* keys) and reloads page.
 */
function handleRestartStory(row) {
  const iconEl = row.querySelector('.set-ico');
  if (!iconEl) return;

  if (!restartSure) {
    // First tap — show confirmation
    restartSure = true;
    iconEl.innerHTML = 'Sure? Tap again';
    iconEl.setAttribute('data-sure', '1');
    iconEl.style.fontSize = '11px';
    iconEl.style.fontWeight = '600';
    iconEl.style.display = 'flex';
    iconEl.style.alignItems = 'center';
    iconEl.style.justifyContent = 'center';
    // Reset after 3 seconds
    setTimeout(() => {
      if (restartSure) {
        restartSure = false;
        resetRestartIcon(iconEl);
      }
    }, 3000);
  } else {
    // Second tap — execute restart
    executeRestartStory();
  }
}

/**
 * Reset Restart Story icon to original state.
 */
function resetRestartIcon(iconEl) {
  restartSure = false;
  iconEl.innerHTML = '↺';
  iconEl.removeAttribute('data-sure');
  iconEl.style.fontSize = '';
  iconEl.style.fontWeight = '';
  iconEl.style.display = '';
  iconEl.style.alignItems = '';
  iconEl.style.justifyContent = '';
}

/**
 * Execute Restart Story — clear drb:* localStorage keys and reload.
 */
function executeRestartStory() {
  // Clear all drb:* keys from localStorage
  const keysToRemove = [];
  for (let i = 0; i < localStorage.length; i++) {
    const key = localStorage.key(i);
    if (key && key.startsWith('drb:')) {
      keysToRemove.push(key);
    }
  }
  keysToRemove.forEach(key => localStorage.removeItem(key));

  // Also clear phone-lang if present (reference uses it)
  localStorage.removeItem('phone-lang');

  // Reload page to return to hello/onboarding screen
  location.reload();
}

/**
 * Render Bluetooth sub-view (push-in).
 */
function renderBluetoothView() {
  const apps = $('apps');
  if (!apps) return;

  const html = `
    <div class="view grouped" data-view="settings-bluetooth">
      <header class="nav solid">
        <div class="nav-row">
          <div class="nav-l">
            <button class="back" data-back>${I.chevL}<span>Settings</span></button>
          </div>
          <div class="nav-t">Bluetooth</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="scroll">
        <div style="height:12px"></div>
        <div class="group">
          <div class="row">
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Bluetooth</span>
              <span class="switch ${bluetoothEnabled ? 'on' : ''}"></span>
            </div>
          </div>
        </div>
        <div class="bt-h">MY DEVICES</div>
        <div class="group">
          ${D.map((device, index) => `
            <button class="row" data-d="${index}">
              <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
                <span>${index === 0 ? "🎧 Xin's Headphones" : device.n}</span>
                <span class="row-sub" style="color:${device.on ? 'var(--label)' : 'var(--label2)'}">${device.on ? 'Connected' : 'Not Connected'} ${I.chevR}</span>
              </div>
            </button>
          `).join('')}
        </div>
        <p class="bt-foot">Known devices connect automatically when nearby.</p>
      </div>
    </div>
  `;

  pushView(html, wireBluetoothView);
}

/**
 * Wire event handlers for Bluetooth view.
 * @param {HTMLElement} btView - The Bluetooth view element (scoped queries)
 */
function wireBluetoothView(btView) {
  if (!btView) return;

  // Back button - uses view stack pop
  const backBtn = btView.querySelector('[data-back]');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      playClick();
      popView();
    });
  }

  // Bluetooth master toggle
  const btToggle = btView.querySelector('.switch');
  if (btToggle) {
    btToggle.addEventListener('click', () => {
      playClick();
      bluetoothEnabled = !bluetoothEnabled;
      btToggle.classList.toggle('on', bluetoothEnabled);
      const btValue = $('apps').querySelector('[data-bt-value]');
      if (btValue) btValue.textContent = bluetoothEnabled ? 'On' : 'Off';
      saveState();
    });
  }

  // Device rows
  const deviceRows = btView.querySelectorAll('[data-d]');
  deviceRows.forEach((row, index) => {
    row.addEventListener('click', () => {
      playClick();
      if (D[index].on) {
        // Connected device - could push detail view, for now just toast
        showToast('Device details not implemented');
      } else {
        // Not connected - reference shows toast
        showToast('Not Connected');
      }
    });
  });
}

/**
 * Render Language sub-view (push-in, NOT a sheet).
 */
function renderLanguageView() {
  const apps = $('apps');
  if (!apps) return;

  const html = `
    <div class="view grouped" data-view="settings-language">
      <header class="nav solid">
        <div class="nav-row">
          <div class="nav-l">
            <button class="back" data-back>${I.chevL}<span>Settings</span></button>
          </div>
          <div class="nav-t">Language</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="scroll">
        <div style="height:12px"></div>
        <div class="group">
          ${LANGS.map(([code, label]) => `
            <button class="row" data-l="${code}">
              <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
                <span>${label}</span>
                ${code === selectedLanguage ? `<span class="set-tick">${I.tick}</span>` : ''}
              </div>
            </button>
          `).join('')}
        </div>
      </div>
    </div>
  `;

  pushView(html, wireLanguageView);
}

/**
 * Wire event handlers for Language view.
 * @param {HTMLElement} langView - The Language view element (scoped queries)
 */
function wireLanguageView(langView) {
  if (!langView) return;

  // Back button - uses view stack pop
  const backBtn = langView.querySelector('[data-back]');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      playClick();
      popView();
    });
  }

  // Language rows
  const langRows = langView.querySelectorAll('[data-l]');
  langRows.forEach(row => {
    row.addEventListener('click', () => {
      playClick();
      const code = row.getAttribute('data-l');
      if (code && code !== selectedLanguage) {
        selectedLanguage = code;
        saveState();

        // Move .set-tick to the tapped row IN PLACE (no re-render)
        const prevTick = langView.querySelector('.set-tick');
        if (prevTick) prevTick.remove();

        const rowMain = row.querySelector('.row-main');
        if (rowMain) {
          const tickEl = document.createElement('span');
          tickEl.className = 'set-tick';
          tickEl.innerHTML = I.tick;
          rowMain.appendChild(tickEl);
        }

        // Update main view's Language row label (the [data-lang] row's .row-sub text)
        // Scope to apps to find the main view still mounted underneath
        const apps = $('apps');
        if (apps) {
          const mainLangRow = apps.querySelector('[data-lang]');
          if (mainLangRow) {
            const rowSub = mainLangRow.querySelector('.row-sub');
            if (rowSub) {
              const newLabel = LANGS.find(([c]) => c === code)?.[1] || 'Filipino';
              // Keep the chevron element intact
              const chevron = rowSub.querySelector('.chev');
              rowSub.textContent = newLabel + ' ';
              if (chevron) rowSub.appendChild(chevron);
            }
          }
        }
      }
    });
  });
}

/**
 * Render Dark Mode sub-view (push-in).
 */
export function renderDarkModeView() {
  const apps = $('apps');
  if (!apps) return;

  const darkModeOn = get('darkMode', false);

  const html = `
    <div class="view grouped" data-view="settings-darkmode">
      <header class="nav solid">
        <div class="nav-row">
          <div class="nav-l">
            <button class="back" data-back>${I.chevL}<span>Settings</span></button>
          </div>
          <div class="nav-t">Dark Mode</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="scroll">
        <div style="height:12px"></div>
        <div class="group">
          <div class="row">
            <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
              <span>Dark mode</span>
              <span class="switch ${darkModeOn ? 'on' : ''}"></span>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;

  pushView(html, wireDarkModeView);
}

/**
 * Wire event handlers for Dark Mode view.
 * @param {HTMLElement} view - The Dark Mode view element (scoped queries)
 */
function wireDarkModeView(view) {
  if (!view) return;

  // Back button - uses view stack pop
  const backBtn = view.querySelector('[data-back]');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      playClick();
      popView();
    });
  }

  // Dark mode toggle switch
  const switchEl = view.querySelector('.switch');
  if (switchEl) {
    switchEl.addEventListener('click', () => {
      playClick();
      const on = !switchEl.classList.contains('on');
      switchEl.classList.toggle('on', on);
      setTheme(on ? 'dark' : 'light');
      set('darkMode', on);

      // Update main view's [data-dark-value] span if it exists (null-safe, keep chevron)
      const apps = $('apps');
      if (apps) {
        const darkValueSpan = apps.querySelector('[data-dark-value]');
        if (darkValueSpan) {
          const chevron = darkValueSpan.querySelector('.chev');
          darkValueSpan.textContent = on ? 'On' : 'Off';
          if (chevron) darkValueSpan.appendChild(chevron);
        }
      }
    });
  }
}