// js/apps/messages.js
// Messages app — conversation list and thread view (Step 4a: list view + launcher)

import { $, q, qa, setHTML, show, hide, addClass, removeClass, setPhoneContext, getPhoneContext, showBanner, setMessagesBadge } from '../core/render.js';
import { get, set } from '../core/storage.js';
import { renderLockNotifications, setConversationDynamic, buildAppIcon, clearLockNotification } from '../core/lock-notifications.js';
import { STORY } from '../data/story.js';
import { openApp, getForegroundApp } from '../core/app.js';
import { registerNotificationApp, showNotificationBanner } from '../core/notification-banner.js';
import { playClick, playSend, playRecv, playNotif, isAvailable } from '../core/audio.js';
import { callFromMessages } from './phone.js';
import { showKeyboard, hideKeyboard, pressKey, pressReturn, KB_HEIGHT } from './keyboard.js';

// Get SMS conversations from STORY.apps.sms
const SMS_CONVERSATIONS = STORY.apps?.sms || [];

// Total unread across all conversations. Exported so app.js can render the
// initial dock badge (and re-render after the dock is rebuilt) without
// messages.js needing to import app.js (the two modules already import each
// other for openApp; this keeps the badge updater on the render.js side).
export function updateMessagesBadge() {
  const total = SMS_CONVERSATIONS.reduce((sum, c) => sum + (c.unread || 0), 0);
  setMessagesBadge(total);
  persist(); // unread counts change whenever the badge is refreshed: keep them saved
}

// Register Messages as a notification source app so banner taps open the
// Messages thread, clear the matching lock card, and mark the thread read.
registerNotificationApp({
  id: 'messages',
  name: 'Messages',
  icon: buildAppIcon('messages'),
  open: (threadId) => {
    clearLockNotification(threadId);
    const c = SMS_CONVERSATIONS.find(t => t.id === threadId);
    if (c) c.unread = 0;
    updateMessagesBadge();
    openApp('messages', threadId);
  },
});

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Neutral avatar gradients (indexed per conversation, initials A–E).
const AVATAR_GRADS = [
  'linear-gradient(180deg,#f0d1a8,#9c7044)',
  'linear-gradient(180deg,#aeaeb2,#636366)',
  'linear-gradient(180deg,#b3cde0,#6b9bc4)',
  'linear-gradient(180deg,#e2b8c9,#b96a88)',
  'linear-gradient(180deg,#c9d8b4,#8faa6b)',
];

/**
 * Format relative time for lock notifications (e.g., "5 min ago", "2d ago").
 * @param {Date} t - The timestamp to format
 * @returns {string} Relative time string
 */
