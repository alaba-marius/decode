// js/core/notification-banner.js
// Konek notification banner — iOS-style top-of-screen banner for new messages
// from ANY app, plus the source-app registry. Generic: not tied to Messages.

import { $, addClass, removeClass, getPhoneContext } from './render.js';
import { getForegroundApp, setPendingOpenAction, clearPendingOpenAction } from './app.js';
import { buildAvatarHTML, buildAppIcon, clearLockNotification, esc, formatAgo } from './lock-notifications.js';

const banner = $('banner');
const DURATION_MS = 4000;
const HIDE_TRANSITION_MS = 500;

// Drag-dismiss thresholds (real iPhone behavior).
const DISMISS_DY = -30;      // slide up past 30 px to dismiss
const FLICK_DT = 250;        // fast-flick window (ms)
const FLICK_DY = -20;        // fast-flick upward distance (px)
const DOWN_RESISTANCE = 0.35; // downward drag resistance factor

// Auto-dismiss timer state.
let hideTimer = 0;
let timerStart = 0;
let timerRemaining = 0;

// Source-app registry: app id -> { id, name, icon, open(arg) }
// Messages registers itself; future apps (Instagram, Konek) add one entry each.
// Unknown app ids fall back to a generic icon/name without throwing.
const apps = new Map();

/**
 * Register a source app so its notifications can be tapped to open the app.
 * @param {Object} app
 *   id:    source app id (e.g. 'messages')
 *   name:  display name used for the unknown-app fallback
 *   icon:  SVG HTML for the app badge shown on the avatar
 *   open:  (arg) => opens the app/thread, e.g. (threadId) => openApp('messages', threadId)
 */
export function registerNotificationApp(app) {
  if (!app || !app.id) return;
  apps.set(app.id, app);
}

export function getRegisteredApp(appId) {
  return apps.get(appId) || null;
}

function fallbackAppIcon() {
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
    <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"/>
    <path d="M12 16V12l-3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

function resolveApp(appId) {
  const entry = apps.get(appId);
  if (entry) return entry;
  const name = appId ? String(appId).charAt(0).toUpperCase() + String(appId).slice(1) : 'Unknown';
  return { id: appId, name, icon: fallbackAppIcon(), open: null };
}

function clearHideTimer() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = 0;
  }
  if (timerStart) {
    timerRemaining = Math.max(0, DURATION_MS - (Date.now() - timerStart));
    timerStart = 0;
  }
}

function startHideTimer(ms) {
  clearHideTimer();
  timerStart = Date.now();
  timerRemaining = 0;
  hideTimer = setTimeout(() => {
    hideTimer = 0;
    timerStart = 0;
    timerRemaining = 0;
    hideNotificationBanner();
  }, ms);
}

function isBannerContext(ctx) {
  return ctx === 'home' || ctx === 'app' || ctx === 'pass';
}

// Drag state
let drag = {
  active: false,
  pointerId: null,
  startY: 0,
  startTime: 0,
  startBannerY: 0,
  moved: false,
};
let dragBannerY = 42; // current translateY (px); rest = 42 (the .on state)
let suppressTap = false;

function endDrag() {
  if (!drag.active) return;
  drag.active = false;
  if (banner && typeof banner.releasePointerCapture === 'function' && drag.pointerId != null) {
    try { banner.releasePointerCapture(drag.pointerId); } catch (_) {}
  }
  removeClass(banner, 'drag');
  banner.style.transform = '';
  drag.pointerId = null;
  // Consume any click still firing from this pointer so a drag never opens the
  // app, and a banner swapped in mid-drag isn't accidentally opened.
  suppressTap = true;
  setTimeout(() => { suppressTap = false; }, 300);
}

/**
 * Show a notification banner for a source app.
 * @param {Object} notif - { app, id, title, body, avatar, avatarIcon, open, time }
 * Shows only when the phone context is 'home'/'app'/'pass' and the foreground
 * app is not the source app. Never on 'lock' or 'hello'. Returns true if shown.
 */
export function showNotificationBanner(notif) {
  if (!banner || !notif) return false;
  const ctx = getPhoneContext();
  if (!isBannerContext(ctx)) return false;
  if (getForegroundApp() === notif.app) return false;

  // End any in-progress drag so a new banner replaces it cleanly.
  endDrag();

  const entry = resolveApp(notif.app);
  clearHideTimer();

  const timeLabel = notif.time ? formatAgo(notif.time) : 'now';
  const avatarHtml = buildAvatarHTML({
    id: notif.id,
    app: notif.app,
    title: notif.title,
    avatar: notif.avatar,
    avatarIcon: notif.avatarIcon,
  });

  banner.innerHTML = `
    ${avatarHtml}
    <div class="kn-banner-main">
      <div class="kn-banner-top">
        <span class="kn-banner-title">${esc(notif.title || 'Unknown')}</span>
        <span class="kn-banner-time">${esc(timeLabel)}</span>
      </div>
      <div class="kn-banner-body">${esc(notif.body || '')}</div>
    </div>
  `;

  // Remove the HTML `hidden` attribute so the element can render, force the
  // off-state, then animate in on the next frame so the transition plays.
  banner.hidden = false;
  removeClass(banner, 'on');
  banner.style.transform = ''; // clear any stale inline drag transform
  dragBannerY = 42; // resting translateY of the .on state
  void banner.offsetHeight; // reflow to capture the off-state
  addClass(banner, 'on');

  banner.onclick = () => onBannerTap(notif);
  startHideTimer(DURATION_MS);
  return true;
}

