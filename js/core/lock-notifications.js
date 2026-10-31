// js/core/lock-notifications.js
// Lock screen notification system for Messages app
// Builds notification cards, manages lifecycle, handles events via delegation.
import { $, qa } from './render.js';
import { playDing } from './audio.js';
import { getCurrentDayData } from '../data/story.js';

/**
 * Get the iOS Messages icon SVG — reuses the same ios-message.svg asset
 * used by the Messages app in the phone interface.
 */
const iMessageIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="a" x1="60" x2="60" y2="120" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5cf777"></stop><stop offset="1" stop-color="#0dbc29"></stop></linearGradient></defs><rect width="120" height="120" fill="url(#a)" rx="26"></rect><path fill="#fefefe" d="M60.51,21.51c-24.3,0-44,16.12-44,36,0,12.64,8,23.75,20,30.17a2,2,0,0,1,1,2.46,18,18,0,0,1-5.55,7.3,1,1,0,0,0,.81,1.76,35.84,35.84,0,0,0,14.54-6,3.92,3.92,0,0,1,3.07-.71,53.51,53.51,0,0,0,10.15,1c24.3,0,44-16.12,44-36S84.81,21.51,60.51,21.51Z"></path></svg>`;

/**
 * Escape HTML special characters.
 */
function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Avatar gradients for notifications (indexed by conversation position).
 * Matches the AVATAR_GRADS pattern in messages.js.
 */
const NOTIF_AVATAR_GRADS = [
  'linear-gradient(180deg,#f0d1a8,#9c7044)',
  'linear-gradient(180deg,#aeaeb2,#636366)',
  'linear-gradient(180deg,#b3cde0,#6b9bc4)',
  'linear-gradient(180deg,#e2b8c9,#b96a88)',
  'linear-gradient(180deg,#c9d8b4,#8faa6b)',
];

/**
 * Get avatar initials from a name.
 * Takes first letter, or '?' if empty.
 */
function getInitials(name) {
  if (!name) return '?';
  return String(name)[0].toUpperCase();
}

/**
 * Get avatar gradient index from thread ID.
 * Uses a stable hash to determine consistent gradient per conversation.
 */
function getAvatarIndex(id) {
  if (!id) return 0;
  // Simple hash to get consistent index
  let hash = 0;
  for (let i = 0; i < id.length; i++) {
    hash = ((hash << 5) - hash) + id.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }
  return Math.abs(hash) % NOTIF_AVATAR_GRADS.length;
}

/**
 * Build the app icon overlay for a notification.
 * For Messages, shows green iMessage icon.
 */
function buildAppIcon(app) {
  if (app === 'messages') {
    return iMessageIcon;
  }
  // Fallback for other apps
  return `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
    <path d="M12 3.2C6.6 3.2 2.3 6.9 2.3 11.4c0 2.6 1.4 4.9 3.6 6.4-.2 1.4-.9 2.6-1.9 3.5 2 0,3.8-.7,5.1-1.8,1 .3,1.9.4,2.9.4,5.4 0,9.7-3.7,9.7-8.5S17.4 3.2 12 3.2z"/>
  </svg>`;
}

/**
 * Render a single lock notification card HTML.
 * @param {Object} notif - Notification data { id, app, title, body, ago, open, who }
 * @returns {string} HTML for the button.notif element
 */
export function renderLockNotificationCard(notif) {
  const appIcon = buildAppIcon(notif.app);

  // Generate avatar based on thread ID for consistent styling
  const avatarIndex = getAvatarIndex(notif.id);
  const avatarGrad = NOTIF_AVATAR_GRADS[avatarIndex];
  const initials = getInitials(notif.title);

  // Build avatar with iMessage icon overlay
  const avatar = `
    <span class="n-avatar" style="background:${avatarGrad}">
      <span class="n-avatar-initials">${initials}</span>
      <span class="n-app-badge">${appIcon}</span>
    </span>
  `;

  const title = esc(notif.title || 'Unknown');
  const body = esc(notif.body || '');
  const ago = esc(notif.ago || '');

  return `
    <button class="notif" data-notif-id="${notif.id}">
      ${avatar}
      <span class="n-main">
        <span class="n-top">${title}<span>${ago}</span></span>
        <span class="n-body">${body}</span>
      </span>
    </button>
  `;
}

/**
 * Render all lock notifications from story data.
 * Cards are PREPENDED (newest on top).
 */
export function renderLockNotifications() {
  const lockNotifsEl = $('lockNotifs');
  if (!lockNotifsEl) return;

  // Clear existing notifications
  lockNotifsEl.innerHTML = '';

  const dayData = getCurrentDayData();
  const lockNotifs = dayData.lockNotifs || [];

  // Render each notification card at the top (prepend)
  lockNotifs.forEach(notif => {
    const cardHTML = renderLockNotificationCard(notif);
    lockNotifsEl.insertAdjacentHTML('afterbegin', cardHTML);
  });
}

/**
 * Add a lock notification dynamically.
 * @param {Object} notif - Notification data
 * @param {Object} opts - { animate: boolean }
 */
export function addLockNotification(notif, opts = {}) {
  const lockNotifsEl = $('lockNotifs');
  if (!lockNotifsEl) return;

  const cardHTML = renderLockNotificationCard(notif);
  if (opts.animate) {
    lockNotifsEl.insertAdjacentHTML('afterbegin', cardHTML);
  } else {
    // Non-animated notifications - just add to top
    const btns = qa('.notif');
    if (btns.length > 0) {
      const firstBtn = btns[0];
      firstBtn.insertAdjacentHTML('beforebegin', cardHTML);
    } else {
      lockNotifsEl.innerHTML = cardHTML;
    }
  }

  // Play sound if phone is on lock screen
  const phone = document.getElementById('phone');
  if (phone && phone.dataset.ctx === 'lock') {
    playDing();
  }
}

/**
 * Clear a lock notification by ID.
 * @param {string} id - Notification ID
 */
export function clearLockNotification(id) {
  const lockNotifsEl = $('lockNotifs');
  if (!lockNotifsEl) return;

  const card = lockNotifsEl.querySelector(`[data-notif-id="${id}"]`);
  if (card) {
    card.remove();
  }
}

/**
 * Wire event delegation on #lockNotifs container.
 * @param {Function} showPasscodeFn - Function to call to show passcode screen
 * @param {Function} pendingOpenSetter - Function to set pending open action
 */
export function wireLockNotifications(showPasscodeFn, pendingOpenSetter) {
  const lockNotifsEl = $('lockNotifs');
  if (!lockNotifsEl) return;

  lockNotifsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.notif');
    if (!btn) return;

    const notifId = btn.dataset.notifId;
    const notifData = getCurrentDayData().lockNotifs?.find(n => n.id === notifId);

    if (notifData && notifData.open) {
      // Store the pending open action
      if (pendingOpenSetter) {
        pendingOpenSetter(notifData.open);
      }

      // Show passcode screen (same function used by swipe-up)
      showPasscodeFn(false);
    }
  });
}