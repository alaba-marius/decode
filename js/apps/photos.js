// js/apps/photos.js
// Photos app: Library tab (3-column grid, collapsing header) and a full photo viewer.
// Albums tab is a placeholder for now. Tapping the heart in the viewer adds the photo to Favorites.
//
// Content lives in STORY.apps.photos.items (js/data/story.js).
// Favorites are saved as a list of photo ids under 'drb:photoFavorites', so the Albums tab can
// read them later with getFavoritePhotoIds().

import { $, q, qa, setHTML, setPhoneContext } from '../core/render.js';
import { get, set } from '../core/storage.js';
import { playClick } from '../core/audio.js';
import { setForegroundApp } from '../core/app.js';
import { STORY } from '../data/story.js';

const FAV_KEY = 'photoFavorites';

let viewStack = [];
let viewTransitionBusy = false;

/* ---------- Icons (inline SVG) ---------- */

const STROKE = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const chevL = '<svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M10 2 2 10.5 10 19"/></svg>';
const ICON = {
  library: `<svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="3.5" ${STROKE}/><circle cx="9" cy="9" r="1.7" fill="currentColor"/><path d="M4 17.5l5-5 4 4 3-3 4.5 4.5" ${STROKE}/></svg>`,
  albums: `<svg viewBox="0 0 24 24"><path d="M12 6.2C10 4.6 7 4.1 4 4.4v13.2c3-.3 6 .2 8 1.8 2-1.6 5-2.1 8-1.8V4.4c-3-.3-6 .2-8 1.8zM12 6.2v13.2" ${STROKE}/></svg>`,
  share: `<svg viewBox="0 0 24 24"><path d="M12 14.5V3.5M8 7l4-3.5L16 7M7 10.5H5.5a1 1 0 0 0-1 1v8.2a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-8.2a1 1 0 0 0-1-1H17" ${STROKE}/></svg>`,
  heart: '<svg viewBox="0 0 24 24"><path d="M12 20.4S4.6 15.9 3 11.5C1.9 8.3 3.7 5.2 6.8 5.2c1.9 0 3.5 1.1 5.2 3.1 1.7-2 3.3-3.1 5.2-3.1 3.1 0 4.9 3.1 3.8 6.3-1.6 4.4-9 8.9-9 8.9z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>',
  info: `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.6" ${STROKE}/><path d="M12 11v5.2" ${STROKE}/><circle cx="12" cy="7.9" r="1.1" fill="currentColor"/></svg>`,
  trash: `<svg viewBox="0 0 24 24"><path d="M4.5 7h15M9.5 4h5M6.5 7l.9 12.2a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 10.8v5.4M14 10.8v5.4" ${STROKE}/></svg>`,
};

/* ---------- Data ---------- */