/** Hide the banner and clear any pending auto-hide timer. */
export function hideNotificationBanner() {
  clearHideTimer();
  if (!banner) return;
  endDrag();
  removeClass(banner, 'on');
  banner.onclick = null;
  banner.style.transform = '';
  // Let the slide-up transition finish before removing from layout.
  hideTimer = setTimeout(() => {
    banner.hidden = true;
    hideTimer = 0;
  }, HIDE_TRANSITION_MS);
}

function onBannerTap(notif) {
  if (suppressTap) { suppressTap = false; return; }
  clearHideTimer();
  const ctx = getPhoneContext();
  const entry = resolveApp(notif.app);

  if (ctx === 'pass') {
    // Never bypass the passcode: remember where to go after a correct unlock.
    setPendingOpenAction([notif.app, notif.open]);
    hideNotificationBanner();
    return;
  }

  hideNotificationBanner();
  clearLockNotification(notif.id);
  if (entry.open && notif.open !== undefined) {
    entry.open(notif.open);
  }
  // No launcher registered for this source app: tap simply dismisses.
}

// ---------- pointer drag (swipe to dismiss) ----------

function onBannerPointerDown(e) {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  if (!banner) return;
  clearHideTimer(); // pause the auto-dismiss timer while pressed
  drag.active = true;
  drag.moved = false;
  drag.pointerId = e.pointerId;
  drag.startY = e.clientY;
  drag.startTime = Date.now();
  drag.startBannerY = dragBannerY;
  if (typeof banner.setPointerCapture === 'function') {
    try { banner.setPointerCapture(e.pointerId); } catch (_) {}
  }
  addClass(banner, 'drag');
}

function onBannerPointerMove(e) {
  if (!drag.active) return;
  e.preventDefault(); // follow the finger, do not scroll the page
  const dy = e.clientY - drag.startY;
  if (Math.abs(dy) > 8) drag.moved = true;
  let newY = drag.startBannerY + dy;
  if (dy > 0) newY = drag.startBannerY + dy * DOWN_RESISTANCE; // resistance pulling down
  dragBannerY = newY;
  banner.style.transform = `translateY(${newY}px)`;
}

function onBannerPointerUp(e) {
  if (!drag.active) return;
  drag.active = false;
  if (banner && typeof banner.releasePointerCapture === 'function' && drag.pointerId != null) {
    try { banner.releasePointerCapture(drag.pointerId); } catch (_) {}
  }
  removeClass(banner, 'drag');
  const dy = e.clientY - drag.startY;
  const dt = Date.now() - drag.startTime;
  const dismissed = drag.moved && (dy < DISMISS_DY || (dt < FLICK_DT && dy < FLICK_DY));
  drag.pointerId = null;

  if (drag.moved) {
    suppressTap = true;
    setTimeout(() => { suppressTap = false; }, 300);
  }

  if (dismissed) {
    // Slide up out of view and hide — same end state as auto-dismiss.
    banner.style.transform = 'translateY(-140%)';
    removeClass(banner, 'on');
    banner.onclick = null;
    clearHideTimer();
    hideTimer = setTimeout(() => {
      banner.hidden = true;
      banner.style.transform = '';
      hideTimer = 0;
    }, HIDE_TRANSITION_MS);
    return;
  }

  // Spring back to the resting position and resume the auto-dismiss timer.
  banner.style.transform = '';
  dragBannerY = 42;
  startHideTimer(timerRemaining || DURATION_MS);
}

function onBannerPointerCancel() {
  if (!drag.active) return;
  drag.active = false;
  removeClass(banner, 'drag');
  banner.style.transform = '';
  dragBannerY = 42;
  drag.pointerId = null;
  startHideTimer(timerRemaining || DURATION_MS);
}

let dragWired = false;
function wireBannerDrag() {
  if (dragWired || !banner) return;
  dragWired = true;
  banner.addEventListener('pointerdown', onBannerPointerDown, { passive: false });
  banner.addEventListener('pointermove', onBannerPointerMove, { passive: false });
  banner.addEventListener('pointerup', onBannerPointerUp);
  banner.addEventListener('pointercancel', onBannerPointerCancel);
  banner.addEventListener('pointerleave', onBannerPointerCancel);
}
wireBannerDrag();

// Testing hook next to the existing __kn exports.
if (typeof window !== 'undefined') {
  window.__kn = window.__kn || {};
  window.__kn.notify = showNotificationBanner;
  window.__kn.hideBanner = hideNotificationBanner;
}
