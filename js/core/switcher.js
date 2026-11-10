// js/core/switcher.js
// App switcher.
//   Open:   swipe up from the gesture bar and pause (or drag slowly). A quick swipe still goes home.
//   Cards:  each recently used app shows the last screen it had (a saved copy of its HTML, scaled down).
//   Use:    tap a card to open that app, swipe a card up to remove it, swipe sideways to browse,
//           tap the background or swipe up again to go home.

import { $, getPhoneContext, showSwitcher, hideSwitcher, hideNC } from './render.js';
import { playClick } from './audio.js';
import { closeApp, launchFromCard, getForegroundApp } from './app.js';

const NAMES = {
  settings: 'Settings', messages: 'Messages', clock: 'Clock', notes: 'Notes',
  phone: 'Phone', weather: 'Weather', photos: 'Photos', calendar: 'Calendar', konek: 'Konek', homekit: 'Home', web: 'Browser', files: 'Files', momento: 'Instagram', maps: 'Maps',
};
const MAX_RECENTS = 12;
const FLICK_MIN = 15;  // px: a shorter movement is a tap, not a swipe
const FLICK_MAX_MS = 500; // a quick swipe up must finish within this time
const HOLD_DIST = 90;  // px dragged up before "hold" can arm the switcher
const HOLD_MS = 180;   // pause (no movement) that arms it
const SLOW_V = 0.5;    // px/ms: slower than this at release also counts as a hold

let recents = [];   // app ids, most recent first
const snaps = {};   // app id -> saved HTML of its last screen
let cardScale = 0.6;

/* ---------- Tracking apps ---------- */

/** Called when an app opens. */
export function noteAppOpened(name) {
  recents = [name, ...recents.filter((n) => n !== name)].slice(0, MAX_RECENTS);
}

/** Save a copy of the foreground app's current screen (called just before it closes). */
export function captureApp() {
  const name = getForegroundApp();
  const apps = $('apps');
  if (!name || !apps || !apps.firstElementChild) return;
  snaps[name] = apps.innerHTML;
}

/* ---------- Cards ---------- */

function isOpen() {
  const sw = $('switcher');
  return !!sw && sw.classList.contains('on');
}

function iconFor(name) {
  const svg = document.querySelector(`.app-ico[data-app="${name}"] svg`);
  return svg ? `<span class="sw-ico">${svg.outerHTML}</span>` : '';
}

function renderCards() {
  const sw = $('switcher');
  const phone = $('phone');
  const track = sw.querySelector('.sw-track');
  const empty = sw.querySelector('.sw-empty');
  const hint = sw.querySelector('.sw-hint');
  const W = phone.clientWidth;
  const H = phone.clientHeight;
  cardScale = Math.min(0.6, (H - 230) / H);
  sw.style.setProperty('--cw', `${Math.round(W * cardScale)}px`);
  sw.style.setProperty('--ch', `${Math.round(H * cardScale)}px`);
  track.innerHTML = recents.map((name) => {
    const shot = snaps[name]
      ? `<div class="sw-shot" style="width:${W}px;height:${H}px;transform:scale(${cardScale})"><div class="snap">${snaps[name]}</div></div>`
      : `<div class="sw-blank">${iconFor(name)}</div>`;
    return `<div class="sw-card" data-app="${name}"><div class="sw-lab">${iconFor(name)}<span>${NAMES[name] || name}</span></div><div class="sw-frame">${shot}</div></div>`;
  }).join('');
  empty.textContent = recents.length ? '' : 'No Recent Apps';
  if (hint) hint.textContent = recents.length ? 'Swipe an app up to close it' : '';
  track.scrollLeft = 0;
}

/** Open the switcher (from an app or from the home screen). */
export function openSwitcher() {
  const ctx = getPhoneContext();
  const sw = $('switcher');
  if (!sw || (ctx !== 'app' && ctx !== 'home') || isOpen()) return;
  if (ctx === 'app') {
    captureApp();
    closeApp(); // animates the app away and returns to the home screen underneath
  }
  renderCards();
  sw.hidden = false;
  void sw.offsetWidth; // let the fade-in start from opacity 0
  showSwitcher();
  playClick();
}

function openCard(card) {
  const name = card.dataset.app;
  playClick();
  hideSwitcher();
  launchFromCard(name, cardScale);
}

function dismissCard(card) {
  const name = card.dataset.app;
  recents = recents.filter((n) => n !== name);
  delete snaps[name];
  card.style.transition = 'transform 0.25s ease, opacity 0.25s ease';
  card.style.transform = 'translateY(-120%)';
  card.style.opacity = '0';
  setTimeout(() => {
    card.remove();
    if (!recents.length) hideSwitcher(); // last card removed: back to the home screen
  }, 260);
}

/* ---------- Wiring ---------- */

