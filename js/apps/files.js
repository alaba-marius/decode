// js/apps/files.js
// Files (iOS 15/16 look): Recents tab (grid of recent files), Browse tab (Locations), folder view, PDF viewer.
// Content comes from STORY.apps.files.items (placeholder PDF for now). Each item has a `location`:
// 'phone' (On My iPhone), 'icloud' (iCloud Drive) or 'trash' (Recently Deleted). Recents shows the non-deleted ones.

import { $, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { setForegroundApp } from '../core/app.js';

const I = {
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5.2l3.4 2"/></svg>',
  folder: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7.2A2.2 2.2 0 0 1 5.2 5h4l2 2.2h7.6A2.2 2.2 0 0 1 21 9.4v7.4A2.2 2.2 0 0 1 18.8 19H5.2A2.2 2.2 0 0 1 3 16.8z"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M7.2 18.5a4.2 4.2 0 0 1-.6-8.4 5.6 5.6 0 0 1 10.8 1.3 3.6 3.6 0 0 1-.4 7.1z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="6.5" y="2.8" width="11" height="18.4" rx="2.6"/><path d="M10.6 18.2h2.8" stroke-linecap="round"/></svg>',
  trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 7h15M9.5 4h5M6.5 7l.9 12.2a1 1 0 0 0 1 .9h7.2a1 1 0 0 0 1-.9L17.5 7M10 10.8v5.4M14 10.8v5.4"/></svg>',
  back: '<svg viewBox="0 0 12 21" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10.5 10 19"/></svg>',
  chev: '<svg viewBox="0 0 8 14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1.5 1.5 6.5 7l-5 5.5"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="6" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="18" cy="12" r="1.7"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.2"/><path d="m15.2 15.2 5 5"/></svg>',
  share: '<svg viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15.5V2.5M8 6l4-3.8L16 6M7.5 10H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1.5"/></svg>',
};

// PDF file picture: a white page with a red "PDF" badge. `big` = thumbnail with placeholder text lines.
function pdfIcon(big) {
  const lines = big ? '<span class="fl-pl"></span><span class="fl-pl s"></span><span class="fl-pl"></span><span class="fl-pl s"></span>' : '';
  return `<span class="fl-pdf${big ? ' big' : ''}">${lines}<b>PDF</b></span>`;
}

const LOCATIONS = [
  { id: 'icloud', name: 'iCloud Drive', icon: I.cloud, empty: 'Folder Is Empty' },
  { id: 'phone', name: 'On My iPhone', icon: I.phone, empty: 'Folder Is Empty' },
  { id: 'trash', name: 'Recently Deleted', icon: I.trash, empty: 'Folder Is Empty' },
];

function getItems() {
  const cfg = (STORY.apps && STORY.apps.files) || {};
  return Array.isArray(cfg.items) ? cfg.items : [];
}

export function filesApp() {
  const apps = $('apps');
  if (!apps) return;
  setHTML(apps, '<div class="fl"></div>');
  const root = apps.querySelector('.fl');
  const st = { tab: 'recents', folder: null, file: null, dir: 'fwd' };

  function tabBar() {
    return `<div class="fl-tabs">
      <button class="fl-tab${st.tab === 'recents' ? ' on' : ''}" data-tab="recents">${I.clock}<span>Recents</span></button>
      <button class="fl-tab${st.tab === 'browse' ? ' on' : ''}" data-tab="browse">${I.folder}<span>Browse</span></button>
    </div>`;
  }

  function searchBar() {
    return `<div class="fl-search">${I.search}<span>Search</span></div>`;
  }

  function recentsHTML() {
    const list = getItems().filter((f) => f.location !== 'trash');
    const body = list.length
      ? `<div class="fl-grid">${list.map((f) => `<button class="fl-file" data-file="${f.id}">${pdfIcon(true)}<span class="fl-fn">${f.name}</span><span class="fl-fd">${f.date}</span></button>`).join('')}</div>`
      : '<div class="fl-empty"><b>No Recents</b><span>Documents you\'ve recently opened or saved will appear here.</span></div>';
    return `<div class="fl-screen"><div class="fl-scroll"><h1 class="fl-title">Recents</h1>${searchBar()}${body}</div>${tabBar()}</div>`;
  }

  function browseHTML() {
    const rows = LOCATIONS.map((l) => `<button class="fl-row" data-folder="${l.id}"><span class="fl-ri">${l.icon}</span><span class="fl-rn">${l.name}</span><span class="fl-rc">${I.chev}</span></button>`).join('');
    return `<div class="fl-screen"><div class="fl-scroll"><div class="fl-topline"><button class="fl-circle" aria-label="More">${I.more}</button></div><h1 class="fl-title">Browse</h1>${searchBar()}<h2 class="fl-sec">Locations</h2><div class="fl-card">${rows}</div></div>${tabBar()}</div>`;
  }

  function folderHTML() {
    const loc = LOCATIONS.find((l) => l.id === st.folder);
    const list = getItems().filter((f) => f.location === st.folder);
    const body = list.length
      ? `<div class="fl-card">${list.map((f) => `<button class="fl-frow" data-file="${f.id}">${pdfIcon(false)}<span class="fl-ft"><span class="fl-fn">${f.name}</span><span class="fl-fd">${f.date} · ${f.size}</span></span></button>`).join('')}</div>`
      : `<div class="fl-empty"><b>${loc.empty}</b></div>`;
    return `<div class="fl-screen"><div class="fl-nav"><button class="fl-back" data-act="back">${I.back}<span>Browse</span></button></div><div class="fl-scroll fl-in"><h1 class="fl-title">${loc.name}</h1>${searchBar()}${body}</div></div>`;
  }

  function viewerHTML() {
    const f = getItems().find((x) => x.id === st.file);
    if (!f) return '';
    const pages = Array.isArray(f.pages) && f.pages.length ? f.pages : [{ title: f.name, lines: [] }];
    const page = (p) => `<div class="fl-page"><div class="fl-ptitle">${p.title || ''}</div>${(p.lines && p.lines.length ? p.lines : ['', '', '', '', '', '']).map((t) => (t ? `<p class="fl-pt">${t}</p>` : '<i class="fl-pbar"></i><i class="fl-pbar s"></i>')).join('')}<span class="fl-pn">Placeholder page</span></div>`;
    return `<div class="fl-screen fl-viewer"><div class="fl-vbar"><button class="fl-done" data-act="done">Done</button><span class="fl-vt">${f.name}</span><button class="fl-vs" aria-label="Share">${I.share}</button></div><div class="fl-vbody">${pages.map(page).join('')}</div></div>`;
  }

  function render() {
    let html;
    if (st.file) html = viewerHTML();
    else if (st.tab === 'browse' && st.folder) html = folderHTML();
    else html = st.tab === 'browse' ? browseHTML() : recentsHTML();
    root.innerHTML = html;
    const scr = root.firstElementChild;
    if (scr) scr.classList.add(st.dir === 'back' ? 'fl-go-back' : 'fl-go-fwd');
  }

  root.addEventListener('click', (e) => {
    const t = e.target.closest('[data-tab],[data-folder],[data-file],[data-act]');
    if (!t || !root.contains(t)) return;
    if (t.dataset.tab) {
      if (t.dataset.tab === st.tab && !st.folder) return;
      st.tab = t.dataset.tab; st.folder = null; st.dir = 'fwd'; render();
    } else if (t.dataset.folder) {
      st.folder = t.dataset.folder; st.dir = 'fwd'; render();
    } else if (t.dataset.file) {
      st.file = t.dataset.file; st.dir = 'fwd'; render();
    } else if (t.dataset.act === 'back') {
      st.folder = null; st.dir = 'back'; render();
    } else if (t.dataset.act === 'done') {
      st.file = null; st.dir = 'back'; render();
    }
  });

  render();
  setPhoneContext('app');
  setForegroundApp('files');
}
