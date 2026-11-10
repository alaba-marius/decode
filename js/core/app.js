// js/core/app.js
// Central controller — coordinates core modules and phone interface state.

import { get, set, remove, clearAll, listKeys } from './storage.js';
import { playClick, playConfirm, playError, playNotify, playUnlock, playPinDigit, isAvailable as audioAvailable } from './audio.js';
import { onPointer, onHorizontalSwipe, onVerticalSwipe } from './touch.js';
import {
  $, q, qa, setText, setHTML, show, hide, toggleHidden,
  addClass, removeClass, toggleClass, hasClass,
  setPhoneContext, getPhoneContext, setDarkMode, setTheme, setBackButtonVisible,
  setInCall, setLightHome, setStatusTime, setBatteryLevel,
  showNC, hideNC, showBanner, hideBanner, showToast, showNavTip, hideNavTip,
  showSwitcher, hideSwitcher, setWallpaper, clearWallpaper,
  create, clear, append, setCSSVar
} from './render.js';
import { STORY, currentDay, setCurrentDay, getCurrentDayData } from '../data/story.js';
import { settingsApp } from '../apps/settings.js';
import { messagesApp, deliverMessage, startFlow, updateMessagesBadge, markStoryUnlocked, restoreProgress } from '../apps/messages.js';
import { weatherApp, updateWeatherWidget } from '../apps/weather.js';
import { photosApp } from '../apps/photos.js';
import { calendarApp, updateCalendarWidget, calendarIconSvg } from '../apps/calendar.js';
import { konekApp } from '../apps/konek.js';
import { homeApp } from '../apps/home.js';
import { safariApp } from '../apps/safari.js';
import { filesApp } from '../apps/files.js';
import { instagramApp } from '../apps/instagram.js';
import { mapsApp } from '../apps/maps.js';
import { clockApp } from '../apps/clock.js';
import { notesApp } from '../apps/notes.js';
import { phoneApp, updatePhoneBadge } from '../apps/phone.js';
import {
  renderLockNotifications,
  wireLockNotifications,
  buildNotifications,
  renderLockNotificationCard
} from './lock-notifications.js';
import { showNotificationBanner, hideNotificationBanner, registerNotificationApp } from './notification-banner.js';
import { wireSwitcher, noteAppOpened, captureApp } from './switcher.js';

// Internal state
let initialized = false;
let cleanupFns = [];
let passcodeBuffer = '';
let passcodeFails = 0;
let passcodeBusy = false; // true during the short pause after the correct code (ignores extra taps)
const UNLOCK_DELAY_MS = 300; // pause before unlocking, like a real iPhone
let homePopulated = false;
let homeReady = null; // promise: home screen built (shared so it is only built once)
let wallpaperVersion = 0;
let flowStarted = false;
let navTipReady = false; // the gesture tip waits for the first time the home screen is visible after unlocking
let navTipTimer = 0;
let foregroundApp = null; // id of the app currently open, or null on home/lock/pass
let fromCardNext = false; // app is opening from a switcher card: expand from that card's preview

// Notification tap target (set when a notification is tapped, cleared on unlock)
let pendingOpen = null;

// Delay before the first flow node ("Help me, please") starts after unlock.
// The app itself opens sooner (1000 ms on a notification unlock); only the
// first typing flow is delayed so the user lands on home first.
const FLOW_START_DELAY_MS = 3000;
const NAV_TIP_TEXT = 'Bottom bar: tap or swipe ↑ to go home · swipe ↑ and hold to see your apps';
const NAV_TIP_MS = 9000;

/**
 * Initialize the phone simulator.
 * Safe to call multiple times.
 */
export function init() {
  if (initialized) return;
  initialized = true;

  // Load persisted state
  loadState();

  // Initialize time display
  updateClock();
  setInterval(updateClock, 30000);

  // Wire lock screen gestures
  wireLockScreen();
  wireLockDrag();

  // Wire passcode screen (keypad, backspace, submit)
  wirePasscode();

  // Wire home screen gestures
  wireHomeScreen();

  // Wire notification center pull
  wireNotificationCenter();

  // Wire home bar (home gesture)
  wireHomeBar();

  // Wire app switcher (home-bar hold gesture + card wiring)
  wireSwitcher();

  // Wire back-to-app button
  wireBackButton();

  // Boot-time theme init (before lock screen)
  setTheme(get('darkMode', false) === true ? 'dark' : 'light');

  // Set initial context
  setPhoneContext('lock');

  // Restore wallpaper if saved; otherwise apply default reference wallpaper
  const savedWall = get('wallpaper');
  const defaultFilePath = 'assets/images/default-lockscreen.jpg';
  const wallpaperUrl = savedWall || defaultFilePath;

  // Version token to handle stale wallpaper requests (module-level)
  wallpaperVersion++;
  const currentVersion = wallpaperVersion;

  // Detect initial load BEFORE setWallpaper adds .has
  const wallPhotoEl = $('wallPhoto');
  const isInitialLoad = wallPhotoEl && !wallPhotoEl.classList.contains('has');

  // On initial load, disable transition so wallpaper appears instantly (before .has is added)
  if (isInitialLoad) {
    wallPhotoEl.classList.add('no-anim');
  }

  // Apply wallpaper (adds .has class)
  setWallpaper(wallpaperUrl);

  // Ensure fallback layer shows the same image immediately to avoid flash
  // Use embedded data URI from HTML for default (instant), saved wallpaper or file path for custom
  const fallbackEl = document.getElementById('wallLockDefault');
  if (fallbackEl && savedWall) {
    fallbackEl.style.backgroundImage = `url("${savedWall}")`;
  }

  // Wait for the wallpaper image to load/decode, then hide the fallback layer
  // Only the currently selected wallpaper's successful load may hide the fallback
  const img = new Image();
  img.src = wallpaperUrl;

  const hideFallback = () => {
    if (currentVersion === wallpaperVersion) {
      if (isInitialLoad) {
        // Double rAF to ensure the frame with opacity:1 has painted
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            // Remove no-anim first (next frame won't trigger fade since already opaque)
            wallPhotoEl.classList.remove('no-anim');
            // Then hide fallback
            requestAnimationFrame(() => {
              addClass($('phone'), 'lock-default-hidden');
            });
          });
        });
      } else {
        addClass($('phone'), 'lock-default-hidden');
      }
    }
  };

  const loadPromise = img.decode
    ? img.decode()
    : new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
      });

  loadPromise.then(hideFallback).catch(() => {
    // keep fallback visible on load/decode failure or stale request
    if (isInitialLoad && wallPhotoEl) {
      wallPhotoEl.classList.remove('no-anim');
    }
  });

  // Render lock screen notifications if at lock screen
  // Use a timeout to ensure showPasscode is defined (it's hoisted but we need to be safe)
  setTimeout(() => {
    if (getPhoneContext() === 'lock') {
      renderLockNotifications();
      wireLockNotifications(showPasscode, (open) => { pendingOpen = open; });
    }
  }, 0);

  // Refresh after the first unlock: restore the saved story and go straight to home.
  if (restoreProgress()) {
    flowStarted = true;
    startFlow('unknown-number', 'start', FLOW_START_DELAY_MS); // no-op if that node already started
    goHome().then(() => updateMessagesBadge());
  }

  // Build the home screen now, while the lock screen is showing, so unlocking is instant.
  ensureHome();
}

