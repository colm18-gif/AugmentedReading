// The drawings on fiction.html, for chapter 3 of The Hound of the Baskervilles. Same contract as
// scenes.js, plus focus(key): the part of the chapter the reader is on. Yellow marks that part.
// Everything is drawn on a plain 2D canvas, so nothing here needs 3D graphics to be switched on.
import {places, near, far} from './fiction-moor-places.js?v=20261225f';

const TAU = Math.PI * 2, YELLOW = '#f8ef3f', SANS = '"Atkinson Hyperlegible Next", Arial, sans-serif';
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const sheet = (w, h) => Object.assign(document.createElement('canvas'), {width: Math.ceil(w), height: Math.ceil(h)});
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;

// Words on a dark plate, so they read over any picture. Kept inside the frame.
function tag(c, text, x, y, W, {on = false, size = 15} = {}) {
  c.font = `600 ${size}px ${SANS}`; c.textAlign = 'left'; c.textBaseline = 'middle';
  const w = c.measureText(text).width + 16, h = size + 12, l = clamp(x - w / 2, 6, W - w - 6);
  c.fillStyle = on ? YELLOW : 'rgba(6,18,24,.82)'; c.fillRect(l, y - h / 2, w, h);
  c.fillStyle = on ? '#0d2426' : '#fff'; c.fillText(text, l + 8, y + 1);
}

/* The yew alley, in feet. z runs from the house to the summer-house, x is positive on the moor side.
   From the chapter: hedges 12 high, walk 8 across, grass 6 on either side, gate 4 high, marks 20 yards
   from the body, body 50 yards from the summer-house. The whole length and the gate's place are ours. */
const A = {gate: 300, paws: 386, body: 446, end: 596, walk: 4, grass: 10, hedge: 12};
const FOG = [38, 62, 74];

// One soft clump of yew, painted once per depth of fog.
function clumps(kind) {
  const rnd = seeded({yew: 7, grass: 21, heath: 33}[kind]), S = 128, sets = [];
  for (let f = 0; f < 7; f++) {
    const row = [], k = f / 6 * .94, tint = (r, g, b) => `rgb(${lerp(r, FOG[0], k) | 0},${lerp(g, FOG[1], k) | 0},${lerp(b, FOG[2], k) | 0})`;
    for (let v = 0; v < 5; v++) {
      const s = sheet(S, S), c = s.getContext('2d'); c.lineCap = 'round';
      const n = {yew: 420, grass: 60, heath: 230}[kind];
      for (let i = 0; i < n; i++) {
        const q = i / n, a = rnd() * TAU, r = Math.sqrt(rnd()) * S * .36, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r, up = clamp(.5 - (y - S / 2) / S * 1.3 - (x - S / 2) / S * .3, 0, 1);
        if (kind === 'yew') {
          const l = q * q * .5 + up * .75 - .16; c.strokeStyle = tint(7 + 62 * l, 20 + 98 * l, 25 + 88 * l); c.lineWidth = 1.5 + rnd() * 1.7;
          const d = a * .3 + rnd() * TAU, len = 4 + rnd() * 8; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(d) * len * .6, y + Math.sin(d) * len * .6 + 2, x + Math.cos(d) * len, y + Math.sin(d) * len + 3); c.stroke();
        } else if (kind === 'heath') {
          const l = q * .5 + up * .7; c.fillStyle = rnd() < .3 ? tint(58 + 34 * l, 62 + 34 * l, 46 + 18 * l) : tint(58 + 44 * l, 46 + 32 * l, 58 + 36 * l); c.beginPath(); c.arc(x, S * .6 + (y - S / 2) * .7, 1.6 + rnd() * 3, 0, TAU); c.fill();
        } else {
          const l = .3 + rnd() * .7; c.strokeStyle = tint(34 + 52 * l, 58 + 62 * l, 46 + 40 * l); c.lineWidth = 1.6 + rnd() * 1.4;
          const bx = S / 2 + (rnd() - .5) * S * .7, h = S * (.2 + rnd() * .5); const by = S * (.95 - Math.abs(bx / S - .5) * .3 - rnd() * .07); c.beginPath(); c.moveTo(bx, by); c.quadraticCurveTo(bx, by - h * .6, bx + (rnd() - .5) * 30, by - h); c.stroke();
        }
      }
      row.push(s);
    }
    sets.push(row);
  }
  return sets;
}
let yew, tuft, heath, puff;
const kit = () => {
  if (yew) return; yew = clumps('yew'); tuft = clumps('grass'); heath = clumps('heath');
  puff = sheet(256, 256); const c = puff.getContext('2d'), g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(150,186,194,.34)'); g.addColorStop(.5, 'rgba(130,168,178,.13)'); g.addColorStop(1, 'rgba(120,160,170,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256);
};
const outline = (n, f) => Array.from({length: n}, (_, i) => f(i / n * TAU));
// Outlines on the ground, in feet, toe pointing to +z.
const SOLE = [[-.1, -.06], [-.16, .12], [-.2, .3], [-.17, .46], [-.07, .56], [.05, .57], [.14, .47], [.17, .3], [.13, .12], [.09, -.06]], HEEL = [[-.12, -.18], [-.14, -.34], [-.09, -.46], [.02, -.49], [.11, -.44], [.13, -.3], [.11, -.18]];
const PAW = [outline(10, a => [Math.cos(a) * .26, -.14 + Math.sin(a) * (Math.sin(a) > 0 ? .24 : .16)]), ...[[-.3, .14], [-.11, .34], [.11, .34], [.3, .14]].map(([x, y]) => outline(8, a => [x + Math.cos(a) * .09, y + Math.sin(a) * .14]))];
const FALLEN = [[-.34, 2.9], [-.4, 3.3], [-.2, 3.62], [.12, 3.66], [.34, 3.4], [.34, 2.98], [.66, 2.86], [.98, 3.5], [1.02, 4.5], [1.28, 4.52], [1.36, 3.4], [1.02, 2.4], [.74, 1.9], [.7, .6], [.72, -.8], [.78, -2.7], [.4, -2.8], [.22, -1.2], [.1, -.5], [-.1, -1.3], [-.02, -2.5], [-.42, -2.6], [-.6, -1.2], [-.66, .2], [-.76, 1.5], [-1.2, 1.1], [-1.42, .2], [-1.66, .3], [-1.55, 1.5], [-1.05, 2.5], [-.72, 2.82]];
const WALKER = 'M-.27 5.98L-.24 6.42Q0 6.52.24 6.42L.27 5.98L.42 5.95L.42 5.88L.2 5.86Q.24 5.5.12 5.32L.2 5.2Q.72 5.1.78 4.7L.92 3.3Q.94 3 .82 2.92L.7 3.1L.62 4L.66 2.2L.6 2.15L.42.16L.5 0L.12 0L.1.2L.03 2L-.03 2L-.12.2L-.12 0L-.5 0L-.42.16L-.6 2.15L-.66 2.2L-.62 4L-.7 3.1L-.82 2.92Q-.94 3-.92 3.3L-.78 4.7Q-.72 5.1-.2 5.2L-.12 5.32Q-.24 5.5-.2 5.86L-.42 5.88L-.42 5.95Z';

