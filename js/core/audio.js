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
  return Promise.resolve(); // UI click sound removed (taps, page swipes, gesture bar)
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
 * Play SMS sent message sound (assets/audio/sent.mp3).
 * @returns {Promise<void>}
 */
export function playSend() {
  return playFile(SEND_FILE, SEND_GAIN);
}

/** Timer-finished alarm, passcode digit tap, and the end-of-call tone (assets/audio/alarm.mp3, pindigit.mp3, endcall.mp3). */
export function playAlarm() { return playFile(ALARM_FILE, ALARM_GAIN); }
export function playPinDigit() { return playFile(PINDIGIT_FILE, PINDIGIT_GAIN); }
export function playCallEnd() { return playFile(ENDCALL_FILE, ENDCALL_GAIN); }

/** Outgoing-call ringing (assets/audio/ringing.mp3): loops until stopRingback() is called. */
let ringToken = 0;
let ringSrc = null;
function stopRingSource() {
  if (ringSrc) {
    try { ringSrc.stop(); } catch (_) { /* already stopped */ }
    ringSrc = null;
  }
}
export async function startRingback() {
  const token = ++ringToken;
  stopRingSource();
  const ctx = getContext();
  if (!ctx) return;
  let buf;
  try { buf = await loadBuffer(RINGING_FILE); } catch (_) { return; }
  if (token !== ringToken) return; // stopped (or restarted) while the file was loading
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  const g = ctx.createGain();
  g.gain.value = RINGING_GAIN;
  src.connect(g).connect(ctx.destination);
  src.start();
  ringSrc = src;
}
export function stopRingback() {
  ringToken++;
  stopRingSource();
}


/** Unlock sound (assets/audio/unlock.mp3), played right as the phone unlocks. */
export function playUnlock() { return playFile(UNLOCK_FILE, UNLOCK_GAIN); }

/** Keyboard sounds (assets/audio/keytap.mp3, keymod.mp3, keydelete.mp3). */
export function playKeyTap() { return playFile(KEYTAP_FILE, KEY_GAIN); }
export function playKeyMod() { return playFile(KEYMOD_FILE, KEY_GAIN); }
export function playKeyDelete() { return playFile(KEYDELETE_FILE, KEY_GAIN); }

/**
 * Play notification sound (assets/audio/notif.mp3).
 * @returns {Promise<void>}
 */
export async function playNotif() {
  return playFile(NOTIF_FILE, NOTIF_GAIN);
}

/**
 * Play incoming-message sound (assets/audio/recv (edited).mp3).
 * @returns {Promise<void>}
 */
export async function playRecv() {
  return playFile(RECV_FILE, RECV_GAIN);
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

// ---- Audio-file playback (notifications / messages) ----
// Fetch + decode once per file, cache the buffer, and play through the shared
// AudioContext with a fresh source node per call so overlapping plays work.
// A failed fetch/decode falls back to an HTMLAudioElement; total failure is
// silent and never crashes the app.

// Per-sound gain — single easy-to-find constants for volume tweaks.
const NOTIF_FILE = 'notif.mp3';
const NOTIF_GAIN = 1.0;
const RECV_FILE = 'recv (edited).mp3';
const RECV_GAIN = 1.0;
const SEND_FILE = 'sent.mp3';
const SEND_GAIN = 1.0;
const KEYTAP_FILE = 'keytap.mp3';       // letter, number and punctuation keys
const KEYMOD_FILE = 'keymod.mp3';       // space, return and the 123/ABC key
const KEYDELETE_FILE = 'keydelete.mp3'; // delete key (not used by the story yet)
const UNLOCK_FILE = 'unlock.mp3';       // played when the correct passcode unlocks the phone
const UNLOCK_GAIN = 0.6;
const ALARM_FILE = 'alarm.mp3';         // timer finished
const ALARM_GAIN = 1.0;
const PINDIGIT_FILE = 'pindigit.mp3';   // every digit pressed on the passcode screen
const PINDIGIT_GAIN = 1.0;
const RINGING_FILE = 'ringing.mp3';     // outgoing call ringing (loops until answered / no answer / hung up)
const RINGING_GAIN = 1.0;
const ENDCALL_FILE = 'endcall.mp3';     // call ended or nobody answered
const ENDCALL_GAIN = 1.0;
const KEY_GAIN = 0.5;                   // typing plays many sounds in a row, so keep it softer than 1.0

const AUDIO_DIR = 'assets/audio/';

const fileBuffers = {};
const fileLoading = {};

function fileUrl(name) {
  // encodeURI percent-encodes the space and parentheses in "recv (edited).mp3".
  return AUDIO_DIR + encodeURI(name);
}

function loadBuffer(name) {
  if (fileBuffers[name]) return Promise.resolve(fileBuffers[name]);
  if (fileLoading[name]) return fileLoading[name];
  const p = (async () => {
    const res = await fetch(fileUrl(name));
    const ab = await res.arrayBuffer();
    const ctx = getContext();
    if (!ctx) throw new Error('no audio context');
    fileBuffers[name] = await ctx.decodeAudioData(ab);
    return fileBuffers[name];
  })();
  fileLoading[name] = p;
  p.catch(() => {}); // silent — audio is optional
  return p;
}

// Non-blocking preload at startup so the first play has no fetch/decode delay.
loadBuffer(NOTIF_FILE);
loadBuffer(RECV_FILE);
loadBuffer(SEND_FILE);
loadBuffer(KEYTAP_FILE);
loadBuffer(KEYMOD_FILE);
loadBuffer(KEYDELETE_FILE);
loadBuffer(UNLOCK_FILE);
loadBuffer(ALARM_FILE);
loadBuffer(PINDIGIT_FILE);
loadBuffer(RINGING_FILE);
loadBuffer(ENDCALL_FILE);

/**
 * Play an audio file from assets/audio through the shared AudioContext.
 * Overlapping plays are allowed (a fresh source node per play). On fetch or
 * decode failure falls back to an HTMLAudioElement; if that fails too, fails
 * silently. Never throws to the caller.
 * @param {string} name - file name, e.g. 'notif.mp3'
 * @param {number} gain - peak gain 0..1 (default 1.0)
 * @returns {Promise<void>}
 */
export async function playFile(name, gain = 1.0) {
  const ctx = getContext();
  if (!ctx) return;
  let buf;
  try {
    buf = await loadBuffer(name);
  } catch (_) {
    buf = undefined;
  }
  if (buf) {
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(ctx.destination);
    src.start();
    return;
  }
  try {
    const audio = new Audio(fileUrl(name));
    audio.volume = gain;
    await audio.play().catch(() => {});
  } catch (_) {
    // ignore — audio is optional
  }
}