/**
 * Load persisted app state from localStorage.
 */
function loadState() {
  try {
    const savedDay = get('currentDay');
    if (savedDay) setCurrentDay(savedDay);
  } catch (_) {
    // ignore
  }
}

/**
 * Save current app state to localStorage.
 */
export function saveState() {
  set('currentDay', currentDay);
}

/**
 * Update status bar clock and lock-screen date/time.
 */
function updateClock() {
  const now = new Date();
  const hh = String(now.getHours() % 12 || 12);
  const mm = String(now.getMinutes()).padStart(2, '0');
  const timeStr = `${hh}:${mm}`;
  setStatusTime(timeStr);

  // Update lock-screen time when on lock screen
  const lockTime = $('lockTime');
  if (lockTime && getPhoneContext() === 'lock') {
    lockTime.textContent = timeStr;
  }

  // Populate lock-screen date (e.g., "Monday, October 27")
  const lockDate = $('lockDate');
  if (lockDate && getPhoneContext() === 'lock') {
    const options = { weekday: 'long', month: 'long', day: 'numeric' };
    lockDate.textContent = now.toLocaleDateString(undefined, options);
  }
}

/**
 * Wire lock screen interactions.
 */
function wireLockScreen() {
  const lock = $('lock');
  const phone = $('phone');
  if (!lock || !phone) return;

  // Swipe up to unlock (or show passcode) — attach to phone so bottom buttons don't intercept
  // Use onPointer directly with longer swipeMaxTime (600ms) to accommodate swipes starting on homebar
  // which take longer due to pointerleave on the small homebar element
  const cleanup = onPointer(phone, {
    onSwipe: (dir, _dist, e) => {
      if (dir === 'up' && getPhoneContext() === 'lock' && !e.target.closest('#lkc')) {
        showPasscode(false); // No sound for swipe-up on lock screen
      }
    },
    swipeMinDist: 40,
    swipeMaxTime: 600
  });
  cleanupFns.push(cleanup);

  // Flashlight button
  const flashBtn = $('flashBtn');
  if (flashBtn) {
    flashBtn.addEventListener('click', () => {
      playClick();
      toggleFlashlight();
    });
  }

  // Camera button
  const lockCam = $('lockCam');
  if (lockCam) {
    const camCleanup = onPointer(lockCam, {
      onTap: () => { playClick(); openCamera(); }
    });
    cleanupFns.push(camCleanup);
  }
}


/**
 * Wire the lock-screen swipe-up gesture on #lkc.
 *
 * Drag-follow: #lkc tracks the pointer 1:1 (translateY = dy, opacity =
 * 1 + dy/500) and the wallpaper blur/brightness track the drag per the
 * reference formulas.
 *
 * Commit on release only: upward drag strictly past 70px, or a short tap,
 * keeps #lock in place and fades the passcode in over the blurred wallpaper
 * (Approach B). Below threshold, #lkc snaps back (cancel).
 *
 * pointerdown inside a <button> starts no drag (dead band) so notification,
 * flashlight and camera buttons keep their normal tap behaviour.
 */