// mode 'walk': strolling down it. 'plan': from above, with all the chapter has told so far. 'tracks': the footprints.
const alley = mode => screen => {
  kit();
  let ctx = screen, buf, bc, fine = 1, slow = 0;
  const rnd = seeded(5), items = [], walker = new Path2D(WALKER), known = mode !== 'walk', END = 640;
  // Everything carries a rank, so distance can thin it out without flicker.
  for (const s of [-1, 1]) for (let z = -30; z < END; z += 1.5) for (let y = .6; y < 12.6; y += 1.55) {
    if (known && s > 0 && Math.abs(z + .7 - A.gate) < 4.7) continue;
    if (known && z > A.end - 2) continue;
    items.push({t: 0, x: s * (10.5 + rnd() * .9), y: y + rnd() * 1.1 - .5, z: z + rnd() * 1.5, r: 1.9 + rnd() * .9, v: rnd() * 5 | 0, k: rnd()});
    if (y < 5 && z % 3 < 1.5) items.push({t: 0, x: s * (11 + rnd() * 3.6), y: 11.6 + rnd() * .9, z: z + rnd() * 1.5, r: 2 + rnd(), v: rnd() * 5 | 0, k: rnd()});
    if (known && y < 7) items.push({t: 0, x: s * (14.2 + rnd() * .8), y: y * 1.6, z: z + rnd() * 1.5, r: 2.1 + rnd() * .8, v: rnd() * 5 | 0, k: rnd()});
  }
  for (let i = 0; i < 5200; i++) { const s = rnd() < .5 ? -1 : 1; items.push({t: 1, x: s * (4.1 + rnd() * 6), y: 0, z: rnd() * (END + 20) - 20, r: .34 + rnd() * .4, v: rnd() * 5 | 0, k: rnd()}); }
  if (known) for (let i = 0; i < 6500; i++) items.push({t: 4, x: 16 + rnd() ** 1.3 * 150, y: .5, z: rnd() * 900 + 60, r: 1.4 + rnd() * 2.2, v: rnd() * 5 | 0, k: rnd() * .75});
  if (mode === 'plan') for (let i = 0; i < 4200; i++) items.push({t: 1, x: -17 - rnd() * 260, y: 0, z: rnd() * 900 + 60, r: 1 + rnd() * 1.1, v: rnd() * 5 | 0, k: rnd() * .7});
  const grit = Array.from({length: mode === 'tracks' ? 12000 : 5200}, () => ({x: (rnd() - .5) * 8.1, z: mode === 'tracks' ? 285 + rnd() * 240 : rnd() * (END + 20) - 20, r: .02 + rnd() ** 2 * .09, l: rnd(), k: rnd()}));
  const mist = Array.from({length: 26}, (_, i) => ({t: 2, x: (rnd() - .5) * 22, y: rnd() * 5, z: 0, at: i / 26, r: 9 + rnd() * 9, a: rnd() * TAU, k: 0}));
  let w, h, mid, narrow, key = null, last = 0, f, cy0, cam, goal, look = 0, tilt = 0, stroll = mode === 'walk' ? 14 : 0, held = false, stride = 4.6, wanted = 4.6, run = 0;

  // From above: where to look along the alley, facing which way, how steeply, from how far.
  const views = {all: [440, -1.02, .84, 290], gate: [A.gate, -1.5, .5, 58], ash: [A.gate + 2, -.7, 1.12, 36], paws: [416, -.85, .95, 104], body: [521, -.8, .74, 196], out: [A.end - 10, -.7, .55, 100]};
  function aim() {
    if (mode === 'walk') { goal = {x: -.7, y: 5.5, z: stroll, yaw: .02, pitch: .015, f: api.bare ? Math.max(w * .62, h * .78) : Math.min(Math.max(w * .62, h * .78), h * 1.2)}; return; }
    if (mode === 'plan') {
      let [z, a, p, d] = views[key || 'all']; if (narrow) { if (key !== 'gate') { a *= .5; p += .14; } d *= 1.3; }
      goal = {x: 2 - Math.sin(a) * Math.cos(p) * d, y: Math.sin(p) * d, z: z - Math.cos(a) * Math.cos(p) * d, yaw: a, pitch: p, f: narrow ? h * 1.15 : Math.min(w * .8, h * 1.75)};
      return;
    }
    const z = key === 'toes' ? A.gate + 14 + run * .35 : key === 'run' ? A.gate + 20 + run : key === 'end' ? A.body - 13 : A.gate - 7;
    goal = {x: -.2, y: key === 'end' ? 8.4 : 5.7, z, yaw: 0, pitch: narrow ? .6 : .56, f: narrow ? h * 1.05 : Math.min(w * .82, h * 1.25)};
  }
  const settle = () => { aim(); cam = {...goal}; stride = wanted; };

  let R, U, F;
  function face(c, dy, dp) {
    const yaw = c.yaw + dy, p = c.pitch + dp, cs = Math.cos(yaw), sn = Math.sin(yaw), cp = Math.cos(p), sp = Math.sin(p);
    R = [cs, 0, -sn]; F = [sn * cp, -sp, cs * cp]; U = [sn * sp, cp, cs * sp]; f = c.f; cy0 = h * (mode === 'walk' ? .56 : .5);
  }
  const eye = (x, y, z) => { x -= cam.x; y -= cam.y; z -= cam.z; return [x * R[0] + z * R[2], x * U[0] + y * U[1] + z * U[2], x * F[0] + y * F[1] + z * F[2]]; };
  const flat = p => [mid + f * p[0] / p[2], cy0 - f * p[1] / p[2]];
  const at = (x, y, z) => { const p = eye(x, y, z); return p[2] > .3 ? [...flat(p), p[2]] : null; };
  // A polygon, cut off where it would pass behind the eye.
  function shape(pts) {
    const e = pts.map(p => eye(...p)), out = [];
    e.forEach((a, i) => { const b = e[(i + 1) % e.length]; if (a[2] > .3) out.push(flat(a)); if ((a[2] > .3) !== (b[2] > .3)) { const k = (.3 - a[2]) / (b[2] - a[2]); out.push(flat([lerp(a[0], b[0], k), lerp(a[1], b[1], k), .3])); } });
    if (out.length < 3) return false;
    ctx.beginPath(); out.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); return true;
  }
  const high = () => mode === 'plan', fog = mode === 'tracks' ? [9, 20, 26] : FOG;
  const haze = d => high() ? clamp((d - 60) / 900, 0, 1) : mode === 'tracks' ? clamp(d / 75, 0, 1) : clamp(1 - Math.exp(-d / 85), 0, 1);
  const tone = (c, d) => { const k = haze(d) * .94; return `rgb(${lerp(c[0], fog[0], k) | 0},${lerp(c[1], fog[1], k) | 0},${lerp(c[2], fog[2], k) | 0})`; };
  function strip(y, x0, x1, col, z0 = -30, z1 = known ? A.end : END, x2 = x0, y2 = y) {
    const step = high() ? 40 : 6;
    for (let z = z1; z > z0; z -= step) { const a = Math.max(z0, z - step), p = eye(0, 0, (a + z) / 2)[2]; if (p < -step) continue; ctx.fillStyle = tone(col, Math.max(0, p)); if (shape([[x0, y, a - .2], [x0, y, z], [x1, y2, z], [x1, y2, a - .2]])) ctx.fill(); }
  }
  const mark = (pts, x, z, turn, size, side = 1) => { const c = Math.cos(turn) * size, s = Math.sin(turn) * size; if (shape(pts.map(([a, b]) => [x + (a * side * c + b * s), .01, z + (b * c - a * side * s)]))) ctx.fill(); };

  // Each print: x, z, side, whole foot or toe only.
  function prints() {
    const all = []; let z = A.gate - 44, s = 1;
    while (z < A.gate - 4) { all.push([s * .36 - .4, z, s, true, .05 * s]); z += 2.45; s = -s; }
    const r = seeded(12); for (let i = 0; i < 13; i++) all.push([1.1 + r() * 2.5, A.gate - 2.6 + r() * 5, i % 2 ? 1 : -1, true, r() * 2.4 + .5]);
    z = A.gate + 5; const wob = seeded(4), wide = lerp(.36, .26, clamp((stride - 1.2) / 3.6, 0, 1));
    while (z < A.body - 3.2) { all.push([s * wide - .25 + (wob() - .5) * .25 + Math.sin(z * .06) * .35, z, s, false, .1 * s]); z += stride; s = -s; }
    return all;
  }
  function trail(big) {
    for (const [x, z, s, whole, turn] of prints()) {
      const p = eye(x, 0, z); if (p[2] < .4 || p[2] > (high() ? 900 : 90)) continue;
      const hot = (key === 'toes' || key === 'run') && !whole || key === 'ash' && whole && z > A.gate - 4;
      const lay = (col, dz) => { ctx.fillStyle = col; mark(SOLE, x, z + dz, turn, big, s); if (whole) mark(HEEL, x, z + dz, turn, big, s); };
      if (big < 1.4) lay(tone([176, 184, 172], p[2]), -.05); lay(hot ? YELLOW : tone([24, 32, 36], p[2]), 0);
    }
  }
  function paws(big) { for (const [i, j] of [[0, 0], [1, 1], [0, 2], [1, 3]].map(([a, b]) => [a, b])) { ctx.fillStyle = key === 'paws' ? YELLOW : '#1a2428'; for (const o of PAW) mark(o, 3.05 + i * .62, A.paws + j * 1.9, 0, big); } }
  function body() {
    const on = key === 'body' || key === 'end';
    ctx.lineJoin = 'round'; if (shape(FALLEN.map(([x, z]) => [x - .2, .03, A.body + z]))) { ctx.fillStyle = '#0a1216'; ctx.fill(); ctx.strokeStyle = on ? YELLOW : '#c9d6d2'; ctx.lineWidth = on ? 3 : 1.6; ctx.stroke(); }
    // His hat, rolled a little way on.
    ctx.fillStyle = '#0a1216'; for (const q of [.55, .34]) { if (shape(outline(16, a => [1.8 + Math.cos(a) * q, .1, A.body + 5.4 + Math.sin(a) * q]))) { ctx.fill(); ctx.strokeStyle = 'rgba(201,214,210,.7)'; ctx.lineWidth = 1; ctx.stroke(); } }
  }
  function gate() {
    const on = key === 'gate', post = (z, y, t = .3) => { const a = at(12, 0, z), b = at(12, y, z); if (!a || !b) return; ctx.lineWidth = Math.max(1.5, t * f / a[2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); };
    ctx.strokeStyle = on ? YELLOW : '#d8dccb'; ctx.lineCap = 'butt'; post(A.gate - 2.4, 4.4, .5); post(A.gate + 2.4, 4.4, .5); for (let i = -4; i <= 4; i++) post(A.gate + i * .5, 4, .16);
    for (const y of [1, 3.4]) { const a = at(12, y, A.gate - 2.4), b = at(12, y, A.gate + 2.4); if (a && b) { ctx.lineWidth = Math.max(1.4, .24 * f / a[2]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); } }
  }
  function summerhouse() {
    const z = A.end + 8, r = 7.5, ring = outline(8, a => [Math.cos(a + TAU / 16) * r, Math.sin(a + TAU / 16) * r]), top = 15, on = key === 'out';
    const sides = ring.map((p, i) => { const q = ring[(i + 1) % 8]; return {p, q, d: eye((p[0] + q[0]) / 2, 5, z + (p[1] + q[1]) / 2)[2], n: (p[0] + q[0]) / 2 / r}; }).sort((a, b) => b.d - a.d);
    for (const {p, q, n} of sides) { ctx.fillStyle = tone([96 + n * 26, 92 + n * 24, 78 + n * 18], 10); if (shape([[p[0], 0, z + p[1]], [q[0], 0, z + q[1]], [q[0], 8, z + q[1]], [p[0], 8, z + p[1]]])) ctx.fill(); }
    for (const {p, q, n} of sides) { ctx.fillStyle = on ? YELLOW : tone([92 + n * 34, 100 + n * 32, 102 + n * 28], 10); if (shape([[p[0] * 1.18, 7.6, z + p[1] * 1.18], [q[0] * 1.18, 7.6, z + q[1] * 1.18], [0, top, z]])) { ctx.fill(); ctx.strokeStyle = 'rgba(8,20,26,.6)'; ctx.lineWidth = 1; ctx.stroke(); } }
  }
  // A measured line between two points, ticked at the ends.
  function measure(a, b, text, on, off = [0, 0]) {
    const p = at(...a), q = at(...b); if (!p || !q) return;
    const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d * 8, ny = (q[0] - p[0]) / d * 8;
    ctx.lineCap = 'butt'; for (const [col, lw] of [['rgba(6,18,24,.75)', on ? 7 : 5], [on ? YELLOW : '#fff', on ? 3.4 : 1.8]]) {
      ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]);
      for (const e of [p, q]) { ctx.moveTo(e[0] - nx, e[1] - ny); ctx.lineTo(e[0] + nx, e[1] + ny); } ctx.stroke();
    }
    tag(ctx, text, (p[0] + q[0]) / 2 + off[0], (p[1] + q[1]) / 2 + off[1], w, {on, size: narrow ? 13 : 16});
  }

  const api = {
    size(W, H, dpr) { w = W; h = H; narrow = w < 640; mid = api.bare && !narrow ? w * .7 : w / 2; api.sheet(Math.min(dpr || 1, narrow ? 1.5 : 1)); settle(); },
    // On a machine that can't keep up, the picture under the words gets coarser, in two steps.
    sheet(q) { buf = sheet(w * q, h * q); bc = buf.getContext('2d'); bc.setTransform(q, 0, 0, q, 0, 0); },
    focus(k) { key = k; run = 0; if (mode === 'tracks') { if (k === 'toes') wanted = 1.45; if (k === 'run' || k === 'end') wanted = 5.2; if (!k) wanted = 4.6; api.sync?.(); } },
    settle() { if (key === 'run') run = 24; if (key === 'toes') run = 6; settle(); },
    release() { held = false; },
    frame(t, moving) {
      const dt = clamp(t - last, 0, .1); last = t;
      if (moving && fine > .4 && (slow = slow * .92 + dt * .08) > .032) { slow = 0; fine -= .3; api.sheet(fine < .5 ? .5 : .7); }
      ctx = bc;
      if (mode === 'walk' && moving && !held && !key) stroll = (stroll - 14 + dt * 3.1) % 190 + 14;
      if (moving && (key === 'run' || key === 'toes')) run = (run + dt * (key === 'run' ? 17 : 4.5)) % (A.body - A.gate - 38);
      aim();
      const pull = moving ? 1 - Math.exp(-dt * (mode === 'plan' ? 2.6 : 3.4)) : 0; for (const k in goal) cam[k] = lerp(cam[k], goal[k], k === 'z' && Math.abs(goal[k] - cam[k]) < 3 ? Math.max(pull, .3 * !!moving) : pull);
      stride += (wanted - stride) * pull;
      // On foot the eye rises and falls a little.
      const bob = mode === 'walk' && moving ? Math.sin(t * 4.2) * .035 : 0; cam.y += bob; face(cam, look, tilt);
      const up = high(), top = mode === 'walk' ? h * .56 : 0;
      if (up) { ctx.fillStyle = '#223c36'; ctx.fillRect(0, 0, w, h); }
      else { const g = ctx.createLinearGradient(0, 0, 0, h * .62); g.addColorStop(0, '#0c1b2a'); g.addColorStop(.62, '#1f3b4a'); g.addColorStop(1, '#4d7480'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); if (!top) { ctx.fillStyle = tone([0, 0, 0], 900); ctx.fillRect(0, 0, w, h * .3); } }
      if (known && up) { ctx.fillStyle = '#3c3338'; if (shape([[14, -.1, -200], [14, -.1, 900], [420, -.1, 900], [420, -.1, -200]])) ctx.fill(); }
      const lit = mode === 'plan' ? 1.35 : 1.15, tint = (r, g, b) => [r * lit, g * lit, b * lit];
      strip(0, -10.6, 10.6, tint(38, 62, 50)); strip(.005, -4, 4, tint(112, 118, 108));
      // Gravel.
      const reach = up ? 900 : 70;
      for (const p of grit) {
        const e = eye(p.x, .01, p.z); if (e[2] < .6 || e[2] > reach) continue;
        const thin = (up ? 90 : 14) / e[2]; if (p.k > thin * thin) continue;
        const [x, y] = flat(e); if (x < 0 || x > w || y > h || y < 0) continue;
        const s = Math.max(1, p.r * f / e[2] * (up ? 2.4 : 1)); ctx.fillStyle = tone(p.l > .5 ? tint(172, 176, 160) : tint(58, 64, 62), e[2]); ctx.fillRect(x, y, s, up ? s : s * .55);
      }
      if (known) { trail(up ? clamp(cam.y / 34, 1.1, 3.4) : 1.25); if (mode === 'plan') paws(clamp(cam.y / 40, 1.1, 3.6)); body(); }
      // The solid of each hedge, then its foliage over the top, far to near.
      const zEnd = known ? A.end - 1 : END;
      for (const s of [-1, 1]) for (const [a, b] of known && s > 0 ? [[-30, A.gate - 3], [A.gate + 3, zEnd]] : [[-30, zEnd]]) {
        strip(0, s * 11, s * 11, [12, 26, 30], a, b, 0, 12); if (known) { strip(0, s * 14.4, s * 14.4, [14, 28, 30], a, b, 0, 12); }
        if (up || known) strip(12, s * 11, s * 14.4, [24, 46, 44], a, b);
        if (known && s > 0) for (const z of [a, b]) if (Math.abs(z - A.gate) < 4) { ctx.fillStyle = '#0d1c20'; if (shape([[11, 0, z], [14.4, 0, z], [14.4, 12, z], [11, 12, z]])) ctx.fill(); }
      }
      if (known) gate();
      const seen = [], keep0 = (up ? 100 : 17) * fine, max = up ? 1200 : mode === 'tracks' ? 60 : 300;
      for (const p of items) {
        const dz = p.z - cam.z; if (!up && (dz < -3 || dz > max)) continue;
        const e = eye(p.x, p.y, p.z); if (e[2] < 1.1 || e[2] > max) continue;
        const keep = Math.min(1, keep0 / e[2] * (p.t ? .8 : 1)); if (p.k > keep) continue;
        const s = f / e[2] * p.r * Math.min(3.4, 1 / Math.sqrt(keep)), X = mid + f * e[0] / e[2], Y = cy0 - f * e[1] / e[2];
        if (X < -s || X > w + s || Y < -s || Y > h + s) continue; seen.push([e[2], X, Y, s, p]);
      }
      if (!up) for (const p of mist) { p.z = cam.z + 8 + ((p.at * 120 + t * .8) % 120); const e = eye(p.x + Math.sin(t * .1 + p.a) * 4, p.y, p.z); if (e[2] > 3) seen.push([e[2], mid + f * e[0] / e[2], cy0 - f * e[1] / e[2], f / e[2] * p.r, p]); }
      const man = mode === 'walk' ? {t: 3} : null; if (man) { const e = eye(.9, 0, stroll + 27); seen.push([e[2], mid + f * e[0] / e[2], cy0 - f * e[1] / e[2], f / e[2], man]); }
      seen.sort((a, b) => b[0] - a[0]);
      for (const [d, X, Y, s, p] of seen) {
        if (p.t === 0) { const l = Math.min(6, Math.round(haze(d) * 6)); ctx.drawImage(yew[l][p.v], X - s, Y - s, s * 2, s * 2); }
        else if (p.t === 4) ctx.drawImage(heath[up ? Math.min(6, Math.round(haze(d) * 6)) : 3][p.v], X - s, Y - s, s * 2, s * 2);
        else if (p.t === 1) ctx.drawImage(tuft[Math.min(6, Math.round(haze(d) * 6))][p.v], X - s, Y - s * 1.8, s * 2, s * 2);
        else if (p.t === 2) { ctx.globalAlpha = clamp((d - 3) / 9, 0, 1) * (mode === 'tracks' ? .5 : 1); ctx.drawImage(puff, X - s, Y - s * .6, s * 2, s * 1.2); ctx.globalAlpha = 1; }
        else {
          // A man of six feet, in his hat, for scale; and the end of his cigar.
          const sway = moving ? Math.sin(t * 4.2) * .02 : 0; ctx.save(); ctx.translate(X, Y); ctx.scale(s, -s); ctx.rotate(sway); ctx.fillStyle = '#081116'; ctx.fill(walker); ctx.restore();
          const gx = X + s * .3, gy = Y - s * 5.5, g = ctx.createRadialGradient(gx, gy, 0, gx, gy, s * (.22 + .06 * Math.sin(t * 1.7))); g.addColorStop(0, '#ffd08a'); g.addColorStop(.16, 'rgba(255,130,50,.8)'); g.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = g; ctx.fillRect(gx - s, gy - s, s * 2, s * 2);
        }
      }
      if (known && mode === 'plan') summerhouse();
      cam.y -= bob;
      // Lamplight on the tracks; a darker edge on everything.
      const lamp = mode === 'tracks', cx = w / 2, cy = lamp ? h * .6 : h * .5, big = Math.max(w, h * 1.3), v = ctx.createRadialGradient(cx, cy, Math.min(w, h) * (lamp ? .16 : .4), cx, cy, big * (lamp ? .5 : .72));
      v.addColorStop(0, 'rgba(3,10,16,0)'); v.addColorStop(1, `rgba(3,10,16,${lamp ? .93 : .5})`); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
      if (lamp) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, big * .42); g.addColorStop(0, 'rgba(255,190,96,.62)'); g.addColorStop(1, 'rgba(255,150,60,0)'); ctx.globalCompositeOperation = 'soft-light'; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; }
      // The picture so far goes up in one piece; the words are drawn over it at full sharpness.
      screen.imageSmoothingQuality = 'high'; screen.drawImage(buf, 0, 0, w, h); ctx = screen;
      if (mode === 'walk' && !api.bare) {
        const z = cam.z + (narrow ? 21 : 20);
        if (key === 'hedge') { for (const s of [-1, 1]) { ctx.fillStyle = 'rgba(248,239,63,.2)'; if (shape([[s * 10, 0, cam.z + 1], [s * 10, 0, cam.z + 90], [s * 10, 12, cam.z + 90], [s * 10, 12, cam.z + 1]])) ctx.fill(); } }
        if (!key || key === 'hedge') measure([-9.6, 0, z + 3], [-9.6, 12, z + 3], '12 feet', key === 'hedge');
        if (!key || key === 'walk') measure([-4, 0, z], [4, 0, z], '8 feet', key === 'walk', [0, 24]);
        if (!key || key === 'grass') { measure([4, 0, z], [10, 0, z], '6 feet', key === 'grass', [0, 24]); if (key) measure([-10, 0, z], [-4, 0, z], '6 feet', true, [0, 24]); }
      }
      if (mode === 'plan') {
        const S = narrow ? 13 : 15, wide = !key, spot = (x, y, z, dx, dy, text, on) => {
          const p = at(x, y, z); if (!p) return; const X = clamp(p[0] + dx, 60, w - 60), Y = clamp(p[1] + dy, 20, h - 20);
          if (dy) for (const [c, q] of [['rgba(6,18,24,.6)', 4], [on ? YELLOW : '#fff', 1.8]]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(X, Y); ctx.stroke(); }
          tag(ctx, text, X, Y, w, {on, size: S});
        }, u = narrow ? .6 : 1;
        if (wide || key === 'gate') spot(12, 1, A.gate, 0, (wide ? 60 : 90) * u, 'Moor-gate', key === 'gate');
        if (key === 'ash') spot(2.4, 0, A.gate, -110 * u, -90 * u, 'He waited here', true);
        if (wide || key === 'paws') spot(3, 0, A.paws + 2, wide ? 60 * u : 0, (wide ? 84 : 150) * u, 'The other marks', key === 'paws');
        if (wide || key === 'paws' || key === 'body') spot(0, 0, A.body, -70 * u, -(wide ? 74 : 110) * u, 'Sir Charles', key === 'body');
        if (wide || key === 'out' || key === 'body') spot(0, 14, A.end + 8, 0, -50 * u, 'Summer-house', key === 'out');
        if (key === 'paws') measure([-7, 0, A.paws + 3], [-7, 0, A.body], '20 yards', true);
        if (key === 'body') measure([-7, 0, A.body], [-7, 0, A.end], '50 yards', true);
        if (wide) { spot(narrow ? -44 : -22, 0, A.gate + (narrow ? 4 : -20), 0, 0, 'The house is this way', false); spot(narrow ? 84 : 66, 0, narrow ? 470 : 440, 0, 0, 'The moor', false); }
      }
      if (mode === 'tracks') {
        // Name what the eye is on, and measure one stride.
        const list = prints().filter(p => !p[3]), i = list.findIndex(p => eye(p[0], 0, p[1])[2] > (narrow ? 8.5 : 8.2)), S = narrow ? 13 : 16;
        if ((key === 'toes' || key === 'run') && list[i + 1]) { const a = list[i], b = list[i + 1]; measure([-2.6, 0, a[1]], [-2.6, 0, b[1]], stride < 2.4 ? 'Short, careful steps' : 'Great strides', true, [narrow ? 40 : -30, 0]); }
        if (!key) { const a = at(3, 0, A.gate - 2), b = at(-1, 0, A.gate + 9); if (a) tag(ctx, 'He stood at the gate', a[0], a[1] + 34, w, {size: S}); if (b) tag(ctx, 'From here, only toes', b[0] - (narrow ? 0 : 150), b[1], w, {size: S, on: true}); }
      }
    }
  };
  if (mode === 'walk') {
    api.control = {label: 'Walk down the alley', min: 14, max: 204, get: () => stroll, set: v => { stroll = v; if (cam) cam.z = v; }};
    api.drag = (x, y, dx, dy) => { held = true; look = clamp(look - dx * .0016, -.62, .62); tilt = clamp(tilt - dy * .0012, -.3, .24); };
    api.nudge = (dx, dy) => { look = clamp(look + dx * .06, -.62, .62); tilt = clamp(tilt + dy * .05, -.3, .24); };
  }
  if (mode === 'tracks') api.control = {label: 'Length of stride', min: 1.3, max: 5.6, get: () => wanted, set: v => { wanted = v; }};
  return api;
};
export const walk = alley('walk'), plan = alley('plan'), tracks = alley('tracks');
export const opening = ctx => { const a = walk(ctx); a.bare = true; return a; };

