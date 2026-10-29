// js/core/storage.js
// Safe localStorage persistence with key prefix and error handling.

const PREFIX = 'drb:'; // Decode-Rebuilt namespace

function prefixed(key) {
  return `${PREFIX}${key}`;
}

/**
 * Read a value from localStorage.
 * @param {string} key - Storage key (without prefix).
 * @param {any} fallback - Value returned if missing or invalid.
 * @returns {any} Parsed value or fallback.
 */
export function get(key, fallback = null) {
  try {
    const raw = localStorage.getItem(prefixed(key));
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

/**
 * Write a value to localStorage.
 * @param {string} key - Storage key (without prefix).
 * @param {any} value - Value to serialize and store.
 * @returns {boolean} True on success, false on failure.
 */
export function set(key, value) {
  try {
    localStorage.setItem(prefixed(key), JSON.stringify(value));
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Remove a value from localStorage.
 * @param {string} key - Storage key (without prefix).
 * @returns {boolean} True if removed, false on error.
 */
export function remove(key) {
  try {
    localStorage.removeItem(prefixed(key));
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Clear all keys under the project prefix.
 * @returns {number} Number of keys removed.
 */
export function clearAll() {
  let count = 0;
  try {
    const keys = Object.keys(localStorage).filter(k => k.startsWith(PREFIX));
    keys.forEach(k => { localStorage.removeItem(k); count++; });
  } catch (_) {
    // ignore
  }
  return count;
}

/**
 * Get all stored keys (without prefix) for debugging.
 * @returns {string[]}
 */
export function listKeys() {
  try {
    return Object.keys(localStorage)
      .filter(k => k.startsWith(PREFIX))
      .map(k => k.slice(PREFIX.length));
  } catch (_) {
    return [];
  }
}