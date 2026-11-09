// js/apps/phone.js — Phone app: Favorites / Recents / Contacts / Keypad / Voicemail.
// Built on the shared .view / .nav / .scroll / .large-title system (same as Clock),
// with its own bottom tab bar (.phn-tabbar). All content is neutral placeholder data.
import { $, q, qa, setHTML, setPhoneBadge, setPhoneContext, setInCall } from '../core/render.js';
import { get, set } from '../core/storage.js';
import { playClick, playCallEnd, startRingback, stopRingback } from '../core/audio.js';
import { STORY } from '../data/story.js';
import { setForegroundApp, openApp } from '../core/app.js';

const CALLS_KEY = 'phone-calls-v2'; // calls placed from the call screen (newest first)
const TABS = ['favorites', 'recents', 'contacts', 'keypad', 'voicemail'];
const TITLES = {
  favorites: 'Favorites', recents: 'Recents', contacts: 'Contacts',
  keypad: 'Keypad', voicemail: 'Voicemail',
};

let activeTab = 'recents'; // the reference opens on Recents
let activeFilter = 'all';
let callView = null;
let infoView = null;
let callTimer = null;
let dialed = '';
let openVms = new Set();
let infoSource = 'recents';
let readVms = new Set();

// Voicemail playback (visual only, no audio). playingVm is the name of the
// voicemail whose progress bar is currently running (or paused); an elapsed-time
// counter (performance.now(), carried across pause/resume) is the single source
// of truth shared by the fill width and the countdown label so they never drift.
let playingVm = null;
let vmPaused = false;      // true when the active voicemail is paused
let vmFinishTimer = null;  // reset-after-finish timer
let vmTickTimer = null;    // ~100ms tick driving fill + countdown label
let vmBase = 0;            // performance.now() at last play/resume
let vmElapsed = 0;         // seconds elapsed before vmBase (carried across pause)
let vmTotal = 0;           // total seconds of the active voicemail

// Seen keys for missed-call badges: name + "|" + timestamp, persisted so the
// badge stays cleared after the user opens Recents (iOS behavior).
let vmSeen = new Set(get('phone-missed-seen-v2', []));

// Normalize a phone info source key to a TITLES key, asserting it exists
// instead of silently defaulting to "Contacts".
function tabTitle(source) {
  const key = { fav: 'favorites', rec: 'recents' }[source] || source;
  if (!(key in TITLES)) throw new Error(`Unknown phone source tab: ${source}`);
  return TITLES[key];
}

/* ---------- Helpers ---------- */

