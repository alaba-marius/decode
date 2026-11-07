// js/apps/home.js
// Apple Home (smart-home app): thermostat, CCTV camera with recordings, door lock, light, motion sensor.
// All content comes from STORY.apps.home (js/data/story.js).

import { $, q, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { setForegroundApp } from '../core/app.js';

// Look up ids only inside the live app (the app switcher keeps a snapshot copy with the same ids).
const h = (id) => document.querySelector('#apps #' + id);

const I = {
  snow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 3.6l3 2.4 3-2.4M9 20.4l3-2.4 3 2.4M3.4 10.2l3.6.8-.8 3.6M20.6 13.8 17 13l.8-3.6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="4.5" y="10.5" width="15" height="11" rx="2.6"/><path d="M8 10.5V7.8a4 4 0 0 1 8 0v2.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  unlock: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="4.5" y="10.5" width="15" height="11" rx="2.6"/><path d="M8 10.5V7.8a4 4 0 0 1 7.6-1.7" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  bulb: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.5a6.6 6.6 0 0 0-3.6 12.1c.7.5 1.1 1.2 1.1 2V18h5v-1.4c0-.8.4-1.5 1.1-2A6.6 6.6 0 0 0 12 2.5z"/><rect x="9.5" y="19" width="5" height="2.4" rx="1.2"/></svg>',
  motion: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.6" r="2"/><path d="m9.5 21l2-6.5-2.6-2.4 1.4-4.6 4.2 1.8 2.2 3.4M7 11.2l2.3-3M12 14.5l3.8 6.5"/></svg>',
  camera: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 7.6A2.6 2.6 0 0 1 5.6 5h8.2a2.6 2.6 0 0 1 2.6 2.6v8.8A2.6 2.6 0 0 1 13.8 19H5.6A2.6 2.6 0 0 1 3 16.4z"/><path d="m17.6 10.6l3.7-2.3a.6.6 0 0 1 .9.5v6.4a.6.6 0 0 1-.9.5l-3.7-2.3z"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  house: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3 2.8 11a.8.8 0 0 0 .5 1.4H5V20a1.5 1.5 0 0 0 1.5 1.5h3.2v-6a1 1 0 0 1 1-1h2.6a1 1 0 0 1 1 1v6h3.2A1.5 1.5 0 0 0 19 20v-7.6h1.7a.8.8 0 0 0 .5-1.4z"/></svg>',
  back: '<svg viewBox="0 0 10 17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8.6 1.5 2 8.5l6.6 7"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="m6 6 12 12M18 6 6 18"/></svg>',
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.6v14.8a1 1 0 0 0 1.5 .9l12-7.4a1 1 0 0 0 0-1.8l-12-7.4A1 1 0 0 0 7 4.6z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="1.4"/><rect x="14" y="4" width="5" height="16" rx="1.4"/></svg>',
  replay: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v4.6h4.6"/></svg>',
};

// Placeholder CCTV room (swap for a real picture later: see the note in apps-home.css)
const ROOM = `<svg class="hm-room" viewBox="0 0 320 240" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
  <defs>
    <linearGradient id="hmWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34403b"/><stop offset="1" stop-color="#252c29"/></linearGradient>
    <linearGradient id="hmFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#202623"/><stop offset="1" stop-color="#141816"/></linearGradient>
    <linearGradient id="hmDoor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5b6e65"/><stop offset="1" stop-color="#3f4e47"/></linearGradient>
    <radialGradient id="hmGlow" cx="0.5" cy="0.2" r="0.8"><stop offset="0" stop-color="#7d9488" stop-opacity=".45"/><stop offset="1" stop-color="#7d9488" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="320" height="240" fill="url(#hmWall)"/>
  <polygon points="0,150 320,150 320,240 0,240" fill="url(#hmFloor)"/>
  <rect y="146" width="320" height="6" fill="#1a1f1c"/>
  <rect x="150" y="40" width="54" height="50" rx="2" fill="#41524a"/><path d="M177 40v50M150 65h54" stroke="#222925" stroke-width="3"/>
  <rect x="222" y="34" width="62" height="114" fill="#222925"/><rect x="227" y="39" width="52" height="109" fill="url(#hmDoor)"/>
  <rect x="14" y="104" width="118" height="46" rx="10" fill="#171b19"/><rect x="14" y="88" width="118" height="30" rx="12" fill="#1c211f"/><rect x="22" y="146" width="6" height="8" fill="#0f1211"/><rect x="118" y="146" width="6" height="8" fill="#0f1211"/>
  <rect x="150" y="128" width="46" height="22" rx="3" fill="#191d1b"/>
  <polygon points="227,148 279,148 300,240 200,240" fill="#7d9488" opacity=".10"/>
  <rect width="320" height="240" fill="url(#hmGlow)"/>
</svg>`;

const SHADOW = '<svg class="hm-shadow" viewBox="0 0 60 150" aria-hidden="true"><circle cx="30" cy="17" r="12.5"/><path d="M11 150V62c0-14 8-25 19-25s19 11 19 25v88z"/></svg>';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

function stamp(d, offsetSec = 0) {
  const t = new Date(d.getTime() + offsetSec * 1000);
  return `${MON[t.getMonth()]} ${pad(t.getDate())} ${t.getFullYear()}  ${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
}

function feedHtml(camName) {
  return `<div class="hm-feed">${ROOM}${SHADOW}<div class="hm-scan"></div><div class="hm-vig"></div><span class="hm-ts"></span><span class="hm-tag">${esc(camName)}</span></div>`;
}

/* ---------- App entry ---------- */

let cfg = null;
let view = 'main';
let rafId = 0;
let tempTimer = 0;
let lightsOn = false;

export function homeApp() {
  const apps = $('apps');
  if (!apps) return;
  cfg = (STORY.apps && STORY.apps.home) || {};
  view = 'main';
  lightsOn = (cfg.devices || []).some((d) => d.type === 'light' && d.state === 'On');
  setHTML(apps, '<div class="hm" id="hm"></div>');
  h('hm').addEventListener('click', onMainClick);
  setPhoneContext('app');
  setForegroundApp('homekit');
  render();
}

function stop() {
  cancelAnimationFrame(rafId);
  clearTimeout(tempTimer);
}

function render() {
  const root = h('hm');
  if (!root) return;
  stop();
  root.innerHTML = view === 'camera' ? cameraHtml() : mainHtml();
  if (view === 'camera') wireCamera(root); else wireMain(root);
}

/* ---------- Main screen ---------- */

function deviceState(d) {
  if (d.type === 'light') return lightsOn ? 'On' : 'Off';
  return d.state;
}

function tileHtml(d) {
  const st = deviceState(d);
  const on = (d.type === 'light' && lightsOn) || d.type === 'thermostat';
  const warn = d.type === 'lock' && st === 'Unlocked';
  const icon = d.type === 'lock' ? (st === 'Unlocked' ? I.unlock : I.lock) : d.type === 'light' ? I.bulb : d.type === 'motion' ? I.motion : I.snow;
  return `<button class="hm-tile ${on ? 'on' : ''} ${warn ? 'warn' : ''} t-${d.type}" data-dev="${esc(d.id)}"><span class="hm-tic">${icon}</span><span class="hm-tn">${esc(d.name)}</span><span class="hm-ts2">${esc(st)}</span><span class="hm-tr">${esc(d.room || '')}</span></button>`;
}

function mainHtml() {
  const th = cfg.thermostat || {};
  const cam = cfg.camera || {};
  const devices = [{ id: 'thermostat', type: 'thermostat', name: th.name || 'Thermostat', room: th.room, state: `${th.mode || 'Cooling'} to ${th.target}°` }, ...(cfg.devices || [])];
  const unlocked = (cfg.devices || []).filter((d) => d.type === 'lock' && d.state === 'Unlocked').length;
  const lights = lightsOn ? 'On' : 'Off';
  const act = (cfg.activity || []).map((a) => `<div class="hm-act ${a.clip ? 'has-clip' : ''}" ${a.clip ? `data-clip="${esc(a.clip)}"` : ''}><span class="hm-at">${esc(a.time)}</span><span class="hm-atx">${esc(a.text)}</span>${a.clip ? `<span class="hm-play">${I.play}</span>` : ''}</div>`).join('');
  return `
    <div class="hm-scroll">
      <div class="hm-top"><h1 class="hm-title">${esc(cfg.name || 'Home')}</h1><span class="hm-btns"><button class="hm-rb" aria-label="Add">${I.plus}</button><button class="hm-rb" aria-label="Home settings">${I.house}</button></span></div>
      <div class="hm-chips">
        <span class="hm-chip c-cool">${I.snow}<b>Climate</b><i>${esc(th.temp)}° Cooling</i></span>
        <span class="hm-chip ${unlocked ? 'c-warn' : ''}">${unlocked ? I.unlock : I.lock}<b>Security</b><i>${unlocked ? unlocked + ' Unlocked' : 'Locked'}</i></span>
        <span class="hm-chip">${I.bulb}<b>Lights</b><i id="hmChipLights">${lights}</i></span>
      </div>
      <h2 class="hm-sec">Cameras</h2>
      <button class="hm-camtile" data-open="camera">${feedHtml(cam.room || 'Camera')}<span class="hm-live"><i></i>Live</span><span class="hm-camname">${esc(cam.name || 'Camera')}</span></button>
      <h2 class="hm-sec">Favorite Accessories</h2>
      <div class="hm-grid">${devices.map(tileHtml).join('')}</div>
      <h2 class="hm-sec">Recent Activity</h2>
      <div class="hm-card">${act || '<div class="hm-empty">No recent activity</div>'}</div>
    </div>
    <div class="hm-sheet-wrap" id="hmSheet" hidden></div>`;
}

function wireMain(root) {
  tickFeeds(root, null);
}

// One delegated click handler on #hm (added once in homeApp); it only reacts on the main screen.
function onMainClick(e) {
  if (view !== 'main') return;
  const open = e.target.closest('[data-open="camera"]');
  if (open) { view = 'camera'; render(); return; }
  const clip = e.target.closest('[data-clip]');
  if (clip) { view = 'camera'; render(); playClip(clip.dataset.clip); return; }
  const tile = e.target.closest('.hm-tile');
  if (!tile) return;
  const id = tile.dataset.dev;
  if (id === 'thermostat') { openThermostat(); return; }
  const d = (cfg.devices || []).find((x) => x.id === id);
  if (d && d.type === 'light') {
    lightsOn = !lightsOn;
    tile.classList.toggle('on', lightsOn);
    q('.hm-ts2', tile).textContent = lightsOn ? 'On' : 'Off';
    const chip = h('hmChipLights');
    if (chip) chip.textContent = lightsOn ? 'On' : 'Off';
  }
}

/* ---------- Thermostat sheet ---------- */

const ARC_LEN = 565; // length of the 270-degree dial arc (r = 120)

function dialOffset(t) {
  const f = Math.max(0, Math.min(1, (t - 10) / 20)); // 10..30 degrees
  return ARC_LEN * (1 - f);
}

function openThermostat() {
  const th = cfg.thermostat || {};
  const sheet = h('hmSheet');
  if (!sheet) return;
  sheet.hidden = false;
  sheet.innerHTML = `
    <div class="hm-dim"></div>
    <div class="hm-sheet">
      <div class="hm-sh-head"><div><div class="hm-sh-t">${esc(th.name || 'Thermostat')}</div><div class="hm-sh-s">${esc(th.room || '')}</div></div><button class="hm-x" aria-label="Close">${I.close}</button></div>
      <div class="hm-dial">
        <svg viewBox="0 0 280 280"><path class="hm-arc-bg" d="M 68 212 A 120 120 0 1 1 212 212" /><path class="hm-arc" id="hmArc" d="M 68 212 A 120 120 0 1 1 212 212" style="stroke-dasharray:${ARC_LEN};stroke-dashoffset:${dialOffset(th.target)}"/></svg>
        <div class="hm-dial-c"><div class="hm-dial-n" id="hmTarget">${esc(th.target)}°</div><div class="hm-dial-m" id="hmMode">${esc(th.mode || 'Cooling')} to ${esc(th.target)}°</div></div>
        <button class="hm-pm hm-minus" data-d="-1" aria-label="Lower">&minus;</button><button class="hm-pm hm-plus" data-d="1" aria-label="Raise">+</button>
      </div>
      <div class="hm-seg"><span>Off</span><span>Heat</span><span class="on">Cool</span><span>Auto</span></div>
      <div class="hm-stats"><div><b>Current</b><span>${esc(th.temp)}°</span></div><div><b>Humidity</b><span>${esc(th.humidity)}%</span></div></div>
    </div>`;
  const close = () => { clearTimeout(tempTimer); sheet.hidden = true; sheet.innerHTML = ''; };
  q('.hm-x', sheet).addEventListener('click', close);
  q('.hm-dim', sheet).addEventListener('click', close);
  // The temperature always settles back to the set value (it is kept cold on purpose).
  sheet.querySelectorAll('.hm-pm').forEach((b) => b.addEventListener('click', () => {
    const shown = Number(th.target) + Number(b.dataset.d);
    h('hmTarget').textContent = shown + '°';
    h('hmMode').textContent = `Setting to ${shown}°`;
    h('hmArc').style.strokeDashoffset = dialOffset(shown);
    clearTimeout(tempTimer);
    tempTimer = setTimeout(() => {
      h('hmTarget').textContent = th.target + '°';
      h('hmMode').textContent = `${th.mode || 'Cooling'} to ${th.target}°`;
      h('hmArc').style.strokeDashoffset = dialOffset(th.target);
    }, 1400);
  }));
}

/* ---------- Camera screen ---------- */

function cameraHtml() {
  const cam = cfg.camera || {};
  const clips = (cam.clips || []).map((c) => `<button class="hm-clip" data-clip="${esc(c.id)}"><span class="hm-clip-th">${ROOM}<span class="hm-clip-pl">${I.play}</span></span><span class="hm-clip-i"><b>${esc(c.label)}</b><i>${esc(c.time)}</i></span></button>`).join('');
  return `
    <div class="hm-camscreen">
      <div class="hm-cbar"><button class="hm-back" aria-label="Back">${I.back}<span>${esc(cfg.name || 'Home')}</span></button></div>
      <div class="hm-ctitle">${esc(cam.name || 'Camera')}<span id="hmMode2" class="hm-mode"><i></i>Live</span></div>
      <div class="hm-player" id="hmPlayer">${feedHtml(cam.room || 'Camera')}</div>
      <div class="hm-ctrl" id="hmCtrl" hidden><button class="hm-pp" id="hmPP" aria-label="Play">${I.pause}</button><input id="hmScrub" class="hm-scrub" type="range" min="0" max="100" step="1" value="0"><button class="hm-golive" id="hmLive">Live</button></div>
      <h2 class="hm-sec">Recordings</h2>
      <div class="hm-clips">${clips}</div>
    </div>`;
}

function wireCamera(root) {
  q('.hm-back', root).addEventListener('click', () => { view = 'main'; render(); });
  root.querySelectorAll('.hm-clip').forEach((b) => b.addEventListener('click', () => playClip(b.dataset.clip)));
  q('#hmLive', root).addEventListener('click', goLive);
  goLive();
}

// Shadow position: slips in at the doorway and crosses the room, then fades.
function setShadow(feed, p) {
  const sh = q('.hm-shadow', feed);
  if (!sh) return;
  if (p == null || p < 0 || p > 1) { sh.style.opacity = '0'; return; }
  const fade = Math.min(1, p * 5, (1 - p) * 5);
  sh.style.opacity = String(0.82 * fade);
  sh.style.left = (74 - p * 52) + '%';
  sh.style.transform = `translateX(-50%) skewX(${(0.5 - p) * 6}deg)`;
}

function tickFeeds(root, onFrame) {
  const loop = (t) => {
    if (!document.body.contains(root)) return;
    root.querySelectorAll('.hm-ts').forEach((el) => { if (!el.dataset.fixed) el.textContent = stamp(new Date()); });
    if (onFrame) onFrame(t);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
}

function goLive() {
  const root = h('hm');
  const feed = q('.hm-player .hm-feed', root);
  if (!feed) return;
  cancelAnimationFrame(rafId);
  q('#hmCtrl', root).hidden = true;
  const mode = q('#hmMode2', root);
  mode.className = 'hm-mode'; mode.innerHTML = '<i></i>Live';
  const tsEl = q('.hm-ts', feed); delete tsEl.dataset.fixed;
  const cam = cfg.camera || {};
  const start = performance.now();
  tickFeeds(root, (t) => {
    // optional: the shadow also drifts through the live picture every 16 seconds
    if (cam.liveShadow) setShadow(feed, (((t - start) / 1000) % 16 - 2) / 3);
    else setShadow(feed, null);
  });
}

function playClip(id) {
  const root = h('hm');
  const cam = cfg.camera || {};
  const clip = (cam.clips || []).find((c) => c.id === id);
  const feed = root && q('.hm-player .hm-feed', root);
  if (!clip || !feed) return;
  cancelAnimationFrame(rafId);
  const ctrl = q('#hmCtrl', root); ctrl.hidden = false;
  const mode = q('#hmMode2', root); mode.className = 'hm-mode rec'; mode.innerHTML = 'Recorded';
  const scrub = q('#hmScrub', root), pp = q('#hmPP', root), ts = q('.hm-ts', feed);
  const len = clip.length || 8;
  const base = new Date(); base.setHours(...parseTime(clip.time), 0);
  scrub.max = String(len * 10);
  ts.dataset.fixed = '1';
  let cur = 0, playing = true, last = performance.now();
  const draw = () => {
    scrub.value = String(Math.round(cur * 10));
    ts.textContent = stamp(base, cur);
    const p = clip.shadowAt == null ? null : (cur - clip.shadowAt) / (clip.shadowDur || 3);
    setShadow(feed, p);
    pp.innerHTML = playing ? I.pause : (cur >= len ? I.replay : I.play);
  };
  const loop = (t) => {
    if (!document.body.contains(root)) return;
    if (playing) {
      cur += (t - last) / 1000;
      if (cur >= len) { cur = len; playing = false; }
    }
    last = t;
    draw();
    rafId = requestAnimationFrame(loop);
  };
  pp.onclick = () => { if (cur >= len) cur = 0; playing = !playing; };
  scrub.oninput = () => { cur = Number(scrub.value) / 10; playing = false; };
  rafId = requestAnimationFrame(loop);
}

function parseTime(s) {
  const parts = String(s || '').trim().split(/[: ]+/);
  let h = (Number(parts[0]) || 0) % 12;
  if (/pm/i.test(parts[2] || '')) h += 12;
  return [h, Number(parts[1]) || 0];
}
