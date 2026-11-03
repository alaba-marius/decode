// js/core/render.js
// Safe DOM rendering utilities — matches existing HTML/CSS conventions.

import { showNotificationBanner, hideNotificationBanner } from './notification-banner.js';

/**
 * Get element by ID safely.
 * @param {string} id - Element ID (without #).
 * @returns {HTMLElement|null}
 */
export function $(id) {
  return document.getElementById(id);
}

/**
 * Query first element matching selector within root.
 * @param {string} selector - CSS selector.
 * @param {Element|Document} [root=document] - Root to search.
 * @returns {Element|null}
 */
export function q(selector, root = document) {
  return root.querySelector(selector);
}

/**
 * Query all elements matching selector within root.
 * @param {string} selector - CSS selector.
 * @param {Element|Document} [root=document] - Root to search.
 * @returns {NodeListOf<Element>}
 */
export function qa(selector, root = document) {
  return root.querySelectorAll(selector);
}

/**
 * Set text content safely (no HTML injection).
 * @param {HTMLElement|null} el - Target element.
 * @param {string|number|null|undefined} text - Text to set.
 * @returns {boolean} True if set.
 */
export function setText(el, text) {
  if (!el) return false;
  el.textContent = text == null ? '' : String(text);
  return true;
}

/**
 * Set HTML content (use only with trusted content).
 * @param {HTMLElement|null} el - Target element.
 * @param {string} html - HTML string.
 * @returns {boolean} True if set.
 */
export function setHTML(el, html) {
  if (!el) return false;
  el.innerHTML = html;
  return true;
}

/**
 * Show an element by removing hidden attribute.
 * @param {HTMLElement|null} el
 * @returns {boolean}
 */
export function show(el) {
  if (!el) return false;
  el.hidden = false;
  el.removeAttribute('hidden');
  return true;
}

/**
 * Hide an element by setting hidden attribute.
 * @param {HTMLElement|null} el
 * @returns {boolean}
 */
export function hide(el) {
  if (!el) return false;
  el.hidden = true;
  return true;
}

/**
 * Toggle visibility.
 * @param {HTMLElement|null} el
 * @param {boolean} [force] - If provided, force show (true) or hide (false).
 * @returns {boolean} New visibility state.
 */
export function toggleHidden(el, force) {
  if (!el) return false;
  const next = force !== undefined ? force : !el.hidden;
  el.hidden = next;
  return !next;
}

/**
 * Add a class safely.
 * @param {HTMLElement|null} el
 * @param {string} cls
 * @returns {boolean}
 */
export function addClass(el, cls) {
  if (!el || !cls) return false;
  el.classList.add(cls);
  return true;
}

/**
 * Remove a class safely.
 * @param {HTMLElement|null} el
 * @param {string} cls
 * @returns {boolean}
 */
export function removeClass(el, cls) {
  if (!el || !cls) return false;
  el.classList.remove(cls);
  return true;
}

/**
 * Toggle a class safely.
 * @param {HTMLElement|null} el
 * @param {string} cls
 * @param {boolean} [force] - If provided, force add (true) or remove (false).
 * @returns {boolean} True if class is now present.
 */
export function toggleClass(el, cls, force) {
  if (!el || !cls) return false;
  return el.classList.toggle(cls, force);
}

/**
 * Check if element has a class.
 * @param {HTMLElement|null} el
 * @param {string} cls
 * @returns {boolean}
 */
export function hasClass(el, cls) {
  return el ? el.classList.contains(cls) : false;
}

/**
 * Set phone context (data-ctx attribute on #phone).
 * Values: 'lock' | 'pass' | 'hello' | 'home' | 'app'
 * @param {string} ctx
 * @returns {boolean}
 */
export function setPhoneContext(ctx) {
  const phone = $('phone');
  if (!phone) return false;
  phone.dataset.ctx = ctx;
  return true;
}

/**
 * Get current phone context.
 * @returns {string}
 */
export function getPhoneContext() {
  const phone = $('phone');
  return phone?.dataset.ctx || 'lock';
}

/**
 * Set dark mode on phone (data-dark attribute).
 * @param {boolean} on
 * @returns {boolean}
 */
export function setDarkMode(on) {
  const phone = $('phone');
  if (!phone) return false;
  phone.dataset.dark = on ? '1' : '0';
  return true;
}

/**
 * Set theme on document and phone.
 * @param {'dark'|'light'} theme
 * @returns {boolean}
 */
export function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const phone = $('phone');
  if (phone) phone.dataset.dark = theme === 'dark' ? '1' : '0';
  return true;
}

/**
 * Toggle back-to-app button visibility (data-back attribute).
 * @param {boolean} on
 * @returns {boolean}
 */
export function setBackButtonVisible(on) {
  const phone = $('phone');
  if (!phone) return false;
  phone.dataset.back = on ? '1' : '0';
  return true;
}

/**
 * Set in-call state on phone (data-incall attribute).
 * @param {boolean} on
 * @returns {boolean}
 */
export function setInCall(on) {
  const phone = $('phone');
  if (!phone) return false;
  phone.dataset.incall = on ? '1' : '0';
  return true;
}

