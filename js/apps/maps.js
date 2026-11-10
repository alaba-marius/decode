// js/apps/maps.js
// Maps (iOS 15/16 look). The map is a picture of the Seoul area around Modhaus (an Apple Maps screenshot) that the player
// can drag around. STORY RULE: the phone's location is permanently OFF, so there is no "you are here" dot, no
// favorites / recents, and the location arrow only shows the "Location Services" alert. Settings in STORY.apps.maps.
// Dark Mode: the app uses the dark map when the phone is in Dark Mode (or when no light map picture exists yet).

import { $, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { setForegroundApp } from '../core/app.js';

const ARROW = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 3 3 10.5l7.5 2.5L13 20.5z"/></svg>';
const INFO = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.2"/></svg>';
const SEARCH = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5 5"/></svg>';

// Map pictures: { src, width, height, focus: {x, y} }. focus = the spot of the picture the app opens centered on (ModHaus label).
const DEFAULT_DARK = { src: 'assets/images/seoul-map-dark.jpg', width: 1752, height: 861, focus: { x: 1025, y: 425 } };

function cfg() { return (STORY.apps && STORY.apps.maps) || {}; }

function pickMap() {
  const images = cfg().images || { dark: DEFAULT_DARK };
  const phone = $('phone');
  const phoneDark = !!phone && phone.dataset.dark === '1';
  const light = images.light || null;
  const dark = images.dark || null;
  if (phoneDark && dark) return { map: dark, dark: true };
  if (!phoneDark && light) return { map: light, dark: false };
  return dark ? { map: dark, dark: true } : { map: light || DEFAULT_DARK, dark: !light };
}

export function mapsApp() {
  const apps = $('apps');
  if (!apps) return;
  const picked = pickMap();
  const m = { ...DEFAULT_DARK, ...picked.map };
  const focus = m.focus || { x: m.width / 2, y: m.height / 2 };
  const alertTitle = cfg().alertTitle || 'Turn On Location Services to Allow “Maps” to Determine Your Location';

  setHTML(apps, `<div class="mp${picked.dark ? ' dk' : ''}">
    <div class="mp-view"><div class="mp-pan" style="width:${m.width}px;height:${m.height}px">
      <img class="mp-map" src="${m.src}" alt="" draggable="false" style="width:${m.width}px;height:${m.height}px">
    </div></div>
    <div class="mp-fab"><button class="mp-fb" aria-label="Map options">${INFO}</button><button class="mp-fb" data-act="locate" aria-label="Current location">${ARROW}</button></div>
    <div class="mp-sheet"><div class="mp-grab"></div><div class="mp-search">${SEARCH}<span>Search Maps</span></div><div class="mp-sec">Favorites</div><div class="mp-empty">No favorites yet</div></div>
    <div class="mp-dim" hidden></div>
    <div class="mp-alert" hidden><h4>${alertTitle}</h4><div class="mp-btns"><button data-act="alert">Settings</button><button data-act="alert">OK</button></div></div>
  </div>`);
  setPhoneContext('app');
  setForegroundApp('maps');

  const root = apps.querySelector('.mp');
  const view = root.querySelector('.mp-view');
  const pan = root.querySelector('.mp-pan');
  const mw = m.width;
  const mh = m.height;
  const vw = root.clientWidth || 390;
  const vh = root.clientHeight || 664;
  const clampX = (x) => (mw <= vw ? (vw - mw) / 2 : Math.max(vw - mw, Math.min(0, x)));
  const clampY = (y) => (mh <= vh ? (vh - mh) / 2 : Math.max(vh - mh, Math.min(0, y)));
  let ox = clampX(-(focus.x - vw / 2));
  let oy = clampY(-(focus.y - vh * 0.36)); // open with the Modhaus spot in the upper-middle of the screen
  const apply = () => { pan.style.transform = `translate3d(${ox}px, ${oy}px, 0)`; };
  apply();

  // Drag the map with a finger or the mouse.
  let drag = null;
  view.addEventListener('pointerdown', (e) => {
    drag = { x: e.clientX, y: e.clientY, ox, oy };
    try { view.setPointerCapture(e.pointerId); } catch (_) { /* not supported */ }
  });
  view.addEventListener('pointermove', (e) => {
    if (!drag) return;
    ox = clampX(drag.ox + (e.clientX - drag.x));
    oy = clampY(drag.oy + (e.clientY - drag.y));
    apply();
  });
  const end = () => { drag = null; };
  view.addEventListener('pointerup', end);
  view.addEventListener('pointercancel', end);

  // Location arrow: the phone's location is permanently off, so only the iOS alert appears.
  const dim = root.querySelector('.mp-dim');
  const alertEl = root.querySelector('.mp-alert');
  const setAlert = (on) => { dim.hidden = !on; alertEl.hidden = !on; };
  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act]');
    if (!t || !root.contains(t)) return;
    if (t.dataset.act === 'locate') setAlert(true);
    else if (t.dataset.act === 'alert') setAlert(false);
  });
}
