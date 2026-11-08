// js/apps/safari.js
// Safari (iOS 15/16 look): first-time start page, no favorites or history yet. App id is 'web' (home screen label 'Browser').
// Content comes from STORY.apps.safari when it exists (favorites, reading list, ...); everything is empty for now.

import { $, setHTML, setPhoneContext } from '../core/render.js';
import { STORY } from '../data/story.js';
import { setForegroundApp } from '../core/app.js';

const I = {
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M12 2.8 4.6 5.6v5.7c0 4.6 3 8.3 7.4 9.9 4.4-1.6 7.4-5.3 7.4-9.9V5.6z"/><path d="M12 2.8v18.4" opacity=".35"/></svg>',
  back: '<svg viewBox="0 0 12 21" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 2 2 10.5 10 19"/></svg>',
  fwd: '<svg viewBox="0 0 12 21" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 2l8 8.5L2 19"/></svg>',
  share: '<svg viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15.5V2.5M8 6l4-3.8L16 6M7.5 10H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2h-1.5"/></svg>',
  book: '<svg viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 5.2C11 3.4 8 2.6 2.6 2.8v15.4c5.4-.2 8.4.6 10.4 2.4 2-1.8 5-2.6 10.4-2.4V2.8C18 2.6 15 3.4 13 5.2zM13 5.2v15.4"/></svg>',
  tabs: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="7.5" y="2.8" width="13.7" height="13.7" rx="2.6"/><path d="M4.6 7.6a2.6 2.6 0 0 0-1.8 2.5v8.2a2.9 2.9 0 0 0 2.9 2.9H14a2.6 2.6 0 0 0 2.5-1.8" stroke-linecap="round"/></svg>',
};

export function safariApp() {
  const apps = $('apps');
  if (!apps) return;
  const cfg = (STORY.apps && STORY.apps.safari) || {};
  const privacy = cfg.privacyText || 'In the last seven days, Safari has not encountered any trackers.';
  setHTML(apps, `
    <div class="sf" id="sf">
      <div class="sf-page">
        <div class="sf-sec">
          <h2 class="sf-h"><span class="sf-ph">${I.shield}</span>Privacy Report</h2>
          <div class="sf-card"><span class="sf-shield">${I.shield}</span><span class="sf-ptxt">${privacy}</span></div>
        </div>
      </div>
      <div class="sf-bars">
        <div class="sf-url"><span class="sf-aa"><small>A</small>A</span><span class="sf-ph2">Search or enter website name</span><span class="sf-aa-sp"></span></div>
        <div class="sf-tools">
          <button class="sf-t off" aria-label="Back">${I.back}</button>
          <button class="sf-t off" aria-label="Forward">${I.fwd}</button>
          <button class="sf-t off" aria-label="Share">${I.share}</button>
          <button class="sf-t" aria-label="Bookmarks">${I.book}</button>
          <button class="sf-t" aria-label="Tabs">${I.tabs}</button>
        </div>
      </div>
    </div>`);
  setPhoneContext('app');
  setForegroundApp('web');
}
