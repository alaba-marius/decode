// js/apps/weather.js
// Weather app (Seoul) + the home-screen Weather widget.
//
// The forecast numbers are fixed (STORY.apps.weather in js/data/story.js).
// Only these parts follow the real clock:
//   - the hour labels in the hourly strip ("now", then the next 5 hours)
//   - day / night: sun or moon icons, sky colors, "Mostly Sunny" / "Mostly Clear"
//   - sunrise and sunset (calculated from today's date for Seoul) and the UV card at night
//   - the day names in the 10-day list
// The phone clock is treated as Seoul time (the same clock the lock screen shows).

import { $, q, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { setForegroundApp, getForegroundApp } from '../core/app.js';

const W = STORY.apps.weather;
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

let timer = null;

/* ---------- Sunrise / sunset (standard solar formula, no internet needed) ---------- */

/** Returns sunrise and sunset as minutes after midnight, in Seoul's wall-clock time. */
function sunTimes(date) {
  const rad = Math.PI / 180;
  const dayOfYear = Math.floor((date - new Date(date.getFullYear(), 0, 0)) / 86400000);
  const g = (2 * Math.PI / 365) * (dayOfYear - 1);
  const eqTime = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g)
    - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g)
    - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g)
    - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const lat = W.lat * rad;
  const hourAngle = Math.acos(Math.cos(90.833 * rad) / (Math.cos(lat) * Math.cos(decl))
    - Math.tan(lat) * Math.tan(decl)) / rad;
  return {
    rise: 720 - 4 * (W.lon + hourAngle) - eqTime + W.utcOffset * 60,
    set: 720 - 4 * (W.lon - hourAngle) - eqTime + W.utcOffset * 60,
  };
}

function fmtMinutes(total) {
  const m = Math.round(total);
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`;

/* ---------- Everything that depends on the current time ---------- */

function getModel(now = new Date()) {
  const { rise, set } = sunTimes(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const isNightAt = (m) => m < rise || m >= set;
  const night = isNightAt(minutes);

  const hourly = W.hourly.map((slot, i) => {
    const hour = (now.getHours() + i) % 24;
    const slotNight = isNightAt(i === 0 ? minutes : hour * 60);
    return { label: i === 0 ? 'now' : hourLabel(hour), temp: slot.temp, icon: slot.icon, night: slotNight };
  });

  const daily = W.daily.map((d, i) => ({
    ...d,
    day: i === 0 ? 'Today' : DAYS[(now.getDay() + i) % 7],
  }));

  const part = night ? 'all night' : now.getHours() < 12 ? 'all day' : 'all afternoon';
  return {
    night,
    condition: night ? 'Mostly Clear' : 'Mostly Sunny',
    summary: `${night ? 'Mostly clear' : 'Mostly sunny'} conditions expected ${part}.`,
    hourly,
    daily,
    uv: night ? { value: 0, label: 'Low' } : W.uv,
    sunset: fmtMinutes(set),
    sunrise: fmtMinutes(rise),
  };
}

/* ---------- Icons (inline SVG) ---------- */

const SUN = '<circle cx="16" cy="16" r="6.4" fill="#ffd60a"/><g stroke="#ffd60a" stroke-width="2.4" stroke-linecap="round">'
  + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
    const r = a * Math.PI / 180;
    return `<line x1="${(16 + Math.cos(r) * 10.4).toFixed(1)}" y1="${(16 + Math.sin(r) * 10.4).toFixed(1)}" x2="${(16 + Math.cos(r) * 13.4).toFixed(1)}" y2="${(16 + Math.sin(r) * 13.4).toFixed(1)}"/>`;
  }).join('') + '</g>';
const CLOUD = '<g fill="#fff"><circle cx="11" cy="20" r="5"/><circle cx="17" cy="15.5" r="7"/><circle cx="23" cy="20" r="5"/><rect x="11" y="20" width="12" height="5"/></g>';
const CLOUD_SMALL = '<g fill="#fff"><circle cx="14" cy="22" r="4.6"/><circle cx="19.5" cy="18" r="6.2"/><circle cx="25" cy="22" r="4.6"/><rect x="14" y="22" width="11" height="4.6"/></g>';
const MOON = '<path d="M20.5 4.5A11.5 11.5 0 1 0 27.5 21 9.5 9.5 0 0 1 20.5 4.5z" fill="#f3efd8"/>';
const MOON_SMALL = '<path d="M13 3.5A8.5 8.5 0 1 0 19 17.5 7 7 0 0 1 13 3.5z" fill="#f3efd8"/>';

const ICONS = {
  sun: SUN,
  partly: `<circle cx="11.5" cy="12" r="6.2" fill="#ffd60a"/>${CLOUD_SMALL}`,
  cloud: CLOUD,
  moon: MOON,
  partlyNight: `${MOON_SMALL}${CLOUD_SMALL}`,
};

function icon(name, night = false, cls = 'wx-ico') {
  let key = name;
  if (night && name === 'sun') key = 'moon';
  if (night && name === 'partly') key = 'partlyNight';
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true">${ICONS[key]}</svg>`;
}

