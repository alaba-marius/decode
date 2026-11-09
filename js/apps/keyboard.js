// js/apps/keyboard.js
// A fake iOS keyboard for the Messages story: it slides up when a dialogue option is chosen,
// shows each typed character as a key press, and slides down again after the message is sent.
// Purely visual: the real text goes into the composer field (see typeInto in js/apps/messages.js).

import { playKeyTap, playKeyMod } from '../core/audio.js';

export const KB_HEIGHT = 250; // px, must match css/apps-keyboard.css

const LETTER_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const NUM_ROWS = ['1234567890', '-/:;()$&@"', ".,?!'"];

const key = (ch, cls = '') => {
  const e = ch === '"' ? '&quot;' : ch; // a double quote must be escaped inside the attribute
  return '<span class="kb-k ' + cls + '" data-ch="' + e + '"><i>' + e + '</i></span>';
};

function rowHtml(chars) {
  return '<div class="kb-row">' + chars.split('').map((c) => key(c)).join('') + '</div>';
}

function layoutHtml(rows, kind) {
  const shift = kind === 'abc'
    ? '<span class="kb-k kb-wide" data-sp="shift"><svg viewBox="0 0 24 24"><path d="M12 4 4 13h4.5v6h7v-6H20z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></span>'
    : '<span class="kb-k kb-wide" data-sp="sym">#+=</span>';
  const del = '<span class="kb-k kb-wide" data-sp="del"><svg viewBox="0 0 24 24"><path d="M9 6h10a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 18H9l-5.5-6zM12.5 9.5l5 5M17.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  const toggle = kind === 'abc' ? '<span class="kb-k kb-sp" data-sp="to-num">123</span>' : '<span class="kb-k kb-sp" data-sp="to-abc">ABC</span>';
  return '<div class="kb-lay" data-kind="' + kind + '">' +
    rowHtml(rows[0]) +
    '<div class="kb-row kb-r2' + (kind === 'abc' ? ' kb-inset' : '') + '">' + rows[1].split('').map((c) => key(c)).join('') + '</div>' +
    '<div class="kb-row kb-r3">' + shift + '<div class="kb-mid">' + rows[2].split('').map((c) => key(c)).join('') + '</div>' + del + '</div>' +
    '<div class="kb-row kb-r4">' + toggle + '<span class="kb-k kb-space" data-ch=" "><i>space</i></span><span class="kb-k kb-sp kb-ret" data-sp="ret">return</span></div>' +
    '</div>';
}

function build() {
  const kb = document.createElement('div');
  kb.className = 'kb';
  kb.innerHTML = layoutHtml(LETTER_ROWS, 'abc') + layoutHtml(NUM_ROWS, 'num') +
    '<div class="kb-foot"><svg class="kb-globe" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 12h17M12 3.5c2.3 2.5 3.4 5.3 3.4 8.5s-1.1 6-3.4 8.5c-2.3-2.5-3.4-5.3-3.4-8.5S9.7 6 12 3.5z" fill="none" stroke="currentColor" stroke-width="1.6"/></svg>' +
    '<svg class="kb-mic" viewBox="0 0 24 24"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg></div>';
  setLayout(kb, 'abc');
  return kb;
}

function setLayout(kb, kind) {
  kb.querySelectorAll('.kb-lay').forEach((l) => { l.style.display = l.dataset.kind === kind ? '' : 'none'; });
  kb.dataset.kind = kind;
}

function flash(node) {
  if (!node) return;
  node.classList.add('hit');
  setTimeout(() => node.classList.remove('hit'), 90);
}

// Keep the last bubble visible: bottom padding of the message list = composer height (+ keyboard when it is up).
function fitScroll(threadEl) {
  const sc = threadEl.querySelector('.scroll');
  const co = threadEl.querySelector('.composer');
  if (!sc || !co) return;
  const up = threadEl.classList.contains('kb-up');
  sc.style.paddingBottom = Math.round(co.offsetHeight) + 14 + (up ? KB_HEIGHT : 0) + 'px';
  sc.scrollTop = sc.scrollHeight;
}

/** Slide the keyboard up inside a thread view (the element with data-view). */
export function showKeyboard(threadEl) {
  if (!threadEl) return;
  let kb = threadEl.querySelector('.kb');
  if (!kb) {
    kb = build();
    threadEl.appendChild(kb);
  }
  setLayout(kb, 'abc');
  kb.getBoundingClientRect(); // let the browser register the start position
  threadEl.classList.add('kb-up');
  kb.classList.add('on');
  fitScroll(threadEl);
}

/** Slide the keyboard down. */
export function hideKeyboard(threadEl) {
  if (!threadEl) return;
  threadEl.classList.remove('kb-up');
  const kb = threadEl.querySelector('.kb');
  if (kb) kb.classList.remove('on');
  fitScroll(threadEl);
}

/** Show one character being pressed (switches between the letter and number layouts like a person would). */
export function pressKey(threadEl, ch) {
  const kb = threadEl && threadEl.querySelector('.kb');
  if (!kb) return;
  const lower = ch.toLowerCase();
  const isLetter = /^[a-z]$/.test(lower);
  const want = ch === ' ' ? kb.dataset.kind : isLetter ? 'abc' : 'num';
  if (want !== kb.dataset.kind) {
    flash(kb.querySelector('[data-sp="' + (want === 'num' ? 'to-num' : 'to-abc') + '"]'));
    playKeyMod(); // the 123 / ABC key
    setLayout(kb, want);
  }
  const lay = kb.querySelector('.kb-lay[data-kind="' + kb.dataset.kind + '"]');
  const k = ch === ' ' ? lay.querySelector('.kb-space') : [...lay.querySelectorAll('.kb-k[data-ch]')].find((n) => n.dataset.ch === lower);
  flash(k);
  if (ch === ' ') playKeyMod(); else playKeyTap();
}

/** The return key lights up when the message is sent. */
export function pressReturn(threadEl) {
  const kb = threadEl && threadEl.querySelector('.kb');
  if (!kb) return;
  const lay = kb.querySelector('.kb-lay[data-kind="' + kb.dataset.kind + '"]');
  flash(lay && lay.querySelector('[data-sp="ret"]'));
  playKeyMod();
}
