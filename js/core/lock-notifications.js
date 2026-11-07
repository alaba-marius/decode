// js/core/lock-notifications.js
// Lock screen notification system for Messages app
// Builds notification cards, manages lifecycle, handles events via delegation.
import { $, qa } from './render.js';
import { playNotif } from './audio.js';
import { get } from '../core/storage.js';
import { STORY, getCurrentDayData } from '../data/story.js';

/**
 * Get the iOS Messages icon SVG — reuses the same ios-message.svg asset
 * used by the Messages app in the phone interface.
 */
const iMessageIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><defs><linearGradient id="a" x1="60" x2="60" y2="120" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#5cf777"></stop><stop offset="1" stop-color="#0dbc29"></stop></linearGradient></defs><rect width="120" height="120" fill="url(#a)" rx="26"></rect><path fill="#fefefe" d="M60.51,21.51c-24.3,0-44,16.12-44,36,0,12.64,8,23.75,20,30.17a2,2,0,0,1,1,2.46,18,18,0,0,1-5.55,7.3,1,1,0,0,0,.81,1.76,35.84,35.84,0,0,0,14.54-6,3.92,3.92,0,0,1,3.07-.71,53.51,53.51,0,0,0,10.15,1c24.3,0,44-16.12,44-36S84.81,21.51,60.51,21.51Z"></path></svg>`;

/**
 * Escape HTML special characters.
 * @param {string} str
 * @returns {string}
 */
export function esc(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// iOS-style generic person silhouette for contacts without a profile picture
// (gradient-circle avatar with an icon instead of a letter).
const personIcon = `<svg viewBox="0 0 135 135" width="100%" height="100%" fill="#fff" aria-hidden="true"><ellipse cx="67" cy="51" rx="24.5" ry="25.5"/><path d="M25 105C25 95 42 89 67 89C92 89 109 95 109 105C109 116 92 125 67 125C42 125 25 116 25 105Z"/></svg>`;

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
 * Format relative time for lock notifications (e.g., "5 min ago", "2d ago").
 * Mirrors the formatAgo helper in messages.js so notifications stay
 * independent of the Messages module (avoids a circular import).
 * @param {Date} t - The timestamp to format
 * @returns {string} Relative time string
 */
export function formatAgo(t) {
  const now = new Date(get('referenceDate', Date.now()));
  const diffMs = now - t;

  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'now';
  if (minutes < 60) return minutes === 1 ? '1 min ago' : `${minutes} min ago`;
  if (hours < 24) return hours === 1 ? '1 hr ago' : `${hours} hrs ago`;
  if (days < 30) return days === 1 ? '1d ago' : `${days}d ago`;

  return t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Set of thread IDs that have received post-Day-1 messages.
 * Notifications for these threads use dynamic conversation data;
 * untouched threads fall back to static Day 1 lockNotifs,
 * preserving their original body and historical timestamp.
 */
const dynamicConversations = new Set();

/**
 * Mark a conversation as having received a new (post-Day-1) message,
 * so its lock notification uses dynamic data from then on.
 * @param {string} threadId
 */
export function setConversationDynamic(threadId) {
  dynamicConversations.add(threadId);
}

/**
 * Build notification entries from conversation data.
 * Untouched conversations fall back to static Day 1 lockNotifs.
 * Sorted by latest message timestamp, newest first.
 * @returns {Array}
 */
export function buildNotifications() {
  const conversations = STORY.apps?.sms || [];
  const dayData = getCurrentDayData();
  const staticNotifs = dayData.lockNotifs || [];

  return conversations.map(c => {
    const staticNotif = staticNotifs.find(n => n.id === c.id);
    const lastMsg = c.messages[c.messages.length - 1];
    const isDynamic = dynamicConversations.has(c.id);

    if (isDynamic && lastMsg) {
      return {
        id: c.id,
        app: 'messages',
        title: c.with,
        body: lastMsg.text,
        ago: formatAgo(lastMsg.t),
        time: lastMsg.t.getTime(),
        open: ['messages', c.id],
        unread: c.unread || 0,
        avatar: c.avatar,
        avatarIcon: c.avatarIcon,
      };
    }

    // Static Day 1 fallback — preserve original content and timestamp
    return {
      id: c.id,
      app: 'messages',
      title: staticNotif?.title || c.with,
      body: staticNotif?.body || '',
      ago: staticNotif?.ago || '',
      time: lastMsg ? lastMsg.t.getTime() : 0,
      open: staticNotif?.open || ['messages', c.id],
      unread: c.unread || 0,
      avatar: c.avatar,
      avatarIcon: c.avatarIcon,
    };
  }).sort((a, b) => b.time - a.time);
}

/**
 * Build the app icon overlay for a notification.
 * For Messages, shows green iMessage icon; other apps get a generic fallback.
 * Exported so the notification banner can reuse the same app-badge markup.
 * @param {string} app - Source app id
 * @returns {string} SVG HTML
 */
export function buildAppIcon(app) {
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
export function buildAvatarHTML(notif) {
  let avatarInner;
  let avatarStyle = '';
  let avatarClass = '';
  if (notif.avatar) {
    avatarInner = `<img src="${esc(notif.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">`;
  } else if (notif.avatarIcon) {
    avatarClass = ' av-default';
    avatarInner = personIcon;
  } else {
    const avatarIndex = getAvatarIndex(notif.id);
    const avatarGrad = NOTIF_AVATAR_GRADS[avatarIndex];
    const initials = getInitials(notif.title);
    avatarInner = `<span class="n-avatar-initials">${initials}</span>`;
    avatarStyle = ` style="background:${avatarGrad}"`;
  }
  const appIcon = buildAppIcon(notif.app);
  return `<span class="n-avatar${avatarClass}"${avatarStyle}>${avatarInner}<span class="n-app-badge">${appIcon}</span></span>`;
}

export function renderLockNotificationCard(notif) {
  const avatar = buildAvatarHTML(notif);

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
 * Render all lock notifications from conversation data.
 * Cards are appended in sorted order (newest on top).
 * Untouched conversations show static Day 1 content;
 * conversations with new messages show dynamic preview/timestamp/avatar.
 */
export function renderLockNotifications() {
  const lockNotifsEl = $('lockNotifs');
  if (!lockNotifsEl) return;

  // Clear existing notifications
  lockNotifsEl.innerHTML = '';

  const notifs = buildNotifications();

  // Render each notification card in sorted order (newest first)
  notifs.forEach(notif => {
    const cardHTML = renderLockNotificationCard(notif);
    lockNotifsEl.insertAdjacentHTML('beforeend', cardHTML);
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
    playNotif();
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