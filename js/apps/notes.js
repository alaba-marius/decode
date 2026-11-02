// js/apps/notes.js — Notes app (neutral placeholder)
import { $, q, qa, setHTML, setPhoneContext } from '../core/render.js';
import { get, set } from '../core/storage.js';
import { playClick } from '../core/audio.js';
import { setForegroundApp } from '../core/app.js';

const NOTES_KEY = 'notes'; // stored as 'drb:notes'
const SEED_VERSION = 3; // v3: single seeded note, replaces old v2 seed notes
const SEEDED_KEY = 'notes-seed-v'; // stored as 'drb:notes-seed-v'
const SEED_ID = 'note-mga-bibilhin';
const OLD_SEED_IDS = ['note-things', 'note-what-happened', 'note-songs'];

// Chevron for the shared .back button (same shape as settings.js I.chevL)
const chevL = `<svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M10 2 2 10.5 10 19"/></svg>`;

let viewStack = [];
let viewTransitionBusy = false;

/* ---------- Data ---------- */

function seedNote() {
  const ts = Date.now() - 30 * 60 * 1000; // created/modified = now minus 30 min, computed once
  return {
    id: SEED_ID,
    title: 'Mga Bibilhin',
    content: '- suka\n- toyo\n- paminta\n- asukal',
    created: ts,
    modified: ts,
    folder: null,
    pinned: false,
  };
}

function todayAt(hour, minute) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0).getTime();
}

function loadNotes() {
  return get(NOTES_KEY, []);
}

function saveNotes(notes) {
  try { set(NOTES_KEY, notes); return true; } catch (_) { return false; }
}

function isSeeded() {
  return get(SEEDED_KEY, 0) === SEED_VERSION;
}

function markSeeded() {
  try { set(SEEDED_KEY, SEED_VERSION); } catch (_) { /* ignore */ }
}

/* ---------- View stack (push/pop, same pattern as settings.js) ---------- */

