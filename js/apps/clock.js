/* ============================================================
   Clock App (Konek) — World Clock + Alarms
   ============================================================ */

import { $, q, qa, setHTML, setPhoneContext } from '../core/render.js';
import { get, set } from '../core/storage.js';
import { playClick } from '../core/audio.js';
import { STORY } from '../data/story.js';
import { setForegroundApp, getForegroundApp } from '../core/app.js';
import { showStopwatch, showTimer, stopExtra } from './clock-extra.js';

const ALARMS_KEY = 'clock-alarms'; // stored as 'drb:clock-alarms'

let clockTimer = null;
let activeTab = 'alarm'; // opens on Alarms tab per spec

/* ---------- Time helpers ---------- */

function fmtTime(date, tz) {
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: tz,
  }).format(date);
}

function fmtSublabel(tz) {
  const now = new Date();

  // Day relativity: compare target city's date with device's local date
  const nowDateStr = now.toLocaleDateString('en-US');
  const targetDateStr = now.toLocaleDateString('en-US', { timeZone: tz });

  let dayRel;
  if (targetDateStr === nowDateStr) dayRel = 'Today';
  else {
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (targetDateStr === yesterday.toLocaleDateString('en-US')) dayRel = 'Yesterday';
    else {
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      if (targetDateStr === tomorrow.toLocaleDateString('en-US')) dayRel = 'Tomorrow';
      else dayRel = targetDateStr;
    }
  }

  // Hour diff: compare target city's local time with device's local time
  const targetParts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(now);
  const targetH = parseInt(targetParts.find((p) => p.type === 'hour').value, 10);
  const targetM = parseInt(targetParts.find((p) => p.type === 'minute').value, 10);
  const deviceH = now.getHours();
  const deviceM = now.getMinutes();

  let diffMinutes = (targetH * 60 + targetM) - (deviceH * 60 + deviceM);
  // Adjust for day change
  if (dayRel === 'Tomorrow') diffMinutes += 24 * 60;
  else if (dayRel === 'Yesterday') diffMinutes -= 24 * 60;

  const diffHours = Math.round(diffMinutes / 60);

  let diffStr;
  if (diffHours === 0) diffStr = '+0HRS';
  else if (diffHours > 0) diffStr = `+${diffHours}HRS`;
  else diffStr = `${diffHours}HRS`;

  return `${dayRel}, ${diffStr}`;
}

/* ---------- Rendering ---------- */

function renderWorldClock() {
  const scroll = q('.clk-scroll');
  if (!scroll) return;
  const rows = STORY.apps.clock.worldClocks.map((wc) => {
    const now = new Date();
    return `
      <div class="clk-wc">
        <div>
          <small>${fmtSublabel(wc.tz)}</small>
          <b>${wc.city}</b>
        </div>
        <span>${fmtTime(now, wc.tz)}</span>
      </div>
    `;
  }).join('');
  setHTML(scroll, `<h1 class="clk-large-title">World Clock</h1>${rows}`);
}

function renderAlarms() {
  const scroll = q('.clk-scroll');
  if (!scroll) return;
  const alarms = STORY.apps.clock.alarms;
  const saved = get(ALARMS_KEY) || {};

  const rows = alarms.map((a) => {
    const enabled = saved[a.id] !== undefined ? saved[a.id] : a.enabled;
    const cls = enabled ? 'clk-al' : 'clk-al off';
    const swCls = enabled ? 'clk-switch on' : 'clk-switch';
    return `
      <div class="${cls}" data-id="${a.id}">
        <div>
          <b>${fmtAlarmTime(a.time)}</b>
          <span>${a.label}</span>
        </div>
        <button class="${swCls}" data-id="${a.id}" aria-label="${a.label}"></button>
      </div>
    `;
  }).join('');
  setHTML(scroll, `<h1 class="clk-large-title">Alarms</h1>${rows}`);
}

function fmtAlarmTime(hhmm) {
  const [hh, mm] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(hh, mm, 0, 0);
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(d);
}

/* ---------- Tab switching ---------- */

