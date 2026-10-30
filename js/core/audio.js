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

/**
 * Play SMS send tone (1250Hz triangle 50ms).
 * @returns {Promise<void>}
 */
export function playSend() {
  return playTone({ freq: 1250, dur: 0.05, gain: 0.02, type: 'triangle' });
}

/**
 * Play SMS receive tone (1100Hz triangle 50ms).
 * @returns {Promise<void>}
 */
export function playReceive() {
  return playTone({ freq: 1100, dur: 0.05, gain: 0.02, type: 'triangle' });
}

/**
 * Play keypad/DTMF tone for key index k.
 * @param {number} k - Key index (0-9, *, #).
 * @returns {Promise<void>}
 */
export function playKeypad(k) {
  return playTone({ freq: 697 + k * 40, dur: 0.12, gain: 0.03 });
}

/**
 * Play notification ding (two-tone sequence).
 * @returns {Promise<void>}
 */
export async function playDing() {
  await playTone({ freq: 1320, dur: 0.08, gain: 0.03 });
  await playTone({ freq: 1760, dur: 0.14, gain: 0.03 });
}

/**
 * Play Toki notification (two-tone triangle sequence).
 * @returns {Promise<void>}
 */
export async function playToki() {
  await playTone({ freq: 988, dur: 0.09, gain: 0.035, type: 'triangle' });
  await playTone({ freq: 1319, dur: 0.16, gain: 0.035, type: 'triangle' });
}

/**
 * Play passcode error tone (180Hz square 120ms).
 * @returns {Promise<void>}
 */
export function playPasscodeError() {
  return playTone({ freq: 180, dur: 0.12, gain: 0.04, type: 'square' });
}

/**
 * Play call ring tone (425Hz 1s). Caller repeats externally.
 * @returns {Promise<void>}
 */
export function playCallRing() {
  return playTone({ freq: 425, dur: 1, gain: 0.035 });
}

/**
 * Play voicemail beep (1000Hz 350ms).
 * @returns {Promise<void>}
 */
export function playVoicemailBeep() {
  return playTone({ freq: 1000, dur: 0.35, gain: 0.05 });
}

/**
 * Play call end tone (two 480Hz tones).
 * @returns {Promise<void>}
 */
export async function playCallEnd() {
  await playTone({ freq: 480, dur: 0.15, gain: 0.03 });
  await playTone({ freq: 480, dur: 0.15, gain: 0.03 });
}

/**
 * Play incoming call ring sequence (4 tones at 180ms intervals).
 * @returns {Promise<void>}
 */
export async function playIncomingCall() {
  const tones = [659, 784, 988, 784];
  for (let i = 0; i < tones.length; i++) {
    await playTone({ freq: tones[i], dur: 0.18, gain: 0.03, type: 'triangle' });
    if (i < tones.length - 1) {
      await new Promise(r => setTimeout(r, 180));
    }
  }
}

/**
 * Play delete tone (700Hz triangle 60ms).
 * @returns {Promise<void>}
 */
export function playDelete() {
  return playTone({ freq: 700, dur: 0.06, gain: 0.02, type: 'triangle' });
}