function pushView(html, wireFn) {
  if (viewTransitionBusy) return;
  const apps = $('apps');
  if (!apps) return;

  viewTransitionBusy = true;

  const newView = document.createElement('div');
  newView.innerHTML = html.trim();
  const viewEl = newView.firstElementChild;
  viewEl.classList.add('push-in');

  if (viewStack.length > 0) {
    viewStack[viewStack.length - 1].classList.add('push-under');
  }

  apps.appendChild(viewEl);
  viewStack.push(viewEl);

  if (wireFn) wireFn(viewEl);

  setTimeout(() => {
    viewEl.classList.remove('push-in');
    if (viewStack.length > 1) {
      viewStack[viewStack.length - 2].classList.remove('push-under');
    }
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

function resetViewStack(mainViewEl) {
  while (viewStack.length > 1) {
    viewStack.pop().remove();
  }
  viewStack[0] = mainViewEl;
  viewTransitionBusy = false;
}

/* ---------- Rendering ---------- */

function fmtDate(ts) {
  const d = new Date(ts);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (d >= yesterday && d < today) return 'Yesterday';
  if (d >= today && d < tomorrow) return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  return d.toLocaleDateString(undefined, { month: 'numeric', day: 'numeric', year: '2-digit' });
}

function fmtTime(ts) {
  return new Date(ts).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function fmtLongDate(ts) {
  return new Date(ts).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });
}

function renderListView(notes) {
  const apps = $('apps');
  if (!apps) return;

  const pinned = notes.filter(n => n.pinned);
  const unpinned = notes.filter(n => !n.pinned);

  const rows = [...pinned, ...unpinned].map(n => {
    const preview = n.content ? n.content.split('\n')[0] : '';
    return `
      <button class="row" data-id="${n.id}">
        <div class="row-main">
          <div class="row-top"><b>${n.title || 'Untitled'}</b></div>
          <div class="row-sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span style="color:var(--label)">${fmtDate(n.modified)}</span>  ${preview}</div>
        </div>
      </button>
    `;
  }).join('');

  const emptyHtml = notes.length === 0 ? `
    <div class="nvw-empty">
      <div style="font-size:40px;line-height:1;margin-bottom:12px">📝</div>
      <div style="font-weight:600;margin-bottom:8px">No notes</div>
      <div style="font-size:14px;color:var(--label2)">Start by creating a new note.</div>
      <button class="nvw-empty-btn" data-compose>New note</button>
    </div>
  ` : '';

  const html = `
    <div class="view grouped" data-view="notes-list">
      <header class="nav">
        <div class="nav-row">
          <div class="nav-l"><button class="back" data-back>${chevL}<span>Folders</span></button></div>
          <div class="nav-t">Notes</div>
          <div class="nav-r"></div>
        </div>
      </header>
      <div class="scroll">
        <h1 class="large-title">Notes</h1>
        <div class="search">
          <svg viewBox="0 0 16 16"><circle cx="6.8" cy="6.8" r="5" fill="none" stroke="currentColor" stroke-width="1.8"></circle><path d="m10.6 10.6 3.8 3.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"></path></svg>
          <span>Search</span>
        </div>
        <div class="group">${rows}${emptyHtml}</div>
        <p class="row-sub" style="text-align:center;margin-top:14px;font-size:12px">${notes.length} Note${notes.length !== 1 ? 's' : ''}</p>
      </div>
    </div>
  `;

  setHTML(apps, html);
  const mainView = apps.querySelector('[data-view="notes-list"]');
  resetViewStack(mainView);
  wireListView(notes);
}

function renderEditorView(note) {
  const apps = $('apps');
  if (!apps) return;

  const html = `
    <div class="view push-in" data-view="notes-editor" data-id="${note.id}">
      <header class="nav solid">
        <div class="nav-row">
          <div class="nav-l"><button class="back" data-back>${chevL}<span>Notes</span></button></div>
          <div class="nav-t"></div>
          <div class="nav-r">
            <span class="icon-btn" data-share><svg viewBox="0 0 24 24"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5M5.5 11v8.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"></svg></span>
            <span class="icon-btn" data-more><svg viewBox="0 0 24 24"><g fill="currentColor"><circle cx="5" cy="12" r="1.7"></circle><circle cx="12" cy="12" r="1.7"></circle><circle cx="19" cy="12" r="1.7"></circle></g></svg></span>
          </div>
        </div>
      </header>
      <div class="scroll">
        <div class="note-date">${fmtLongDate(note.modified)} · ${fmtTime(note.modified)}</div>
        <div class="note-body"><h2>${note.title || 'Untitled'}</h2>${note.content}</div>
      </div>
    </div>
  `;

  pushView(html, (viewEl) => wireEditorView(viewEl, note));
}

/* ---------- Wiring ---------- */

function wireListView(notes) {
  const apps = $('apps');
  if (!apps) return;

  // Nav back button — returns to home screen
  const backBtn = apps.querySelector('[data-back]');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      playClick();
      const apps = $('apps');
      if (apps) {
        apps.hidden = true;
        setPhoneContext('home');
      }
    });
  }

  // Note rows — tap to open editor
  const rows = apps.querySelectorAll('.row[data-id]');
  rows.forEach(row => {
    row.addEventListener('click', () => {
      const id = row.dataset.id;
      const note = notes.find(n => n.id === id);
      if (!note) return;
      playClick();
      renderEditorView(note);
    });
  });

  // Nav scroll: .nav gets solid class on scroll
  const scrollEl = apps.querySelector('.scroll');
  const navEl = apps.querySelector('.nav');
  if (scrollEl && navEl) {
    scrollEl.addEventListener('scroll', () => {
      navEl.classList.toggle('solid', scrollEl.scrollTop > 36);
    });
  }
}

function wireEditorView(viewEl, note) {
  if (!viewEl) return;

  // Back button — pop back to the notes list
  const backBtn = viewEl.querySelector('[data-back]');
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      playClick();
      popView();
    });
  }
}

/* ---------- App entry ---------- */

export function notesApp() {
  const apps = $('apps');
  if (!apps) return;

  let notes = loadNotes();
  if (!isSeeded()) {
    notes = notes.filter(n => !OLD_SEED_IDS.includes(n.id));
    if (!notes.find(n => n.id === SEED_ID)) {
      notes.push(seedNote());
    }
    saveNotes(notes);
    markSeeded();
  }

  renderListView(notes);

  apps.hidden = false;
  setPhoneContext('app');
  setForegroundApp('notes');
}