function formatAgo(t) {
  const now = new Date();
  const diffMs = now - t;

  const minutes = Math.floor(diffMs / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);

  if (minutes < 1) return 'now';
  if (minutes < 60) return minutes === 1 ? '1 min ago' : `${minutes} min ago`;
  if (hours < 24) return hours === 1 ? '1 hr ago' : `${hours} hrs ago`;
  if (days < 30) return days === 1 ? '1d ago' : `${days}d ago`;

  // For older messages, use date
  return t.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

// Inline header icons (kept local to avoid reference story assets).
const phoneSvg = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
const videoSvg = '<svg viewBox="0 0 28 20"><rect x="1" y="3" width="18" height="14" rx="4" fill="currentColor"></rect><path d="M20.5 8.5 27 4.5v11l-6.5-4z" fill="currentColor"></svg>';

// iOS-style generic person silhouette for contacts without a profile picture
// (gradient-circle avatar with an icon instead of a letter).
const personSvg = '<svg viewBox="0 0 135 135" width="100%" height="100%" fill="#fff" aria-hidden="true"><ellipse cx="67" cy="51" rx="24.5" ry="25.5"/><path d="M25 105C25 95 42 89 67 89C92 89 109 95 109 105C109 116 92 125 67 125C42 125 25 116 25 105Z"/></svg>';

// View stack for push/pop animations (mirrors settings.js)
let viewStack = [];
let viewTransitionBusy = false;

// Sleep helper used by the smsChoose flow timing.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Play a sound only when Web Audio is available; never block the UI on it.
function play(fn) { if (isAvailable()) fn(); }

// Type text into the composer field at the reference speed (42 ms/char)
// with the .typing state. `shouldStop` is checked before each character so
// a paused turn can abort mid-word. Resolves when typing ends or is aborted.
async function typeInto(fieldEl, text, shouldStop, onChar) {
  if (!fieldEl) return;
  fieldEl.textContent = '';
  fieldEl.classList.add('typing');
  for (const ch of text) {
    if (shouldStop && shouldStop()) return;
    if (onChar) onChar(ch); // lets the fake keyboard show the key press
    fieldEl.textContent += ch;
    await sleep(42);
  }
}

// Delivery keys that must fire only once (deliverMessage { once }).
const onceDelivered = new Set();

// Flow nodes already started per thread (startFlow is a no-op for a node
// already started on a given thread — prevents duplicates when the real
// passcode triggers startFlow and a test also calls it manually).
const startedNodes = new Set();

/* ---------- Story progress persistence (survives a browser refresh) ----------
   Saved to localStorage (drb:storyProgress-v1) so a refresh keeps the story where
   the player left it. Restart Story clears every drb:* key, which also resets this. */
const PROGRESS_KEY = 'storyProgress-v1';
const touchedConvs = new Set();
let progressReady = false; // saving starts only after restoreProgress() has run once at boot

/** Snapshot of one conversation as if any unfinished step were already settled. */
function snapshotConv(c) {
  let messages = c.messages;
  // A chip turn that is still typing: leave out its Me bubbles (the choices come back).
  if (c.turn && c.turn.sent && c.turn.sent.length) {
    messages = messages.filter((m) => !c.turn.sent.includes(m));
  }
  let node = c.node;
  let delivered = c.flowRepliesDelivered || 0;
  if (c.pendingAdvance) { node = c.pendingAdvance.next; delivered = 0; } // turn done, next node pending
  else if (c.replyWaiting && delivered > 0) delivered -= 1;               // reply still "typing"
  return {
    messages: messages.map((m) => ({ from: m.from, text: m.text, t: new Date(m.t).getTime() })),
    node,
    delivered,
    unread: c.unread || 0,
  };
}

/** Save story progress. Pass the conversation that just changed (if any). */
function persist(c) {
  if (!progressReady) return;
  if (c) touchedConvs.add(c.id);
  const prev = get(PROGRESS_KEY, {}) || {};
  const convs = {};
  SMS_CONVERSATIONS.forEach((cv) => {
    if (touchedConvs.has(cv.id)) convs[cv.id] = snapshotConv(cv);
    else if (prev.convs && prev.convs[cv.id]) convs[cv.id] = prev.convs[cv.id];
  });
  set(PROGRESS_KEY, {
    unlocked: !!prev.unlocked,
    started: [...startedNodes],
    once: [...onceDelivered],
    unread: Object.fromEntries(SMS_CONVERSATIONS.map((cv) => [cv.id, cv.unread || 0])),
    convs,
  });
}

/** Called once when the player unlocks the phone for the first time. */
export function markStoryUnlocked() {
  const prev = get(PROGRESS_KEY, {}) || {};
  set(PROGRESS_KEY, { ...prev, unlocked: true, started: prev.started || [], once: prev.once || [], convs: prev.convs || {} });
}

/**
 * Restore saved story progress. Returns true if the player had already unlocked
 * (so the caller can skip the lock screen). Replies that were still "typing" when
 * the page was refreshed are delivered right away, without the typing animation.
 */
export function restoreProgress() {
  progressReady = true;
  const saved = get(PROGRESS_KEY, null);
  if (!saved || !saved.unlocked) return false;
  (saved.started || []).forEach((k) => startedNodes.add(k));
  (saved.once || []).forEach((k) => onceDelivered.add(k));
  SMS_CONVERSATIONS.forEach((c) => {
    if (saved.unread && saved.unread[c.id] != null) c.unread = saved.unread[c.id];
    const sc = saved.convs && saved.convs[c.id];
    if (!sc) return;
    touchedConvs.add(c.id);
    c.messages = sc.messages.map((m) => ({ from: m.from, text: m.text, t: new Date(m.t) }));
    c.node = sc.node;
    c.flowRepliesDelivered = sc.delivered || 0;
    c.unread = saved.unread && saved.unread[c.id] != null ? saved.unread[c.id] : (sc.unread || 0);
    c.busy = false;
    c.turn = null;
    c.replyWaiting = false;
    // Finish any replies of the current node that had not landed yet.
    const node = c.flow && c.node ? c.flow[c.node] : null;
    const replies = node ? node.replies || [] : [];
    while (node && c.flowRepliesDelivered < replies.length) {
      c.messages.push({ from: c.with, text: replies[c.flowRepliesDelivered], t: new Date() });
      c.unread += 1;
      c.flowRepliesDelivered += 1;
    }
    setConversationDynamic(c.id);
  });
  persist();
  return true;
}

function threadEl(id) {
  return document.querySelector(`#apps .view.thread[data-conv="${id}"]`);
}

/**
 * True only when the thread view for conversation c exists in the DOM, is
 * attached, and is currently shown (Messages is the foreground app and the
 * thread is the top view). Re-resolved live every call — element references
 * are never cached across sequences.
 * @param {Object} c - Conversation object
 * @returns {boolean}
 */
function isThreadActive(c) {
  const el = threadEl(c.id);
  if (!el || !el.isConnected) return false;
  if (getForegroundApp() !== 'messages') return false;
  if (viewStack.length === 0 || viewStack[viewStack.length - 1] !== el) return false;
  return true;
}

/**
 * Resolve the live thread DOM for conversation c, only when the thread is
 * the active foreground view. Returns null when the thread is not shown, so
 * async chains never draw into detached elements.
 * @param {Object} c - Conversation object
 * @returns {{el: HTMLElement, scrollEl: HTMLElement, fieldEl: HTMLElement}|null}
 */
function liveThread(c) {
  if (!isThreadActive(c)) return null;
  const el = threadEl(c.id);
  if (!el) return null;
  const scrollEl = el.querySelector('.scroll');
  const fieldEl = scrollEl ? el.querySelector('.ftxt') : null;
  return { el, scrollEl, fieldEl };
}

function renderBubbles(scrollEl, c) {
  scrollEl.innerHTML = bubblesHTML(c);
  scrollEl.scrollTop = scrollEl.scrollHeight;
}
// Choice block for flow nodes: rendered inside the chat scroll (after the last
// bubble) as a green sent-style bubble with white pill buttons. Survives
// re-renders while visible; removed while the thread is busy.
// Shown only after all of the current node's replies have been delivered.
function renderChoiceBlock(c, onPick) {
  const { scrollEl } = liveThread(c) || {};
  if (!scrollEl) return;

  const existing = scrollEl.querySelector('.sms-choice');
  if (existing) {
    const row = existing.closest('.b-row');
    if (row) row.remove();
    else existing.remove();
  }

  if (c.busy) return; // Don't touch the choice block while a turn or replies are busy

  const node = c.flow ? c.flow[c.node] : null;
  const replies = node ? node.replies : [];
  const opts = node ? node.options : null;
  const ready = (c.flowRepliesDelivered || 0) >= replies.length;
  if (!opts || !opts.length || !ready) return;

  const rows = document.createElement('div');
  rows.className = 'b-row me';
  rows.innerHTML = `
    <div class="b me sms tail sms-choice">
      ${opts.map((opt, i) => `<button class="sms-choice-btn" data-o="${i}" type="button">${esc(opt.label)}</button>`).join('')}
    </div>
  `;
  scrollEl.appendChild(rows);
  scrollEl.scrollTop = scrollEl.scrollHeight;

  rows.querySelectorAll('.sms-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (c.busy) return;
      const opt = opts[Number(btn.dataset.o)];
      onPick?.(opt);
    });
  });
}