function esc(s) {
  return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function nowDate() {
  return new Date(get('referenceDate', Date.now()));
}

function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Timestamp from {days, at:'HH:MM'} relative to the reference date. */
function stampOf(item) {
  if (item.ts) return item.ts;
  if (item.hrs != null) return nowDate().getTime() - item.hrs * 36e5;
  const d = nowDate();
  d.setDate(d.getDate() - (item.days || 0));
  const [h, m] = (item.at || '00:00').split(':').map(Number);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/** today -> clock time; yesterday -> "Yesterday"; within 6 days -> weekday; older -> M/D/YY */
function dayLabel(ts) {
  const t = new Date(ts);
  const now = nowDate();
  if (sameDay(t, now)) return t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (sameDay(t, y)) return 'Yesterday';
  if (now - t < 6 * 864e5) return t.toLocaleDateString('en-US', { weekday: 'long' });
  return t.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric', year: '2-digit' });
}

const PH = STORY.apps.phone;

function getRecents() {
  const placed = get(CALLS_KEY, []);
  return [...placed, ...PH.recents.map((r) => ({ ...r, ts: stampOf(r) }))];
}

/* ---------- Voicemail playback (visual progress bar only, no audio) ---------- */

function parseDuration(s) {
  const m = String(s).match(/^(\d+):(\d\d)$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : 10;
}

/** Format a seconds count as m:ss (seconds zero-padded, minutes not). */
function formatSeconds(s) {
  s = Math.max(0, Math.ceil(s));
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

/** Current fill fraction (0..1) of the active voicemail from the elapsed counter. */
function vmProgress() {
  if (!playingVm) return 0;
  if (vmPaused) return Math.min(vmElapsed / vmTotal, 1);
  const now = performance.now();
  return Math.min((vmElapsed + (now - vmBase) / 1000) / vmTotal, 1);
}

function vmEls(name) {
  let vm = null;
  qa('.phn-vm').forEach((candidate) => {
    const btn = candidate.querySelector('.phn-vm-play[data-vm]');
    if (btn && btn.dataset.vm === name) vm = candidate;
  });
  if (!vm) return null;
  return {
    btn: vm.querySelector('.phn-vm-play'),
    fill: vm.querySelector('.phn-vm-fill'),
    dur: vm.querySelector('.phn-vm-dur'),
  };
}

function resetVm(name) {
  const el = vmEls(name);
  if (!el) return;
  const entry = PH.voicemail.find((v) => v.name === name);
  const total = parseDuration(entry ? entry.duration : null);
  el.fill.style.transition = 'none';
  el.fill.style.width = '0%';
  el.btn.innerHTML = PLAY_ICON;
  el.dur.textContent = formatSeconds(total);
  if (playingVm === name) { playingVm = null; vmPaused = false; }
}

function stopAllVms() {
  stopVmTick();
  if (vmFinishTimer) { clearTimeout(vmFinishTimer); vmFinishTimer = null; }
  qa('.phn-vm-fill').forEach((fill) => { fill.style.transition = 'none'; fill.style.width = '0%'; });
  qa('.phn-vm-play').forEach((btn) => { btn.innerHTML = PLAY_ICON; });
  qa('.phn-vm-dur').forEach((dur) => {
    const row = dur.closest('.phn-vm');
    const btn = row ? row.querySelector('.phn-vm-play[data-vm]') : null;
    const name = btn ? btn.dataset.vm : null;
    const entry = name ? PH.voicemail.find((v) => v.name === name) : null;
    dur.textContent = formatSeconds(parseDuration(entry ? entry.duration : null));
  });
  playingVm = null;
  vmPaused = false;
  vmElapsed = 0;
  vmTotal = 0;
}

function stopVmTick() {
  if (vmTickTimer) { clearTimeout(vmTickTimer); vmTickTimer = null; }
}

function playVm(name) {
  // Resume if this voicemail is the active one and paused.
  if (playingVm === name && vmPaused) {
    vmPaused = false;
    vmBase = performance.now();
    const el = vmEls(name);
    if (el) el.btn.innerHTML = PAUSE_ICON;
    vmTick();
    return;
  }
  // Otherwise start this voicemail from the beginning (stops any other).
  stopAllVms();
  const el = vmEls(name);
  if (!el) return;
  const entry = PH.voicemail.find((v) => v.name === name);
  vmTotal = parseDuration(entry ? entry.duration : null);
  vmElapsed = 0;
  vmBase = performance.now();
  playingVm = name;
  vmPaused = false;
  const vm = el.btn.closest('.phn-vm'); // the play button sits in .phn-vm-expand, a sibling of .phn-vmrow
  const dot = vm ? vm.querySelector('.phn-unread') : null;
  if (dot) { dot.remove(); readVms.add(name); }
  el.btn.innerHTML = PAUSE_ICON;
  el.fill.style.transition = 'none';
  el.fill.style.width = '0%';
  el.dur.textContent = formatSeconds(vmTotal);
  vmTick();
}

function pauseVm(name) {
  const el = vmEls(name);
  if (!el) return;
  vmElapsed += (performance.now() - vmBase) / 1000;
  stopVmTick();
  vmPaused = true;
  const p = Math.min(vmElapsed / vmTotal, 1);
  el.fill.style.transition = 'none';
  el.fill.style.width = (p * 100) + '%';
  el.btn.innerHTML = PLAY_ICON;
  // label keeps the current remaining value, frozen together with the fill
  if (vmFinishTimer) { clearTimeout(vmFinishTimer); vmFinishTimer = null; }
}

function startVmTick() {
  stopVmTick();
  vmTickTimer = setTimeout(vmTick, 100);
}

function vmTick() {
  const el = vmEls(playingVm);
  if (!el) { stopVmTick(); return; }
  const p = vmProgress();
  el.fill.style.width = (p * 100) + '%';
  const rem = Math.ceil(vmTotal * (1 - p));
  const text = formatSeconds(rem);
  if (el.dur.textContent !== text) el.dur.textContent = text;
  if (p >= 1) {
    stopVmTick();
    if (vmFinishTimer) clearTimeout(vmFinishTimer);
    // Show "0:00" for about 300ms, then reset fill/label/glyph.
    vmFinishTimer = setTimeout(() => {
      resetVm(playingVm);
      playingVm = null;
      vmFinishTimer = null;
    }, 300);
    return;
  }
  startVmTick();
}

/* ---------- Missed-call badge on the home-screen Phone icon ---------- */

function vmKey(r) { return `${r.name}|${stampOf(r)}`; }

export function updatePhoneBadge() {
  let count = 0;
  for (const r of getRecents()) {
    if (r.missed && !vmSeen.has(vmKey(r))) count++;
  }
  setPhoneBadge(count);
}

function markMissedSeen() {
  for (const r of getRecents()) {
    if (r.missed) vmSeen.add(vmKey(r));
  }
  set('phone-missed-seen-v2', [...vmSeen]);
  updatePhoneBadge();
}

/* ---------- Icons (drawn for this project) ---------- */

const ICON = {
  favorites: '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.8l2.7 5.9 6.4.7-4.8 4.3 1.4 6.3L12 16.7l-5.7 3.3 1.4-6.3L2.9 9.4l6.4-.7z"/></svg>',
  recents: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><path d="M12 6.5V12l3.6 2.2" fill="none" stroke="var(--bar-ink)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  contacts: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="currentColor"/><circle cx="12" cy="9.6" r="3.2" fill="var(--bar-ink)"/><path d="M5.9 17.6c1.1-2.2 3.4-3.4 6.1-3.4s5 1.2 6.1 3.4A8.4 8.4 0 0 1 12 20.4a8.4 8.4 0 0 1-6.1-2.8z" fill="var(--bar-ink)"/></svg>',
  keypad: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6.5" cy="3.8" r="1.9"/><circle cx="12" cy="3.8" r="1.9"/><circle cx="17.5" cy="3.8" r="1.9"/><circle cx="6.5" cy="9.3" r="1.9"/><circle cx="12" cy="9.3" r="1.9"/><circle cx="17.5" cy="9.3" r="1.9"/><circle cx="6.5" cy="14.8" r="1.9"/><circle cx="12" cy="14.8" r="1.9"/><circle cx="17.5" cy="14.8" r="1.9"/><circle cx="12" cy="20.3" r="1.9"/></svg>',
  voicemail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="6.8" cy="11" r="3.6"/><circle cx="17.2" cy="11" r="3.6"/><path d="M6.8 14.6h10.4"/></svg>',
};

const INFO = '<svg viewBox="0 0 24 24"><circle cx="11.5" cy="12.5" r="9.4" fill="none" stroke="currentColor" stroke-width="1.5"/><circle cx="11.5" cy="8" r="1.1" fill="currentColor"/><path d="M11.5 11.2v5.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>';
const SEARCH = '<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const OUT_ARROW = '<svg viewBox="0 0 14 14"><path d="M3.5 10.5l7-7M4.5 3.5h6v6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const HANDSET = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.57 3.6a1 1 0 0 1-.25 1z"/></svg>';


const BACK_ARROW = '<svg viewBox="0 0 12 21"><path d="M10.5 1.5L2 10.5l8.5 9" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const MSG_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3C6.9 3 3 6.6 3 11c0 2.1.9 4 2.4 5.4-.2 1.3-.8 2.5-1.6 3.4a.5.5 0 0 0 .5.8c1.7-.2 3.2-.9 4.3-1.7.9.3 1.9.4 3 .4 5.1 0 9-3.6 9-8S17.1 3 12 3z"/></svg>';
// Reuse the project's own filled handset shape from the keypad call button.
const CALL_ICON = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3 .57 3.6 .57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.57 3.6a1 1 0 0 1-.25 1z"/></svg>';
const VIDEO_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 6h8.5A2.5 2.5 0 0 1 16 8.5v7a2.5 2.5 0 0 1-2.5 2.5H5a3 3 0 0 1-3-3V9a3 3 0 0 1 3-3z"/><path d="M16.8 10.6l3.9-2.5a.6.6 0 0 1 .9.5v6.8a.6.6 0 0 1-.9.5l-3.9-2.5z"/></svg>';
const MAIL_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round"><path d="M21 3L3 10.2l6.9 2.9L12.8 21z"/><path d="M9.9 13.1L21 3"/></svg>';
const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="8" y="5" width="4" height="14" rx="1"/><rect x="16" y="5" width="4" height="14" rx="1"/></svg>';
const DELETE_ICON = '<svg viewBox="0 0 32 24" width="32" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10.5 2.5h16a3 3 0 0 1 3 3v13a3 3 0 0 1-3 3h-16L2.5 12z"/><path d="M15 8.5l8 7M23 8.5l-8 7"/></svg>';

/* ---------- Avatars ---------- */

const TONES = [
  ['#a7b0c4', '#6d7791'],
  ['#c2aea0', '#8a7568'],
  ['#9db8ab', '#667f72'],
  ['#b5a6c4', '#7c6e90'],
];

function avatar(cls, ini, tone) {
  const [a, b] = TONES[(tone || 0) % TONES.length];
  return `<span class="${cls}" style="background:linear-gradient(180deg,${a},${b})">${esc(ini)}</span>`;
}

function iniOf(name) {
  const w = String(name).trim().split(/\s+/);
  return (w[w.length - 1] || '?').charAt(0).toUpperCase();
}

/* ---------- Tab content ---------- */

function infoBtn() {
  return `<span class="phn-info" data-info>${INFO}</span>`;
}

function renderFavorites() {
  const rows = PH.favorites.map((f, i) => `
    <button class="phn-row tall" data-call="${i}" data-src="favorites">
      ${f.avatar ? `<img class="phn-av" src="${esc(f.avatar)}" alt="">` : avatar('phn-av', f.ini || iniOf(f.name), f.tone)}
      <div class="phn-main">
        <div class="phn-top has-info"><b>${esc(f.name)}</b>${infoBtn()}</div>
        <div class="phn-sub">${esc(f.sub)}</div>
      </div>
    </button>`).join('');
  return `<h1 class="large-title">Favorites</h1><div class="phn-list">${rows}</div>`;
}

function renderRecents() {
  const all = getRecents();
  const list = activeFilter === 'missed' ? all.filter((r) => r.missed) : all;
  const rows = list.map((r) => {
    const idx = all.indexOf(r);
    return `
    <button class="phn-row tall phn-rec${r.missed ? ' missed' : ''}" data-call="${idx}" data-src="recents">
      ${r.dir === 'out' ? `<span class="phn-dir">${OUT_ARROW}</span>` : ''}
      <div class="phn-main">
        <div class="phn-top has-info">
          <b>${esc(r.name)}${r.count ? ` (${r.count})` : ''}</b>
          <span class="phn-time">${esc(dayLabel(stampOf(r)))}</span>
          ${infoBtn()}
        </div>
        <div class="phn-sub">${esc(r.sub)}</div>
      </div>
    </button>`;
  }).join('');
  return `
    <h1 class="large-title">Recents</h1>
    <div class="phn-segwrap">
      <div class="phn-seg">
        <button class="${activeFilter === 'all' ? 'on' : ''}" data-f="all">All</button>
        <button class="${activeFilter === 'missed' ? 'on' : ''}" data-f="missed">Missed</button>
      </div>
    </div>
    <div class="phn-list">${rows}</div>`;
}

function renderContacts() {
  const names = PH.contacts.map((c) => c.name).sort((a, b) => a.localeCompare(b));
  const rows = names.map((n) => `
    <button class="phn-row phn-con"><div class="phn-main"><div class="phn-top"><b>${esc(n)}</b></div></div></button>`).join('');
  return `
    <h1 class="large-title">Contacts</h1>
    <div class="search">${SEARCH}<span>Search</span></div>
    <div class="phn-me">
      <img class="phn-av phn-av-lg" src="assets/images/avatar-Xinyu.jpg" alt="Zhou Xinyu">
      <div><b>${esc(PH.me.name)}</b><div class="phn-sub">My Card</div></div>
    </div>
    <div class="phn-list">${rows}</div>`;
}

function renderKeypad() {
  const keys = [
    ['1', ''], ['2', 'ABC'], ['3', 'DEF'],
    ['4', 'GHI'], ['5', 'JKL'], ['6', 'MNO'],
    ['7', 'PQRS'], ['8', 'TUV'], ['9', 'WXYZ'],
    ['*', ''], ['0', '+'], ['#', ''],
  ];
  const btn = (d, l) => {
    const sym = d === '*' || d === '#';
    return `<button class="phn-key${sym ? ' sym' : ''}${d === '*' ? ' star' : ''}" data-key="${d}"><b>${d}</b>${sym ? '' : `<small>${l || '&nbsp;'}</small>`}</button>`;
  };
  return `
    <div class="phn-keypad">
      <div class="phn-dial"><span class="phn-dial-display">${esc(dialed)}</span></div>
      <div class="phn-keys">
        ${keys.map(([d, l]) => btn(d, l)).join('')}
        <button class="phn-callbtn" aria-label="Call">${HANDSET}</button>
        <button class="phn-delete" data-delete aria-label="Delete" style="visibility: hidden">${DELETE_ICON}</button>
      </div>
    </div>`;
}

function renderVoicemail() {
  const rows = PH.voicemail.map((v) => {
    const isOpen = openVms.has(v.name);
    return `
    <div class="phn-vm${isOpen ? ' open' : ''}">
      <button class="phn-row phn-vmrow" data-vm="${esc(v.name)}">
        ${v.unread && !readVms.has(v.name) ? '<span class="phn-unread"></span>' : ''}
        <div class="phn-main">
          <div class="phn-top"><b>${esc(v.name)}</b><span class="phn-time">${esc(dayLabel(stampOf(v)))}</span></div>
          <div class="phn-sub">${esc(v.duration)}</div>
        </div>
      </button>
      <div class="phn-vm-expand">
        <div class="phn-vm-bar">
          <button class="phn-vm-play" data-vm="${esc(v.name)}">${PLAY_ICON}</button>
          <div class="phn-vm-progress"><div class="phn-vm-fill"></div></div>
          <span class="phn-vm-dur">${esc(v.duration)}</span>
        </div>
        <div class="phn-vm-text">
          <div class="phn-vm-label">Transcription</div>
          <div class="phn-vm-body">${esc(v.transcription || '')}</div>
        </div>
      </div>
    </div>`;
  }).join('');
  return `<h1 class="large-title">Voicemail</h1><div class="phn-list">${rows}</div>`;
}

const RENDER = {
  favorites: renderFavorites, recents: renderRecents, contacts: renderContacts,
  keypad: renderKeypad, voicemail: renderVoicemail,
};

function paint(tab) {
  const scroll = q(`.phn-pane[data-tab="${tab}"] .scroll`);
  if (scroll) setHTML(scroll, RENDER[tab]());
}

/* ---------- Tabs ---------- */

function setTab(tab) {
  stopAllVms(); // switching tabs stops and resets voicemail playback
  const leavingKeypad = activeTab === 'keypad' && tab !== 'keypad';
  activeTab = tab;
  qa('.phn-pane').forEach((p) => p.classList.toggle('on', p.dataset.tab === tab));
  qa('.phn-tab').forEach((t) => t.classList.toggle('on', t.dataset.tab === tab));
  if (leavingKeypad) {
    // The typed number does not survive leaving the Keypad tab.
    dialed = '';
    paint('keypad');
  }
  if (tab === 'recents') {
    paint('recents');
    markMissedSeen(); // opening Recents clears the missed-call badge (iOS behavior)
  }
}

function navRight(tab) {
  return (tab === 'favorites' || tab === 'contacts')
    ? `<span class="icon-btn" aria-label="Add">${PLUS}</span>` : '';
}

function shellHTML() {
  const panes = TABS.map((t) => {
    const nav = t === 'keypad' ? '' : `
      <header class="nav">
        <div class="nav-row">
          <div class="nav-l"></div>
          <div class="nav-t">${TITLES[t]}</div>
          <div class="nav-r">${navRight(t)}</div>
        </div>
      </header>`;
    return `<section class="phn-pane${t === activeTab ? ' on' : ''}" data-tab="${t}">${nav}<div class="scroll"></div></section>`;
  }).join('');
  const tabs = TABS.map((t) => `
    <button class="phn-tab${t === activeTab ? ' on' : ''}" data-tab="${t}" aria-label="${TITLES[t]}">
      ${ICON[t]}<span>${TITLES[t]}</span>
    </button>`).join('');
  return `<div class="view phn-view" data-view="phone-shell">${panes}<nav class="phn-tabbar">${tabs}</nav></div>`;
}

/* ---------- Call screen (from capture: row tap / info -> call screen) ---------- */

const CALL_BTNS = [
  ['mute', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none"/><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M4 4l16 16"/></svg>'],
  ['keypad', '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6.5" cy="4" r="1.8"/><circle cx="12" cy="4" r="1.8"/><circle cx="17.5" cy="4" r="1.8"/><circle cx="6.5" cy="9.5" r="1.8"/><circle cx="12" cy="9.5" r="1.8"/><circle cx="17.5" cy="9.5" r="1.8"/><circle cx="6.5" cy="15" r="1.8"/><circle cx="12" cy="15" r="1.8"/><circle cx="17.5" cy="15" r="1.8"/><circle cx="12" cy="20.5" r="1.8"/></svg>'],
  ['speaker', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 9a4.2 4.2 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/></svg>'],
  ['add call', '<svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" fill="none"/></svg>'],
  ['video', '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="3" y="6.5" width="12.5" height="11" rx="2.5"/><path d="M17.5 10.5l3.5-2.2v7.4l-3.5-2.2z"/></svg>'],
  ['contacts', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9.5" fill="currentColor"/><circle cx="12" cy="10" r="3" fill="#2f3a5e"/><path d="M6.6 17.2c1-2 3.1-3 5.4-3s4.4 1 5.4 3A8 8 0 0 1 12 20a8 8 0 0 1-5.4-2.8z" fill="#2f3a5e"/></svg>'],
];

function openCall(name, ini, tone, sub, mode = 'contact') {
  if (callView) return;
  const apps = $('apps');
  if (!apps) return;
  stopCallTimer();
  stopRingback();
  stopAllVms(); // call screen opens: stop and reset voicemail playback
  const isDialed = mode === 'dialed';
  const btns = CALL_BTNS.map(([l, svg]) => `<div class="phn-cb"><span>${svg}</span><em>${l}</em></div>`).join('');
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="view phn-call${isDialed ? ' phn-call-dialed' : ''} fade-in" data-view="phone-call">
      ${isDialed ? `<span class="phn-call-av" style="background:#9aa0a6">#</span>` : avatar('phn-call-av', ini, tone)}
      <div class="phn-call-name">${esc(name)}</div>
      <div class="phn-call-sub">${esc(isDialed ? 'calling…' : sub + ' · voice call…')}</div>
      <div class="phn-call-grid">${btns}</div>
      <button class="phn-end" aria-label="End call"><svg viewBox="0 0 24 24"><path fill="currentColor" transform="rotate(135 12 12)" d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1C10.6 21 3 13.4 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.57 3.6a1 1 0 0 1-.25 1z"/></svg></button>
    </div>`;
  callView = wrap.firstElementChild;
  apps.appendChild(callView);
  setInCall(true);
  callView.querySelector('.phn-end').addEventListener('click', () => endCall({ name, ini, tone, sub }));
  startCallTimer({ name, ini, tone, sub });
  startRingback(); // ringing loops until no answer or hang up
}

function startCallTimer(who) {
  stopCallTimer();
  callTimer = setTimeout(() => {
    callTimer = null;
    noAnswerCall(who);
  }, 6000);
}

function noAnswerCall(who) {
  if (!callView) return;
  const subEl = callView.querySelector('.phn-call-sub');
  if (subEl) subEl.textContent = 'No Answer';
  callView.classList.add('no-answer');
  stopRingback();
  playCallEnd(); // nobody answered
  callTimer = setTimeout(() => {
    callTimer = null;
    endCall(who, true);
  }, 1500);
}

function stopCallTimer() {
  if (callTimer) {
    clearTimeout(callTimer);
    callTimer = null;
  }
}

function endCall(who, quiet = false) {
  if (!callView) return;
  stopCallTimer();
  stopRingback();
  if (!quiet) playCallEnd(); // hung up by the user (the no-answer path already played it)
  playClick();
  const v = callView;
  callView = null;
  v.classList.remove('fade-in');
  v.classList.add('fade-out');
  setInCall(false);
  setTimeout(() => v.remove(), 330);
  // Reference: after hanging up you land on Recents with the call logged at the top.
  const calls = get(CALLS_KEY, []);
  calls.unshift({ name: who.name, sub: who.sub, dir: 'out', ts: nowDate().getTime() });
  set(CALLS_KEY, calls.slice(0, 20));
  activeFilter = 'all';
  setTab('recents');
}

function callTarget(src, idx) {
  if (src === 'favorites') {
    const f = PH.favorites[idx];
    return f && { name: f.name, ini: f.ini || iniOf(f.name), tone: f.tone, sub: f.sub, number: f.number };
  }
  const r = getRecents()[idx];
  if (!r) return null;
  const fav = PH.favorites.find((f) => f.name === r.name);
  return { name: r.name, ini: fav ? (fav.ini || iniOf(r.name)) : iniOf(r.name), tone: fav ? fav.tone : 0, sub: 'mobile', number: r.number };
}

/* ---------- Info page (pushed over the current tab) ---------- */

function renderInfo(contact, sourceTab) {
  const ini = contact.ini || iniOf(contact.name);
  const tone = contact.tone || 0;
  const number = contact.number || '';
  return `
    <div class="view phn-info-view push-in" data-view="phone-info">
      <header class="nav solid">
        <div class="nav-row">
          <div class="nav-l"><button class="back" data-info-back>${BACK_ARROW}<span>${esc(tabTitle(sourceTab))}</span></button></div>
          <div class="nav-t"></div>
          <div class="nav-r"><span class="icon-btn" data-info-edit>Edit</span></div>
        </div>
      </header>
      <div class="scroll">
        <div class="phn-info-body">
          ${contact.avatar ? `<img class="phn-info-avatar" src="${esc(contact.avatar)}" alt="">` : avatar('phn-info-avatar', ini, tone)}
          <div class="phn-info-name">${esc(contact.name)}</div>
          <div class="phn-info-actions">
            <button class="phn-info-action" data-info-msg>${MSG_ICON}<span>message</span></button>
            <button class="phn-info-action" data-info-call>${CALL_ICON}<span>call</span></button>
            <button class="phn-info-action" data-info-video>${VIDEO_ICON}<span>video</span></button>
            <button class="phn-info-action" data-info-mail>${MAIL_ICON}<span>mail</span></button>
          </div>
          <div class="phn-info-card">
            <div class="phn-info-card-label">mobile</div>
            <div class="phn-info-card-number">${esc(number)}</div>
          </div>
        </div>
      </div>
    </div>`;
}

function openInfo(contact, sourceTab) {
  console.log('PHONE-DEBUG openInfo body sourceTab=' + sourceTab + ' contact=' + !!contact);
  if (infoView) return;
  infoSource = sourceTab;
  stopCallTimer();
  stopAllVms(); // info page opens: stop and reset voicemail playback
  const apps = $('apps');
  if (!apps) return;
  const wrap = document.createElement('div');
  wrap.innerHTML = renderInfo(contact, sourceTab);
  infoView = wrap.firstElementChild;
  apps.appendChild(infoView);
  const ini = contact.ini || iniOf(contact.name);
  const tone = contact.tone || 0;
  infoView.querySelector('[data-info-back]').addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation(); closeInfo();
  });
  infoView.querySelector('[data-info-edit]').addEventListener('click', (e) => {
    e.preventDefault(); e.stopPropagation();
  });
  const conv = STORY.apps?.sms?.find((c) => c.with === contact.name);
  infoView.querySelectorAll('[data-info-msg], [data-info-call], [data-info-video], [data-info-mail]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (btn.matches('[data-info-msg]') && conv) { openApp('messages', conv.id); return; }
      if (btn.matches('[data-info-call]')) { playClick(); openCall(contact.name, ini, tone, 'mobile'); return; }
    });
  });
}

function closeInfo() {
  if (!infoView) return;
  infoView.classList.remove('push-in');
  infoView.classList.add('pop-out');
  setTimeout(() => { infoView.remove(); infoView = null; }, 330);
}

/* ---------- Wiring (one delegated listener per pane / bar) ---------- */

function wire() {
  qa('.phn-tab').forEach((t) => t.addEventListener('click', () => {
    if (t.dataset.tab === activeTab) return;
    playClick();
    setTab(t.dataset.tab);
  }));

  qa('.phn-pane').forEach((pane) => {
    const scroll = pane.querySelector('.scroll');
    const nav = pane.querySelector('.nav');
    if (nav) {
      // Small nav title fades in once the large title has scrolled away.
      scroll.addEventListener('scroll', () => nav.classList.toggle('scrolled', scroll.scrollTop > 36), { passive: true });
    }
    scroll.addEventListener('click', (e) => {
      const seg = e.target.closest('.phn-seg button');
      if (seg) {
        playClick();
        activeFilter = seg.dataset.f;
        paint('recents');
        return;
      }
      // (i) info button: opens the contact info page, not the call screen
      const infoBtn = e.target.closest('[data-info]');
      if (infoBtn) {
        const row = infoBtn.closest('[data-call]');
        if (row) {
          const src = row.dataset.src;
          const idx = Number(row.dataset.call);
          let contact;
          if (src === 'favorites') {
            contact = PH.favorites[idx];
          } else {
            const r = getRecents()[idx];
            contact = r ? (PH.contacts.find((c) => c.name === r.name) || { name: r.name, number: r.number }) : null;
          }
          if (contact) { console.log('PHONE-DEBUG infoBranch src=' + src + ' idx=' + idx + ' contact=' + !!contact); playClick(); openInfo(contact, src); }
        }
        return;
      }
      const row = e.target.closest('[data-call]');
      if (row) {
        const t = callTarget(row.dataset.src, Number(row.dataset.call));
        if (t) { playClick(); openCall(t.name, t.ini, t.tone, t.sub); }
        return;
      }
      // Contacts rows: tap opens the contact info page
      const conRow = e.target.closest('.phn-con');
      if (conRow) {
        const nameEl = conRow.querySelector('.phn-top b');
        if (nameEl) {
          const c = PH.contacts.find((x) => x.name === nameEl.textContent);
          if (c) { playClick(); openInfo(c, 'contacts'); }
        }
        return;
      }
      // Keypad digit keys: accumulate dialed digits in the reserved display area
      const key = e.target.closest('.phn-key');
      if (key) {
        playClick();
        const d = key.dataset.key;
        if ((d >= '0' && d <= '9') || d === '*' || d === '#') {
          // E.164 cap: a real number never exceeds 15 digits. Extra presses do nothing.
          if (dialed.length < 15) dialed += d;
          refreshDial(pane);
        }
        return;
      }
      // Keypad delete: remove the last digit, update in place; never repaint the keypad.
      const del = e.target.closest('.phn-delete[data-delete]');
      if (del) {
        playClick();
        dialed = dialed.slice(0, -1);
        refreshDial(pane);
        return;
      }
      // Green call button: dial the accumulated number
      const callBtn = e.target.closest('.phn-callbtn');
      if (callBtn) {
        playClick();
        if (dialed) {
          openCall(dialed, '#', 0, 'calling…', 'dialed');
        }
        return;
      }
      // Voicemail rows: toggle the expanded block in place, no repaint
      const vmBtn = e.target.closest('.phn-vmrow[data-vm]');
      if (vmBtn) {
        playClick();
        const name = vmBtn.dataset.vm;
        const vm = vmBtn.closest('.phn-vm');
        const isOpen = vm.classList.toggle('open');
        if (!isOpen && playingVm === name) resetVm(name);
        return;
      }
      // Voicemail play/pause: visual progress bar only, no repaint, no audio
      const vmPlay = e.target.closest('.phn-vm-play[data-vm]');
      if (vmPlay) {
        playClick();
        const name = vmPlay.dataset.vm;
        if (playingVm === name && !vmPaused) pauseVm(name);
        else playVm(name);
        return;
      }
    });
  });
}

// Keypad display + delete-button visibility, updated in place (no repaint).
function refreshDial(pane) {
  const display = pane.querySelector('.phn-dial-display');
  if (display) display.textContent = dialed;
  const del = pane.querySelector('.phn-delete');
  if (del) del.style.visibility = dialed ? 'visible' : 'hidden';
}

/* ---------- App entry ---------- */

export function phoneApp() {
  const apps = $('apps');
  if (!apps) return;
  activeTab = 'recents';
  activeFilter = 'all';
  callView = null;
  infoView = null;
  dialed = '';
  openVms = new Set();
  stopCallTimer();
  stopRingback();
  setInCall(false);

  setHTML(apps, shellHTML());
  TABS.forEach(paint);
  wire();

  stopAllVms(); // app reopened: reset any leftover voicemail playback state
  markMissedSeen(); // Phone opens on Recents: clear the missed-call badge right away

  setPhoneContext('app');
  setForegroundApp('phone');
}

/**
 * Start a call from another app (the Messages thread call button): opens the Phone app and shows
 * the dialing screen, the same as dialing the number on the keypad.
 */
export function callFromMessages(number) {
  phoneApp();
  openCall(number, '#', 0, 'calling…', 'dialed');
}