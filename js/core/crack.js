// js/core/crack.js
// Draws the cracked-screen overlay (purely visual) into <div id="crack">.
// Seeded random numbers: the crack is identical on every load.
// To tweak the look, change the numbers in the "Layout" section at the bottom.

const W = 393;   // design width of the phone screen
const H = 852;   // design height of the phone screen

// --- seeded random generator (same crack every time) ---
let seed = 20261104;
function rnd() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const between = (a, b) => a + (b - a) * rnd();

const paths = [];   // every crack line: { d, w (width), o (opacity) }
const shards = [];  // small bright glass chips: { d, o }

const toPath = (pts) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('L');

// Walk a crack across the screen: gently curving, with small wobbles and sharp kinks.
function walk(x, y, ang, len, bend) {
  const pts = [[x, y]];
  let curve = bend, dist = 0;
  while (dist < len) {
    const step = between(2.5, 6);
    dist += step;
    curve = curve * 0.96 + between(-0.02, 0.02);
    ang += curve + between(-0.07, 0.07) + (rnd() < 0.1 ? between(-0.55, 0.55) : 0);
    x += Math.cos(ang) * step;
    y += Math.sin(ang) * step;
    pts.push([x, y]);
    if (x < -8 || x > W + 8 || y > H + 8 || y < -8) break;
  }
  return pts;
}

// A crack with side branches (branches can have branches).
function crack(x, y, ang, len, width, opacity, bend = 0, depth = 0) {
  const pts = walk(x, y, ang, len, bend);
  paths.push({ d: toPath(pts), w: width, o: opacity });
  if (depth >= 2) return;
  for (let i = 4; i < pts.length - 2; i++) {
    if (rnd() < 0.035 - depth * 0.008) {
      const side = rnd() < 0.5 ? -1 : 1;
      crack(pts[i][0], pts[i][1], ang + side * between(0.35, 1.2) + between(-0.3, 0.3),
        len * between(0.12, 0.3), width * 0.75, opacity * 0.85, side * between(0, 0.03), depth + 1);
    }
  }
}

// A curved crack that goes around an impact point (like a spider web ring).
function ring(cx, cy, radius, a0, a1, width, opacity) {
  const pts = [];
  const steps = Math.max(6, Math.round(Math.abs(a1 - a0) * radius / 5));
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * (i / steps);
    const r = radius + between(-2.5, 2.5) + Math.sin(a * 3) * 3;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  paths.push({ d: toPath(pts), w: width, o: opacity });
}

// Spiky bright star where something hit the glass.
function star(cx, cy, size, spikes) {
  for (let i = 0; i < spikes; i++) {
    const a = between(0, Math.PI * 2);
    const len = size * between(0.35, 1);
    const half = between(0.5, 1.15);                       // half width at the base
    const tipX = cx + Math.cos(a) * len, tipY = cy + Math.sin(a) * len;
    const nx = -Math.sin(a) * half, ny = Math.cos(a) * half;
    shards.push({ d: `M${(cx + nx).toFixed(1)} ${(cy + ny).toFixed(1)}L${tipX.toFixed(1)} ${tipY.toFixed(1)}L${(cx - nx).toFixed(1)} ${(cy - ny).toFixed(1)}Z`, o: between(0.7, 1) });
  }
  // longer thin cracks leaving the impact
  const n = Math.round(spikes * 0.7);
  for (let i = 0; i < n; i++) {
    crack(cx, cy, between(0, Math.PI * 2), size * between(2, 5.5), between(0.5, 0.9), between(0.55, 0.9), between(-0.03, 0.03), 1);
  }
}

// Many very fine hairlines fanning out (like around the earpiece in a real cracked phone).
function fan(cx, cy, a0, a1, count, minLen, maxLen) {
  for (let i = 0; i < count; i++) {
    const a = a0 + (a1 - a0) * (i + between(-0.3, 0.3)) / count;
    const len = between(minLen, maxLen);
    const pts = walk(cx, cy, a, len, between(-0.004, 0.004));
    paths.push({ d: toPath(pts), w: between(0.3, 0.5), o: between(0.3, 0.65) });
  }
}

// Tiny glass specks around the damage.
const specks = [];
function scatter(count, x0, y0, x1, y1) {
  for (let i = 0; i < count; i++) {
    specks.push([between(x0, x1), between(y0, y1), between(0.3, 0.95), between(0.25, 0.7)]);
  }
}

// ------------------------------- Layout -------------------------------
// The camera is at about (214, 31). Everything fades toward the lower screen.

// Long sweeping cracks across the top
crack(-6, 132, -0.12, 270, 0.9, 0.85, 0.004);
crack(W + 6, 88, Math.PI + 0.16, 230, 0.85, 0.8, -0.003);
crack(150, -4, 1.45, 190, 0.8, 0.75, 0.006);
crack(330, -4, 1.9, 130, 0.7, 0.7, -0.004);
crack(-6, 60, 0.1, 150, 0.7, 0.7, 0.006);

// Impact 1: at the camera
star(214, 31, 24, 11);
fan(214, 31, 0.6, 2.6, 16, 20, 80);
ring(214, 31, 46, 0.2, 2.9, 0.6, 0.7);
ring(214, 31, 82, 0.5, 2.6, 0.55, 0.6);

// Impact 2: upper left
star(96, 74, 20, 9);
ring(96, 74, 38, 3.3, 6.0, 0.55, 0.65);

// Impact 3: right side
star(318, 112, 14, 7);
ring(318, 112, 34, 0.0, 3.0, 0.5, 0.6);

scatter(36, 20, 10, 380, 210);
scatter(8, 90, 120, 300, 260);

// ------------------------------- Draw -------------------------------
function build() {
  // lines near the top are strongest; they fade away lower down the screen
  const fade = (d) => {
    const y = parseFloat(d.split('L')[Math.floor(d.split('L').length / 2)].split(' ')[1]) || 0;
    return Math.max(0.15, Math.min(1, 1 - (y - 70) / 300));
  };
  const dark = paths.map((p) => `<path d="${p.d}" stroke-width="${(p.w + 0.7).toFixed(2)}" stroke-opacity="${(p.o * fade(p.d) * 0.5).toFixed(2)}"/>`).join('');
  const light = paths.map((p) => `<path d="${p.d}" stroke-width="${p.w.toFixed(2)}" stroke-opacity="${(p.o * fade(p.d)).toFixed(2)}"/>`).join('');
  const chips = shards.map((s) => `<path d="${s.d}" fill-opacity="${s.o.toFixed(2)}"/>`).join('');
  const dots = specks.map((s) => `<circle cx="${s[0].toFixed(1)}" cy="${s[1].toFixed(1)}" r="${s[2].toFixed(2)}" fill-opacity="${s[3].toFixed(2)}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMin slice">`
    + `<g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round" transform="translate(.7 .7)">${dark}</g>`
    + `<g fill="none" stroke="#fff" stroke-linecap="round" stroke-linejoin="round">${light}</g>`
    + `<g fill="#fff">${chips}${dots}</g>`
    + `</svg>`;
}

const el = document.getElementById('crack');
if (el) el.innerHTML = build();
