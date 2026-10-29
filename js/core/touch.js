// js/core/touch.js
// Unified pointer/touch gestures — safe, no-throw, cleanup included.

/**
 * Register tap and swipe handlers on an element using Pointer Events.
 * @param {HTMLElement} el - Target element.
 * @param {Object} opts
 * @param {Function} opts.onTap - Called with (event) on tap/click.
 * @param {Function} opts.onSwipe - Called with (direction, distance, event) on swipe.
 * @param {number} opts.tapMaxDist - Max pointer movement for a tap (px, default 10).
 * @param {number} opts.tapMaxTime - Max time for a tap (ms, default 200).
 * @param {number} opts.swipeMinDist - Min distance for a swipe (px, default 30).
 * @param {number} opts.swipeMaxTime - Max time for a swipe (ms, default 400).
 * @returns {Function} Cleanup function to remove all listeners.
 */
export function onPointer(el, {
  onTap = () => {},
  onSwipe = () => {},
  tapMaxDist = 10,
  tapMaxTime = 200,
  swipeMinDist = 30,
  swipeMaxTime = 400
} = {}) {
  if (!el || typeof el.addEventListener !== 'function') {
    return () => {};
  }

  let startX = 0, startY = 0, startTime = 0;
  let moved = false;

  function onDown(e) {
    // Only primary pointer (mouse left, touch, pen)
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const pt = e.changedTouches?.[0] || e;
    startX = pt.clientX;
    startY = pt.clientY;
    startTime = Date.now();
    moved = false;
  }

  function onMove(e) {
    if (startTime === 0) return;
    const pt = e.changedTouches?.[0] || e;
    const dx = pt.clientX - startX;
    const dy = pt.clientY - startY;
    if (dx * dx + dy * dy > tapMaxDist * tapMaxDist) {
      moved = true;
    }
  }

  function onUp(e) {
    if (startTime === 0) return;
    const pt = e.changedTouches?.[0] || e;
    const dx = pt.clientX - startX;
    const dy = pt.clientY - startY;
    const dist = Math.hypot(dx, dy);
    const dt = Date.now() - startTime;
    const isTap = !moved && dist <= tapMaxDist && dt <= tapMaxTime;
    const isSwipe = dist >= swipeMinDist && dt <= swipeMaxTime;

    startTime = 0;

    if (isTap) {
      onTap(e);
    } else if (isSwipe) {
      let direction = '';
      if (Math.abs(dx) > Math.abs(dy)) {
        direction = dx > 0 ? 'right' : 'left';
      } else {
        direction = dy > 0 ? 'down' : 'up';
      }
      onSwipe(direction, dist, e);
    }
  }

  function onCancel() {
    startTime = 0;
  }

  // Pointer Events (preferred)
  el.addEventListener('pointerdown', onDown, { passive: true });
  el.addEventListener('pointermove', onMove, { passive: true });
  el.addEventListener('pointerup', onUp);
  el.addEventListener('pointercancel', onCancel);
  el.addEventListener('pointerleave', onCancel);

  // Fallback for very old browsers (no Pointer Events)
  // Only attach if Pointer Events aren't supported
  let touchFallback = false;
  if (typeof PointerEvent === 'undefined') {
    touchFallback = true;
    function touchDown(e) { onDown(e.touches[0]); }
    function touchMove(e) { onMove(e.touches[0]); }
    function touchUp(e) { onUp(e.changedTouches[0]); }
    function touchCancel() { onCancel(); }
    el.addEventListener('touchstart', touchDown, { passive: true });
    el.addEventListener('touchmove', touchMove, { passive: true });
    el.addEventListener('touchend', touchUp);
    el.addEventListener('touchcancel', touchCancel);
  }

  // Cleanup
  return () => {
    el.removeEventListener('pointerdown', onDown);
    el.removeEventListener('pointermove', onMove);
    el.removeEventListener('pointerup', onUp);
    el.removeEventListener('pointercancel', onCancel);
    el.removeEventListener('pointerleave', onCancel);
    if (touchFallback) {
      el.removeEventListener('touchstart', touchDown);
      el.removeEventListener('touchmove', touchMove);
      el.removeEventListener('touchend', touchUp);
      el.removeEventListener('touchcancel', touchCancel);
    }
  };
}

/**
 * Convenience: detect simple horizontal swipe direction on an element.
 * @param {HTMLElement} el
 * @param {Function} cb - Called with ('left'|'right', event)
 * @returns {Function} Cleanup
 */
export function onHorizontalSwipe(el, cb) {
  return onPointer(el, {
    onSwipe: (dir, _dist, e) => { if (dir === 'left' || dir === 'right') cb(dir, e); },
    swipeMinDist: 40,
    swipeMaxTime: 350
  });
}

/**
 * Convenience: detect simple vertical swipe direction on an element.
 * @param {HTMLElement} el
 * @param {Function} cb - Called with ('up'|'down', event)
 * @returns {Function} Cleanup
 */
export function onVerticalSwipe(el, cb) {
  return onPointer(el, {
    onSwipe: (dir, _dist, e) => { if (dir === 'up' || dir === 'down') cb(dir, e); },
    swipeMinDist: 40,
    swipeMaxTime: 350
  });
}