function wireCards() {
  const sw = $('switcher');
  const track = sw.querySelector('.sw-track');
  let drag = null;

  track.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag = {
      id: e.pointerId, card: e.target.closest('.sw-card'), x0: e.clientX, y0: e.clientY,
      sl0: track.scrollLeft, axis: null, dy: 0, t0: performance.now(),
    };
  });

  track.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    const dy = e.clientY - drag.y0;
    if (!drag.axis && Math.hypot(dx, dy) > 8) {
      drag.axis = Math.abs(dy) > Math.abs(dx) ? 'y' : 'x';
      if (drag.axis === 'y' || e.pointerType === 'mouse') {
        try { track.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
      }
      if (drag.axis === 'x' && e.pointerType === 'mouse') track.style.scrollSnapType = 'none';
    }
    if (drag.axis === 'y' && drag.card) {
      drag.dy = Math.min(0, dy); // only upward
      drag.card.style.transition = 'none';
      drag.card.style.transform = `translateY(${drag.dy}px)`;
      drag.card.style.opacity = String(Math.max(0.4, 1 + drag.dy / 400));
    } else if (drag.axis === 'x' && e.pointerType === 'mouse') {
      track.scrollLeft = drag.sl0 - dx; // mouse can't scroll sideways on its own
    }
  });

  const end = (e, cancelled) => {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    track.style.scrollSnapType = '';
    if (d.axis === 'y' && d.card) {
      const dt = Math.max(1, performance.now() - d.t0);
      const fast = -d.dy > 30 && -d.dy / dt > 0.5;
      if (!cancelled && (-d.dy > 110 || fast)) {
        dismissCard(d.card);
      } else {
        d.card.style.transition = 'transform 0.25s ease, opacity 0.25s ease';
        d.card.style.transform = '';
        d.card.style.opacity = '';
      }
    } else if (!d.axis && !cancelled) { // a tap
      if (d.card) openCard(d.card);
      else { hideSwitcher(); playClick(); } // tap on the background: back to home
    }
  };
  track.addEventListener('pointerup', (e) => end(e, false));
  track.addEventListener('pointercancel', (e) => end(e, true));

  // Desktop: the mouse wheel scrolls the cards sideways.
  track.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      track.scrollLeft += e.deltaY;
      e.preventDefault();
    }
  }, { passive: false });

  // Tap on the empty area outside the track (e.g. the "No Recent Apps" text).
  sw.addEventListener('pointerup', (e) => {
    if (e.target === sw || e.target.classList.contains('sw-empty')) { hideSwitcher(); playClick(); }
  });
}

/** Swipe up on the gesture bar: quick = home, pause / slow = app switcher. */
function wireGesture() {
  const bar = $('homebar');
  const phone = $('phone');
  if (!bar || !phone) return;
  let g = null;
  let armTimer = 0;

  const disarm = () => {
    clearTimeout(armTimer);
    phone.classList.remove('sw-armed');
    if (g) g.armed = false;
  };

  const flick = () => {
    const ctx = getPhoneContext();
    if (ctx === 'app') {
      const apps = $('apps');
      if (apps && apps.classList.contains('closing')) return;
      playClick();
      closeApp();
    } else if (ctx === 'home' && isOpen()) {
      hideSwitcher();
      playClick();
    }
  };

  bar.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const ctx = getPhoneContext();
    if (ctx !== 'app' && ctx !== 'home') return; // lock screen and passcode keep their own gestures
    g = { id: e.pointerId, y0: e.clientY, t0: performance.now(), samples: [[performance.now(), e.clientY]], armed: false };
    try { bar.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
  });

  bar.addEventListener('pointermove', (e) => {
    if (!g || e.pointerId !== g.id) return;
    const now = performance.now();
    g.samples.push([now, e.clientY]);
    if (g.samples.length > 8) g.samples.shift();
    disarm();
    if (g.y0 - e.clientY >= HOLD_DIST) {
      armTimer = setTimeout(() => {
        if (g) { g.armed = true; phone.classList.add('sw-armed'); }
      }, HOLD_MS);
    }
  });

  const finish = (e, cancelled) => {
    if (!g || e.pointerId !== g.id) return;
    const s = g;
    g = null;
    clearTimeout(armTimer);
    phone.classList.remove('sw-armed');
    if (cancelled) return;
    const now = performance.now();
    const dist = s.y0 - e.clientY;
    if (dist < FLICK_MIN) return; // a tap: handled by wireHomeBar
    const ncEl = $('nc');
    if (ncEl && ncEl.classList.contains('on')) { hideNC(); return; } // swipe up closes the Notification Center first
    // Speed over the last 100 ms (0 when the finger had stopped).
    const recent = s.samples.filter(([t]) => now - t <= 100);
    let v = 0;
    if (recent.length > 1) {
      const a = recent[0];
      const b = recent[recent.length - 1];
      v = b[0] > a[0] ? (a[1] - b[1]) / (b[0] - a[0]) : 0;
    }
    const hold = s.armed || (dist >= HOLD_DIST && v < SLOW_V);
    if (hold) openSwitcher();
    else if (now - s.t0 <= FLICK_MAX_MS) flick();
  };
  bar.addEventListener('pointerup', (e) => finish(e, false));
  bar.addEventListener('pointercancel', (e) => finish(e, true));
}

export function wireSwitcher() {
  const sw = $('switcher');
  if (!sw) return;
  wireCards();
  wireGesture();
}