const CAL_ICON = '<svg class="wx-cal" viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="5.5" width="16" height="14" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M4 10h16M8.5 3.5v3M15.5 3.5v3" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
const MAP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6.5l5.5-2 7 2.5 5.5-2v13l-5.5 2-7-2.5-5.5 2z M8.5 4.5v13 M15.5 7v13" fill="none" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg>';
const LIST_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="#fff"><circle cx="4.5" cy="6.5" r="1.6"/><circle cx="4.5" cy="12" r="1.6"/><circle cx="4.5" cy="17.5" r="1.6"/></g><g stroke="#fff" stroke-width="2" stroke-linecap="round"><path d="M9.5 6.5h11M9.5 12h11M9.5 17.5h11"/></g></svg>';
const ARROW_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 3.5L3.5 11l7 2 2 7z" fill="currentColor"/></svg>';

/* ---------- App screen ---------- */

function contentHTML(m) {
  const hourly = m.hourly.map((h) => `
    <div class="wx-hr">
      <span class="wx-hr-t">${h.label}</span>
      ${icon(h.icon, h.night)}
      <span class="wx-hr-d">${h.temp}°</span>
    </div>`).join('');

  const daily = m.daily.map((d) => `
    <div class="wx-row">
      <span class="wx-day">${d.day}</span>
      ${icon(d.icon)}
      <span class="wx-lo">${d.low}°</span>
      <span class="wx-track"><i style="left:${(d.from * 100).toFixed(1)}%;width:${((d.to - d.from) * 100).toFixed(1)}%"></i></span>
      <span class="wx-hi">${d.high}°</span>
    </div>`).join('');

  return `
    <header class="wx-head">
      <div class="wx-loc">MY LOCATION</div>
      <div class="wx-city">${W.city}</div>
      <div class="wx-temp">${W.now.temp}°</div>
      <div class="wx-cond">${m.condition}</div>
      <div class="wx-hl">H:${W.now.high}° L:${W.now.low}°</div>
    </header>

    <section class="wx-card wx-hourly">
      <p class="wx-sum"><span>${m.summary}</span><span>Wind gusts are up to ${W.windGusts} m/s.</span></p>
      <div class="wx-hrs">${hourly}</div>
    </section>

    <section class="wx-card wx-daily">
      <h3 class="wx-title">${CAL_ICON}<span>10-DAY FORECAST</span></h3>
      ${daily}
    </section>

    <div class="wx-pair">
      <section class="wx-card wx-mini">
        <h3 class="wx-title"><span>UV INDEX</span></h3>
        <div class="wx-big">${m.uv.value}</div>
        <div class="wx-sub">${m.uv.label}</div>
      </section>
      <section class="wx-card wx-mini">
        <h3 class="wx-title"><span>SUNSET</span></h3>
        <div class="wx-big">${m.sunset}</div>
        <div class="wx-sub">Sunrise: ${m.sunrise}</div>
      </section>
    </div>`;
}

/** Shrinking header: 0 at the top of the page, 1 once the big header has scrolled away. */
function updateCollapse() {
  const root = q('.wx');
  const scroll = q('.wx-scroll');
  if (!root || !scroll) return;
  const p = Math.min(1, Math.max(0, (scroll.scrollTop - 30) / 110));
  root.style.setProperty('--p', p.toFixed(3));
}

/** Re-draw the app from the current time (keeps the scroll position). */
function refresh() {
  const root = q('.wx');
  const scroll = q('.wx-scroll');
  if (!root || !scroll) return;
  const m = getModel();
  const top = scroll.scrollTop;
  root.classList.toggle('night', m.night);
  scroll.innerHTML = contentHTML(m);
  scroll.scrollTop = top;
  const sticky = q('.wx-sticky');
  if (sticky) {
    sticky.innerHTML = `<div class="wx-sticky-city">${W.city}</div><div class="wx-sticky-sub">${W.now.temp}° | ${m.condition}</div>`;
  }
  updateCollapse();
}

function scheduleTick() {
  timer = setTimeout(tick, 60000 - (Date.now() % 60000) + 50);
}

function tick() {
  timer = null;
  if (getForegroundApp() !== 'weather') return;
  refresh();
  scheduleTick();
}

export function weatherApp() {
  const apps = $('apps');
  if (!apps) return;

  setHTML(apps, `
    <div class="wx">
      <div class="wx-scroll"></div>
      <div class="wx-sticky"></div>
      <nav class="wx-bar" aria-label="Weather">
        <span class="wx-bar-btn">${MAP_ICON}</span>
        <span class="wx-dot"></span>
        <span class="wx-bar-btn">${LIST_ICON}</span>
      </nav>
    </div>
  `);

  setPhoneContext('app');
  setForegroundApp('weather');
  refresh();

  const scroll = q('.wx-scroll');
  if (scroll) scroll.addEventListener('scroll', updateCollapse, { passive: true });

  if (timer) clearTimeout(timer);
  scheduleTick();
}

/* ---------- Home-screen widget ---------- */

/** Fill the Weather widget button on the home screen from the current time. */
export function updateWeatherWidget() {
  const el = q('.w-weather');
  if (!el) return;
  const m = getModel();
  el.classList.toggle('night', m.night);
  el.innerHTML = `
    <span class="city">${W.city}${ARROW_ICON}</span>
    <span class="deg">${W.now.temp}°</span>
    <span class="cond">${icon('sun', m.night, 'wx-wico')}${m.condition}</span>
    <span class="hl">H:${W.now.high}° L:${W.now.low}°</span>`;
}

// Keep the widget in step with the clock (it only needs to change at sunrise / sunset).
setInterval(updateWeatherWidget, 60000);
