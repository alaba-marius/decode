// js/core/audio.js
// Optional Web Audio API UI sounds — failures never crash the app.

let audioCtx = null;

/**
 * Get or create the shared AudioContext.
 * Resumes if suspended (autoplay policy).
 * @returns {AudioContext|null}
 */
function getContext() {
  if (typeof AudioContext === 'undefined' && typeof webkitAudioContext === 'undefined') {
    return null;
  }
  const Ctor = AudioContext || webkitAudioContext;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/**
 * Play a simple tone.
 * @param {Object} opts
 * @param {number} opts.freq - Frequency in Hz (default 880).
 * @param {number} opts.dur - Duration in seconds (default 0.08).
 * @param {string} opts.type - Oscillator type (default 'sine').
 * @param {number} opts.gain - Peak gain 0..1 (default 0.08).
 * @returns {Promise<void>} Resolves when tone finishes or fails silently.
 */
export async function playTone({ freq = 880, dur = 0.08, type = 'sine', gain = 0.08 } = {}) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.linearRampToValueAtTime(gain, ctx.currentTime + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
    await new Promise(r => setTimeout(r, dur * 1000 + 50));
  } catch (_) {
    // ignore — audio is optional
  }
}

/**
 * Play a standard UI click/tap sound.
 * @returns {Promise<void>}
 */
export function playClick() {
  return playTone({ freq: 900, dur: 0.06, gain: 0.06 });
}

/**
 * Play a standard UI confirmation/positive sound.
 * @returns {Promise<void>}
 */
export function playConfirm() {
  return playTone({ freq: 1200, dur: 0.1, gain: 0.07 });
}

/**
 * Play a standard UI error/negative sound.
 * @returns {Promise<void>}
 */
export function playError() {
  return playTone({ freq: 300, dur: 0.15, type: 'square', gain: 0.08 });
}

/**
 * Play a short notification chime.
 * @returns {Promise<void>}
 */
export function playNotify() {
  return playTone({ freq: 800, dur: 0.12, gain: 0.07 });
}

/**
 * Check if Web Audio is available.
 * @returns {boolean}
 */
export function isAvailable() {
  return getContext() !== null;
}