function wireLockDrag() {
  const lkc = $('lkc');
  const wall = $('wall');
  if (!lkc || !wall) return;

  let state = null; // { pointerId, startY, moved }

  const releaseCapture = () => {
    if (
      state &&
      typeof lkc.hasPointerCapture === 'function' &&
      lkc.hasPointerCapture(state.pointerId)
    ) {
      lkc.releasePointerCapture(state.pointerId);
    }
    state = null;
  };

  const wallFilterFor = (dy) => {
    const up = Math.max(0, -dy);
    const blur = Math.min(24, up / 8);
    const brightness = Math.max(0.62, 1 - Math.min(0.38, up / 700));
    return `blur(${blur}px) brightness(${brightness})`;
  };

  const applyDrag = (dy) => {
    if (dy > 0) {
      lkc.style.transform = 'translateY(0)';
      lkc.style.opacity = '1';
      wall.style.filter = '';
      return;
    }
    lkc.style.transform = `translateY(${dy}px)`;
    lkc.style.opacity = String(1 + dy / 500);
    wall.style.filter = wallFilterFor(dy);
  };

  const settleLkc = (transform, opacity, transition) => {
    lkc.style.transition = transition;
    lkc.offsetHeight;
    lkc.style.transform = transform;
    lkc.style.opacity = opacity;
  };

  const endDrag = (e) => {
    if (!state || e.pointerId !== state.pointerId) return;
    const endY = e.clientY;
    const d = state.startY - endY;
    const dy = endY - state.startY;
    const justTap = !state.moved && Math.abs(dy) > 6;
    const commit = d > 70 || justTap;

    releaseCapture();

    if (commit) {
      settleLkc(
        'translateY(-120px)',
        '0',
        'transform 380ms cubic-bezier(0.3, 0.7, 0.2, 1), opacity 380ms cubic-bezier(0.3, 0.7, 0.2, 1)'
      );
      setPhoneContext('pass');
      wall.style.filter = '';
      passcodeBuffer = '';
      passcodeFails = 0;
      setForegroundApp(null);
      const title = $('passTitle');
      if (title) title.textContent = 'Enter Passcode';
      const hint = $('passHint');
      if (hint) hint.textContent = '';
      updateDots();
    } else {
      settleLkc(
        'translateY(0)',
        '1',
        'transform 450ms cubic-bezier(0.2, 0.9, 0.25, 1), opacity 450ms cubic-bezier(0.2, 0.9, 0.25, 1)'
      );
      wall.style.filter = '';
    }
  };

  lkc.addEventListener(
    'pointerdown',
    (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (state) return;
      const buttonDown = e.target.closest('button') !== null;
      if (buttonDown) return;
      try {
        lkc.setPointerCapture(e.pointerId);
      } catch (err) {
        // capture not supported; continue without it
      }
      state = { pointerId: e.pointerId, startY: e.clientY, moved: false };
      lkc.style.transition = 'none';
    },
    { passive: false }
  );

  lkc.addEventListener(
    'pointermove',
    (e) => {
      if (!state || e.pointerId !== state.pointerId) return;
      const dy = e.clientY - state.startY;
      state.moved = state.moved || Math.abs(dy) > 10;
      applyDrag(dy);
    },
    { passive: false }
  );

  lkc.addEventListener('pointerup', endDrag);
  lkc.addEventListener('pointercancel', (e) => {
    if (!state || e.pointerId !== state.pointerId) return;
    releaseCapture();
    settleLkc(
      'translateY(0)',
      '1',
      'transform 450ms cubic-bezier(0.2, 0.9, 0.25, 1), opacity 450ms cubic-bezier(0.2, 0.9, 0.25, 1)'
    );
    wall.style.filter = '';
  });
}

/**
 * Wire passcode screen: generate keypad, handle digit entry, backspace, submit.
 */
function wirePasscode() {
  const pad = $('lockPad');
  if (!pad) return;

  // Keypad letters mapping (matching iOS layout)
  const keyLetters = {
    '1': '',
    '2': 'ABC',
    '3': 'DEF',
    '4': 'GHI',
    '5': 'JKL',
    '6': 'MNO',
    '7': 'PQRS',
    '8': 'TUV',
    '9': 'WXYZ',
    '0': ''
  };

  // Generate keypad buttons (1‑9, 0)
  const digits = ['1','2','3','4','5','6','7','8','9','0'];
  digits.forEach(d => {
    const btn = create('button', 'key' + (d === '0' ? ' zero' : ''));
    btn.setAttribute('data-k', d);
    btn.setAttribute('aria-label', d === '0' ? '0' : d);

    // Number
    const b = document.createElement('b');
    b.textContent = d;
    btn.appendChild(b);

    // Letters (if any)
    const letters = keyLetters[d];
    if (letters) {
      const small = document.createElement('small');
      small.textContent = letters;
      btn.appendChild(small);
    }

    btn.addEventListener('click', () => {
      playClick();
      handleDigit(d);
    });
    pad.appendChild(btn);
  });

  // Cancel/Delete using existing passCancel button
  const cancelBtn = $('passCancel');
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      if (passcodeBuffer.length === 0) {
        // Cancel: return to lock screen (no sound)
        showLockScreen();
      } else {
        // Delete: remove last digit (no sound)
        handleBackspace();
      }
    });
  }
}

/**
 * Add a digit to the passcode buffer and update UI.
 */
function handleDigit(digit) {
  if (passcodeBusy || passcodeBuffer.length >= 4) return; // limit to 4 digits
  playPinDigit();
  passcodeBuffer += digit;
  updateDots();
  if (passcodeBuffer.length === 4) {
    submitPasscode();
  }
}

/**
 * Remove last digit (backspace) and update UI.
 */
function handleBackspace() {
  if (passcodeBusy || passcodeBuffer.length === 0) return;
  passcodeBuffer = passcodeBuffer.slice(0, -1);
  updateDots();
}

/**
 * Update the dot indicators on the passcode screen.
 */
function updateDots() {
  const dots = $('dots');
  if (!dots) return;
  // Ensure four dot elements exist
  while (dots.children.length < 4) {
    const i = document.createElement('i');
    dots.appendChild(i);
  }
  Array.from(dots.children).forEach((dot, idx) => {
    if (idx < passcodeBuffer.length) dot.classList.add('on');
    else dot.classList.remove('on');
  });

  // Update cancel button: "Cancel" when empty, "Delete" when has input
  const cancel = $('passCancel');
  if (cancel) {
    cancel.textContent = passcodeBuffer.length > 0 ? 'Delete' : 'Cancel';
  }

  // Show hint after 2+ failures
  const hint = $('passHint');
  if (hint) {
    hint.textContent = passcodeFails >= 2 ? 'Hint: Enter the 4-digit code' : '';
  }
}

/**
 * Validate entered passcode and unlock if correct.
 * Reference passcode is the neutral constant "0525".
 */