function shownDate() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(now.getMonth() + 1)}/${pad(now.getDate())}/${now.getFullYear()}`;
}

function getItems() {
  return STORY.apps.photos.items;
}

// Photos marked `favorite: true` in the story start in the Favorites album. FAV_KEY holds the photos the
// player hearted; FAV_OFF_KEY holds story favorites the player un-hearted again.
const FAV_OFF_KEY = 'photoFavoritesOff';

function storyFavoriteIds() {
  return getItems().filter((p) => p.favorite).map((p) => p.id);
}

/** Ids of the photos in the Favorites album: story favorites (unless un-hearted) plus the ones the player hearted. */
export function getFavoritePhotoIds() {
  const added = get(FAV_KEY, []);
  const off = get(FAV_OFF_KEY, []);
  const base = storyFavoriteIds().filter((id) => !off.includes(id));
  return [...base, ...added.filter((id) => !base.includes(id))];
}

function isFavorite(id) {
  return getFavoritePhotoIds().includes(id);
}

function toggleFavorite(id) {
  const added = get(FAV_KEY, []);
  const off = get(FAV_OFF_KEY, []);
  const wasOn = isFavorite(id);
  const isStoryFav = storyFavoriteIds().includes(id);
  let nextAdded = added;
  let nextOff = off;
  if (wasOn) {
    nextAdded = added.filter((f) => f !== id);
    if (isStoryFav) nextOff = [...off.filter((f) => f !== id), id];
  } else if (isStoryFav) {
    nextOff = off.filter((f) => f !== id);
  } else {
    nextAdded = [...added.filter((f) => f !== id), id];
  }
  try { set(FAV_KEY, nextAdded); set(FAV_OFF_KEY, nextOff); } catch (_) { /* storage full or blocked: ignore */ }
  viewStack.forEach((v) => { if (v._refresh) v._refresh(); }); // keep the Favorites album in sync
  return !wasOn;
}

/* ---------- View stack (push/pop, same pattern as notes.js) ---------- */

function pushView(html, wireFn) {
  if (viewTransitionBusy) return;
  const apps = $('apps');
  if (!apps) return;
  viewTransitionBusy = true;

  const holder = document.createElement('div');
  holder.innerHTML = html.trim();
  const viewEl = holder.firstElementChild;
  viewEl.classList.add('push-in');

  if (viewStack.length > 0) viewStack[viewStack.length - 1].classList.add('push-under');
  apps.appendChild(viewEl);
  viewStack.push(viewEl);
  if (wireFn) wireFn(viewEl);

  setTimeout(() => {
    viewEl.classList.remove('push-in');
    if (viewStack.length > 1) viewStack[viewStack.length - 2].classList.remove('push-under');
    viewTransitionBusy = false;
  }, 420);
}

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

/* ---------- Library ---------- */

function countLabel(n) {
  return `${n} ${n === 1 ? 'Photo' : 'Photos'}`;
}

function libraryHTML() {
  const items = getItems();
  const cells = items.map((p) => `
    <button class="pho-cell" data-id="${p.id}" aria-label="Photo">
      <img src="${p.src}" alt="" decoding="async" loading="lazy">
    </button>`).join('');

  return `
    <div class="view has-tabs pho-root">
      <section class="pho-pane on" data-tab="library">
        <header class="nav">
          <div class="nav-row">
            <div class="nav-l"></div>
            <div class="nav-t">Library</div>
            <div class="nav-r"><button class="pho-select">Select</button></div>
          </div>
        </header>
        <div class="scroll">
          <h1 class="large-title">Library</h1>
          <p class="pho-count">${countLabel(items.length)}</p>
          <div class="pho-grid">${cells}</div>
        </div>
      </section>

      <section class="pho-pane" data-tab="albums">
        <header class="nav">
          <div class="nav-row">
            <div class="nav-l"></div>
            <div class="nav-t">Albums</div>
            <div class="nav-r"></div>
          </div>
        </header>
        <div class="scroll">
          <h1 class="large-title">Albums</h1>
          <div class="pho-albums"></div>
        </div>
      </section>

      <nav class="pho-tabbar" aria-label="Photos">
        <button class="pho-tab on" data-tab="library">${ICON.library}<span>Library</span></button>
        <button class="pho-tab" data-tab="albums">${ICON.albums}<span>Albums</span></button>
      </nav>
    </div>`;
}

function wireLibrary(root) {
  // Collapsing header: the small title + blur appear once the large title scrolls away
  qa('.pho-pane', root).forEach((pane) => {
    const scroll = pane.querySelector('.scroll');
    const nav = pane.querySelector('.nav');
    if (scroll && nav) {
      scroll.addEventListener('scroll', () => nav.classList.toggle('scrolled', scroll.scrollTop > 36), { passive: true });
    }
  });

  // Tabs
  qa('.pho-tab', root).forEach((tab) => {
    tab.addEventListener('click', () => {
      playClick();
      const name = tab.dataset.tab;
      qa('.pho-tab', root).forEach((t) => t.classList.toggle('on', t === tab));
      qa('.pho-pane', root).forEach((p) => p.classList.toggle('on', p.dataset.tab === name));
    });
  });

  // Open a photo
  qa('.pho-cell', root).forEach((cell) => {
    cell.addEventListener('click', () => {
      playClick();
      const photo = getItems().find((p) => p.id === cell.dataset.id);
      if (photo) openViewer(photo);
    });
  });
}

/* ---------- Albums ---------- */

const ICON_LOCK = '<svg viewBox="0 0 24 24"><rect x="5" y="10.5" width="14" height="10" rx="2.4" fill="currentColor"/><path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const ICON_FACEID = '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15v-5a6 6 0 0 1 6-6h5M33 4h5a6 6 0 0 1 6 6v5M44 33v5a6 6 0 0 1-6 6h-5M15 44h-5a6 6 0 0 1-6-6v-5"/><g class="fid-face"><path d="M17 18v4M31 18v4M24 18v8h-2M16.5 32c2 2.5 4.5 3.5 7.5 3.5s5.5-1 7.5-3.5"/></g></svg>';

function favoritePhotos() {
  const favs = getFavoritePhotoIds();
  return getItems().filter((p) => favs.includes(p.id));
}

// The three albums. Hidden has no list: it is locked behind Face ID.
function getAlbums() {
  return [
    { id: 'recents', name: 'Recents', list: getItems() },
    { id: 'favorites', name: 'Favorites', list: favoritePhotos() },
    { id: 'hidden', name: 'Hidden', list: null },
  ];
}

function renderAlbums(root) {
  const box = root.querySelector('.pho-albums');
  if (!box) return;
  box.innerHTML = getAlbums().map((a) => {
    let cover;
    let sub;
    if (!a.list) {
      cover = `<span class="pho-album-cover pho-album-locked">${ICON_LOCK}</span>`;
      sub = 'Locked';
    } else if (a.list.length === 0) {
      cover = `<span class="pho-album-cover pho-album-empty">${ICON.heart}</span>`;
      sub = '0';
    } else {
      cover = `<span class="pho-album-cover"><img src="${a.list[a.list.length - 1].src}" alt="" decoding="async"></span>`;
      sub = String(a.list.length);
    }
    return `<button class="pho-album" data-album="${a.id}">${cover}<span class="pho-album-name">${a.name}</span><span class="pho-album-count">${sub}</span></button>`;
  }).join('');
}

function wireAlbums(root) {
  renderAlbums(root);
  root._refresh = () => renderAlbums(root);
  const box = root.querySelector('.pho-albums');
  if (!box) return;
  box.addEventListener('click', (e) => {
    const btn = e.target.closest('.pho-album');
    if (!btn) return;
    playClick();
    if (btn.dataset.album === 'hidden') tryFaceId(root);
    else openAlbum(btn.dataset.album);
  });
}

// Album page: same grid as the Library. Favorites always mirrors the hearted photos.
function openAlbum(id) {
  const album = getAlbums().find((a) => a.id === id);
  if (!album || !album.list) return;
  const currentList = () => getAlbums().find((a) => a.id === id).list;
  const bodyHTML = (list) => (list.length === 0
    ? '<div class="pho-empty">No Photos</div>'
    : `<p class="pho-count">${countLabel(list.length)}</p><div class="pho-grid">${list.map((p) => `<button class="pho-cell" data-id="${p.id}" aria-label="Photo"><img src="${p.src}" alt="" decoding="async"></button>`).join('')}</div>`);
  const html = `
    <div class="view pho-album-view">
      <header class="nav">
        <div class="nav-row">
          <div class="nav-l"><button class="back" data-back>${chevL}<span>Albums</span></button></div>
          <div class="nav-t">${album.name}</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="scroll">
        <h1 class="large-title">${album.name}</h1>
        <div class="pho-album-body">${bodyHTML(album.list)}</div>
      </div>
    </div>`;
  pushView(html, (viewEl) => {
    const back = viewEl.querySelector('[data-back]');
    if (back) back.addEventListener('click', () => { playClick(); popView(); });
    const scroll = viewEl.querySelector('.scroll');
    const nav = viewEl.querySelector('.nav');
    if (scroll && nav) {
      scroll.addEventListener('scroll', () => nav.classList.toggle('scrolled', scroll.scrollTop > 36), { passive: true });
    }
    const body = viewEl.querySelector('.pho-album-body');
    body.addEventListener('click', (e) => {
      const cell = e.target.closest('.pho-cell');
      if (!cell) return;
      playClick();
      const list = currentList();
      const photo = list.find((p) => p.id === cell.dataset.id);
      if (photo) openViewer(photo, list);
    });
    viewEl._refresh = () => { body.innerHTML = bodyHTML(currentList()); };
  });
}

// Hidden album: Face ID scans, then fails (in the story the phone is broken). The album stays locked.
let faceIdBusy = false;
function tryFaceId(root) {
  if (faceIdBusy) return;
  faceIdBusy = true;
  const dim = document.createElement('div');
  dim.className = 'pho-faceid-dim';
  dim.innerHTML = `<div class="pho-faceid scanning">${ICON_FACEID}<span class="pho-faceid-label">Face ID</span></div>`;
  root.appendChild(dim);
  const card = dim.firstElementChild;
  const label = dim.querySelector('.pho-faceid-label');
  requestAnimationFrame(() => dim.classList.add('show'));
  setTimeout(() => {
    card.classList.remove('scanning');
    card.classList.add('failed');
    label.textContent = 'Face ID Not Available';
  }, 1700);
  setTimeout(() => {
    dim.classList.remove('show');
    setTimeout(() => { dim.remove(); faceIdBusy = false; }, 260);
  }, 3000);
}

/* ---------- Photo viewer ---------- */

function viewerHTML(items, index) {
  const photo = items[index];
  const fav = isFavorite(photo.id);
  const slides = items
    .map((p) => `<div class="pho-slide"><img src="${p.src}" alt="" draggable="false"></div>`)
    .join('');
  return `
    <div class="view pho-viewer">
      <header class="nav solid">
        <div class="nav-row">
          <div class="nav-l"><button class="back" data-back>${chevL}<span>Library</span></button></div>
          <div class="nav-t">${shownDate(photo.date)}</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="pho-stage"><div class="pho-track">${slides}</div></div>
      <div class="pho-vbar">
        <button class="pho-vbtn" aria-label="Share">${ICON.share}</button>
        <button class="pho-vbtn pho-heart${fav ? ' on' : ''}" data-fav aria-label="Favorite" aria-pressed="${fav}">${ICON.heart}</button>
        <button class="pho-vbtn" aria-label="Info">${ICON.info}</button>
        <button class="pho-vbtn" aria-label="Delete">${ICON.trash}</button>
      </div>
    </div>`;
}

function openViewer(photo, list) {
  const items = list || getItems();
  let index = Math.max(0, items.findIndex((p) => p.id === photo.id));

  pushView(viewerHTML(items, index), (viewEl) => {
    const back = viewEl.querySelector('[data-back]');
    if (back) back.addEventListener('click', () => { playClick(); popView(); });

    const heart = viewEl.querySelector('[data-fav]');
    const title = viewEl.querySelector('.nav-t');
    const stage = viewEl.querySelector('.pho-stage');
    const track = viewEl.querySelector('.pho-track');

    // Header date and heart always follow the photo that is currently shown.
    const syncChrome = () => {
      const p = items[index];
      if (title) title.textContent = shownDate(p.date);
      if (heart) {
        const on = isFavorite(p.id);
        heart.classList.toggle('on', on);
        heart.setAttribute('aria-pressed', String(on));
      }
    };

    if (heart) {
      heart.addEventListener('click', () => {
        playClick();
        const on = toggleFavorite(items[index].id);
        heart.classList.toggle('on', on);
        heart.setAttribute('aria-pressed', String(on));
      });
    }

    // Swipe left/right between photos (left = next, right = previous), like the iPhone.
    if (!stage || !track) return;
    const place = (dx, animate) => {
      track.style.transition = animate ? 'transform 320ms cubic-bezier(0.2, 0.9, 0.25, 1)' : 'none';
      track.style.transform = `translateX(calc(${-index * 100}% + ${dx}px))`;
    };
    place(0, false);

    let drag = null;
    let busy = false;
    stage.addEventListener('pointerdown', (e) => {
      if (busy || drag) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, t: performance.now(), dx: 0 };
      try { stage.setPointerCapture(e.pointerId); } catch (_) { /* capture not supported */ }
    });
    stage.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      let dx = e.clientX - drag.x;
      const atEdge = (dx > 0 && index === 0) || (dx < 0 && index === items.length - 1);
      if (atEdge) dx *= 0.35; // rubber-band at the first and last photo
      drag.dx = dx;
      place(dx, false);
    });
    const finish = (e, cancelled) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = drag.dx;
      const dt = Math.max(1, performance.now() - drag.t);
      drag = null;
      const w = stage.clientWidth || 1;
      const fast = Math.abs(dx) > 20 && Math.abs(dx) / dt > 0.4;
      let next = index;
      if (!cancelled && (Math.abs(dx) > w * 0.25 || fast)) next = dx < 0 ? index + 1 : index - 1;
      if (next < 0 || next >= items.length) next = index;
      if (next !== index) { index = next; syncChrome(); }
      busy = true;
      place(0, true);
      setTimeout(() => { busy = false; }, 330);
    };
    stage.addEventListener('pointerup', (e) => finish(e, false));
    stage.addEventListener('pointercancel', (e) => finish(e, true));
  });
}

/* ---------- App entry ---------- */

export function photosApp() {
  const apps = $('apps');
  if (!apps) return;

  setHTML(apps, libraryHTML());
  const root = apps.querySelector('.pho-root');
  viewStack = [root];
  viewTransitionBusy = false;
  wireLibrary(root);
  wireAlbums(root);

  apps.hidden = false;
  setPhoneContext('app');
  setForegroundApp('photos');
}
