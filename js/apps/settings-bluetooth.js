// js/apps/settings-bluetooth.js
// Bluetooth sub-view — matches reference push/pop behavior

import { $, q, setHTML } from '../core/render.js';
import { playClick } from '../core/audio.js';
import { push, pop, createView, setViewHooks } from '../core/render.js';

// Bluetooth devices - hardcoded as in reference
const D = [
  { n: 'Headphones', on: false },
  { n: "Xin's Earbuds v1", on: false },
  { n: "Xin's Earbuds v2", on: false }
];

const I = {
  bt: `<svg viewBox="0 0 24 24"><path stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" fill="none" d="m7 7.5 9.5 9L12 21V3l4.5 4.5-9.5 9"/></svg>`,
  chevL: `<svg viewBox="0 0 12 21"><path fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" d="M10 2 2 10.5 10 19"/></svg>`,
  chevR: `<svg class="chev" viewBox="0 0 8 13"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" d="M1.5 1.5 6.5 6.5 1.5 11.5"/></svg>`
};

let bluetoothEnabled = true;

/**
 * Render and push Bluetooth view onto stack.
 */
export function pushBluetoothView() {
  const body = `
    <div style="height:12px"></div>
    <div class="group">
      <div class="row">
        <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
          <span>Bluetooth</span>
          <span class="switch ${bluetoothEnabled ? 'on' : ''}"></span>
        </div>
      </div>
    </div>
    <div class="bt-h">MY DEVICES</div>
    <div class="group">
      ${D.map((device, index) => `
        <button class="row" data-d="${index}">
          <div class="row-main" style="flex-direction:row;align-items:center;justify-content:space-between">
            <span>${device.n}</span>
            <span class="row-sub" style="color:${device.on ? 'var(--label)' : 'var(--label2)'}">${device.on ? 'Connected' : 'Not Connected'} ${I.chevR}</span>
          </div>
        </button>
      `).join('')}
    </div>
    <p class="bt-foot">Known devices connect automatically when nearby.</p>
  `;

  const view = createView({
    title: 'Bluetooth',
    back: 'Settings',
    cls: 'grouped',
    body
  });

  view.dataset.view = 'settings-bluetooth';

  // Wire after push so elements exist
  setViewHooks(view, {
    onShow: () => wireBluetoothView(view)
  });

  push(view);
}

/**
 * Wire Bluetooth view event handlers.
 */
function wireBluetoothView(view) {
  // Back button already wired by createView → pop()

  // Bluetooth master toggle
  const btToggle = view.querySelector('.switch');
  if (btToggle) {
    btToggle.addEventListener('click', () => {
      playClick();
      bluetoothEnabled = !bluetoothEnabled;
      btToggle.classList.toggle('on', bluetoothEnabled);
      // Persist to localStorage via settings.js saveState
      import('../apps/settings.js').then(m => m.saveState?.());
    });
  }

  // Device rows
  const deviceRows = view.querySelectorAll('[data-d]');
  deviceRows.forEach((row, index) => {
    row.addEventListener('click', () => {
      playClick();
      if (D[index].on) {
        // Connected device - push detail view (stub for now)
        showToast('Device details not implemented');
      } else {
        // Not connected - reference shows toast
        showToast('Not Connected');
      }
    });
  });
}

/**
 * Show toast notification.
 */
function showToast(message, duration = 2000) {
  const toast = document.getElementById('toast');
  if (!toast) return;
  toast.textContent = message;
  toast.hidden = false;
  toast.classList.add('show');
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => { toast.hidden = true; }, 300);
  }, duration);
}