async function submitPasscode() {
  const CORRECT_PASSCODE = '0525';
  if (passcodeBuffer === CORRECT_PASSCODE) {
    passcodeBusy = true; // all 4 dots stay filled during the pause
    passcodeFails = 0;
    await new Promise(resolve => setTimeout(resolve, UNLOCK_DELAY_MS));
    passcodeBuffer = '';
    passcodeBusy = false;
    playUnlock();
    await unlock();
    return;
  }

  // Incorrect code – increment fails, shake dots and reset after brief delay
  passcodeFails++;
  // Deliver hint message after N wrong attempts (data-driven from story.js).
  // The delay is data-driven (hint.delayMs, default 0); the shake/dot-reset
  // animations are not delayed.
  const hintThread = STORY.apps.sms.find(t => t.id === 'unknown-number');
  if (hintThread && hintThread.hint && passcodeFails === hintThread.hint.afterFails) {
    const delayMs = hintThread.hint.delayMs || 0;
    setTimeout(() => {
      deliverMessage('unknown-number', hintThread.hint.text, { once: 'passcode-hint' });
    }, delayMs);
  }
  const dots = $('dots');
  if (dots) {
    dots.classList.add('shake');
    // Remove shake class after animation ends
    setTimeout(() => dots.classList.remove('shake'), 450);
  }
  passcodeBuffer = '';
  // give UI a moment to show shake before dots clear
  setTimeout(() => updateDots(), 500);
}

/**
 * Wire home screen interactions.
 */
function wireHomeScreen() {
  const home = $('home');
  if (!home) return;

  // Delegated click for app icons/widgets
  home.addEventListener('click', (e) => {
    const el = e.target.closest('[data-app]');
    if (!el) return;
    // Camera has no launcher: tapping its icon from the home screen shows the
    // same "Camera is disabled" toast as the lock-screen camera shortcut.
    if (getPhoneContext() === 'home' && el.dataset.app === 'camera') {
      openCamera();
      return;
    }
    openApp(el.dataset.app);
  });

  // Live page drag: the pages follow the finger/mouse, then snap on release
  let pid = null, sx = 0, sy = 0, st = 0, dragging = false, scale = 1, lastDx = 0, suppressClick = false;
  const onDown = (e) => {
    if (pid !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
    pid = e.pointerId; sx = e.clientX; sy = e.clientY; st = Date.now(); dragging = false; lastDx = 0;
    const r = home.getBoundingClientRect();
    scale = home.clientWidth ? r.width / home.clientWidth : 1; // desktop phone is scaled
  };
  const onMove = (e) => {
    if (e.pointerId !== pid) return;
    const dx = (e.clientX - sx) / scale, dy = (e.clientY - sy) / scale;
    if (!dragging) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; // not a horizontal drag yet
      dragging = true;
    }
    let off = dx;
    if ((homePage === 0 && dx > 0) || (homePage === 1 && dx < 0)) off = dx * 0.3; // rubber band at the ends
    lastDx = dx;
    layoutHomePages(off, false);
  };
  const onUp = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!dragging) return;
    dragging = false;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    const W = home.clientWidth || 1;
    const v = lastDx / Math.max(1, Date.now() - st); // px per ms
    let next = homePage;
    if (lastDx < 0 && (-lastDx > W * 0.2 || v < -0.4)) next = homePage + 1;
    else if (lastDx > 0 && (lastDx > W * 0.2 || v > 0.4)) next = homePage - 1;
    next = Math.max(0, Math.min(1, next));
    if (next !== homePage) playClick();
    setHomePage(next); // also animates back if unchanged
  };
  home.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  home.addEventListener('click', (e) => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);
  window.addEventListener('resize', () => layoutHomePages(0, false));
  const hCleanup = () => {
    home.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
  };
}