// Deliver the current flow node's replies, then show its choice block. Each
// reply waits its own timer (900 + min(3500, len * 60) ms) and is evaluated
// by isThreadActive(c) at the delivery moment:
//   - Thread active: typing bubble while waiting, then push + syncThreadView +
//     playRecv (no sound for last reply of a node with options).
//   - Thread not active: messageLandedWhileClosed (unread, badge, notif.mp3,
//     banner), no typing bubble.
// Each reply is evaluated independently, so a user returning mid-way gets the
// open-thread path for remaining replies while earlier ones used the closed
// path. c.busy stays true from the user's choice pick until the last reply of
// the node is delivered.
async function runNodeReplies(c, onDone) {
  const node = c.flow[c.node];
  const replies = node ? node.replies : [];
  const idx = c.flowRepliesDelivered || 0;
  if (idx >= replies.length) {
    c.busy = false;
    onDone();
    return;
  }
  c.flowRepliesDelivered = idx + 1;
  const reply = replies[idx];
  const delayMs = 900 + Math.min(3500, reply.length * 60);

  // Show typing for the whole wait, whether or not the thread is active. A
  // user who returns mid-wait must see the indicator immediately (syncThreadView
  // shows it whenever the thread is live and c.replyWaiting is true).
  c.replyWaiting = true;
  syncThreadView(c);

  await sleep(delayMs);

  // Re-evaluate at delivery moment: the thread may have opened or closed
  // during the wait. Each reply is decided independently.
  if (isThreadActive(c)) {
    // Open-thread path — exactly as today.
    c.replyWaiting = false;
    c.messages.push({ from: c.with, text: reply, t: new Date() });
    persist(c);
    syncListRow(c);
    setConversationDynamic(c.id);
    syncThreadView(c);
    // Skip the sound for the last reply of a node that has options: the green
    // choice block appears right after it, so no sound should play at that
    // moment. playRecv still plays for every other incoming reply.
    const lastReplyHasChoiceBlock =
      idx === replies.length - 1 && node.options && node.options.length > 0;
    if (!lastReplyHasChoiceBlock) {
      play(playRecv); // incoming reply bubble — recv (edited).mp3
    }
  } else {
    // Closed-thread path: record the message so it appears in the thread when
    // the user returns, plus notification sound and banner. Shared with
    // deliverMessage. The chain continues in the background — remaining replies
    // are delivered at their own delivery moment, each decided independently.
    c.messages.push({ from: c.with, text: reply, t: new Date() });
    persist(c);
    c.replyWaiting = false; // no stale indicator after a closed-thread reply
    messageLandedWhileClosed(c, reply, new Date());
  }

  runNodeReplies(c, onDone);
}

/**
 * Shared logic for a message that lands while the thread is closed: bump
 * unread, update badge, mark dynamic, refresh lock notifications, play the
 * notification sound, and show a banner. Used by both deliverMessage and
 * runNodeReplies so there is a single code path (no duplication).
 * @param {Object} c - Conversation object
 * @param {string} message - Message text
 * @param {Date} msgTime - Message timestamp
 */
function messageLandedWhileClosed(c, message, msgTime) {
  c.unread = (c.unread || 0) + 1;
  updateMessagesBadge();
  setConversationDynamic(c.id);
  const ctx = getPhoneContext();
  const isLocked = ctx === 'lock' || ctx === 'pass';
  if (isLocked) {
    renderLockNotifications();
  }
  play(playNotif); // notification: lands while thread closed — notif.mp3
  if (ctx !== 'lock') {
    showNotificationBanner({
      app: 'messages',
      id: c.id,
      title: c.with,
      body: message,
      avatar: c.avatar,
      avatarIcon: c.avatarIcon,
      open: c.id,
      time: msgTime,
    });
  }
  syncListRow(c);
}

/**
 * Paint the live thread view from conversation state: bubbles from c.messages,
 * the typing indicator from c.replyWaiting, the composer field reset to the
 * placeholder, and the choice block when not busy and all replies are ready.
 * Called whenever state changes while the thread is active, and when the
 * thread view is shown (so a returning user sees the true current state).
 * @param {Object} c - Conversation object
 */
function syncThreadView(c) {
  const { el, scrollEl, fieldEl } = liveThread(c) || {};
  if (!scrollEl) return;

  renderBubbles(scrollEl, c);

  if (c.replyWaiting) {
    showTyping(el);
  } else {
    hideTyping(el);
  }

  if (fieldEl && !c.turnRunning) {
    fieldEl.textContent = c.sms ? 'Text Message' : 'Message';
    fieldEl.classList.remove('typing');
  }

  renderChoiceBlock(c, (o) => chooseChip(c, o));
}

/**
 * Run a single chip turn. c.turn = { opt, step, sent } where step is the
 * index of the next Me bubble to send (0 = chosen text, 1..N = follow-ups)
 * and sent holds the Me message objects this turn already pushed, so a
 * cancelled turn can remove exactly those bubbles and no others.
 * c.busy stays true from choice pick until the last reply of the next node
 * is delivered. The turn is cancelled (and fully undone) the moment the
 * thread stops being active: every await checks isThreadActive(c), and a
 * cancelled turn never sends, plays sound, or advances to replies.
 * Once the last Me bubble is pushed the turn is complete and is never undone
 * — the 3200ms gap, the node advance and the replies run in the background
 * even if the user leaves. Replies take the open or closed path per delivery.
 * @param {Object} c - Conversation object
 */
