// js/main.js
// Entry point — boots the phone simulator.

import { init } from './core/app.js';

let started = false;

function start() {
  if (started) return;
  started = true;
  try {
    init();
  } catch (err) {
    console.error('[main] Initialization failed:', err);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}