function wireNotificationCenter() {
  const pullZone = $('pullZone');
  const nc = $('nc');
  const list = $('ncList');
  if (!pullZone || !nc || !list) return;
  nc.hidden = false; // it is hidden in the HTML; it slides in from above the screen instead

  // Lock-screen look: date + clock on top, then the same notification cards as the lock screen.
  const fillClock = () => {
    const now = new Date();
    const d = $('ncDate');
    const t = $('ncTime');
    if (d) d.textContent = now.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });
    if (t) t.textContent = `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')}`;
  };
  // Like iOS: a card shows only while its conversation has unread messages and you have not
  // dismissed it. Reading the conversation (unread -> 0) removes it; a newer message brings it back.
  const DISMISS_KEY = 'ncDismissed-v1';
  const dismissedMap = () => get(DISMISS_KEY, {}) || {};
  const notifKey = (n) => `${n.unread}|${n.body}`; // changes when a new message arrives
  const visibleNotifs = () => {
    const m = dismissedMap();
    return buildNotifications().filter(n => n.unread > 0 && m[n.id] !== notifKey(n));
  };
  const dismissNotif = (id) => {
    const n = buildNotifications().find(x => String(x.id) === String(id));
    if (!n) return;
    const m = dismissedMap();
    m[n.id] = notifKey(n);
    set(DISMISS_KEY, m);
  };
  const emptyHtml = '<div class="nc-empty">No Notifications</div>';
  const fillList = () => {
    const items = visibleNotifs();
    list.innerHTML = items.length ? items.map(renderLockNotificationCard).join('') : emptyHtml;
    list.style.touchAction = list.scrollHeight > list.clientHeight ? 'pan-y' : 'none';
  };
  const fill = () => { fillClock(); fillList(); };
  setInterval(() => { if (hasClass(nc, 'on')) fillClock(); }, 15000);

  const EASE = 'transform 0.38s cubic-bezier(0.2, 0.9, 0.25, 1)';
  const settle = (open) => {
    nc.style.transition = EASE;
    nc.style.transform = open ? 'translateY(0)' : 'translateY(-100%)';
    if (open) showNC(); else hideNC();
    setTimeout(() => { nc.style.transition = ''; nc.style.transform = ''; }, 400);
  };

  let d = null; // { id, from: 'pull'|'nc', y0, t0, scale, dy, dragging }
  let suppressClick = false;
  const begin = (e, from) => {
    if (d || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = nc.getBoundingClientRect();
    d = { id: e.pointerId, from, x0: e.clientX, y0: e.clientY, t0: Date.now(), scale: nc.offsetHeight ? r.height / nc.offsetHeight : 1, dy: 0, dragging: false };
  };
  const move = (e) => {
    if (!d || e.pointerId !== d.id) return;
    const H = nc.offsetHeight || 1;
    const dy = (e.clientY - d.y0) / d.scale;
    d.dy = dy;
    if (!d.dragging) {
      const dx = (e.clientX - d.x0) / d.scale;
      const ok = d.from === 'pull' ? dy > 8 : (dy < -8 && Math.abs(dy) > Math.abs(dx));
      if (!ok) return;
      d.dragging = true;
      if (d.from === 'pull') fill();
      nc.style.transition = 'none';
      try { (d.from === 'pull' ? pullZone : nc).setPointerCapture(d.id); } catch (_) { /* not supported */ }
    }
    const pos = d.from === 'pull' ? -H + Math.max(0, Math.min(H, dy)) : Math.max(-H, Math.min(0, dy));
    nc.style.transform = `translateY(${pos}px)`;
  };
  const end = (e) => {
    if (!d || e.pointerId !== d.id) return;
    const s = d;
    d = null;
    if (!s.dragging) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    const H = nc.offsetHeight || 1;
    const v = s.dy / Math.max(1, Date.now() - s.t0); // px per ms, + = down
    if (s.from === 'pull') settle(s.dy > H * 0.25 || (s.dy > 30 && v > 0.5));
    else settle(!(-s.dy > H * 0.2 || v < -0.5));
  };

  pullZone.addEventListener('pointerdown', (e) => { if (!hasClass(nc, 'on')) begin(e, 'pull'); });
  nc.addEventListener('pointerdown', (e) => {
    if (!hasClass(nc, 'on')) return;
    // a scrollable list keeps its own scrolling
    if (list.contains(e.target) && list.scrollHeight > list.clientHeight) return;
    begin(e, 'nc');
  });
  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);
  nc.addEventListener('click', (e) => { if (suppressClick) { e.stopPropagation(); e.preventDefault(); } }, true);

  // Tapping a notification opens its app / conversation and clears the card
  list.addEventListener('click', (e) => {
    const card = e.target.closest('.notif');
    if (!card) return;
    const n = buildNotifications().find(x => String(x.id) === card.dataset.notifId);
    if (!n || !n.open) return;
    dismissNotif(n.id);
    hideNC();
    openApp(n.open[0], n.open[1]);
  });

  // Swipe a card to the left to dismiss it (like iOS)
  let sw = null; // { id, card, x0, y0, t0, dx, scale, on }
  list.addEventListener('pointerdown', (e) => {
    const card = e.target.closest('.notif');
    if (!card || sw || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = nc.getBoundingClientRect();
    sw = { id: e.pointerId, card, x0: e.clientX, y0: e.clientY, t0: Date.now(), dx: 0, scale: nc.offsetHeight ? r.height / nc.offsetHeight : 1, on: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = (e.clientX - sw.x0) / sw.scale;
    const dy = (e.clientY - sw.y0) / sw.scale;
    if (!sw.on) {
      if (!(dx < -10 && Math.abs(dx) > Math.abs(dy) * 1.2)) return;
      sw.on = true;
      sw.card.style.transition = 'none';
      try { sw.card.setPointerCapture(sw.id); } catch (_) { /* not supported */ }
    }
    sw.dx = Math.min(0, dx);
    sw.card.style.transform = `translateX(${sw.dx}px)`;
  });
  const swEnd = (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const s = sw;
    sw = null;
    if (!s.on) return;
    suppressClick = true;
    setTimeout(() => { suppressClick = false; }, 0);
    const W = s.card.offsetWidth || 1;
    const v = s.dx / Math.max(1, Date.now() - s.t0);
    s.card.style.transition = 'transform 0.22s ease, opacity 0.22s ease';
    if (-s.dx > W * 0.35 || v < -0.5) {
      s.card.style.transform = 'translateX(-110%)';
      s.card.style.opacity = '0';
      dismissNotif(s.card.dataset.notifId);
      setTimeout(() => {
        s.card.remove();
        if (!list.querySelector('.notif')) list.innerHTML = emptyHtml;
      }, 230);
    } else {
      s.card.style.transform = '';
    }
  };
  window.addEventListener('pointerup', swEnd);
  window.addEventListener('pointercancel', swEnd);
}

/**
 * Wire home bar (bottom gesture area).
 */
function wireHomeBar() {
  const homebar = $('homebar');
  if (!homebar) return;

  const cleanup = onPointer(homebar, {
    onTap: () => {
      if (hasClass($('nc'), 'on')) { hideNC(); return; } // Notification Center open: the bar just closes it
      const ctx = getPhoneContext();
      const apps = $('apps');
      if (ctx === 'lock') {
        showPasscode(false); // No sound for gesture bar tap on lock screen
      } else if (ctx === 'app') {
        if (apps && hasClass(apps, 'closing')) return;
        closeApp();
      } else if (ctx !== 'pass') {
        goHome();
      }
      // pass context: do nothing (no bypass)
    },
    swipeMinDist: 15
  });
  cleanupFns.push(cleanup);
}

/**
 * Wire back-to-app button.
 */
function wireBackButton() {
  const backApp = $('backApp');
  if (!backApp) return;

  backApp.addEventListener('click', () => {
    playClick();
    goHome();
  });
}

/**
 * Return to lock screen from passcode.
 * Clears pending notification tap and re-renders notifications.
 */
export function showLockScreen() {
  const pass = $('pass');
  const lock = $('lock');
  if (!pass || !lock) return;
  // Slide lock screen down
  removeClass(lock, 'away');
  setPhoneContext('lock');

  // Restore lock content to resting state (was translated to -120px / opacity 0 on commit)
  const lkc = $('lkc');
  if (lkc) {
    lkc.style.transition = 'transform 450ms cubic-bezier(0.2, 0.9, 0.25, 1), opacity 450ms cubic-bezier(0.2, 0.9, 0.25, 1)';
    lkc.offsetHeight;
    lkc.style.transform = 'translateY(0)';
    lkc.style.opacity = '1';
  }

  passcodeBuffer = '';
  passcodeFails = 0;
  setForegroundApp(null);
  hideNotificationBanner();

  // Clear pending open action (notification tap was cancelled)
  clearPendingOpenAction();

  // Re-render lock notifications with showPasscode reference
  renderLockNotifications();
  wireLockNotifications(showPasscode, (open) => { pendingOpen = open; });

  // No sound for Cancel on passcode screen
}

// Builds the home screen once. One shared promise, so the boot-time build and goHome() never both run it.
function ensureHome() {
  if (!homeReady) {
    homeReady = populateHomeScreen().then(() => { homePopulated = true; });
  }
  return homeReady;
}

/**
 * Navigate to home screen.
 */
export async function goHome() {
  hideNC();
  hideNotificationBanner();
  hideNavTip();
  hideSwitcher();
  await ensureHome();
  setForegroundApp(null);
  setPhoneContext('home');
  playClick();
  maybeShowNavTip();
}

/** Show the bottom-bar gesture tip once, the first time the home screen is visible after unlocking. */
function maybeShowNavTip() {
  if (!navTipReady) return;
  navTipReady = false;
  const tip = $('navTip');
  if (!tip) return;
  tip.hidden = false;
  void tip.offsetWidth;
  showNavTip(NAV_TIP_TEXT);
  clearTimeout(navTipTimer);
  navTipTimer = setTimeout(hideNavTip, NAV_TIP_MS);
  $('phone').addEventListener('pointerdown', () => { clearTimeout(navTipTimer); hideNavTip(); }, { once: true });
}

/**
 * Show passcode screen.
 * @param {boolean} playSound - Whether to play click sound (default true)
 */
export function showPasscode(playSound = true) {
  const pass = $('pass');
  const lock = $('lock');
  if (!pass || !lock) return;
  // Slide lock screen up
  addClass(lock, 'away');
  setPhoneContext('pass');
  passcodeBuffer = '';
  passcodeFails = 0;
  setForegroundApp(null);
  // Set static texts
  const title = $('passTitle');
  if (title) title.textContent = 'Enter Passcode';
  const emerg = $('emerg');
  if (emerg) emerg.textContent = 'Emergency';
  const cancel = $('passCancel');
  if (cancel) cancel.textContent = 'Cancel';
  // Clear hint
  const hint = $('passHint');
  if (hint) hint.textContent = '';
  updateDots();
  if (playSound) playClick();
}

/**
 * Unlock to home (after passcode).
 * If pendingOpen is set (from notification tap), opens the target app/thread.
 */
export async function unlock() {
  const pass = $('pass');
  // Passcode screen visibility controlled by data-ctx via CSS
  await goHome();
  playConfirm();
  navTipReady = true;
  if (!pendingOpen) maybeShowNavTip(); // via a notification tap the tip waits until the user first returns home

  // Set reference date on first unlock — dynamic dates (notes seed, message
  // timestamps) are computed relative to this captured date/time until a story
  // restart clears it
  const refDate = get('referenceDate');
  if (!refDate) {
    set('referenceDate', Date.now());
  }
  markStoryUnlocked(); // a refresh from now on keeps the story progress and skips the lock screen

  // Handle notification tap target
  if (pendingOpen) {
    const [appName, threadId] = pendingOpen;
    clearPendingOpenAction();
    clearLockNotificationForThread(threadId);

    // Open the Messages app with deep link to thread
    // Note: flowStarted guard below will still run for normal unlock,
    // but notification taps need the flow to start too since goHome() doesn't
    // set flowStarted = true when called as part of notification unlock
    setTimeout(() => {
      openApp(appName, threadId);
    }, 1000);

    // Start the flow for notification unlock if the thread has a flow
    // (threading shows typing indicator, delivers replies)
    if (!flowStarted && appName === 'messages') {
      flowStarted = true;
      startFlow(threadId, 'start', FLOW_START_DELAY_MS);
    }

    // Always start the Day-1 Unknown Number flow exactly once per page load,
    // even when a different thread was tapped. startFlow's own once-per-node
    // guard (startedNodes) prevents a duplicate start when the tapped thread
    // IS unknown-number, so there are no duplicate replies.
    startFlow('unknown-number', 'start', FLOW_START_DELAY_MS);

    return;
  }

  // Start Day 1 flow once per page load
  if (!flowStarted) {
    flowStarted = true;
    startFlow('unknown-number', 'start', FLOW_START_DELAY_MS);
  }
}

/**
 * Clear a lock notification card when its thread is opened.
 * @param {string} threadId - The thread ID to clear
 */
function clearLockNotificationForThread(threadId) {
  const lockNotifs = $('#lockNotifs');
  if (!lockNotifs) return;

  // Clear notification with exact id match (pre-existing)
  const card = lockNotifs.querySelector(`[data-notif-id="${threadId}"]`);
  if (card) {
    card.remove();
    return;
  }

  // Also check for -hint suffix (dynamically created notifications)
  const hintCard = lockNotifs.querySelector(`[data-notif-id="${threadId}-hint"]`);
  if (hintCard) {
    hintCard.remove();
  }
}

/**
 * Set pending notification open action.
 * Called when tapping a notification card before showing passcode.
 * @param {Array} open - [appName, threadId]
 */
export function setPendingOpenAction(open) {
  pendingOpen = open;
}

/**
 * Clear pending open action (called on Cancel).
 */
export function clearPendingOpenAction() {
  pendingOpen = null;
}

/**
 * Get the id of the app currently in the foreground, or null when on home/
 * lock/pass/hello.
 * @returns {string|null}
 */
export function getForegroundApp() {
  return foregroundApp;
}

/**
 * Set the foreground app id.
 * @param {string|null} id
 */
export function setForegroundApp(id) {
  foregroundApp = id;
}

/**
 * Populate home screen widgets, grid, dock, and spotlight.
 * Runs once on first transition to home.
 */
// Home screen paging (0 = first page, 1 = second page)
let homePage = 0;
function setHomePage(n) {
  homePage = Math.max(0, Math.min(1, n));
  const home = $('home');
  if (home) home.dataset.page = String(homePage);
  layoutHomePages(0, true);
  const pd = $('pageDots');
  if (pd) {
    if (!pd.children.length) pd.innerHTML = '<i></i><i></i>';
    Array.from(pd.children).forEach((d, i) => d.classList.toggle('on', i === homePage));
  }
}

// Position the two pages; dragPx is the live finger offset (layout px), animate = ease into place
function layoutHomePages(dragPx = 0, animate = false) {
  const home = $('home');
  if (!home) return;
  const W = home.clientWidth;
  const t = animate ? 'transform 0.38s cubic-bezier(0.2, 0.9, 0.25, 1)' : 'none';
  [['widgets', 0], ['grid', 0], ['grid2', 1]].forEach(([id, page]) => {
    const el = $(id);
    if (!el) return;
    el.style.transition = t;
    el.style.transform = `translateX(${(page - homePage) * W + dragPx}px)`;
  });
}

async function populateHomeScreen() {
  // Icon map: app ID -> icon asset path
  const iconMap = {
    photos: 'assets/icons/photos.svg',
    momento: 'assets/icons/instagram.svg',
    camera: 'assets/icons/camera.svg',
    maps: 'assets/icons/maps.svg',
    clock: 'assets/icons/clock.svg',
    notes: 'assets/icons/notes.svg',
    web: 'assets/icons/safari.svg',
    weather: 'assets/icons/weather.svg',
    settings: 'assets/icons/settings.svg',
    mail: 'assets/icons/mail.svg',
    tiktok: 'assets/icons/tiktok.svg',
    phone: 'assets/icons/phone.svg',
    messages: 'assets/icons/ios-message.svg',
    konek: 'assets/icons/konek-icon.svg',
    homekit: 'assets/icons/home.svg',
    files: 'assets/icons/files.svg',
    twitter: 'assets/icons/twitter.svg',
    music: 'assets/icons/apple-music.svg'
  };

  // Fetch and cache all icon SVGs
  const iconCache = {};
  await Promise.all(Object.entries(iconMap).map(async ([appId, path]) => {
    try {
      const res = await fetch(path);
      if (res.ok) {
        let svgText = await res.text();
        // Ensure preserveAspectRatio is set for consistent scaling
        if (!svgText.includes('preserveAspectRatio')) {
          svgText = svgText.replace(/<svg([^>]*?)>/, '<svg$1 preserveAspectRatio="xMidYMid meet">');
        }
        // Namespace all IDs with appId prefix to prevent cross-icon collisions in shared DOM
        const prefix = `${appId}-`;
        const idMap = new Map();
        // First pass: collect all id="..." values and assign prefixed names
        svgText = svgText.replace(/\sid="([^"]+)"/g, (match, id) => {
          const newId = `${prefix}${id}`;
          idMap.set(id, newId);
          return ` id="${newId}"`;
        });
        // Second pass: rewrite all fragment references to use prefixed IDs
        // url(#id) in fill, stroke, mask, filter, etc.
        svgText = svgText.replace(/url\(#([^)]+)\)/g, (match, id) => {
          const newId = idMap.get(id);
          return newId ? `url(#${newId})` : match;
        });
        // xlink:href="#id" and href="#id"
        svgText = svgText.replace(/(xlink:href|href)="#([^"]+)"/g, (match, attr, id) => {
          const newId = idMap.get(id);
          return newId ? `${attr}="#${newId}"` : match;
        });
        // Finally, remove the root SVG's id attribute (now prefixed) to avoid any collision
        svgText = svgText.replace(/(\s*<svg[^>]*\s)id="[^"]*"/, '$1');
        // Remove explicit width/height on root SVG so CSS .ico svg { width: 100%; height: 100% } controls sizing
        svgText = svgText.replace(/(\s*<svg[^>]*\s)width="[^"]*"/, '$1');
        svgText = svgText.replace(/(\s*<svg[^>]*\s)height="[^"]*"/, '$1');
        iconCache[appId] = svgText;
      } else {
        console.warn(`Failed to load icon: ${path}`);
      }
    } catch (e) {
      console.warn(`Error loading icon ${path}:`, e);
    }
  }));

  // Helper to get icon HTML for an app
  const getIconHtml = (appId) => {
    if (appId === 'calendar') return `<span class="ico">${calendarIconSvg()}</span>`; // live date, not a static file
    const svg = iconCache[appId];
    if (svg) {
      // Ensure SVG has proper sizing - the CSS handles .ico svg { width: 36px; height: 36px; }
      return `<span class="ico">${svg}</span>`;
    }
    // Fallback to generic placeholder
    return `<span class="ico"><svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="4" fill="none" stroke="currentColor" stroke-width="1.5"></rect></svg></span>`;
  };

  // Widgets
  const widgets = $('widgets');
  if (widgets) {
    widgets.innerHTML = `
      <div><button class="widget w-weather" data-app="weather"></button><span class="w-label">Weather</span></div>
      <div><button class="widget w-cal" data-app="calendar"><span class="wd">Day</span><span class="dn">--</span><span class="wev" style="border-color:#ff9500"><b>Event</b><span>Today</span></span></button><span class="w-label">Calendar</span></div>
    `;
    updateWeatherWidget(); // fill the Weather widget from the current time
    updateCalendarWidget(); // fill the Calendar widget from today's date
  }

  // Grid apps in reference order
  const grid = $('grid');
  const gridOrder = [
    { id: 'calendar', label: 'Calendar' },
    { id: 'photos', label: 'Photos' },
    { id: 'momento', label: 'Instagram' },
    { id: 'camera', label: 'Camera' },
    { id: 'maps', label: 'Maps' },
    { id: 'clock', label: 'Clock' },
    { id: 'notes', label: 'Notes' },
    { id: 'web', label: 'Browser' }
  ];
  // Home screen page 2 (Mail, TikTok, Files and X are icon-only for now: no launcher yet)
  const page2Order = [
    { id: 'weather', label: 'Weather' },
    { id: 'settings', label: 'Settings' },
    { id: 'mail', label: 'Mail' },
    { id: 'tiktok', label: 'TikTok' },
    { id: 'homekit', label: 'Home' },
    { id: 'files', label: 'Files' },
    { id: 'twitter', label: 'X' }
  ];
  if (grid) {
    grid.innerHTML = gridOrder.map(app => `
      <button class="app-ico" data-app="${app.id}">
        ${getIconHtml(app.id)}
        <span class="ico-label">${app.label}</span>
      </button>
    `).join('');
  }

  const grid2 = $('grid2');
  if (grid2) {
    grid2.innerHTML = page2Order.map(app => `
      <button class="app-ico" data-app="${app.id}">
        ${getIconHtml(app.id)}
        <span class="ico-label">${app.label}</span>
      </button>
    `).join('');
  }
  setHomePage(homePage);
  // Dock
  const dock = $('dock');
  const dockOrder = [
    { id: 'phone', label: 'Phone' },
    { id: 'messages', label: 'Messages' },
    { id: 'konek', label: 'Konek' },
    { id: 'music', label: 'Music' }
  ];
  if (dock) {
    dock.innerHTML = dockOrder.map(app => `
      <button class="app-ico" data-app="${app.id}">
        ${getIconHtml(app.id)}
        ${app.id === 'messages' ? '<span class="badge" id="messages-badge" hidden>0</span>' : ''}
        ${app.id === 'phone' ? '<span class="badge" id="phone-badge" hidden>0</span>' : ''}
        <span class="ico-label">${app.label}</span>
      </button>
    `).join('');
  }

  // Render the initial dock badges (re-run safe if the dock is rebuilt).
  updateMessagesBadge();
  updatePhoneBadge();

  // Spotlight
  const spot = $('spot');
  if (spot) {
    spot.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>Search`;
  }
}

/**
 * Open an app by name. When called from inside another app (context 'app'),
 * closes the current app first, then opens the target from home.
 */
export function openApp(appName, arg) {
  const apps = $('apps');
  if (!apps) return;
  if (hasClass(apps, 'closing')) return;
  const ctx = getPhoneContext();
  if (ctx === 'app') {
    // Leaving the current app: close it, then open the target from home.
    closeApp().then(() => openTarget(appName, arg));
    return;
  }
  if (ctx !== 'home') return;
  openTarget(appName, arg);
}

function openTarget(appName, arg) {
  const apps = $('apps');
  if (!apps) return;
  if (getPhoneContext() !== 'home') return;
  const launchers = { settings: settingsApp, messages: messagesApp, clock: clockApp, notes: notesApp, phone: phoneApp, weather: weatherApp, photos: photosApp, calendar: calendarApp, konek: konekApp, homekit: homeApp, web: safariApp, files: filesApp, momento: instagramApp, maps: mapsApp };
  const launcher = launchers[appName];
  if (!launcher) return;
  setForegroundApp(appName);
  noteAppOpened(appName);
  launcher(arg);
  apps.hidden = false;
  removeClass(apps, 'closing');
  if (fromCardNext) {
    addClass(apps, 'from-card');
    fromCardNext = false;
  } else {
    removeClass(apps, 'from-card');
  }
  addClass(apps, 'open');
  hideNC();
  hideNotificationBanner();
  playClick();
}

/**
 * Close current app, return to home.
 */
export async function closeApp() {
  const apps = $('apps');
  if (!apps) return;
  if (hasClass(apps, 'closing')) return;

  // Save a snapshot of the current screen for the app-switcher card before it closes.
  captureApp();

  addClass(apps, 'closing');
  await goHome();
  await new Promise((resolve) => setTimeout(resolve, 320));
  removeClass(apps, 'open');
  removeClass(apps, 'closing');
  clear(apps);
  apps.hidden = true;
  setForegroundApp(null);
}

/**
 * Open an app from a switcher card. Marks the next open as a card expansion
 * (read by openTarget) and passes the card's scale so the home screen can
 * grow out of that preview.
 */
export function launchFromCard(name, cardScale) {
  fromCardNext = true;
  const apps = $('apps');
  if (apps) apps.style.setProperty('--s0', String(cardScale));
  openApp(name);
}

/**
 * Toggle flashlight (lock screen).
 */
function toggleFlashlight() {
  const glow = $('glow');
  const flashBtn = $('flashBtn');
  if (!glow) return;
  const on = !hasClass(glow, 'on');
  toggleClass(glow, 'on', on);
  if (flashBtn) toggleClass(flashBtn, 'on', on);
}

/**
 * Open camera from lock screen.
 */
function openCamera() {
  playClick();
  showToast('Camera is disabled', 3000);
}


/**
 * Advance to next story day (1‑3).
 */
export function nextDay() {
  const day = currentDay >= 3 ? 1 : currentDay + 1;
  setCurrentDay(day);
  saveState();
  playNotify();
  return day;
}

/**
 * Check if audio is available.
 */
export function isAudioAvailable() {
  return audioAvailable();
}

/**
 * Clean up all event listeners.
 */
export function destroy() {
  cleanupFns.forEach(fn => {
    try { fn(); } catch (_) {}
  });
  cleanupFns = [];
  initialized = false;
}

export { currentDay } from '../data/story.js';

// Expose functions for testing
if (typeof window !== 'undefined') {
  window.showPasscode = showPasscode;
  window.closeApp = closeApp;
  window.goHome = goHome;
  window.unlock = unlock;
}