async function runTurn(c) {
  if (c.turnRunning) return; // guard: two turn loops never run at once
  c.turnRunning = true;
  c.busy = true;
  c.turnToken = (c.turnToken || 0) + 1;
  const token = c.turnToken;
  const opt = c.turn.opt;
  c.turn.sent = [];

  renderChoiceBlock(c, null); // remove choice block; stays hidden while busy

  const meBubbles = [opt.label, ...(opt.followUps || []).map((fu) => fu.text)];
  const followUpDelays = (opt.followUps || []).map((fu) => fu.delayMs || 0);
  const placeholder = c.sms ? 'Text Message' : 'Message';

  const inactive = () => token !== c.turnToken || !isThreadActive(c);
  const clearComposer = () => {
    const { fieldEl } = liveThread(c) || {};
    if (fieldEl) {
      fieldEl.textContent = placeholder;
      fieldEl.classList.remove('typing');
    }
  };

  let cancelled = false;
  while (c.turn && c.turn.step < meBubbles.length && token === c.turnToken) {
    if (inactive()) { cancelled = true; break; }

    const step = c.turn.step;
    const text = meBubbles[step];

    // Follow-ups (step > 0) wait their delay before typing.
    if (step > 0) {
      await sleep(followUpDelays[step - 1]);
      if (inactive()) { cancelled = true; break; }
    }

    const { el: viewEl, fieldEl } = liveThread(c) || {};
    if (viewEl && step === 0) { showKeyboard(viewEl); await sleep(320); } // the keyboard slides up first
    if (inactive()) { cancelled = true; break; }
    await typeInto(fieldEl, text, inactive, (ch) => pressKey(viewEl, ch)); // stops mid-word if inactive
    if (inactive()) { cancelled = true; break; }

    await sleep(280); // pre-send wait
    if (inactive()) { cancelled = true; break; }
    pressReturn(viewEl);

    // Push the Me bubble; no sound if the thread is already inactive.
    const msg = { from: 'Me', text, t: new Date() };
    c.messages.push(msg);
    c.turn.sent.push(msg);
    persist(c);
    syncListRow(c);
    setConversationDynamic(c.id);
    if (inactive()) { cancelled = true; break; }
    syncThreadView(c);
    if (!inactive()) {
      play(playSend); // Me bubble sent — sent.mp3 (no sound when inactive)
    }

    // Restore the composer to the placeholder after every send.
    clearComposer();

    c.turn.step = step + 1;
  }

  c.turnRunning = false;

  // Keyboard goes away: right away if the turn was cancelled, a moment after the last send otherwise.
  const kbView = threadEl(c.id);
  if (cancelled) hideKeyboard(kbView);
  else setTimeout(() => hideKeyboard(kbView), 500);

  if (cancelled) {
    // Thread went inactive mid-turn: undo exactly this turn's Me bubbles,
    // restore pre-tap state and refresh derived UI so the choice block shows
    // again when the thread is live.
    cancelTurn(c);
    return;
  }

  // Replaced by a newer turn (defensive; chooseChip's busy guard makes this
  // unreachable in practice). The newer turn owns c.busy from its own runTurn.
  if (token !== c.turnToken) return;

  // Turn complete: every Me bubble was pushed. Nothing is undone from here —
  // the 3200ms gap, the node advance and the replies run in the background
  // even if the user leaves. Replies take the open or closed path per delivery.
  c.turn = null;
  c.pendingAdvance = { next: opt.next || null };
  persist(c);
  await sleep(3200);
  if (token !== c.turnToken) return;

  c.node = opt.next || (c.queue || []).shift() || null;
  c.flowRepliesDelivered = 0;
  c.pendingAdvance = null;
  persist(c);
  syncThreadView(c);
  runNodeReplies(c, () => {
    c.busy = false;
    syncThreadView(c);
  });
}

/**
 * Cancel an in-progress turn and undo it: remove exactly the Me bubbles this
 * turn already pushed (tracked on c.turn.sent), then restore the pre-tap
 * state (c.turn = null, c.busy = false; c.node and c.flowRepliesDelivered
 * untouched, no unread change) and refresh the derived UI so the choice block
 * shows again when the thread is live. Idempotent: a second call does nothing
 * (c.turn is null). Also invalidates c.turnToken so any sleeping runTurn loop
 * exits without side effects.
 * @param {Object} c - Conversation object
 */
function cancelTurn(c) {
  if (!c.turn) return; // nothing to cancel, or already cancelled
  c.turnToken = (c.turnToken || 0) + 1; // invalidate: loops/sleeps exit
  const sent = c.turn.sent || [];
  sent.forEach((msg) => {
    const i = c.messages.indexOf(msg);
    if (i >= 0) c.messages.splice(i, 1);
  });
  c.turn = null;
  c.busy = false;
  persist(c);
  // c.node and c.flowRepliesDelivered are unchanged: the choice node is still
  // current and its replies were already delivered, so the choice block may
  // show again. No unread change.
  syncListRow(c);
  setConversationDynamic(c.id);
  hideTyping(threadEl(c.id));
  const { fieldEl } = liveThread(c) || {};
  if (fieldEl) {
    fieldEl.textContent = c.sms ? 'Text Message' : 'Message';
    fieldEl.classList.remove('typing');
  }
  syncThreadView(c); // re-renders bubbles (undone) + choice block (not busy)
}

/**
 * Handle a chip pick in a flow thread: start a resumable turn that types the
 * chosen text as a Me bubble, then any follow-ups, then the 3200ms gap and
 * replies for the next node. Reference timing: typeIn 42 ms/char, 280 ms
 * pre-send wait, 3200 ms pre-reply wait.
 * @param {Object} c - Conversation object
 * @param {Object} opt - The chosen flow option
 */
function chooseChip(c, opt) {
  if (c.busy || c.turnRunning) return;

  // Cancel any in-progress turn for this conversation: guards against double
  // start and two loops running. The new token invalidates any old runTurn.
  c.turn = null;
  c.turnToken = (c.turnToken || 0) + 1;

  c.turn = { opt, step: 0 };
  runTurn(c);
}


