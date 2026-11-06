// js/apps/calendar.js
// Calendar app (month view + the events list for the selected day) and the home-screen Calendar widget.
//
// Dates follow the real clock. Events live in STORY.apps.calendar.events (js/data/story.js);
// each event's `offset` is its distance in days from today (0 = today, -3 = three days ago).

import { $, q, setHTML, setPhoneContext } from '../core/render.js';
import { playClick } from '../core/audio.js';
import { STORY } from '../data/story.js';
import { setForegroundApp } from '../core/app.js';

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const COLORS = { blue: '#007aff', red: '#ff3b30', green: '#34c759', orange: '#ff9500', purple: '#af52de' };

const CHEV_L = '<svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M10 2 2 10.5 10 19"/></svg>';
const CHEV_R = '<svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M2 2 10 10.5 2 19"/></svg>';
const SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>';
const PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 4v16M4 12h16"/></svg>';

let shown = null;    // first day of the month on screen
let selected = null; // the selected day

/* ---------- Date helpers ---------- */

function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
function dayKey(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
function toMin(t) { const [h, m] = t.split(':').map(Number); return h * 60 + m; }
function fmtTime(t) { // '15:30' -> '3:30 PM'
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** Every event with a real date (today + offset), sorted by day then start time. */
function getEvents() {
  const today = startOfDay(new Date());
  return STORY.apps.calendar.events
    .map((e) => ({ ...e, day: addDays(today, e.offset) }))
    .sort((a, b) => a.day - b.day || a.time.localeCompare(b.time));
}

function eventsOn(date) {
  return getEvents().filter((e) => sameDay(e.day, date));
}

/* ---------- Rendering ---------- */

function monthHTML() {
  const today = startOfDay(new Date());
  const y = shown.getFullYear();
  const m = shown.getMonth();
  const lead = (shown.getDay() + 6) % 7; // empty cells before the 1st (weeks start on Monday)
  const days = new Date(y, m + 1, 0).getDate();
  const withEvents = new Set(getEvents().map((e) => dayKey(e.day)));
  let cells = '<span></span>'.repeat(lead);
  for (let d = 1; d <= days; d++) {
    const date = new Date(y, m, d);
    const cls = ['mc-day'];
    if ((lead + d - 1) % 7 >= 5) cls.push('weekend');
    if (sameDay(date, today)) cls.push('today');
    if (sameDay(date, selected)) cls.push('sel');
    const dot = withEvents.has(dayKey(date)) ? '<i class="mc-dot"></i>' : '';
    cells += `<button class="${cls.join(' ')}" data-d="${d}"><span class="mc-n">${d}</span>${dot}</button>`;
  }
  return cells;
}

function panelHTML() {
  const list = eventsOn(selected);
  const head = `${WEEKDAYS[selected.getDay()]}, ${MONTHS[selected.getMonth()]} ${selected.getDate()}`;
  if (!list.length) return `<div class="mc-head">${head}</div><div class="mc-none">No Events</div>`;
  return `<div class="mc-head">${head}</div>` + list.map((e) => `
    <div class="mc-ev">
      <div class="mc-ev-time"><b>${fmtTime(e.time)}</b><span>${fmtTime(e.endTime)}</span></div>
      <i class="mc-ev-bar" style="background:${COLORS[e.color] || COLORS.blue}"></i>
      <div class="mc-ev-main"><b>${e.title}</b>${e.location ? `<span>${e.location}</span>` : ''}</div>
    </div>`).join('');
}

function render() {
  const root = q('.mc');
  if (!root) return;
  q('.mc-title', root).innerHTML = `<span class="mc-mon">${MONTHS[shown.getMonth()]}</span> ${shown.getFullYear()}`;
  q('.mc-year', root).textContent = shown.getFullYear();
  q('.mc-grid', root).innerHTML = monthHTML();
  q('.mc-panel', root).innerHTML = panelHTML();
}

/** Previous / next month. Selects today if that month is the current one, otherwise the 1st. */
function go(delta) {
  const today = startOfDay(new Date());
  shown = new Date(shown.getFullYear(), shown.getMonth() + delta, 1);
  const isThisMonth = shown.getFullYear() === today.getFullYear() && shown.getMonth() === today.getMonth();
  selected = isThisMonth ? today : shown;
  render();
}

/* ---------- App entry ---------- */

export function calendarApp() {
  const apps = $('apps');
  if (!apps) return;

  const today = startOfDay(new Date());
  shown = new Date(today.getFullYear(), today.getMonth(), 1);
  selected = today;

  setHTML(apps, `
    <div class="mc">
      <div class="mc-top">
        <div class="mc-nav">
          <span class="mc-back">${CHEV_L}<span class="mc-year"></span></span>
          <span class="mc-icons"><span class="mc-ic">${SEARCH}</span><span class="mc-ic">${PLUS}</span></span>
        </div>
        <div class="mc-titlerow">
          <h1 class="mc-title"></h1>
          <span class="mc-arrows">
            <button class="mc-arrow" data-dir="-1" aria-label="Previous month">${CHEV_L}</button>
            <button class="mc-arrow" data-dir="1" aria-label="Next month">${CHEV_R}</button>
          </span>
        </div>
        <div class="mc-wk"><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span><span>S</span></div>
      </div>
      <div class="mc-body">
        <div class="mc-grid"></div>
        <div class="mc-panel"></div>
      </div>
    </div>
  `);

  setPhoneContext('app');
  setForegroundApp('calendar');

  const root = q('.mc', apps);
  root.addEventListener('click', (e) => {
    const arrow = e.target.closest('.mc-arrow');
    if (arrow) {
      playClick();
      go(Number(arrow.dataset.dir));
      return;
    }
    const day = e.target.closest('.mc-day');
    if (day) {
      playClick();
      selected = new Date(shown.getFullYear(), shown.getMonth(), Number(day.dataset.d));
      render();
    }
  });

  render();
}

/* ---------- Home-screen widget ---------- */

/** Fill the Calendar widget on the home screen: today's weekday and date, and the next event. */
export function updateCalendarWidget() {
  const el = q('.w-cal');
  if (!el) return;
  const now = new Date();
  const today = startOfDay(now);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const todays = eventsOn(today);
  const upcoming = todays.filter((e) => toMin(e.endTime) > nowMin);
  let body;
  if (upcoming.length) {
    const e = upcoming[0];
    body = `<span class="wev" style="border-color:${COLORS[e.color] || COLORS.blue}"><b>${e.title}</b><span>${fmtTime(e.time)} - ${fmtTime(e.endTime)}</span></span>`;
    if (upcoming.length > 1) body += `<span class="wmore">+${upcoming.length - 1} more</span>`;
  } else {
    body = `<span class="wnone">${todays.length ? 'No more events today' : 'No events today'}</span>`;
  }
  el.innerHTML = `<span class="wd">${WEEKDAYS[today.getDay()]}</span><span class="dn">${today.getDate()}</span>${body}`;
}

// Keep the widget in step with the clock (new day, events that have ended).
setInterval(updateCalendarWidget, 60000);

/* ---------- Home-screen icon ---------- */

// Same white rounded square as the old assets/icons/calendar.svg; the weekday and date are live text.
const ICON_SHAPE = 'M94,120H26A25.9482,25.9482,0,0,1,0,94V26A25.9482,25.9482,0,0,1,26,0H94a25.9482,25.9482,0,0,1,26,26V94A25.9482,25.9482,0,0,1,94,120Z';

/** The Calendar app icon (SVG markup) showing today's real weekday and date. */
export function calendarIconSvg() {
  const now = new Date();
  const wd = WEEKDAYS[now.getDay()].slice(0, 3).toUpperCase();
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" preserveAspectRatio="xMidYMid meet"><path fill="#fff" fill-rule="evenodd" d="${ICON_SHAPE}"></path><text class="ci-wd" x="60" y="31" text-anchor="middle" fill="#ff3b30" font-size="21" font-weight="600" letter-spacing="0.5">${wd}</text><text class="ci-dn" x="60" y="98" text-anchor="middle" fill="#000" font-size="70" font-weight="300">${now.getDate()}</text></svg>`;
}

/** Refresh every Calendar icon on screen (home grid and app switcher) when the day changes. */
export function updateCalendarIcon() {
  const now = new Date();
  const wd = WEEKDAYS[now.getDay()].slice(0, 3).toUpperCase();
  document.querySelectorAll('.ci-wd').forEach((el) => { el.textContent = wd; });
  document.querySelectorAll('.ci-dn').forEach((el) => { el.textContent = now.getDate(); });
}
setInterval(updateCalendarIcon, 60000);