/**
 * Set light home mode on phone (data-lighthome attribute).
 * @param {boolean} on
 * @returns {boolean}
 */
export function setLightHome(on) {
  const phone = $('phone');
  if (!phone) return false;
  phone.dataset.lighthome = on ? '1' : '0';
  return true;
}

/**
 * Set status bar time.
 * @param {string} time - HH:MM format.
 * @returns {boolean}
 */
export function setStatusTime(time) {
  return setText($('stTime'), time);
}

/**
 * Set battery level (0-100).
 * @param {number} level
 * @returns {boolean}
 */
export function setBatteryLevel(level) {
  const batt = q('.batt');
  if (!batt) return false;
  batt.style.setProperty('--lvl', `${Math.max(0, Math.min(100, level))}%`);
  return true;
}

/**
 * Show notification center.
 * @returns {boolean}
 */
export function showNC() {
  return addClass($('nc'), 'on');
}

/**
 * Hide notification center.
 * @returns {boolean}
 */
export function hideNC() {
  return removeClass($('nc'), 'on');
}

/**
 * Show banner with message.
 * @param {string} msg
 * @param {HTMLElement|null} [avatar] - Optional avatar element.
 * @returns {boolean}
 */
export function showBanner(notif) {
  if (!notif) return false;
  return Boolean(showNotificationBanner(notif));
}

/**
 * Hide banner.
 * @returns {boolean}
 */
export function hideBanner() {
  hideNotificationBanner();
  return true;
}

/**
 * Show toast message.
 * @param {string} msg
 * @param {number} [duration=2500] - Auto-hide delay in ms.
 * @returns {boolean}
 */
let toastTimer = 0;

export function showToast(msg, duration = 2500) {
  const toast = $('toast');
  if (!toast) return false;
  clearTimeout(toastTimer);
  toast.textContent = msg;
  addClass(toast, 'on');
  toastTimer = setTimeout(() => {
    removeClass(toast, 'on');
    toastTimer = 0;
  }, duration);
  return true;
}

export function setMessagesBadge(count) {
  const badge = $('messages-badge');
  if (!badge) return false;
  const n = Math.max(0, Math.floor(Number(count) || 0));
  badge.textContent = n > 99 ? '99+' : String(n);
  badge.hidden = n <= 0;
  return true;
}

export function setPhoneBadge(count) {
  const badge = $('phone-badge');
  if (!badge) return false;
  const n = Math.max(0, Math.floor(Number(count) || 0));
  badge.textContent = n > 99 ? '99+' : String(n);
  badge.hidden = n <= 0;
  return true;
}

/**
 * Show navigation tip.
 * @param {string} msg
 * @returns {boolean}
 */
export function showNavTip(msg) {
  const tip = $('navTip');
  if (!tip) return false;
  tip.textContent = msg;
  return addClass(tip, 'on');
}

/**
 * Hide navigation tip.
 * @returns {boolean}
 */
export function hideNavTip() {
  return removeClass($('navTip'), 'on');
}

/**
 * Show app switcher.
 * @returns {boolean}
 */
export function showSwitcher() {
  return addClass($('switcher'), 'on');
}

/**
 * Hide app switcher.
 * @returns {boolean}
 */
export function hideSwitcher() {
  return removeClass($('switcher'), 'on');
}

/**
 * Set wallpaper photo (for lock/home screens).
 * @param {string} url - Image URL or data URI.
 * @returns {boolean}
 */
export function setWallpaper(url) {
  const wall = $('wallPhoto');
  if (!wall) return false;
  wall.style.backgroundImage = `url("${url}")`;
  return addClass(wall, 'has');
}

/**
 * Clear wallpaper photo.
 * @returns {boolean}
 */
export function clearWallpaper() {
  const wall = $('wallPhoto');
  if (!wall) return false;
  wall.style.backgroundImage = '';
  return removeClass(wall, 'has');
}

/**
 * Create an element with optional class and text.
 * @param {string} tag - Tag name.
 * @param {string} [cls] - Class name.
 * @param {string} [text] - Text content.
 * @returns {HTMLElement}
 */
export function create(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}

/**
 * Remove all children from an element.
 * @param {HTMLElement|null} el
 * @returns {boolean}
 */
export function clear(el) {
  if (!el) return false;
  el.innerHTML = '';
  return true;
}

/**
 * Append multiple children efficiently.
 * @param {HTMLElement|null} parent
 * @param {...(HTMLElement|string)} children - Elements or text strings.
 * @returns {boolean}
 */
export function append(parent, ...children) {
  if (!parent) return false;
  const frag = document.createDocumentFragment();
  children.forEach(c => frag.append(c instanceof Node ? c : document.createTextNode(String(c))));
  parent.appendChild(frag);
  return true;
}

/**
 * Set CSS custom property on element.
 * @param {HTMLElement|null} el
 * @param {string} prop - Property name (e.g., '--foo').
 * @param {string} value
 * @returns {boolean}
 */
export function setCSSVar(el, prop, value) {
  if (!el) return false;
  el.style.setProperty(prop, value);
  return true;
}