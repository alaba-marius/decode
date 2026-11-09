// js/apps/clock-extra.js
// Clock app: Stopwatch and Timer tabs (iOS 15/16 look). Used by js/apps/clock.js.
// State lives at module level, so a running stopwatch or timer keeps going while the app is closed.

import { $, q, qa } from '../core/render.js';
import { playAlarm } from '../core/audio.js';
import { getForegroundApp } from '../core/app.js';

const ROW = 34; // height of one picker row in px (must match css/apps-clock2.css)

/* ---------- State ---------- */

const sw = { running: false, start: 0, base: 0, lapStart: 0, laps: [] };
const tm = { mode: 'idle', picks: [0, 1, 0], total: 0, endTs: 0, left: 0 }; // mode: idle | running | paused

let gen = 0;   // bumped every time a tab is shown, so an old animation loop stops itself
let view = ''; // 'stopwatch' | 'timer' | ''

const root = () => $('apps');
const el = (sel) => q(sel, root());

/* ---------- Formatting ---------- */

const p2 = (n) => String(n).padStart(2, '0');

function fmtSw(ms) {
  const cs = Math.floor(ms / 10) % 100;
  const s = Math.floor(ms / 1000) % 60;
  const m = Math.floor(ms / 60000) % 60;
  const h = Math.floor(ms / 3600000);
  return (h > 0 ? h + ':' + p2(m) : p2(m)) + ':' + p2(s) + '.' + p2(cs);
}

function fmtTm(ms) {
  const t = Math.ceil(ms / 1000);
  const h = Math.floor(t / 3600);
  const m = Math.floor(t / 60) % 60;
  const s = t % 60;
  return h > 0 ? h + ':' + p2(m) + ':' + p2(s) : m + ':' + p2(s);
}

function swElapsed() { return sw.base + (sw.running ? Date.now() - sw.start : 0); }
function tmLeft() { return tm.mode === 'running' ? Math.max(0, tm.endTs - Date.now()) : tm.left; }

/* ---------- Animation loop (runs only while one of these tabs is on screen) ---------- */

function loop(myGen) {
  if (myGen !== gen || getForegroundApp() !== 'clock') return;
  if (view === 'stopwatch') updateStopwatch();
  else if (view === 'timer') updateTimerRing();
  requestAnimationFrame(() => loop(myGen));
}

export function stopExtra() {
  gen++;
  view = '';
}

function begin(name) {
  gen++;
  view = name;
  const myGen = gen;
  requestAnimationFrame(() => loop(myGen));
}

/* ---------- Stopwatch ---------- */

function lapRows() {
  const cur = swElapsed() - sw.lapStart;
  const rows = [];
  if (swElapsed() > 0) rows.push({ n: sw.laps.length + 1, t: cur, cur: true });
  sw.laps.forEach((t, i) => rows.push({ n: sw.laps.length - i, t, cur: false }));
  let best = -1, worst = -1;
  if (sw.laps.length >= 2) {
    best = Math.min(...sw.laps);
    worst = Math.max(...sw.laps);
  }
  return rows.map((r) => {
    const cls = !r.cur && r.t === best ? ' best' : !r.cur && r.t === worst ? ' worst' : '';
    return '<div class="clk-lap' + cls + '"><span>Lap ' + r.n + '</span><span' + (r.cur ? ' class="clk-lap-cur"' : '') + '>' + fmtSw(r.t) + '</span></div>';
  }).join('');
}

function swButtons() {
  const started = swElapsed() > 0;
  const left = sw.running
    ? '<button class="clk-rb grey" data-act="sw-lap">Lap</button>'
    : started
      ? '<button class="clk-rb grey" data-act="sw-reset">Reset</button>'
      : '<button class="clk-rb grey dis" data-act="sw-lap" disabled>Lap</button>';
  const right = sw.running
    ? '<button class="clk-rb red" data-act="sw-toggle">Stop</button>'
    : '<button class="clk-rb green" data-act="sw-toggle">Start</button>';
  return left + right;
}

function drawStopwatch() {
  const btns = el('.clk-sw-btns');
  if (btns) btns.innerHTML = swButtons();
  const laps = el('.clk-laps');
  if (laps) laps.innerHTML = lapRows();
  updateStopwatch();
}

function updateStopwatch() {
  const t = el('.clk-sw-time');
  if (t) t.textContent = fmtSw(swElapsed());
  const cur = el('.clk-lap-cur');
  if (cur) cur.textContent = fmtSw(swElapsed() - sw.lapStart);
}

export function showStopwatch(scroll) {
  scroll.innerHTML = '<div class="clk-pane"><div class="clk-sw-time">00:00.00</div><div class="clk-sw-btns"></div><div class="clk-laps"></div></div>';
  q('.clk-pane', scroll).addEventListener('click', onStopwatchClick);
  drawStopwatch();
  begin('stopwatch');
}

function onStopwatchClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act;
  if (act === 'sw-toggle') {
    if (sw.running) { sw.base += Date.now() - sw.start; sw.running = false; }
    else { sw.start = Date.now(); sw.running = true; }
  } else if (act === 'sw-lap') {
    const total = swElapsed();
    sw.laps.unshift(total - sw.lapStart);
    sw.lapStart = total;
  } else if (act === 'sw-reset') {
    sw.base = 0; sw.lapStart = 0; sw.laps = []; sw.running = false;
  }
  drawStopwatch();
}

/* ---------- Timer ---------- */

const RING_R = 130;
const RING_C = 2 * Math.PI * RING_R;

function wheelHtml(max, label, value) {
  let items = '';
  for (let i = 0; i <= max; i++) items += '<div>' + i + '</div>';
  return '<div class="clk-col"><div class="clk-wheel" data-max="' + max + '" data-v="' + value + '">' + items + '</div><span class="clk-wlab">' + label + '</span></div>';
}

