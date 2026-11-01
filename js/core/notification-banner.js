// js/core/notification-banner.js
// Konek notification banner — iOS-style top-of-screen banner for new messages
// from ANY app, plus the source-app registry. Generic: not tied to Messages.

import { $, addClass, removeClass, getPhoneContext } from './render.js';
import { getForegroundApp, setPendingOpenAction, clearPendingOpenAction } from './app.js';
import { buildAvatarHTML, buildAppIcon, clearLockNotification, esc, formatAgo } from './lock-notifications.js';

const banner = $('banner');
const DURATION_MS = 4000;
const HIDE_TRANSITION_MS = 500;

let hideTimer = 0;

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
}

function isBannerContext(ctx) {
  return ctx === 'home' || ctx === 'app' || ctx === 'pass';
}

/**
 * Show a notification banner for a source app.
 * @param {Object} notif - { app, id, title, body, avatar, avatarIcon, open, time }
 *   app:      source app id (e.g. 'messages')
 *   id:       notification id, used to clear the matching lock card on tap
 *   title:    contact name (title row)
 *   body:     latest message preview (one/two lines, ellipsis via CSS)
 *   avatar:   contact profile picture URL (optional)
 *   avatarIcon: true to use the generic person icon (optional)
 *   open:     argument passed to the registered app's open() on tap (optional)
 *   time:     message timestamp for the relative "now" label (optional)
 * Shows only when the phone context is 'home'/'app'/'pass' and the foreground
 * app is not the source app. Never on 'lock' or 'hello'. Returns true if shown.
 */
export function showNotificationBanner(notif) {
  if (!banner || !notif) return false;
  const ctx = getPhoneContext();
  if (!isBannerContext(ctx)) return false;
  if (getForegroundApp() === notif.app) return false; // inside the source app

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
  void banner.offsetHeight; // reflow to capture the off-state
  addClass(banner, 'on');

  banner.onclick = () => onBannerTap(notif);
  hideTimer = setTimeout(() => hideNotificationBanner(), DURATION_MS);
  return true;
}

/** Hide the banner and clear any pending auto-hide timer. */
export function hideNotificationBanner() {
  clearHideTimer();
  if (!banner) return;
  removeClass(banner, 'on');
  banner.onclick = null;
  // Let the slide-up transition finish before removing from layout.
  hideTimer = setTimeout(() => {
    banner.hidden = true;
    hideTimer = 0;
  }, HIDE_TRANSITION_MS);
}

function onBannerTap(notif) {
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

// Testing hook next to the existing __kn exports.
if (typeof window !== 'undefined') {
  window.__kn = window.__kn || {};
  window.__kn.notify = showNotificationBanner;
  window.__kn.hideBanner = hideNotificationBanner;
}
