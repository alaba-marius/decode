// js/apps/konek.js
// Konek (chat app). This file is the chat list screen; the conversation screen comes later.
// Chats live in STORY.apps.konek.chats (js/data/story.js).

import { $, q, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { playClick } from '../core/audio.js';
import { setForegroundApp, closeApp } from '../core/app.js';

const BACK = '<svg viewBox="0 0 10 17" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M8.6 1.5 2 8.5l6.6 7"/></svg>';
const ADD_FRIEND = '<svg viewBox="0 0 26 19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="5.2" r="4"/><path d="M1.4 17.6v-1.2c0-3.3 3.1-5.4 7.6-5.4s7.6 2.1 7.6 5.4v1.2z"/><path d="M21 3.6v8M17 7.6h8"/></svg>';
const GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
const PERSON = '<svg viewBox="0 0 52 52"><circle cx="26" cy="20" r="8.5" fill="#6f7a82"/><path d="M9 46c0-9.6 7.6-14.5 17-14.5S43 36.4 43 46z" fill="#6f7a82"/></svg>';

function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

function avatarHtml(chat) {
  if (chat.avatar) return `<span class="kc-av"><img src="${esc(chat.avatar)}" alt=""></span>`;
  return `<span class="kc-av kc-av-none">${PERSON}</span>`;
}

function rowHtml(chat) {
  return `<div class="kc-row" data-chat="${esc(chat.id)}">${avatarHtml(chat)}<div class="kc-main"><div class="kc-name">${esc(chat.name)}</div><div class="kc-prev">${esc(chat.preview)}</div></div><div class="kc-time">${esc(chat.time)}</div></div>`;
}

/* ---------- App entry ---------- */

export function konekApp() {
  const apps = $('apps');
  if (!apps) return;
  const cfg = (STORY.apps && STORY.apps.konek) || {};
  const chats = cfg.chats || [];

  setHTML(apps, `
    <div class="kc">
      <div class="kc-top">
        <div class="kc-bar">
          <button class="kc-back" aria-label="Back">${BACK}</button>
          <h1 class="kc-title">${esc(cfg.title || 'Konek')}</h1>
          <span class="kc-acts"><button class="kc-act" aria-label="Add friend">${ADD_FRIEND}</button><button class="kc-act" aria-label="Settings">${GEAR}</button></span>
        </div>
      </div>
      <div class="kc-list">${chats.map(rowHtml).join('')}</div>
    </div>
  `);

  setPhoneContext('app');
  setForegroundApp('konek');

  const back = q('.kc-back', apps);
  if (back) back.addEventListener('click', () => { playClick(); closeApp(); });

  const list = q('.kc-list', apps);
  if (list) {
    list.addEventListener('click', (e) => {
      const row = e.target.closest('.kc-row');
      if (row) { playClick(); openChat(row.dataset.chat, konekApp); }
    });
  }
}

/* ---------- Conversation screen ---------- */

const SEARCH = '<svg viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="9.5" cy="9.5" r="7"/><path d="m15 15 5.5 5.5"/></svg>';
const STICKER_ICON = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12.6 16.6H5A3.8 3.8 0 0 1 1.2 12.8V5A3.8 3.8 0 0 1 5 1.2h8A3.8 3.8 0 0 1 16.8 5v7.6z"/><path d="M16.8 11.2c-3.4 0-5.6 1.2-5.6 5.4"/><path d="M5.8 6v1.2M10.6 6v1.2M5.8 10.2c1.4 1.2 3 1.2 4.4 0"/></svg>';
const SEND_ARROW = '<svg viewBox="0 0 18 20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V2.4M2.8 8.4 9 2.2l6.2 6.2"/></svg>';
const SAMPLE_STICKER = '<svg viewBox="0 0 110 110"><rect x="6" y="6" width="98" height="98" rx="34" fill="#fdeef6"/><circle cx="40" cy="52" r="5" fill="#3a2a35"/><circle cx="70" cy="52" r="5" fill="#3a2a35"/><path d="M42 70q13 12 26 0" fill="none" stroke="#3a2a35" stroke-width="4" stroke-linecap="round"/><circle cx="29" cy="66" r="6" fill="#f7b6cf" opacity=".7"/><circle cx="81" cy="66" r="6" fill="#f7b6cf" opacity=".7"/></svg>';

function chatAvatar(chat) {
  if (chat.avatar) return `<span class="kx-av"><img src="${esc(chat.avatar)}" alt=""></span>`;
  return `<span class="kx-av">${PERSON}</span>`;
}

/** One message from the contact: avatar + name, an optional quoted reply, then one or more bubbles; or a sticker. */
function groupHtml(chat, m) {
  const head = `${chatAvatar(chat)}<div class="kx-col"><div class="kx-name">${esc(chat.name)}</div>`;
  if (m.type === 'sticker') {
    const art = m.src ? `<img src="${esc(m.src)}" alt="">` : SAMPLE_STICKER;
    return `<div class="kx-group">${head}<div class="kx-line kx-line-stk"><div class="kx-stk">${art}</div><div class="kx-time">${esc(m.time)}</div></div></div></div>`;
  }
  const quote = m.quote
    ? `<div class="kx-quote"><div class="kx-qt">${esc(m.quote.title)}</div><div class="kx-qx">${esc(m.quote.text)}</div></div>`
    : '';
  const bubbles = (m.bubbles || []).map((t, i, all) => {
    const time = i === all.length - 1 && m.time ? `<div class="kx-time">${esc(m.time)}</div>` : '';
    return `<div class="kx-line"><div class="kx-bub${i === 0 ? ' kx-first' : ''}">${esc(t)}</div><div class="kx-side">${time}</div></div>`;
  }).join('');
  return `<div class="kx-group">${head}${quote}${bubbles}</div></div>`;
}

function openChat(chatId, onBack) {
  const apps = $('apps');
  if (!apps) return;
  const cfg = (STORY.apps && STORY.apps.konek) || {};
  const chat = (cfg.chats || []).find((c) => c.id === chatId);
  if (!chat) return;

  setHTML(apps, `
    <div class="kx">
      <div class="kc-top">
        <div class="kc-bar">
          <button class="kc-back" aria-label="Back">${BACK}</button>
          <h1 class="kc-title">${esc(chat.name)}</h1>
          <span class="kc-acts"><button class="kc-act" aria-label="Search">${SEARCH}</button><button class="kc-act" aria-label="Settings">${GEAR}</button></span>
        </div>
      </div>
      <div class="kx-scroll">${(chat.messages || []).map((m) => groupHtml(chat, m)).join('')}</div>
      <div class="kx-compose">
        <div class="kx-field">${STICKER_ICON}</div>
        <button class="kx-send" aria-label="Send">${SEND_ARROW}</button>
      </div>
    </div>
  `);

  setPhoneContext('app');
  setForegroundApp('konek');

  const scroll = q('.kx-scroll', apps);
  if (scroll) scroll.scrollTop = scroll.scrollHeight; // open at the newest message
  const back = q('.kc-back', apps);
  if (back) back.addEventListener('click', () => { playClick(); onBack(); });
}