function pickerHtml() {
  const zero = tm.picks.every((v) => v === 0);
  return '<div class="clk-pk"><div class="clk-pk-band"></div>' +
    wheelHtml(23, 'hours', tm.picks[0]) + wheelHtml(59, 'min', tm.picks[1]) + wheelHtml(59, 'sec', tm.picks[2]) + '</div>' +
    '<div class="clk-sw-btns"><button class="clk-rb grey" data-act="tm-cancel">Cancel</button>' +
    '<button class="clk-rb green' + (zero ? ' dis' : '') + '" data-act="tm-start"' + (zero ? ' disabled' : '') + '>Start</button></div>' +
    '<div class="clk-end"><span>When Timer Ends</span><span class="clk-end-v">Radar<svg viewBox="0 0 8 13"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></span></div>';
}

function runningHtml() {
  const end = new Date(Date.now() + tmLeft());
  const endTxt = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }).format(end);
  return '<div class="clk-ring"><svg viewBox="0 0 300 300"><circle class="clk-ring-bg" cx="150" cy="150" r="' + RING_R + '"></circle>' +
    '<circle class="clk-ring-fg" cx="150" cy="150" r="' + RING_R + '" stroke-dasharray="' + RING_C.toFixed(2) + '" stroke-dashoffset="0"></circle></svg>' +
    '<div class="clk-ring-in"><div class="clk-ring-t">0:00</div><div class="clk-ring-end"><svg viewBox="0 0 24 24"><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"></path></svg><span>' + endTxt + '</span></div></div></div>' +
    '<div class="clk-sw-btns"><button class="clk-rb grey" data-act="tm-cancel">Cancel</button>' +
    (tm.mode === 'running'
      ? '<button class="clk-rb orange" data-act="tm-pause">Pause</button>'
      : '<button class="clk-rb green" data-act="tm-resume">Resume</button>') + '</div>' +
    '<div class="clk-end"><span>When Timer Ends</span><span class="clk-end-v">Radar<svg viewBox="0 0 8 13"><path d="M1.5 1.5 6.5 6.5 1.5 11.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"></path></svg></span></div>';
}

function updateTimerRing() {
  if (tm.mode === 'idle') return;
  const left = tmLeft();
  if (tm.mode === 'running' && left <= 0) { finishTimer(); return; }
  const t = el('.clk-ring-t');
  if (t) t.textContent = fmtTm(left);
  const fg = el('.clk-ring-fg');
  if (fg && tm.total > 0) fg.setAttribute('stroke-dashoffset', (RING_C * (1 - left / tm.total)).toFixed(2));
}

function finishTimer() {
  tm.mode = 'idle';
  playAlarm();
  drawTimer();
}

function drawTimer() {
  const pane = el('.clk-pane');
  if (!pane) return;
  pane.innerHTML = tm.mode === 'idle' ? pickerHtml() : runningHtml();
  if (tm.mode === 'idle') wirePicker(pane); else updateTimerRing();
}

export function showTimer(scroll) {
  if (tm.mode === 'running' && tmLeft() <= 0) tm.mode = 'idle'; // it ran out while the tab was closed
  scroll.innerHTML = '<div class="clk-pane"></div>';
  q('.clk-pane', scroll).addEventListener('click', onTimerClick);
  drawTimer();
  begin('timer');
}

function onTimerClick(e) {
  const b = e.target.closest('[data-act]');
  if (!b || b.disabled) return;
  const act = b.dataset.act;
  if (act === 'tm-start') {
    tm.total = (tm.picks[0] * 3600 + tm.picks[1] * 60 + tm.picks[2]) * 1000;
    if (tm.total <= 0) return;
    tm.endTs = Date.now() + tm.total;
    tm.mode = 'running';
  } else if (act === 'tm-pause') {
    tm.left = tmLeft();
    tm.mode = 'paused';
  } else if (act === 'tm-resume') {
    tm.endTs = Date.now() + tm.left;
    tm.mode = 'running';
  } else if (act === 'tm-cancel') {
    tm.mode = 'idle';
  }
  drawTimer();
}

/* ---------- Picker wheels (touch/trackpad scroll natively; the mouse can drag) ---------- */

function wirePicker(pane) {
  qa('.clk-wheel', pane).forEach((w, i) => {
    w.scrollTop = Number(w.dataset.v) * ROW;
    w.addEventListener('scroll', () => {
      const max = Number(w.dataset.max);
      const v = Math.max(0, Math.min(max, Math.round(w.scrollTop / ROW)));
      if (v !== tm.picks[i]) {
        tm.picks[i] = v;
        const start = q('[data-act="tm-start"]', pane);
        const zero = tm.picks.every((n) => n === 0);
        if (start) { start.disabled = zero; start.classList.toggle('dis', zero); }
      }
    }, { passive: true });
    let down = false, y0 = 0, s0 = 0;
    w.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse') return;
      down = true; y0 = e.clientY; s0 = w.scrollTop;
      w.style.scrollSnapType = 'none';
      w.setPointerCapture(e.pointerId);
    });
    w.addEventListener('pointermove', (e) => {
      if (down) w.scrollTop = s0 - (e.clientY - y0);
    });
    const end = () => {
      if (!down) return;
      down = false;
      w.scrollTo({ top: Math.round(w.scrollTop / ROW) * ROW, behavior: 'smooth' });
      setTimeout(() => { w.style.scrollSnapType = ''; }, 250);
    };
    w.addEventListener('pointerup', end);
    w.addEventListener('pointercancel', end);
  });
}