function setTab(tab) {
  activeTab = tab;
  qa('.clk-tab').forEach((t) => {
    if (t.dataset.t === tab) t.classList.add('on');
    else t.classList.remove('on');
  });
  const navTitle = q('.clk-nav-t');
  if (navTitle) navTitle.textContent = tab === 'world' ? 'World Clock' : 'Alarms';
  const content = q('.clk-view-content');
  if (content) content.classList.toggle('clk-bare', tab === 'stopwatch' || tab === 'timer');
  stopExtra();
  const scroll = q('.clk-scroll');
  if (scroll) scroll.scrollTop = 0;
  if (navTitle) navTitle.style.opacity = '0';
  if (tab === 'world') renderWorldClock();
  else if (tab === 'stopwatch') showStopwatch(scroll);
  else if (tab === 'timer') showTimer(scroll);
  else renderAlarms();
}

/* ---------- Alarm toggle ---------- */

function setupAlarmHandlers() {
  const scroll = q('.clk-scroll');
  if (!scroll) return;
  scroll.addEventListener('click', (e) => {
    const btn = e.target.closest('.clk-switch');
    if (!btn) return;
    const id = Number(btn.dataset.id);
    const saved = get(ALARMS_KEY) || {};
    const currently = saved[id] !== undefined ? saved[id] :
      (STORY.apps.clock.alarms.find((a) => a.id === id) || {}).enabled;
    saved[id] = !currently;
    set(ALARMS_KEY, saved);
    playClick();
    renderAlarms();
  });
}

/* ---------- Time update loop ---------- */

function startClock() {
  if (clockTimer) return;
  scheduleTick();
}

function scheduleTick() {
  clockTimer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
}

function tick() {
  clockTimer = null;
  if (getForegroundApp() !== 'clock') return;
  if (activeTab === 'world') renderWorldClock();
  scheduleTick();
}

function stopClock() {
  if (clockTimer) {
    clearTimeout(clockTimer);
    clockTimer = null;
  }
}

/* ---------- App entry ---------- */

export function clockApp() {
  const apps = $('apps');
  if (!apps) return;

  setHTML(apps, `
    <div class="clk-view">
      <div class="clk-tab-host">
        <div class="clk-view-content">
          <header class="clk-nav">
            <div class="clk-nav-row">
              <div class="clk-nav-l"></div>
              <div class="clk-nav-t">Alarms</div>
              <div class="clk-nav-r">
                <span class="clk-icon-btn" aria-label="Add alarm">
                  <svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"></path></svg>
                </span>
              </div>
            </div>
          </header>
          <div class="clk-scroll"></div>
        </div>
        <nav class="clk-tabbar">
          <button class="clk-tab" data-t="world" aria-label="World Clock">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"></circle><path d="M3 12h18M12 3c2.5 2.7 3.7 5.7 3.7 9s-1.2 6.3-3.7 9c-2.5-2.7-3.7-5.7-3.7-9S9.5 5.7 12 3z" fill="none" stroke="currentColor" stroke-width="1.7"></path></svg>
            <span>World Clock</span>
          </button>
          <button class="clk-tab on" data-t="alarm" aria-label="Alarms">
            <svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"></path></svg>
            <span>Alarms</span>
          </button>
          <button class="clk-tab" data-t="stopwatch" aria-label="Stopwatch">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" stroke-width="1.8"></circle><path d="M12 13.5V9.5M10 3h4M12 3v3M18.2 7.3l1.4-1.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg>
            <span>Stopwatch</span>
          </button>
          <button class="clk-tab" data-t="timer" aria-label="Timers">
            <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"></circle><path d="M12 12V6.5M12 12l4.2 2.4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg>
            <span>Timers</span>
          </button>
        </nav>
      </div>
    </div>
  `);

  setPhoneContext('app');
  setForegroundApp('clock');

  const scroll = q('.clk-scroll');
  const navTitle = q('.clk-nav-t');

  // Small nav title is hidden at rest and fades in once the scroll area has
  // scrolled past the large title (reference: hidden until scrolled under header).
  if (scroll && navTitle) {
    const headerHeight = 95; // .clk-nav height
    function updateNavTitle() {
      const largeTitle = q('.clk-large-title', scroll);
      const threshold = Math.max(0, (largeTitle && largeTitle.offsetHeight) - headerHeight);
      navTitle.style.opacity = scroll.scrollTop > threshold ? '1' : '0';
    }
    scroll.addEventListener('scroll', updateNavTitle, { passive: true });
    updateNavTitle();
  }

  // Wire tab clicks
  qa('.clk-tab').forEach((t) => {
    t.addEventListener('click', () => {
      playClick();
      setTab(t.dataset.t);
    });
  });

  // Initial render (opens on Alarms tab per spec)
  setTab('alarm');
  setupAlarmHandlers();
  startClock();
}