/**
 * Push a new view onto the stack with push-in animation (420ms).
 * @param {string} html - HTML string for the new view
 * @param {Function} wireFn - Function to wire event handlers for the new view
 */
function pushView(html, wireFn, animate = true) {
  const apps = $('apps');
  if (!apps) return;

  const newView = document.createElement('div');
  newView.innerHTML = html.trim();
  const viewEl = newView.firstElementChild;

  if (!animate) {
    // Deep-linked view: pushed directly, no push-in animation and no list flash
    viewStack.push(viewEl);
    apps.appendChild(viewEl);
    if (wireFn) wireFn(viewEl);
    return;
  }

  if (viewTransitionBusy) return;
  viewTransitionBusy = true;
  viewEl.classList.add('push-in');

  if (viewStack.length > 0) {
    viewStack[viewStack.length - 1].classList.add('push-under');
  }

  apps.appendChild(viewEl);
  viewStack.push(viewEl);

  if (wireFn) wireFn(viewEl);

  setTimeout(() => {
    viewEl.classList.remove('push-in');
    if (viewStack.length > 1) {
      viewStack[viewStack.length - 2].classList.remove('push-under');
    }
    viewTransitionBusy = false;
  }, 420);
}

/**
 * Pop the top view with pop-out animation (340ms).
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
 */
function resetViewStack(mainViewEl) {
  while (viewStack.length > 1) {
    viewStack.pop().remove();
  }
  viewStack[0] = mainViewEl;
  viewTransitionBusy = false;
}

/**
 * List-view time label, reference format:
 * today → clock time; yesterday → "Yesterday"; within 6 days → weekday ("Wednesday");
 * older → short numeric date. Today's time, everything else a relative day.
 * @param {Date} t
 * @returns {string}
 */
function formatTime(t) {
  const now = new Date(get('referenceDate', Date.now()));
  if (sameDay(t, now)) return t.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const yesterday = new Date(now); yesterday.setDate(now.getDate() - 1);
  if (sameDay(t, yesterday)) return 'Yesterday';
  if (now - t < 6 * 864e5) return t.toLocaleDateString(undefined, { weekday: 'long' });
  return t.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric', year: '2-digit' });
}

/**
 * Get last message preview text.
 * @param {Array} messages
 * @returns {string}
 */
function getLastMessage(messages) {
  if (!messages || messages.length === 0) return '';
  const last = messages[messages.length - 1];
  const prefix = last.from === 'Me' ? 'You: ' : '';
  return `${prefix}${last.text}`;
}

/**
 * True when two timestamps fall on the same calendar day.
 * @param {Date} a
 * @param {Date} b
 */
function sameDay(a, b) {
  return a.toDateString() === b.toDateString();
}

/**
 * Day separator label for a timestamp, e.g. "Oct 27".
 * @param {Date} d
 */
function dayLabel(d) {
  const now = new Date(get('referenceDate', Date.now()));
  const day = sameDay(d, now) ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'long' });
  const time = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return `<b>${day}</b> ${time}`;
}

/**
 * HH:MM AM/PM from a Date — reference `hm` format for the Read status line
 * (e.g. "4:55 PM"), matching the date separators in dayLabel.
 * @param {Date} d
 */