/* The moor as relief, seen the way Holmes says he spent the day: hovering over the map. Each column of
   the picture marches away from the eye over a height map, front to back. */
const files = {};
const picture = src => files[src] ||= new Promise((yes, no) => { const i = new Image(); i.onload = () => { const s = sheet(i.width, i.height), c = s.getContext('2d', {willReadFrequently: true}); c.drawImage(i, 0, 0); yes(c.getImageData(0, 0, i.width, i.height)); }; i.onerror = no; i.src = src; });
const layer = async name => {
  const [col, rel] = await Promise.all([picture(`assets/fiction/${name}.webp?v=20261225f`), picture(`assets/fiction/${name}-height.png?v=20261225f`)]), n = rel.width, H = new Float32Array(n * n);
  for (let i = 0; i < H.length; i++) H[i] = (rel.data[i * 4] * 16 + (rel.data[i * 4 + 1] >> 4)) / 4095;
  return {C: new Uint32Array(col.data.buffer), size: col.width, H, n};
};
let maps; const ground = () => maps ||= Promise.all([layer('moor-near'), layer('moor-far')]).catch(() => { maps = null; for (const k in files) delete files[k]; return null; });
export const prepareMoor = () => { ground(); };

export function moor(ctx) {
  const UP = 1.5;                                   // miles of picture height for the tallest ground
  let w, h, narrow, key = null, N, L, failed = false, buf, bc, img, px, cw, ch, turn = .6, lift = 0, dusk = 0, cam = null, goal = null, last = 0, idle = 0, held = false, dirty = true, fine = 1, slow = 0, foc;
  const names = {hall: 'Baskerville Hall', grimpen: 'Grimpen', lafter: 'Lafter Hall', house: 'The naturalist’s house?', hightor: 'High Tor', foulmire: 'Foulmire', prison: 'Princetown prison'};
  // For each part of the passage: what to look at, from how far, facing which way, how steeply.
  const see = {all: [[.9, -.5], 10.5, .6, .74], hall: [[0, 0], 4.4, .5, .72], alley: [[.15, 0], 3.1, .25, .85], grimpen: [[-1.3, 1.3], 4.4, -.5, .66], ring: [[.3, -.2], 13.5, .25, 1.0], lafter: [[.7, -3.6], 5, 1.0, .6], house: [[2.2, 1.6], 5, .75, .62], farms: [[3.2, -1.2], 7, 1.1, .66], prison: [[4.6, 4.2], 14.5, .8, .4], moor: [[3.4, .6], 9, .95, .5]};
  const sample = (x, y) => {
    let l = N, q = near; if (Math.abs(x - near[0]) > near[2] * .496 || Math.abs(y - near[1]) > near[2] * .496) { l = L; q = far; }
    const n = l.n, u = clamp(((x - q[0]) / q[2] + .5) * n - .5, 0, n - 1.001), v = clamp((.5 - (y - q[1]) / q[2]) * n - .5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i, H = l.H;
    return ((H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + n] * (1 - a) + H[o + n + 1] * a) * b) * UP;
  };
  ground().then(m => { if (m) [N, L] = m; else failed = true; dirty = true; api.redraw?.(); });
  const aim = () => { const [c, d, a, p] = see[key || 'all'], fit = narrow ? 1.32 : 1; goal = {x: c[0], y: c[1], d: d * fit, a: a + turn - .6, p: clamp(p + lift + (narrow ? .08 : 0), .3, 1.15)}; };
  let eye;
  const place = () => { const {x, y, d, a, p} = cam; eye = {x: x - Math.sin(a) * Math.cos(p) * d, y: y - Math.cos(a) * Math.cos(p) * d, z: Math.sin(p) * d + .45, sa: Math.sin(a), ca: Math.cos(a), sp: Math.sin(p), cp: Math.cos(p)}; };
  // True perspective: where a point on the moor falls in the picture.
  function spot(x, y, z = 0) {
    const dx = x - eye.x, dy = y - eye.y, dz = sample(x, y) + z - eye.z, fw = dx * eye.sa + dy * eye.ca, rt = dx * eye.ca - dy * eye.sa, deep = fw * eye.cp - dz * eye.sp, high = fw * eye.sp + dz * eye.cp;
    return deep > .1 ? [w / 2 + foc * rt / deep, h / 2 - foc * high / deep, deep] : null;
  }
  function relief() {
    const F = foc * cw / w, night = dusk, sky0 = [lerp(150, 16, night), lerp(178, 26, night), lerp(188, 48, night)], sky1 = [lerp(226, 40, night), lerp(222, 62, night), lerp(204, 86, night)];
    const bright = lerp(1, .2, night), R = bright, G = lerp(1, .27, night), B = lerp(1, .42, night), {sa, ca, sp, cp} = eye, reach = 26 + cam.d;
    const rows = new Uint32Array(ch); for (let j = 0; j < ch; j++) { const k = clamp(j / (ch * .4), 0, 1); rows[j] = 0xff000000 | lerp(sky0[2], sky1[2], k) << 16 | lerp(sky0[1], sky1[1], k) << 8 | lerp(sky0[0], sky1[0], k); }
    // The nearest ground the bottom of the picture can see, which may lie behind a steeply tipped eye.
    const cot = 1 / Math.tan(cam.p + Math.atan(h / 2 / foc)), start = Math.min((eye.z - UP * .8) * cot, eye.z * cot) - .05;
    const NC = N.C, LC = L.C, ns = N.size, ls = L.size, nk = ns / near[2], lk = ls / far[2];
    for (let i = 0; i < cw; i++) {
      // With the eye tipped down, a column is not a straight line on the ground, so follow each pixel's
      // sideways slope at the ground's own depth.
      const s = (i + .5 - cw / 2) / F; let bottom = ch, t = start, lastH = 0;
      while (t < reach && bottom > 0) {
        // t is distance along the ground ahead. Depth depends on height, which changes little per step.
        const dz0 = lastH - eye.z, deep = t * cp - dz0 * sp, rt = s * deep, X = eye.x + sa * t + ca * rt, Y = eye.y + ca * t - sa * rt, H = sample(X, Y);
        lastH = H; const dz = H - eye.z, dp = t * cp - dz * sp;
        if (dp > .05) {
          const y = ch / 2 - F * (t * sp + dz * cp) / dp, top = y < 0 ? 0 : Math.ceil(y);
          if (top < bottom) {
            let c; const ax = X - near[0], ay = Y - near[1];
            if (Math.abs(ax) < near[2] * .496 && Math.abs(ay) < near[2] * .496) c = NC[((ns / 2 - ay * nk) | 0) * ns + ((ax * nk + ns / 2) | 0)];
            else { const u = clamp((X - far[0]) * lk + ls / 2, 0, ls - 1) | 0, v = clamp(ls / 2 - (Y - far[1]) * lk, 0, ls - 1) | 0; c = LC[v * ls + u]; }
            const fog = clamp((t - cam.d * 1.1 - 3) / 22, 0, .9), g = 1 - fog, r = (c & 255) * R * g + sky1[0] * fog, gg = (c >> 8 & 255) * G * g + sky1[1] * fog, b = (c >> 16 & 255) * B * g + sky1[2] * fog, v = 0xff000000 | b << 16 | gg << 8 | r;
            for (let j = top; j < bottom; j++) px[j * cw + i] = v; bottom = top;
          }
        }
        // Step about one pixel's worth of ground at a time.
        const fall = Math.max(.06, -dz * cp); t += clamp((dp * dp) / (F * Math.max(.12, fall)) * .5, .004, .3);
      }
      for (let j = 0; j < bottom; j++) px[j * cw + i] = rows[j];
    }
    bc.putImageData(img, 0, 0);
  }
  // A plain block of a house, larger than life so it can be seen.
  function house(x, y, a, b, tall, turn, on, lit) {
    const c = Math.cos(turn), s = Math.sin(turn), q = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([u, v]) => [x + u * c - v * s, y + u * s + v * c]), P = (p, z) => spot(p[0], p[1], z), base = q.map(p => P(p, -.02)), eave = q.map(p => P(p, tall)), r0 = P([x - a * c, y - a * s], tall * 1.75), r1 = P([x + a * c, y + a * s], tall * 1.75);
    if ([...base, ...eave, r0, r1].some(p => !p)) return;
    const n = dusk, col = (r, g, bl) => `rgb(${r * lerp(1, .26, n) | 0},${g * lerp(1, .32, n) | 0},${bl * lerp(1, .5, n) | 0})`, poly = (pts, f) => { ctx.fillStyle = f; ctx.beginPath(); pts.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fill(); if (on) { ctx.strokeStyle = YELLOW; ctx.lineWidth = 2; ctx.stroke(); } };
    const faces = [[0, 1], [1, 2], [2, 3], [3, 0]].map(([i, j]) => ({i, j, d: base[i][2] + base[j][2]})).sort((m, k) => k.d - m.d);
    for (const {i, j} of faces.slice(2)) poly([base[i], base[j], eave[j], ...(i === 1 ? [r1] : i === 3 ? [r0] : []), eave[i]], i % 2 ? col(196, 188, 170) : col(222, 214, 194));
    const roofs = [[eave[0], eave[1], r1, r0], [eave[3], eave[2], r1, r0]].sort((m, k) => k[0][2] - m[0][2]); poly(roofs[0], col(84, 88, 98)); poly(roofs[1], col(112, 114, 122));
    if (dusk > .35 && lit) { const m = P([x, y], tall * .6), k = foc / m[2]; for (const [rad, al] of [[.42, .5], [.13, .95]]) { const g = ctx.createRadialGradient(m[0], m[1], 0, m[0], m[1], Math.max(rad * k, 5)); g.addColorStop(0, `rgba(255,206,120,${al * clamp((dusk - .35) * 2.4, 0, 1)})`); g.addColorStop(1, 'rgba(255,170,70,0)'); ctx.fillStyle = g; const z = Math.max(rad * k, 5); ctx.fillRect(m[0] - z, m[1] - z, z * 2, z * 2); } }
  }
  const api = {
    size(W, H) { w = W; h = H; narrow = w < 640; foc = clamp(w * .8, h * 1.05, h * 1.7); cw = Math.round(Math.min(w * .75, 820) * fine); ch = Math.round(cw * h / w); if (ch > 620) { cw = Math.round(cw * 620 / ch); ch = 620; } buf = sheet(cw, ch); bc = buf.getContext('2d'); img = bc.createImageData(cw, ch); px = new Uint32Array(img.data.buffer); aim(); cam = {...goal}; dirty = true; },
    focus(k) { key = k; if (k) { turn = .6; lift = 0; } },
    settle() { aim(); cam = {...goal}; dirty = true; },
    control: {label: 'Nightfall', min: 0, max: 100, get: () => dusk * 100, set: v => { dusk = v / 100; dirty = true; }},
    drag(x, y, dx, dy) { held = true; idle = 0; turn += dx * .005; lift = clamp(lift + dy * .003, -.45, .45); if (cam) { aim(); cam.a = goal.a; cam.p = goal.p; dirty = true; } },
    nudge(dx, dy) { turn -= dx * .09; lift = clamp(lift - dy * .06, -.45, .45); if (cam) { aim(); cam.a = goal.a; cam.p = goal.p; dirty = true; } },
    release() { held = false; },
    frame(t, moving) {
      if (!N) { ctx.fillStyle = '#e6e2d2'; ctx.fillRect(0, 0, w, h); tag(ctx, failed ? 'The map didn’t load. Close it and try again.' : 'Unrolling the map', w / 2, h / 2, w); return; }
      const dt = clamp(t - last, 0, .1); last = t; aim();
      // Hover: the whole picture drifts slowly round.
      if (moving && !held && !key) { idle += dt; if (idle > 1) turn += dt * .035; }
      if (moving) { const k = 1 - Math.exp(-dt * 2.4); for (const q in goal) { const g = goal[q] - cam[q]; if (Math.abs(g) > 1e-4) { cam[q] += g * (Math.abs(g) < .002 ? 1 : k); dirty = true; } } }
      place(); if (dirty) { relief(); dirty = false; if (moving && fine === 1 && (slow = slow * .9 + dt * .1) > .045) { fine = .62; const c = {...cam}; api.size(w, h); cam = c; } }
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(buf, 0, 0, w, h);
      const drape = (pts, on, lw, dash) => { ctx.setLineDash(dash || []); ctx.lineJoin = 'round'; for (const [c, q] of [['rgba(6,18,24,.55)', lw + 3], [on ? YELLOW : '#fff', lw]]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.beginPath(); let pen = false; for (const [x, y] of pts) { const p = spot(x, y, .015); if (!p) { pen = false; continue; } pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true; } ctx.stroke(); } ctx.setLineDash([]); };
      if (key === 'ring' || !key) drape(Array.from({length: 121}, (_, i) => [Math.cos(i / 120 * TAU) * 5, Math.sin(i / 120 * TAU) * 5]), key === 'ring', key ? 3.5 : 1.6, key ? null : [2, 7]);
      if (key === 'prison') drape(Array.from({length: 90}, (_, i) => [lerp(.3, places.prison[0], i / 89), lerp(.27, places.prison[1], i / 89)]), true, 3, [9, 8]);
      const on = k => key === k || key === 'farms' && (k === 'hightor' || k === 'foulmire') || key === 'ring' && k !== 'prison' && k !== 'hall', list = [];
      const add = (k, x, y, ...r) => list.push([spot(x, y)?.[2] || 0, () => house(x, y, ...r, on(k), true)]);
      const H = places; add('hall', H.hall[0] - .02, H.hall[1] + .02, .13, .05, .075, 0); add('hall', H.hall[0] - .13, H.hall[1] - .02, .035, .09, .07, 0); add('hall', H.hall[0] + .09, H.hall[1] - .02, .035, .09, .07, 0);
      [[0, 0, .3], [.17, .06, 1.4], [-.15, .1, .1], [.05, -.16, 1.7], [-.17, -.1, .7], [.22, -.12, .2]].forEach(([a, b, r]) => add('grimpen', H.grimpen[0] + a, H.grimpen[1] + b, .06, .035, .05, r));
      add('lafter', ...H.lafter, .1, .05, .07, .5); add('house', ...H.house, .075, .04, .06, 1); add('hightor', ...H.hightor, .075, .045, .055, .2); add('foulmire', ...H.foulmire, .075, .045, .055, 1.3);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI - .4; add('prison', H.prison[0] + Math.cos(a) * .24, H.prison[1] + Math.sin(a) * .24, .22, .06, .11, a); }
      list.filter(a => a[0] > .2).sort((a, b) => b[0] - a[0]).forEach(a => a[1]());
      // The alley, on the moor side of the Hall.
      if (key === 'alley') { drape([[.2, .16], [.2, -.2]], true, 7); const p = spot(.2, -.02), q = spot(1.05, -.02); if (p && q) { tag(ctx, 'The yew alley', p[0], p[1] - 46, w, {on: true}); tag(ctx, 'The moor', q[0], q[1] + 40, w); } }
      const S = narrow ? 13 : 15, plates = Object.keys(names).map(k => ({k, p: spot(...places[k], k === 'prison' ? .3 : .16), on: on(k)})).filter(o => o.p && o.p[0] > -20 && o.p[0] < w + 20 && o.p[1] > 0 && o.p[1] < h && !(key === 'alley')).sort((a, b) => a.on - b.on || b.p[2] - a.p[2]), used = [];
      for (const {k, p, on} of plates.reverse()) {
        ctx.font = `600 ${S}px ${SANS}`; const half = ctx.measureText(names[k]).width / 2 + 10, X = clamp(p[0], half + 4, w - half - 4); let y = Math.max(20, p[1] - 30);
        for (let n = 0; n < 8 && used.some(u => Math.abs(u[1] - y) < S + 15 && Math.abs(u[0] - X) < u[2] + half); n++) y -= S + 15;
        if (y < 14) { if (!on) continue; y = 20; } used.push([X, y, half]);
        for (const [c, q] of [['rgba(6,18,24,.6)', 4], [on ? YELLOW : '#fff', 1.8]]) { ctx.strokeStyle = c; ctx.lineWidth = q; ctx.beginPath(); ctx.moveTo(p[0], y + 8); ctx.lineTo(p[0], p[1] + 6); ctx.stroke(); } tag(ctx, names[k], X, y, w, {on, size: S});
      }
      if (key === 'ring') { const p = spot(0, -5); if (p) tag(ctx, 'Five miles from the Hall', p[0], Math.min(p[1] + 24, h - 20), w, {on: true, size: S}); }
      if (key === 'prison') { const p = spot(4.6, 4.2); if (p) tag(ctx, 'Fourteen miles', p[0] + 20, p[1] + 26, w, {on: true, size: S}); }
      // North, as on any survey map.
      const nx = w - 38, ny = 44, a = -cam.a; ctx.save(); ctx.translate(nx, ny); ctx.fillStyle = 'rgba(6,18,24,.82)'; ctx.beginPath(); ctx.arc(0, 0, 24, 0, TAU); ctx.fill(); ctx.rotate(a); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(0, -19); ctx.lineTo(5, -4); ctx.lineTo(-5, -4); ctx.fill(); ctx.font = `700 13px ${SANS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', 0, 5); ctx.restore();
    }
  };
  return api;
}