function hm12(d) {
  const h = d.getHours(), m = d.getMinutes();
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/**
 * Build one bubble row HTML. `tail` marks the last bubble in a same-sender run.
 * @param {Object} m - Message object
 * @param {Object} c - Conversation object (for sms bubble color)
 * @param {boolean} tail
 */
function bubbleHTML(m, c, tail) {
  const me = m.from === 'Me';
  const sender = me ? 'me' : 'them';
  const bc = me ? `b me${c.sms ? ' sms' : ''}` : 'b them';

  if (m.img) {
    return `<button class="b-img ${sender}" data-img="${m.img}" aria-label="Photo"></button>`;
  }
  if (m.open) {
    return `<div class="tlink" data-open="${JSON.stringify(m.open)}">${m.text}</div>`;
  }
  return `<div class="${bc}${tail ? ' tail' : ''}">${m.text}</div>`;
}

/**
 * Build all thread bubbles: day separators, rows, tails, and the Read status line.
 * @param {Object} c - Conversation object
 * @returns {string}
 */
function bubblesHTML(c) {
  const parts = [];
  let prev = null;

  c.messages.forEach((m, i) => {
    const next = c.messages[i + 1];
    const tail = !next || next.from !== m.from;
    // `end` closes a same-sender run: the last bubble of the run, plus the
    // bubble right before a day separator or a gap over 1 hour (even when the
    // next message is from the same sender). One .b-row per bubble only.
    const end = tail || (!!next && (!sameDay(m.t, next.t) || next.t - m.t > 3600e3));

    if (!prev || !sameDay(prev.t, m.t) || m.t - prev.t > 3600e3) {
      parts.push(`<div class="day">${dayLabel(m.t)}</div>`);
    }

    parts.push(`<div class="b-row ${m.from === 'Me' ? 'me' : 'them'}${m.open ? ' lk' : ''}${end ? ' end' : ''}">${bubbleHTML(m, c, tail)}</div>`);
    prev = m;
  });

  // Status line: iMessage (non-SMS) threads, last message from Me — Read at +2 min
  const finalMsg = c.messages[c.messages.length - 1];
  if (!c.sms && finalMsg && finalMsg.from === 'Me') {
    const readTime = new Date(finalMsg.t.getTime() + 120000);
    parts.push(`<div class="status-line"><b>Read</b> ${hm12(readTime)}</div>`);
  }

  return parts.join('');
}

/**
 * Show the typing indicator (three dots) at the bottom of a thread view.
 * @param {HTMLElement} threadEl - The thread view element
 */
function showTyping(threadEl) {
  if (!threadEl || threadEl.querySelector('.scroll > .typing')) return;
  const scroll = threadEl.querySelector('.scroll');
  if (!scroll) return;
  const typing = document.createElement('div');
  typing.className = 'typing';
  typing.innerHTML = '<div class="typing-bubble"><i></i><i></i><i></i></div>';
  scroll.appendChild(typing);
  scroll.scrollTop = scroll.scrollHeight;
}

/**
 * Hide the typing indicator in a thread view.
 * @param {HTMLElement} threadEl
 */
function hideTyping(threadEl) {
  if (!threadEl) return;
  const typing = threadEl.querySelector('.scroll > .typing');
  if (typing) typing.remove();
}

/**
 * Build conversation list row HTML.
 * @param {Object} c - Conversation object from STORY.sms
 * @returns {string}
 */
function rowHTML(c, i) {
  const lastMsg = getLastMessage(c.messages);
  const timeStr = c.messages.length ? formatTime(c.messages[c.messages.length - 1].t) : '';
  const unread = c.unread ? '' : 'off';

  // Avatar: contact profile picture if set, else gradient initials.
  // Uses the same avatar source as lock-screen notifications (single source of truth).
  let avatarHTML;
  if (c.avatar) {
    avatarHTML = `<span class="av" style="width:44px;height:44px;overflow:hidden;border-radius:50%;background:none;">
      <img src="${esc(c.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover;">
    </span>`;
  } else if (c.avatarIcon) {
    avatarHTML = `<span class="av av-default" style="width:44px;height:44px;">${personSvg}</span>`;
  } else {
    const initial = String.fromCharCode(65 + i);
    const grad = AVATAR_GRADS[i % AVATAR_GRADS.length];
    avatarHTML = `<span class="av" style="width:44px;height:44px;font-size:16px;background:${grad}">${initial}</span>`;
  }

  return `
    <button class="row" data-conv="${c.id}">
      <span class="unread ${unread}" aria-hidden="true"></span>
      ${avatarHTML}
      <div class="row-main">
        <div class="row-top">
          <b>${esc(c.with)}</b>
          <span class="row-time">${esc(timeStr)}</span>
          <svg class="chev" viewBox="0 0 8 13"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M1.5 1.5 6.5 6.5 1.5 11.5"/></svg>
        </div>
        <div class="row-sub two">${esc(lastMsg)}</div>
      </div>
    </button>
  `;
}

/**
 * Update an existing conversation list row in place (preview text, time label,
 * unread dot) and re-sort rows by latest message timestamp, newest first. Called
 * after every message push so the list reflects the latest message without
 * re-rendering the whole list, which would destroy an open thread view. Does
 * nothing and never throws if the list view or row is absent.
 * @param {Object} c - Conversation object
 */
function syncListRow(c) {
  const apps = $('apps');
  if (!apps) return;
  const listView = apps.querySelector('[data-view="messages-list"]');
  if (!listView) return;
  const row = listView.querySelector('[data-conv="' + c.id + '"]');
  if (!row) return;

  const last = c.messages[c.messages.length - 1];
  const sub = row.querySelector('.row-sub');
  const time = row.querySelector('.row-time');
  const unread = row.querySelector('.unread');
  if (sub) sub.textContent = getLastMessage(c.messages);
  if (time) time.textContent = formatTime(last ? last.t : new Date());
  if (unread) unread.className = 'unread ' + (c.unread ? '' : 'off');

  // Re-sort rows in place by latest message timestamp, newest first, by moving
  // the existing row nodes (no outerHTML replacement, so click handlers survive).
  const list = listView.querySelector('.list');
  if (!list) return;
  const rows = Array.from(list.querySelectorAll('[data-conv]'));
  rows.sort((a, b) => {
    const ca = SMS_CONVERSATIONS.find(x => x.id === a.getAttribute('data-conv'));
    const cb = SMS_CONVERSATIONS.find(x => x.id === b.getAttribute('data-conv'));
    const aLast = ca?.messages[ca.messages.length - 1]?.t || 0;
    const bLast = cb?.messages[cb.messages.length - 1]?.t || 0;
    return bLast - aLast;
  });
  rows.forEach(r => list.appendChild(r));
}

/**
 * Render the conversation list view.
 * @param {string} openWith - Optional conversation ID to deep-link directly to thread
 */
function renderListView(openWith) {
  const apps = $('apps');
  if (!apps) return;

  // Sort by latest message timestamp, newest first
  const conversations = [...SMS_CONVERSATIONS].sort((a, b) => {
    const aLast = a.messages[a.messages.length - 1]?.t || 0;
    const bLast = b.messages[b.messages.length - 1]?.t || 0;
    return bLast - aLast;
  });
  const rowsHTML = conversations.map(rowHTML).join('');

  const html = `
    <div class="view" data-view="messages-list">
      <header class="nav">
        <div class="nav-row">
          <div class="nav-l"></div>
          <div class="nav-t">Messages</div>
          <div class="nav-r">
            <span class="icon-btn" aria-label="Compose">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M19 13.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h5.5"/><path d="M18.2 3.3a1.9 1.9 0 0 1 2.7 2.7L12 14.9l-3.5.8.8-3.5z"/></svg>
            </span>
          </div>
        </div>
      </header>
      <div class="scroll">
        <h1 class="large-title">Messages</h1>
        <div class="search">
          <svg viewBox="0 0 16 16"><circle cx="6.8" cy="6.8" r="5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m10.6 10.6 3.8 3.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          <span>Search</span>
        </div>
        <div class="list">${rowsHTML}</div>
      </div>
    </div>
  `;

  setHTML(apps, html);
  const mainView = apps.querySelector('[data-view="messages-list"]');
  resetViewStack(mainView);
  wireListView(openWith);
}

/**
 * Wire event handlers for the list view.
 * @param {string} openWith - Optional conversation ID to deep-link
 */
function wireListView(openWith) {
  const apps = $('apps');
  if (!apps) return;

  // Row click handlers (always attached so the list stays usable after
  // popping back from a deep-linked thread)
  const rows = apps.querySelectorAll('[data-conv]');
  rows.forEach(row => {
    row.addEventListener('click', () => {
      playClick();
      const convId = row.getAttribute('data-conv');
      const conv = SMS_CONVERSATIONS.find(c => c.id === convId);
      if (conv) {
        conv.unread = 0;
        // Mark the row's unread dot as read immediately
        const unreadSpan = row.querySelector('.unread');
        if (unreadSpan) unreadSpan.className = 'unread off';
        updateMessagesBadge();
        pushView(threadViewHTML(conv), (el) => wireThreadView(el, conv));
      }
    });
  });

  // Nav scroll: .nav gets .solid when scrollTop > 36
  const scrollEl = apps.querySelector('.scroll');
  const navEl = apps.querySelector('.nav');
  if (scrollEl && navEl) {
    scrollEl.addEventListener('scroll', () => {
      navEl.classList.toggle('solid', scrollEl.scrollTop > 36);
    });
  }

  // Handle deep-link: open the thread directly, no list flash, no animation
  if (openWith) {
    const conv = SMS_CONVERSATIONS.find(c => c.id === openWith);
    if (conv) {
      conv.unread = 0;
      updateMessagesBadge();
      const row = apps.querySelector('[data-conv="' + openWith + '"]');
      const unreadSpan = row && row.querySelector('.unread');
      if (unreadSpan) unreadSpan.className = 'unread off';
      pushView(threadViewHTML(conv), (el) => wireThreadView(el, conv), false);
      return;
    }
  }
}

/**
 * Build thread view HTML: header (back, contact, call), bubble scroll, composer.
 * @param {Object} c - Conversation object
 * @returns {string}
 */
function threadViewHTML(c) {
  const tIdx = SMS_CONVERSATIONS.indexOf(c);
  const idx = tIdx >= 0 ? tIdx : 0;

  // Avatar: contact profile picture if set, else gradient initials.
  // Uses the same avatar source as lock-screen notifications (single source of truth).
  let avatarHTML;
  if (c.avatar) {
    avatarHTML = `<span class="av" style="width:42px;height:42px;overflow:hidden;border-radius:50%;background:none;">
      <img src="${esc(c.avatar)}" alt="" style="width:100%;height:100%;object-fit:cover;">
    </span>`;
  } else if (c.avatarIcon) {
    avatarHTML = `<span class="av av-default" style="width:42px;height:42px;">${personSvg}</span>`;
  } else {
    const initial = String.fromCharCode(65 + idx);
    const grad = AVATAR_GRADS[idx % AVATAR_GRADS.length];
    avatarHTML = `<span class="av" style="width:42px;height:42px;font-size:15px;background:${grad}">${initial}</span>`;
  }

  return `
    <div class="view thread" data-view="messages-thread" data-conv="${c.id}">
      <header class="nav thread-nav solid">
        <div class="nav-row">
          <div class="nav-l">
            <button class="back" data-back><svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M10 2 2 10.5 10 19"/></svg></button>
          </div>
          <button class="thread-who" data-info>
            ${avatarHTML}
            <span>${esc(c.with)}<svg viewBox="0 0 6 10"><path fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" d="M1 1l4 4-4 4"/></svg></span>
          </button>
          <div class="nav-r">
            <button class="call icon-btn" data-call aria-label="Call">${c.sms ? phoneSvg : videoSvg}</button>
          </div>
        </div>
      </header>
      <div class="scroll" style="flex:1;overflow-y:auto;">${bubblesHTML(c)}</div>
      <div class="composer">
        <div class="cbar">
          <span class="plus">+</span>
          <div class="field" data-field>
            <div class="ftxt">${c.sms ? 'Text Message' : 'Message'}</div>
            <svg class="mic" data-mic aria-label="Mic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Wire event handlers for thread view.
 * @param {HTMLElement} threadView - The thread view element
 * @param {Object} c - Conversation object
 */
function wireThreadView(threadView, c) {
  if (!threadView) return;

  // Back button -> pop (340ms)
  const backBtn = threadView.querySelector('[data-back]');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      playClick();
      popView();
    });
  }

  // Contact header click -> contact view stub
  const infoEl = threadView.querySelector('[data-info]');
  if (infoEl) {
    infoEl.addEventListener('click', () => {
      playClick();
      openContact(c.with);
    });
  }

  // Call button: the phone icon (non-contact SMS thread) calls the number; the video icon stays a stub
  const callBtn = threadView.querySelector('[data-call]');
  if (callBtn) {
    callBtn.addEventListener('click', () => {
      playClick();
      if (c.sms) startCall(c.with);
    });
  }

  // Link bubbles -> goTo stub
  threadView.querySelectorAll('[data-open]').forEach(el => {
    el.addEventListener('click', () => {
      try {
        const open = JSON.parse(el.getAttribute('data-open'));
        goTo(open[0], open[1]);
      } catch (e) { /* ignore malformed link data */ }
    });
  });

  // Image bubbles -> photo viewer stub
  threadView.querySelectorAll('[data-img]').forEach(el => {
    el.addEventListener('click', () => {
      playClick();
      openPhoto(el.getAttribute('data-img'));
    });
  });

  // Auto-scroll to bottom on render
  const scrollEl = threadView.querySelector('.scroll');
  if (scrollEl) {
    scrollEl.scrollTop = scrollEl.scrollHeight;
  }

  // +63 999 999 9999 flow choice block: render when a flow node is current and the
  // thread is not busy. A pick sends the chosen text as a Me bubble and removes
  // the choice block. Typing, replies and sounds are added in Part C.
  // A turn in progress when the thread was left is cancelled and undone, so
  // the choice block shows again when the user returns. (A completed turn has
  // c.turn === null and just syncs the view normally.)
  if (c.turn) {
    cancelTurn(c);
  } else {
    syncThreadView(c);
  }

  // Keep the scroll bottom padding in sync with the composer height (reference
  // fitPad: padding-bottom = composer.offsetHeight + 14; 92px idle, grows
  // while typing), re-checked on composer resize.
  const composer = threadView.querySelector('.composer');
  const fitPad = () => {
    if (composer) scrollEl.style.paddingBottom = `${Math.round(composer.offsetHeight) + 14 + (threadView.classList.contains('kb-up') ? KB_HEIGHT : 0)}px`;
  };
  fitPad();
  if (window.ResizeObserver) new ResizeObserver(fitPad).observe(composer);

  // Nav scroll: .thread-nav gets .solid when scrollTop > 36
  const navEl = threadView.querySelector('.thread-nav');
  if (scrollEl && navEl) {
    scrollEl.addEventListener('scroll', () => {
      navEl.classList.toggle('solid', scrollEl.scrollTop > 36);
    });
  }
}

/**
 * Stubs — out of scope for this pass (wired in later steps).
 */
function startCall(number) { callFromMessages(number); }
function openContact() { /* contact view — not implemented */ }
function goTo() { /* link target — not implemented */ }
function openPhoto() { /* photo viewer — not implemented */ }

/**
 * Launch the Messages app.
 * @param {string} openWith - Optional conversation ID to open directly
 * Called from app.js openApp('messages', openWith).
 */
export function messagesApp(openWith) {
  const apps = $('apps');
  if (!apps) return;

  renderListView(openWith);

  apps.hidden = false;
  removeClass(apps, 'closing');
  removeClass(apps, 'from-card');
  addClass(apps, 'open');
  setPhoneContext('app');
}

/**
 * Deliver a message to a thread from outside the flow. Raises unread and
 * renders live if the thread view is open. `once` keys are delivered once.
 * @param {string} threadId
 * @param {string} message
 * @param {Object} opts - { once: key } for one-off delivery
 */
export function deliverMessage(threadId, message, opts = {}) {
  if (opts.once) {
    if (onceDelivered.has(opts.once)) return;
    onceDelivered.add(opts.once);
  }
  const c = SMS_CONVERSATIONS.find(t => t.id === threadId);
  if (!c) return;
  const msgTime = new Date();
  c.messages.push({ from: c.with, text: message, t: msgTime });
  persist(c);

  const threadWasOpen = !!threadEl(threadId);

  if (!threadWasOpen) {
    messageLandedWhileClosed(c, message, msgTime);
  } else {
    c.unread = (c.unread || 0) + 1;
    updateMessagesBadge();
    syncThreadView(c);
    syncListRow(c);
  }
}

/**
 * Start a flow node after delayMs. Open thread: typing indicator, reference
 * delays, reply bubbles, then chips. Closed thread: messages land exactly at
 * delayMs with no typing delays and count as unread.
 * @param {string} threadId
 * @param {string} nodeId
 * @param {number} delayMs
 */
export function startFlow(threadId, nodeId, delayMs) {
  setTimeout(() => {
    const c = SMS_CONVERSATIONS.find(t => t.id === threadId);
    if (!c || !c.flow || !c.flow[nodeId]) return;
    if (c.turn) return; // Don't reset flow state while a turn is in progress.
    const fnKey = threadId + '|' + nodeId;
    if (startedNodes.has(fnKey)) return;
    startedNodes.add(fnKey);
    c.node = nodeId;
    c.flowRepliesDelivered = 0;
    persist(c);
    const lt = liveThread(c);
    const open = !!lt; // thread must be the live foreground view
    const scrollEl = open ? lt.scrollEl : null;
    const replies = (c.flow[nodeId] && c.flow[nodeId].replies) || [];
    const ctx = getPhoneContext();
    const isLocked = ctx === 'lock' || ctx === 'pass';
    if (!open) {
      replies.forEach(reply => {
        c.messages.push({ from: c.with, text: reply, t: new Date() });
        c.unread = (c.unread || 0) + 1;
      });
      c.flowRepliesDelivered = replies.length; // mark delivered so chips show on open
      persist(c);
      syncListRow(c);
      updateMessagesBadge();

      // Mark conversation as dynamic and refresh lock notifications so the
      // preview, timestamp, and ordering reflect the new replies.
      setConversationDynamic(threadId);
      if (isLocked) {
        renderLockNotifications();
      }

      // Show the latest reply as a banner when not inside Messages / not on lock.
      if (replies.length && ctx !== 'lock') {
        const last = replies[replies.length - 1];
        showNotificationBanner({
          app: 'messages',
          id: threadId,
          title: c.with,
          body: last,
          avatar: c.avatar,
          avatarIcon: c.avatarIcon,
          open: threadId,
          time: new Date(),
        });
      }

      play(playNotif); // notification: messages land while thread closed — notif.mp3
      return;
    }
    c.busy = true;
    runNodeReplies(c, () => {
      c.busy = false;
      syncThreadView(c);
    });
  }, delayMs);
}

// Expose flow control for automation/testing
if (typeof window !== 'undefined') {
  window.__kn = window.__kn || {};
  window.__kn.startFlow = startFlow;
  window.__kn.deliverMessage = deliverMessage;
  window.__kn.setContactAvatar = setContactAvatar;
}

/**
 * Set (or replace) a contact's profile picture. The new picture automatically
 * appears in both the Messages app and that contact's lock-screen notifications,
 * since both read from the same conversation.avatar source.
 * @param {string} threadId
 * @param {string|null} avatarUrl - Image URL or null to clear (gradient fallback)
 */
export function setContactAvatar(threadId, avatarUrl) {
  const c = SMS_CONVERSATIONS.find(t => t.id === threadId);
  if (c) {
    c.avatar = avatarUrl;
  }
}
