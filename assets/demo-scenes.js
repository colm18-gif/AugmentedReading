// The demo's thirteen visuals. Same contract as scenes.js, plus focus(key): the part of the
// passage the reader is on. Yellow marks that part.
import {TAU, YELLOW, SANS, SERIF, clamp, sheet, label, storm as map} from './scenes.js?v=20261224d';
import {world} from './world-data.js?v=20261224d';

const lerp = (a, b, k) => a + (b - a) * k;
const ease = k => k * k * (3 - 2 * k);
const seeded = s => () => (s = s * 16807 % 2147483647) / 2147483647;
const disc = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); };
const line = (c, pts) => { c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); };
// A point part of the way along a polyline, by length.
function along(pts, k) {
  const len = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let d = clamp(k, 0, 1) * len.reduce((a, b) => a + b, 0), i = 0;
  while (i < len.length - 1 && d > len[i]) d -= len[i++];
  const f = d / (len[i] || 1);
  return [lerp(pts[i][0], pts[i + 1][0], f), lerp(pts[i][1], pts[i + 1][1], f), Math.atan2(pts[i + 1][1] - pts[i][1], pts[i + 1][0] - pts[i][0])];
}
// Text on a dark plate, so it reads over any picture.
function tag(c, text, x, y, {on = false, size = 14, align = 'center', dark = 'rgba(8,24,28,.78)'} = {}) {
  if (tag.off) return;
  c.font = `600 ${size}px ${SANS}`;
  const w = c.measureText(text).width + 14, h = size + 10, l = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  c.fillStyle = on ? YELLOW : dark; c.fillRect(l, y - h / 2, w, h);
  label(c, text, l + 7, y + 1, {size, color: on ? '#0d2426' : '#fff', weight: 600});
}
export const quiet = on => { tag.off = on; label.off = on; };

/* 1. The planets, with true relative periods and a compressed distance scale. */
export function orrery(ctx) {
  const P = [
    ['Mercury', 87.97, .387, 3.4, '#c9b7a4', '#6d5c4f'], ['Venus', 224.7, .723, 5.6, '#f6dca0', '#a8743a'], ['Earth', 365.26, 1, 6, '#7cc0f0', '#1d4f8f'],
    ['Mars', 687, 1.524, 4.6, '#f08a5d', '#8d3315'], ['Jupiter', 4332.6, 5.2, 17, '#f0d3ac', '#9a6237'], ['Saturn', 10759, 9.54, 14, '#f3dfae', '#a58446'],
    ['Uranus', 30687, 19.2, 10, '#bfeef0', '#3f8e9a'], ['Neptune', 60190, 30.07, 10, '#7fa6ff', '#2746a8']];
  const near = {mercury: 2.7, belt: 1.75, earth: 2.5};
  const groups = {mercury: ['Mercury'], neptune: ['Neptune'], belt: [], jupiter: ['Jupiter'], saturn: ['Saturn'], ice: ['Uranus', 'Neptune'], earth: ['Earth']};
  const rnd = seeded(3), rocks = Array.from({length: 420}, () => [2.15 + rnd() * 1.15, rnd() * TAU, .5 + rnd() * 1.1]);
  const stars = Array.from({length: 260}, () => [rnd(), rnd(), rnd() * 1.4 + .3]);
  let w, h, key = null, zoom = 1, T = 0, last = 0, tilt = .5;
  const far = a => (a / 30.07) ** .42;
  return {
    size(W, H) { w = W; h = H; if (w < 560 && tilt === .5) tilt = .86; },
    focus(k) { key = k; },
    settle() { zoom = near[key] || 1; },
    drag(x, y, dx, dy) { tilt = clamp(tilt + dy * .003, .16, .95); },
    nudge(dx, dy) { tilt = clamp(tilt + dy * .05, .16, .95); },
    frame(t) {
      T += clamp(t - last, 0, .1) * 26; last = t;
      zoom += ((near[key] || 1) - zoom) * .05;
      const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * .7);
      g.addColorStop(0, '#2c1f5e'); g.addColorStop(1, '#0f0b2c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.6)'; for (const [x, y, r] of stars) ctx.fillRect(x * w, y * h, r, r);
      const R = Math.min(w * .46, h * .86) * zoom, cx = w / 2, cy = h * .5, on = groups[key] || [], u = clamp(Math.min(w, h) / 560, .62, 1.5) * lerp(1, 1.7, (zoom - 1) / 1.7);
      const spot = (a, d) => [cx + Math.cos(d) * far(a) * R, cy - Math.sin(d) * far(a) * R * tilt];
      const planet = ([name, T0, a, r, hi, lo]) => {
        const d = T / T0 * TAU + a * 2.3, [x, y] = spot(a, d), hot = on.includes(name), q = r * u;
        const lx = (cx - x) / R, ly = (cy - y) / R, ln = Math.hypot(lx, ly) || 1;
        const s = ctx.createRadialGradient(x + lx / ln * q * .45, y + ly / ln * q * .45, q * .1, x, y, q);
        s.addColorStop(0, hi); s.addColorStop(1, lo);
        const ring = front => {
          ctx.lineWidth = q * .3; ctx.strokeStyle = front ? '#e8d3a0' : '#a99564';
          ctx.beginPath(); ctx.ellipse(x, y, q * 1.95, q * 1.95 * Math.max(.3, tilt * .8), -.3, front ? 0 : Math.PI, front ? Math.PI : TAU); ctx.stroke();
        };
        if (name === 'Saturn') ring(false);
        ctx.fillStyle = s; disc(ctx, x, y, q); ctx.fill();
        if (name === 'Saturn') ring(true);
        if (hot || zoom > 1.6 || (w > 520 && name !== 'Venus') || ['Jupiter', 'Saturn'].includes(name)) label(ctx, name, x, y + q * (name === 'Saturn' ? 1.5 : 1) + 13, {size: hot ? 16 : 13, align: 'center', color: hot ? YELLOW : 'rgba(255,255,255,.85)', weight: hot ? 700 : 500});
      };
      for (const p of P) {
        const hot = on.includes(p[0]);
        ctx.strokeStyle = hot ? YELLOW : 'rgba(255,255,255,.22)'; ctx.lineWidth = hot ? 2.4 : 1;
        ctx.beginPath(); ctx.ellipse(cx, cy, far(p[2]) * R, far(p[2]) * R * tilt, 0, 0, TAU); ctx.stroke();
      }
      ctx.fillStyle = key === 'belt' ? YELLOW : 'rgba(214,196,176,.6)';
      for (const [a, d, r] of rocks) { const [x, y] = spot(a, d + T / (365.26 * a ** 1.5) * TAU); ctx.fillRect(x, y, r * u, r * u); }
      const sorted = P.map(p => [p, Math.sin(T / p[1] * TAU + p[2] * 2.3)]).sort((a, b) => b[1] - a[1]);
      for (const [p, s] of sorted) if (s > 0) planet(p);
      const sr = 15 * u, glow = ctx.createRadialGradient(cx, cy, sr * .4, cx, cy, sr * 4.5);
      glow.addColorStop(0, 'rgba(255,206,110,.85)'); glow.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = glow; disc(ctx, cx, cy, sr * 4.5); ctx.fill(); ctx.fillStyle = '#ffe08a'; disc(ctx, cx, cy, sr); ctx.fill();
      for (const [p, s] of sorted) if (s <= 0) planet(p);
      const x0 = w < 560 ? 16 : 28;
      label(ctx, `${(T / 365.26).toFixed(1)} years`, x0, 34, {size: w < 560 ? 22 : 30, font: SERIF});
      label(ctx, `Laps so far: Mercury ${Math.floor(T / 87.97)}, Neptune ${(T / 60190).toFixed(3)}`, x0, 64, {size: w < 560 ? 13 : 16, color: 'rgba(255,255,255,.85)'});
    }
  };
}

/* 2. The heart, cut open, seen from the front: the right side is on the viewer's left. */
export function heart(ctx) {
  const wall = new Path2D('M31 40C22 42 17 54 19 68C21 88 37 110 55 121C74 112 89 92 90 68C91 52 83 41 72 39C62 36 42 36 31 40Z');
  const C = {
    ra: new Path2D('M25 46C32 40 42 42 45 49C47 56 45 62 41 65C34 68 25 66 23 59C22 54 22 49 25 46Z'),
    rv: new Path2D('M25 71C31 68 41 68 47 71C50 82 53 97 55 110C42 103 27 88 25 71Z'),
    la: new Path2D('M57 47C63 41 75 41 81 47C85 52 84 60 79 63C72 66 62 66 57 62C54 57 54 51 57 47Z'),
    lv: new Path2D('M58 69C64 66 73 66 78 69C80 82 72 97 61 108C57 95 55 82 58 69Z')
  };
  const mid = {ra: [34, 54], rv: [40, 84], la: [69, 54], lv: [67, 84]};
  // Vessels first, then the routes the blood takes.
  const tubes = [
    {id: 'vena', d: 'M28 4L28 46', w: 9, c: '#3c62b4'}, {id: 'vena', d: 'M28 122L27 62', w: 9, c: '#3c62b4', back: 1},
    {id: 'veins', d: 'M112 47L79 50', w: 5, c: '#d8433c'}, {id: 'veins', d: 'M112 58L79 57', w: 5, c: '#d8433c'},
    {id: 'aorta', d: 'M58 66C56 52 50 40 50 26C50 9 74 7 77 24L78 34', w: 10, c: '#d8433c', back: 0},
    {id: 'lungs', d: 'M45 70C48 56 58 44 60 30', w: 9, c: '#3c62b4'}, {id: 'lungs', d: 'M60 31C70 26 86 28 106 24', w: 6.5, c: '#3c62b4'}, {id: 'lungs', d: 'M60 31C50 26 30 30 10 24', w: 6.5, c: '#3c62b4'}];
  tubes.forEach(q => { q.p = new Path2D(q.d); });
  const blue = [[[28, 2], [28, 48], [35, 56], [36, 67], [38, 80], [44, 92], [46, 80], [46, 68], [50, 55], [58, 40], [60, 31], [82, 27], [106, 24]], [[28, 122], [27, 64], [34, 57], [36, 67], [38, 82], [44, 90], [46, 78], [46, 68], [50, 55], [58, 40], [60, 31], [42, 28], [10, 24]]];
  const red = [[[112, 47], [80, 50], [69, 55], [68, 66], [70, 80], [65, 94], [61, 80], [58, 66], [54, 50], [50, 36], [50, 24], [56, 14], [68, 11], [76, 18], [78, 34]], [[112, 58], [80, 57], [69, 57], [68, 66], [71, 82], [64, 96], [60, 80], [58, 66], [54, 50], [50, 36], [50, 24], [56, 14], [68, 11], [76, 18], [78, 34]]];
  const cells = Array.from({length: 88}, (_, i) => ({red: i % 2, path: (i >> 1) % 2, k: i / 88, off: Math.sin(i * 7.3) * 1.5}));
  const bump = (p, a, b) => p > a && p < b ? Math.sin((p - a) / (b - a) * Math.PI) : 0;
  const ecg = p => bump(p, .02, .12) * .16 - bump(p, .165, .19) * .12 + bump(p, .185, .225) - bump(p, .22, .25) * .24 + bump(p, .4, .56) * .26;
  const names = {ra: 'Right atrium', rv: 'Right ventricle', la: 'Left atrium', lv: 'Left ventricle'};
  let w, h, key = null, s, ox, oy;
  return {
    size(W, H) { w = W; h = H; s = Math.min(w / 132, h / 156); ox = w / 2 - (w < 560 ? 58 : 61) * s; oy = 14 * s; },
    focus(k) { key = k; },
    frame(t, moving) {
      const beat = t * 72 / 60, p = beat % 1, atria = bump(p, .06, .2), vent = bump(p, .2, .55), filling = p > .58 || p < .2;
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#fbd9cf'); g.addColorStop(1, '#f3b6a8');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s); ctx.lineCap = 'butt'; ctx.lineJoin = 'round';
      const tube = q => {
        const hot = key === q.id;
        ctx.strokeStyle = hot ? YELLOW : '#6d1f22'; ctx.lineWidth = q.w + (hot ? 3.4 : 1.8); ctx.stroke(q.p);
        ctx.strokeStyle = q.c; ctx.lineWidth = q.w; ctx.stroke(q.p);
        ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = q.w * .3; ctx.stroke(q.p);
      };
      tube(tubes[1]); tube(tubes[7]); tube(tubes[0]);
      // Muscle squeezes with the ventricles.
      const sq = 1 - vent * .035;
      ctx.save(); ctx.translate(55, 80); ctx.scale(sq, sq); ctx.translate(-55, -80);
      const m = ctx.createRadialGradient(44, 62, 6, 55, 80, 52); m.addColorStop(0, '#d8665b'); m.addColorStop(1, '#962e31');
      ctx.fillStyle = m; ctx.fill(wall); ctx.strokeStyle = '#6d1f22'; ctx.lineWidth = 1; ctx.stroke(wall);
      for (const c of ['ra', 'la', 'rv', 'lv']) {
        const [x, y] = mid[c], k = 1 - (c[1] === 'a' ? atria * .1 : vent * .2), hot = key === c;
        ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.translate(-x, -y);
        ctx.fillStyle = c[0] === 'r' ? '#3c62b4' : '#e2504a'; ctx.fill(C[c]);
        ctx.strokeStyle = hot ? YELLOW : '#6d1f22'; ctx.lineWidth = hot ? 2.4 : 1; ctx.stroke(C[c]); ctx.restore();
      }
      ctx.restore();
      // Inlet valves open while the ventricles fill; outlet valves open while they eject.
      tube(tubes[0]); tube(tubes[2]); tube(tubes[3]); tube(tubes[4]); tube(tubes[5]); tube(tubes[6]);
      const valve = (x, y, len, open, id) => {
        ctx.strokeStyle = key === id ? YELLOW : '#fff3df'; ctx.lineWidth = key === id ? 2.6 : 1.7; ctx.lineCap = 'round';
        const a = open ? 1.15 : .08;
        ctx.beginPath(); ctx.moveTo(x - len, y); ctx.lineTo(x - len + Math.cos(a) * len, y + Math.sin(a) * len); ctx.moveTo(x + len, y); ctx.lineTo(x + len - Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
      };
      ctx.fillStyle = '#3c62b4'; ctx.fillRect(31, 63, 9, 9); ctx.fillStyle = '#e2504a'; ctx.fillRect(64, 62, 9, 8);
      valve(35.5, 67, 4.6, filling, 'tricuspid'); valve(68.5, 66, 4.6, filling, 'mitral');
      for (const c of cells) {
        const pts = (c.red ? red : blue)[c.path];
        if (moving) {
          // Blood waits at a closed valve and hurries through an open one.
          const inlet = c.k < .43, rate = inlet ? (filling ? 1.35 : .55) : (vent > 0 ? 2.5 : .3);
          c.k = (c.k + rate * .0028) % 1;
        }
        const [x, y, a] = along(pts, c.k);
        ctx.fillStyle = c.red ? '#ffb9ae' : '#b9ccff'; disc(ctx, x - Math.sin(a) * c.off, y + Math.cos(a) * c.off, 1.05); ctx.fill();
      }
      ctx.lineCap = 'round';
      for (const [d, r] of [['M56 43C44 48 36 66 30 74', 0], ['M60 44C64 62 60 84 57 106', 1], ['M62 45C74 52 84 60 86 76', 2]]) { ctx.strokeStyle = key === 'coronary' ? YELLOW : '#f0a08f'; ctx.lineWidth = key === 'coronary' ? 1.9 : .8; ctx.stroke(new Path2D(d)); }
      ctx.restore();
      // Labels stand clear of the heart, each with a line to its part: [key, name, side, height, part].
      const at = (x, y) => [ox + x * s, oy + y * s], sm = w < 560 ? 12 : 15, pad = 5;
      ctx.font = `600 ${sm}px ${SANS}`;
      const wide = Math.max(...Object.values(names).map(n => ctx.measureText(n).width)) + 14, L = Math.max(at(4, 0)[0], wide + pad), R = Math.min(at(104, 0)[0], w - wide - pad - 8);
      for (const [k, n, side, y, x1, y1] of [
        ['vena', 'Vena cava', 0, 8, 25, 8], ['ra', names.ra, 0, 52, 27, 54], ['tricuspid', 'Tricuspid valve', 0, 68, 32, 67], ['rv', names.rv, 0, 86, 33, 84],
        ['lungs', 'To the lungs', 1, 13, 98, 24], ['veins', 'From the lungs', 1, 37, 104, 47], ['la', names.la, 1, 70, 78, 58], ['mitral', 'Mitral valve', 1, 82, 72, 68], ['lv', names.lv, 1, 94, 71, 88], ['coronary', 'Coronary arteries', 1, 104, 58, 102]]) {
        const on = key === k; if (!on && ['tricuspid', 'mitral', 'coronary'].includes(k)) continue;
        const Y = at(0, y)[1], X = side ? Math.min(R, w - ctx.measureText(n).width - 18) : L, end = at(x1, y1);
        if (!tag.off) { ctx.strokeStyle = on ? '#0d2426' : 'rgba(13,36,38,.75)'; ctx.lineWidth = on ? 2.2 : 1.4; line(ctx, [[X, Y], end]); ctx.stroke(); ctx.fillStyle = on ? YELLOW : '#0d2426'; disc(ctx, ...end, on ? 5 : 3); ctx.fill(); if (on) ctx.stroke(); }
        tag(ctx, n, X, Y, {on, size: sm, align: side ? 'left' : 'right'});
      }
      tag(ctx, 'Aorta', ...at(64, -2), {on: key === 'aorta', size: sm});
      // One trace, in step with the valves above.
      const y = h - 11 * s, x0 = w * .06, x1 = w * .94, a = 13 * s;
      ctx.strokeStyle = 'rgba(109,31,34,.25)'; ctx.lineWidth = 1; line(ctx, [[x0, y], [x1, y]]); ctx.stroke();
      ctx.strokeStyle = '#8e2430'; ctx.lineWidth = 2.4; ctx.beginPath();
      for (let i = 0; i <= 400; i++) ctx.lineTo(lerp(x0, x1, i / 400), y - a * ecg(((beat - (1 - i / 400) * 4) % 1 + 1) % 1));
      ctx.stroke(); ctx.fillStyle = '#8e2430'; disc(ctx, x1, y - a * ecg(p), 5); ctx.fill();
      label(ctx, '72 beats a minute', x1, y - a * 1.25, {size: sm, align: 'right', color: '#6d1f22', weight: 600});
    }
  };
}

/* 3. Two sources of equal frequency in one medium, summed at every point. */
export function waves(ctx) {
  let w, h, key = null, src = [[.36, .56], [.64, .56]], held = 0, lam = .062, buf, bc, img, r1, r2, N = 260, M;
  function measure() {
    const asp = h / w; r1 = new Float32Array(N * M); r2 = new Float32Array(N * M);
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
      const x = i / N, y = j / M, k = j * N + i;
      r1[k] = Math.hypot(x - src[0][0], (y - src[0][1]) * asp); r2[k] = Math.hypot(x - src[1][0], (y - src[1][1]) * asp);
    }
  }
  return {
    size(W, H) { w = W; h = H; M = Math.round(N * h / w); buf = sheet(N, M); bc = buf.getContext('2d'); img = bc.createImageData(N, M); lam = w < 560 ? .11 : .062; if (w < 560) src = [[.27, .56], [.73, .56]]; measure(); },
    focus(k) { key = k; },
    control: {label: 'Wavelength', min: 40, max: 140, get: () => lam * 1000, set: v => { lam = v / 1000; }},
    drag(x, y, dx, dy) {
      const p = [x / w, y / h];
      if (!dx && !dy) held = Math.hypot(p[0] - src[0][0], p[1] - src[0][1]) < Math.hypot(p[0] - src[1][0], p[1] - src[1][1]) ? 0 : 1;
      src[held] = [clamp(p[0], .03, .97), clamp(p[1], .05, .95)]; measure();
    },
    nudge(dx, dy) { src[1] = [clamp(src[1][0] + dx * .02, .03, .97), clamp(src[1][1] + dy * .02, .05, .95)]; measure(); },
    frame(t) {
      const k = TAU / lam, om = t * 5, d = img.data, one = key === 'amplitude';
      for (let i = 0; i < r1.length; i++) {
        const v = one ? Math.sin(k * r1[i] - om) * 1.2 : Math.sin(k * r1[i] - om) + Math.sin(k * r2[i] - om), q = v * .5, o = i * 4;
        // Trough, rest, crest: deep blue, blue, near white.
        if (q > 0) { d[o] = 26 + 214 * q; d[o + 1] = 92 + 158 * q; d[o + 2] = 168 + 84 * q; } else { d[o] = 26 + 18 * q; d[o + 1] = 92 + 74 * q; d[o + 2] = 168 + 96 * q; }
        d[o + 3] = 255;
      }
      bc.putImageData(img, 0, 0); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(buf, 0, 0, w, h);
      // Lines where the two paths differ by a whole or a half wavelength.
      const A = src[0].map((v, i) => v * [w, h][i]), B = src[1].map((v, i) => v * [w, h][i]), c = Math.hypot(B[0] - A[0], B[1] - A[1]) / 2, th = Math.atan2(B[1] - A[1], B[0] - A[0]), L = lam * w;
      if (key === 'crest' || key === 'cancel' || key === 'pattern') {
        ctx.save(); ctx.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); ctx.rotate(th); ctx.strokeStyle = YELLOW; ctx.lineWidth = key === 'pattern' ? 1.8 : 3;
        const draw = (n, dash) => {
          const a = n * L / 2; if (Math.abs(a) >= c) return;
          const b = Math.sqrt(c * c - a * a); ctx.setLineDash(dash); ctx.beginPath();
          for (let u = -5; u <= 5; u += .08) ctx.lineTo(a * Math.cosh(u), b * Math.sinh(u));
          ctx.stroke();
        };
        for (let n = -40; n <= 40; n++) { if (key !== 'cancel') draw(n, []); if (key !== 'crest') draw(n + .5, [3, 8]); }
        ctx.restore(); ctx.setLineDash([]);
      }
      [A, B].forEach((p, i) => { if (one && i) return; ctx.fillStyle = YELLOW; disc(ctx, ...p, 9 + Math.sin(om) * 2); ctx.fill(); ctx.strokeStyle = '#0b2a55'; ctx.lineWidth = 3; ctx.stroke(); tag(ctx, i ? 'Source 2' : 'Source 1', p[0], p[1] + 28, {}); });
      if (one || key === 'phase') {
        // A single floating point rides the wave.
        const x = w * .82, y = h * .3, i = Math.floor(.3 * M) * N + Math.floor(.82 * N), v = Math.sin(k * r1[i] - om) + (one ? 0 : Math.sin(k * r2[i] - om));
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; line(ctx, [[x, y - 60], [x, y + 60]]); ctx.stroke(); ctx.fillStyle = YELLOW; disc(ctx, x, y - v * 28, 10); ctx.fill(); tag(ctx, 'One point', x, y + 78, {on: true});
      }
      if (key === 'crest') tag(ctx, 'Crest meets crest: doubled', w / 2, 30, {on: true, size: 15});
      if (key === 'cancel') tag(ctx, 'Crest meets trough: still', w / 2, 30, {on: true, size: 15});
      if (key === 'pattern') tag(ctx, w < 560 ? 'Solid: loud. Dotted: still.' : 'Solid lines: strongest. Dotted lines: motionless.', w / 2, 30, {on: true, size: 15});
    }
  };
}

/* 4. The beta-1 receptor cascade, with and without a beta-blocker. */
export function cascade(ctx) {
  const rnd = seeded(9), dots = Array.from({length: 26}, (_, i) => ({i, x: rnd(), y: rnd(), a: rnd() * TAU}));
  let w, h, key = null, block = false, act = 1, rate = 0, narrow;
  return {
    size(W, H) { w = W; h = H; narrow = w < 560; },
    focus(k) { key = k; if (k === 'blocker') block = true; else if (k) block = false; this.sync?.(); },
    settle() { act = block ? .08 : 1; },
    control: {label: 'Beta-blocker', toggle: true, get: () => block, set: v => { block = v; }},
    frame(t, moving) {
      if (moving) act += ((block ? .08 : 1) - act) * .02;
      if (moving) rate += lerp(1, 1.9, act) * 1 / 60;
      const my = h * .36, th = h * .085, u = clamp(w / 1100, .5, 1.15), X = f => w * f, sm = narrow ? 12 : 15;
      ctx.fillStyle = '#f4d7ee'; ctx.fillRect(0, 0, w, h);
      const inside = ctx.createLinearGradient(0, my, 0, h); inside.addColorStop(0, '#7a3f93'); inside.addColorStop(1, '#4a2168'); ctx.fillStyle = inside; ctx.fillRect(0, my, w, h);
      // Lipid bilayer.
      for (let x = -6; x < w + 12; x += 13 * Math.max(.8, u)) for (const s of [-1, 1]) {
        const y = my + s * th / 2 + Math.sin(x * .02 + t) * 2;
        ctx.strokeStyle = '#e9b36a'; ctx.lineWidth = 1.6; line(ctx, [[x - 2, y], [x - 2, y - s * th * .42]]); ctx.stroke(); line(ctx, [[x + 2, y], [x + 2, y - s * th * .42]]); ctx.stroke();
        ctx.fillStyle = '#f2925a'; disc(ctx, x, y, 5 * Math.max(.8, u)); ctx.fill();
      }
      const rx = X(narrow ? .16 : .17), cy = X(narrow ? .47 : .45), ch = X(narrow ? .83 : .82), hot = k => key === k;
      const body = (x, bw, bh, col, k) => { ctx.fillStyle = col; ctx.strokeStyle = hot(k) ? YELLOW : 'rgba(30,8,44,.5)'; ctx.lineWidth = hot(k) ? 5 : 2; ctx.beginPath(); ctx.roundRect(x - bw / 2, my - bh / 2, bw, bh, 14 * u); ctx.fill(); ctx.stroke(); };
      // Receptor: seven helices with a pocket in the middle.
      const rw = 118 * u, rh = th * 1.75;
      for (let i = 0; i < 7; i++) { const x = rx + (i - 3) * rw / 7, dip = i === 3 ? 22 * u : Math.abs(i - 3) === 1 ? 10 * u : 0; ctx.fillStyle = i % 2 ? '#2f9f8f' : '#3fb9a5'; ctx.strokeStyle = hot('receptor') || hot('blocker') ? YELLOW : '#12594f'; ctx.lineWidth = hot('receptor') || hot('blocker') ? 4 : 1.5; ctx.beginPath(); ctx.roundRect(x - rw / 15, my - rh / 2 + dip, rw / 7.6, rh - dip, 7 * u); ctx.stroke(); ctx.fill(); }
      const pocket = [rx, my - rh / 2 + 6 * u], cyc = t * .42 % 1, dock = clamp(cyc * 5, 0, 1), leave = clamp((cyc - .72) * 4, 0, 1);
      const nor = (x, y, r = 9 * u) => { ctx.fillStyle = '#f08a1d'; disc(ctx, x, y, r); ctx.fill(); ctx.fillStyle = '#ffd08a'; disc(ctx, x - r * .3, y - r * .3, r * .35); ctx.fill(); };
      const blk = (x, y) => { ctx.fillStyle = '#c4193f'; ctx.beginPath(); ctx.moveTo(x, y + 13 * u); ctx.lineTo(x - 13 * u, y - 9 * u); ctx.lineTo(x + 13 * u, y - 9 * u); ctx.fill(); };
      dots.forEach(d => { const x = (d.x + t * .012 * (d.i % 2 ? 1 : -1) + 5) % 1 * w, y = my * (.1 + d.y * .55) + Math.sin(t + d.a) * 7; if (block && d.i % 2) blk(x, y); else nor(x, y, 7 * u); });
      if (block) { blk(...pocket); const b = Math.abs(Math.sin(t * 1.3)); nor(rx + 20 * u + b * 34 * u, pocket[1] - 24 * u - b * 34 * u); }
      else nor(lerp(rx + 60 * u, rx, ease(dock)) + leave * 40 * u, lerp(pocket[1] - 80 * u, pocket[1], ease(dock)) - leave * 70 * u);
      // G-protein runs from the receptor to the cyclase.
      const gk = act > .3 ? ease(clamp((cyc - .2) * 4, 0, 1)) * (1 - ease(clamp((cyc - .8) * 5, 0, 1))) : 0, gx = lerp(rx, cy - 40 * u, gk), gy = my + th * 1.15;
      body(cy, 130 * u, th * 1.9, '#d64f7f', 'cyclase'); body(ch, 110 * u, th * 1.8, '#4a7be0', 'calcium');
      ctx.fillStyle = '#f5c242'; ctx.strokeStyle = hot('gprotein') ? YELLOW : 'rgba(30,8,44,.5)'; ctx.lineWidth = hot('gprotein') ? 5 : 2; disc(ctx, gx, gy, 21 * u); ctx.fill(); ctx.stroke();
      const pk = [X(narrow ? .66 : .64), h * .7];
      for (let i = 0; i < 16; i++) { const k = (i / 16 + t * .22) % 1; if (i / 16 > act) continue; const x = lerp(cy, pk[0], k) + Math.sin(i * 9 + t) * 12 * u, y = lerp(my + th, pk[1], k) + Math.cos(i * 5) * 18 * u; ctx.fillStyle = hot('camp') ? YELLOW : '#ffd9ec'; disc(ctx, x, y, 6 * u); ctx.fill(); }
      ctx.fillStyle = '#8fd15a'; ctx.strokeStyle = hot('pka') ? YELLOW : 'rgba(30,8,44,.5)'; ctx.lineWidth = hot('pka') ? 5 : 2; ctx.beginPath(); ctx.ellipse(...pk, 44 * u * (1 + act * .06 * Math.sin(t * 6)), 30 * u, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.setLineDash([5, 9]); ctx.lineDashOffset = -t * 40 * act; ctx.strokeStyle = `rgba(205,240,170,${.25 + act * .7})`; ctx.lineWidth = 3; line(ctx, [[pk[0] + 44 * u, pk[1] - 12 * u], [ch, my + th]]); ctx.stroke(); ctx.setLineDash([]);
      // Calcium passes in through its channel.
      ctx.fillStyle = '#23408f'; ctx.fillRect(ch - 9 * u * (.3 + act * .7), my - th * .9, 18 * u * (.3 + act * .7), th * 1.8);
      for (let i = 0; i < 18; i++) { const k = (i / 18 + t * .3) % 1; if (i / 18 > act * .95 + .05) continue; const y = lerp(my - th * 3, h * .62, k), spread = Math.max(0, Math.abs(y - my) / th - 1) * 14 * u; ctx.fillStyle = hot('calcium') ? YELLOW : '#a9dcff'; disc(ctx, ch + Math.sin(i * 7.7) * spread, y, 5.5 * u); ctx.fill(); }
      // Heart rate: illustrative, not a dose response.
      const hx = X(narrow ? .2 : .17), hy = h * .77, pulse = 1 + .12 * Math.max(0, Math.sin(rate * TAU)) , hs = 2.3 * u * pulse * (narrow ? 1.2 : 1);
      ctx.save(); ctx.translate(hx, hy); ctx.scale(hs, hs); ctx.fillStyle = '#ff5a5f'; ctx.fill(new Path2D('M0 16C-22 2-16-16-4-14C-1-13 0-10 0-9C0-10 1-13 4-14C16-16 22 2 0 16Z')); if (hot('heart')) { ctx.strokeStyle = YELLOW; ctx.lineWidth = 2; ctx.stroke(new Path2D('M0 16C-22 2-16-16-4-14C-1-13 0-10 0-9C0-10 1-13 4-14C16-16 22 2 0 16Z')); } ctx.restore();
      tag(ctx, act > .5 ? 'Faster, stronger beat' : 'Slower, gentler beat', hx, hy + 62 * u, {on: hot('heart'), size: sm});
      tag(ctx, 'β1 receptor', rx, my + th * 2.05 + (narrow ? 14 : 8), {on: hot('receptor') || hot('blocker'), size: sm}); tag(ctx, narrow ? 'Cyclase' : 'Adenylyl cyclase', cy, my - th * 1.35, {on: hot('cyclase'), size: sm}); tag(ctx, 'Calcium channel', narrow ? ch - 14 : ch, my - th * 1.35, {on: hot('calcium'), size: sm});
      if (!narrow || hot('gprotein')) tag(ctx, 'G-protein', gx + 62 * u + 16, gy + 8, {on: hot('gprotein'), size: sm});
      tag(ctx, 'cAMP', lerp(cy, pk[0], .35) - 52 * u, lerp(my + th, pk[1], .55), {on: hot('camp'), size: sm}); tag(ctx, narrow ? 'PKA' : 'Protein kinase A', pk[0], pk[1] + 50 * u, {on: hot('pka'), size: sm});
      tag(ctx, 'Outside the cell', 12, 24, {align: 'left', size: sm}); tag(ctx, 'Inside the cell', w - 12, h - 24, {align: 'right', size: sm});
      if (!narrow) { nor(w * .4, 24); label(ctx, 'norepinephrine', w * .4 + 16, 25, {size: sm, color: '#3a1450', weight: 600}); blk(w * .57, 24); label(ctx, 'beta-blocker', w * .57 + 18, 25, {size: sm, color: '#3a1450', weight: 600}); }
    }
  };
}

/* 5. Waterloo, north at the top. Farm positions are true; relief and formations are simplified. */
export function waterloo(ctx) {
  // Metres east and north of La Haye Sainte.
  const place = {'La Haye Sainte': [0, 0], Hougoumont: [-1206, -790], Papelotte: [1270, 480], 'La Belle Alliance': [190, -1080], Plancenoit: [1250, -1810]};
  const ridge = x => 270 + (x > 2000 ? 540 + (x - 2000) * .08 : x * .27) - Math.max(0, -x - 500) * .12, south = x => -1050 + x * .1;
  const height = (x, y) => Math.exp(-(((y - ridge(x)) / 260) ** 2)) + .85 * Math.exp(-(((y - south(x)) / 330) ** 2)) + .16 * Math.sin(x / 390 + 1) * Math.cos(y / 330) + .05 * Math.sin(x / 130) * Math.sin(y / 140);
  let w, h, k, cx, cy, base, key = null, narrow;
  const at = (x, y) => [cx + x * k, cy - y * k];
  return {
    size(W, H, dpr) {
      w = W; h = H; narrow = w < 560; k = narrow ? w / 3150 : Math.max(w / 6400, h / 2560); cx = w * (narrow ? .47 : .44); cy = h * .42;
      const q = 2, gw = Math.ceil(w / q), gh = Math.ceil(h / q), im = sheet(gw, gh), ic = im.getContext('2d'), d = ic.createImageData(gw, gh);
      for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
        const x = (i * q - cx) / k, y = (cy - j * q) / k, z = height(x, y), nx = height(x + 24, y) - z, ny = height(x, y + 24) - z;
        const l = clamp(.62 - nx * 3.2 + ny * -3.6 + (z - .4) * .16, .2, 1.05), field = Math.sin(Math.floor(x / 330 + Math.sin(y / 500)) * 12.9 + Math.floor(y / 260) * 78.2) * 43758.5, f = field - Math.floor(field), o = 4 * (j * gw + i);
        const c = f < .34 ? [214, 178, 92] : f < .67 ? [172, 172, 92] : [193, 160, 84], edge = (z * 9 % 1) < .07 ? .88 : 1;
        for (let n = 0; n < 3; n++) d.data[o + n] = c[n] * l * edge; d.data[o + 3] = 255;
      }
      ic.putImageData(d, 0, 0); base = sheet(w * dpr, h * dpr); const b = base.getContext('2d'); b.scale(dpr, dpr); b.imageSmoothingQuality = 'high'; b.drawImage(im, 0, 0, gw * q, gh * q);
      const road = (pts, wd) => { b.lineCap = b.lineJoin = 'round'; for (const [c, e] of [['#7b6236', 3], ['#f0dfb4', 0]]) { b.strokeStyle = c; b.lineWidth = wd + e; line(b, pts.map(p => at(...p))); b.stroke(); } };
      road(Array.from({length: 41}, (_, i) => -5000 + i * 250).map(x => [x, ridge(x) - 8]), 3); road([[-60, 2400], [-40, 1500], [0, 262], [10, 0], [190, -1080], [320, -3200]], 6);
      const rnd = seeded(5), wood = (x, y, n, s) => { for (let i = 0; i < n; i++) { const [px, py] = at(x + (rnd() - .5) * s, y + (rnd() - .5) * s); b.fillStyle = 'rgba(40,48,18,.4)'; disc(b, px + 3, py + 3, 7); b.fill(); b.fillStyle = rnd() > .5 ? '#4f6b31' : '#64803c'; disc(b, px, py, 6.5); b.fill(); b.fillStyle = 'rgba(214,226,140,.35)'; disc(b, px - 2, py - 2, 2.6); b.fill(); } };
      wood(-1180, -1100, 46, 430); wood(1550, 420, 26, 420); wood(1700, -1500, 30, 520); wood(-1900, 900, 30, 600);
      const farm = (x, y, n) => { const [px, py] = at(x, y); for (let i = 0; i < n; i++) { const a = i / n * TAU, qx = px + Math.cos(a) * 11, qy = py + Math.sin(a) * 9; b.fillStyle = 'rgba(50,30,10,.4)'; b.fillRect(qx - 4, qy - 2, 12, 9); b.fillStyle = '#b5482c'; b.fillRect(qx - 6, qy - 5, 12, 5); b.fillStyle = '#8f3520'; b.fillRect(qx - 6, qy, 12, 4); } };
      farm(0, 0, 4); farm(-1206, -790, 6); farm(1270, 480, 4); farm(190, -1080, 3); farm(1250, -1810, 8);
    },
    focus(q) { key = q; },
    frame(t) {
      ctx.drawImage(base, 0, 0, w, h);
      const cyc = t % 16, go = key === 'advance' || key === 'split' ? ease(clamp((t % 7) / 5, 0, 1)) : ease(clamp((cyc - 3) / 8, 0, 1)), sm = narrow ? 12 : 14;
      if (key === 'ridge') { ctx.strokeStyle = YELLOW; ctx.lineWidth = 12; ctx.globalAlpha = .75; ctx.lineCap = 'round'; line(ctx, Array.from({length: 40}, (_, i) => -1500 + i * 80).map(x => at(x, ridge(x)))); ctx.stroke(); ctx.globalAlpha = 1; }
      const bw = Math.max(15, 190 * k), bh = Math.max(7, 74 * k);
      const unit = (x, y, a, col, hot) => { const p = at(x, y); ctx.save(); ctx.translate(...p); ctx.rotate(-a); ctx.fillStyle = 'rgba(30,20,8,.45)'; ctx.fillRect(-bw / 2 + 3, -bh / 2 + 4, bw, bh); ctx.fillStyle = col; ctx.fillRect(-bw / 2, -bh / 2, bw, bh); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(-bw / 2, -bh / 2, bw, bh * .3); ctx.strokeStyle = hot ? YELLOW : 'rgba(20,10,4,.7)'; ctx.lineWidth = hot ? 3.5 : 1.2; ctx.strokeRect(-bw / 2, -bh / 2, bw, bh); ctx.restore(); };
      const red = '#b3202c', blue = '#23459b', orange = '#d9731a';
      for (let i = 0; i < 9; i++) { const x = -820 + i * 215; unit(x, ridge(x) + 190, .25, red, key === 'infantry'); }
      for (let i = 0; i < 3; i++) unit(-1200 + (i - 1) * 215, -470 + i * 45, .2, red, key === 'right');
      for (let i = 0; i < 3; i++) unit(1130 + i * 215, 680 + i * 62, .27, orange, key === 'left');
      for (let i = 0; i < 6; i++) unit(-1500 + i * 230, -1330 + i * 26, .1, blue);
      for (let i = 0; i < 4; i++) unit(-120 + i * 210, -1680, .05, blue);
      // D'Erlon's four divisions, east of the Brussels road.
      const starts = [[330, -830], [610, -790], [890, -750], [1170, -700]], ends = [[190, 205], [430, 270], [690, 340], [960, 330]], hot = key === 'advance' || key === 'split';
      starts.forEach((s, i) => {
        const e = ends[i], a = at(...s), b = at(...e); ctx.setLineDash([9, 7]); ctx.strokeStyle = hot ? YELLOW : 'rgba(35,69,155,.85)'; ctx.lineWidth = hot ? 4 : 2.6; line(ctx, [a, b]); ctx.stroke(); ctx.setLineDash([]);
        const an = Math.atan2(b[1] - a[1], b[0] - a[0]); ctx.fillStyle = hot ? YELLOW : blue; ctx.beginPath(); for (const [r, q] of [[13, 0], [9, 2.4], [9, -2.4]]) ctx.lineTo(b[0] + Math.cos(an + q) * r, b[1] + Math.sin(an + q) * r); ctx.fill();
        for (let n = 0; n < 3; n++) unit(lerp(s[0], e[0], go * .84), lerp(s[1], e[1], go * .84) - n * 85, 0, blue, hot);
      });
      // Smoke from the guns on both ridges.
      for (let i = 0; i < 22; i++) { const q = (t * .22 + i * .37) % 1, fr = i % 2, x = fr ? 150 + i * 52 : -700 + i * 80, y = fr ? -640 : ridge(x) + 40, p = at(x + q * 130, y + q * 60); ctx.fillStyle = `rgba(250,244,230,${.5 * (1 - q)})`; disc(ctx, ...p, 6 + q * 26); ctx.fill(); }
      for (const n in place) { const p = at(...place[n]); tag(ctx, n, Math.max(p[0], 52), p[1] + (n === 'Papelotte' ? 26 : 25), {size: sm, on: (key === 'right' && n === 'Hougoumont') || (key === 'left' && n === 'Papelotte')}); }
      tag(ctx, narrow ? 'Wellington' : 'Wellington’s infantry', ...at(-60, narrow ? 830 : 660), {size: sm + 1, on: key === 'infantry'}); tag(ctx, 'D’Erlon’s corps', ...at(narrow ? 1000 : 900, narrow ? -1400 : -1190), {size: sm + 1, on: hot});
      if (key === 'ridge') tag(ctx, 'The ridge at Mont-Saint-Jean', ...at(-60, 830 + (narrow ? 260 : 60)), {on: true, size: sm + 1});
      label(ctx, 'N', w - 30, 26, {size: 17, weight: 700, align: 'center', color: '#2b1c08'}); ctx.fillStyle = '#2b1c08'; ctx.beginPath(); ctx.moveTo(w - 30, 38); ctx.lineTo(w - 37, 62); ctx.lineTo(w - 30, 57); ctx.lineTo(w - 23, 62); ctx.fill();
      const km = 1000 * k; ctx.fillRect(18, h - 22, km, 4); label(ctx, '1 km', 18, h - 35, {size: 13, color: '#2b1c08', weight: 700});
    }
  };
}

/* 6. The Pequod's passage on a turning globe. */
export function voyage(ctx) {
  const wp = [[-70, 41], [-45, 30], [-28, 0], [-26, -25], [-5, -36], [18.5, -36.5], [45, -37], [80, -30], [102, -9], [105.6, -6], [107.6, -3.6], [107.6, 1], [112, 10], [121, 21], [135, 25], [150, 31]];
  const stops = {nantucket: 0, cape: 5, indian: 7, sunda: 9, pacific: 14, japan: 15}, names = {nantucket: 'Nantucket', cape: 'Cape of Good Hope', indian: 'Indian Ocean', sunda: 'Straits of Sunda', pacific: 'Pacific', japan: 'Japan Ground'};
  const D = Math.PI / 180, vec = ([lo, la]) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)];
  const track = [], mark = [];
  for (let i = 0; i < wp.length - 1; i++) {
    mark.push(track.length); const a = vec(wp[i]), b = vec(wp[i + 1]), om = Math.acos(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]), n = Math.max(2, Math.round(om / D / 1.2));
    for (let k = 0; k < n; k++) { const f = k / n; track.push(a.map((v, j) => (Math.sin((1 - f) * om) * v + Math.sin(f * om) * b[j]) / Math.sin(om))); }
  }
  mark.push(track.length); track.push(vec(wp[wp.length - 1]));
  // Round off the corners, except at the named places and through the narrow strait.
  const fixed = i => mark.includes(i) && Object.values(stops).includes(mark.indexOf(i)) || (i > mark[8] && i < mark[12]);
  for (let n = 0; n < 40; n++) for (let i = 1; i < track.length - 1; i++) if (!fixed(i)) { const v = track[i].map((q, j) => (track[i - 1][j] + 2 * q + track[i + 1][j]) / 4), l = Math.hypot(...v); track[i] = v.map(q => q / l); }
  const land = world.map(r => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(vec([r[i], r[i + 1]])); return o; });
  let w, h, key = null, pos = 0, target = null, hold = null, eye = [-60, 25], spin = [0, 0], R;
  return {
    size(W, H) { w = W; h = H; R = Math.min(w * .46, h * .455); },
    focus(k) { key = k; target = k ? mark[stops[k]] : null; hold = null; spin = [0, 0]; },
    settle() { if (target !== null) { pos = target; const s = track[pos]; eye = [Math.atan2(s[1], s[0]) / D, Math.asin(s[2]) / D * .7]; } },
    control: {label: 'Voyage', min: 0, max: 1000, get: () => pos / (track.length - 1) * 1000, set: v => { hold = v / 1000 * (track.length - 1); key = null; }},
    drag(x, y, dx, dy) { spin[0] -= dx * .3; spin[1] = clamp(spin[1] + dy * .3, -70, 70); },
    nudge(dx, dy) { spin[0] += dx * 6; spin[1] = clamp(spin[1] - dy * 6, -70, 70); },
    frame(t, moving) {
      const end = track.length - 1;
      if (hold !== null) pos = hold; else if (moving) pos = target !== null ? pos + clamp(target - pos, -2.4, 2.4) * (Math.abs(target - pos) < 6 ? .12 : 1) : pos >= end ? 0 : pos + .34;
      const ship = track[Math.round(clamp(pos, 0, end))], lo = Math.atan2(ship[1], ship[0]) / D, la = Math.asin(ship[2]) / D;
      const f = hold !== null ? .3 : .05; eye[0] += ((lo - eye[0] + 540) % 360 - 180) * f; eye[1] += (la * .7 - eye[1]) * f;
      const L = (eye[0] + spin[0]) * D, B = clamp(eye[1] + spin[1], -80, 80) * D, cl = Math.cos(L), sl = Math.sin(L), cb = Math.cos(B), sb = Math.sin(B), cx = w / 2, cy = h / 2;
      const see = v => { const x = -v[0] * sl + v[1] * cl, q = v[0] * cl + v[1] * sl; return [x, v[2] * cb - q * sb, q * cb + v[2] * sb]; };
      ctx.fillStyle = '#f6c667'; ctx.fillRect(0, 0, w, h);
      const halo = ctx.createRadialGradient(cx, cy, R * .9, cx, cy, R * 1.9); halo.addColorStop(0, '#ffe3a1'); halo.addColorStop(1, 'rgba(246,198,103,0)'); ctx.fillStyle = halo; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(122,62,14,.22)'; ctx.beginPath(); ctx.ellipse(cx, cy + R * 1.04, R * .62, R * .05, 0, 0, TAU); ctx.fill();
      const sea = ctx.createRadialGradient(cx - R * .4, cy - R * .45, R * .1, cx, cy, R); sea.addColorStop(0, '#2f8fa6'); sea.addColorStop(.7, '#12566f'); sea.addColorStop(1, '#093a50'); ctx.fillStyle = sea; disc(ctx, cx, cy, R); ctx.fill();
      ctx.save(); disc(ctx, cx, cy, R); ctx.clip();
      ctx.strokeStyle = 'rgba(255,255,255,.13)'; ctx.lineWidth = 1;
      const arc = (fn, n) => { let pen = false; ctx.beginPath(); for (let i = 0; i <= n; i++) { const p = see(vec(fn(i / n))); if (p[2] > 0) { pen ? ctx.lineTo(cx + p[0] * R, cy - p[1] * R) : ctx.moveTo(cx + p[0] * R, cy - p[1] * R); pen = true; } else pen = false; } ctx.stroke(); };
      for (let i = -180; i < 180; i += 20) arc(k => [i, -80 + k * 160], 32); for (let i = -60; i <= 60; i += 20) arc(k => [-180 + k * 360, i], 72);
      ctx.fillStyle = '#e9c987'; ctx.strokeStyle = '#8a5a22'; ctx.lineWidth = 1;
      for (const r of land) {
        let any = false; ctx.beginPath();
        for (const v of r) { const p = see(v); if (p[2] > 0) { any = true; ctx.lineTo(cx + p[0] * R, cy - p[1] * R); } else { const q = Math.hypot(p[0], p[1]) || 1; ctx.lineTo(cx + p[0] / q * R * 1.01, cy - p[1] / q * R * 1.01); } }
        if (any) { ctx.closePath(); ctx.fill(); ctx.stroke(); }
      }
      const shade = ctx.createRadialGradient(cx - R * .35, cy - R * .4, R * .3, cx, cy, R); shade.addColorStop(0, 'rgba(3,22,34,0)'); shade.addColorStop(1, 'rgba(3,22,34,.5)'); ctx.fillStyle = shade; ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      const trace = (to, style, width, dash) => { ctx.setLineDash(dash); ctx.strokeStyle = style; ctx.lineWidth = width; let pen = false; ctx.beginPath(); for (let i = 0; i <= to; i++) { const p = see(track[i]); if (p[2] > 0) { pen ? ctx.lineTo(cx + p[0] * R, cy - p[1] * R) : ctx.moveTo(cx + p[0] * R, cy - p[1] * R); pen = true; } else pen = false; } ctx.stroke(); ctx.setLineDash([]); };
      trace(end, 'rgba(255,255,255,.55)', 1.6, [3, 6]); trace(Math.round(pos), YELLOW, 4, []);
      ctx.restore();
      for (const s in stops) { const p = see(track[mark[stops[s]]]); if (p[2] < .12) continue; const x = cx + p[0] * R, y = cy - p[1] * R; ctx.fillStyle = key === s ? YELLOW : '#fff'; disc(ctx, x, y, 5); ctx.fill(); ctx.strokeStyle = '#093a50'; ctx.lineWidth = 2; ctx.stroke(); tag(ctx, names[s], x, y + (key === s ? 34 : s === 'sunda' || s === 'pacific' ? 24 : -22), {on: key === s, size: w < 560 ? 12 : 14}); }
      const p = see(ship);
      if (p[2] > 0) {
        // A small three-master.
        ctx.save(); ctx.translate(cx + p[0] * R, cy - p[1] * R); const z = clamp(R / 250, .7, 1.3); ctx.scale(z, z); ctx.rotate(Math.sin(t * 2) * .06);
        ctx.fillStyle = '#2a1408'; ctx.beginPath(); ctx.moveTo(-19, -3); ctx.lineTo(23, -5); ctx.quadraticCurveTo(15, 7, 9, 7); ctx.lineTo(-14, 7); ctx.fill();
        ctx.strokeStyle = '#2a1408'; ctx.lineWidth = 1.6; for (const m of [-11, 1, 12]) { line(ctx, [[m, -3], [m, -31]]); ctx.stroke(); ctx.fillStyle = '#fff8e6'; for (const [a, b, c] of [[-29, -21, 5], [-19, -8, 7]]) { ctx.beginPath(); ctx.moveTo(m - c + 1, a); ctx.lineTo(m + c, a); ctx.quadraticCurveTo(m + c + 4, (a + b) / 2, m + c, b); ctx.lineTo(m - c, b); ctx.quadraticCurveTo(m - c + 4, (a + b) / 2, m - c + 1, a); ctx.fill(); } }
        ctx.restore();
      }
    }
  };
}

/* 7. A low born between Iceland and the Azores, deepening towards Scotland. */
export function weather(ctx) {
  const track = {pressure: 988, size: .5}, m = map(ctx, {track}), path = [[-214, 55], [-100, -38], [0, -122], [98, -189]];
  let w, h, k = 0, hold = null, key = null, want = null, last = 0;
  const set = () => { track.pressure = lerp(992, 956, k); track.size = lerp(.36, .82, k); const p = along(path, k); m.place(...m.map(p[0], p[1])); };
  return {
    size(W, H, dpr) { w = W; h = H; m.size(W, H, dpr); set(); },
    focus(q) { key = q; want = {birth: 0, cold: .3, deepen: .6, scotland: 1}[q] ?? null; hold = null; },
    settle() { if (want !== null) k = want; },
    control: {label: 'Hours since it formed', min: 0, max: 48, get: () => k * 48, set: v => { hold = v / 48; key = null; }},
    frame(t, moving) {
      const dt = clamp(t - last, 0, .1); last = t;
      if (hold !== null) k = hold; else if (moving) k = want !== null ? k + (want - k) * .04 : k >= 1.12 ? 0 : k + dt / 17;
      const q = k; k = clamp(k, 0, 1); set(); m.frame(t, moving); k = q;
      const pts = path.map(p => m.map(...p)), c = clamp(k, 0, 1);
      ctx.setLineDash([4, 8]); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; line(ctx, pts); ctx.stroke(); ctx.setLineDash([]);
      const now = along(pts, c); ctx.strokeStyle = YELLOW; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const p = along(pts, c * i / 40); ctx.lineTo(p[0], p[1]); } ctx.stroke();
      // Fronts swing round the centre: warm ahead, cold sweeping in behind.
      const r = Math.min(w, h) * lerp(.2, .42, c), front = (a0, bend, col, warm) => {
        const at = i => { const f = i / 30, a = a0 + bend * f; return [now[0] + Math.cos(a) * r * f, now[1] + Math.sin(a) * r * f, a]; };
        ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); for (let i = 3; i <= 30; i++) { const p = at(i); ctx.lineTo(p[0], p[1]); } ctx.stroke(); ctx.fillStyle = col;
        for (let i = 7; i <= 28; i += 6) { const p = at(i), n = at(i + 1), a = Math.atan2(n[1] - p[1], n[0] - p[0]); ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(a); ctx.beginPath(); if (warm) ctx.arc(0, 0, 8, Math.PI, 0); else { ctx.moveTo(-9, 0); ctx.lineTo(0, -14); ctx.lineTo(9, 0); } ctx.fill(); ctx.restore(); }
      };
      front(.35, .35, '#ff6b5e', true); front(1.95, .75, key === 'cold' ? YELLOW : '#6fb7ff', false);
      if (key === 'cold') tag(ctx, 'Cold air cutting in behind', now[0], now[1] + r + 22, {on: true});
      if (key === 'birth' || w > 560) tag(ctx, 'Tuesday evening', pts[0][0] - 26, pts[0][1], {on: key === 'birth', align: 'right'});
      if (key === 'scotland') tag(ctx, 'North-west of Scotland', pts[3][0], pts[3][1] - 34, {on: true});
      label(ctx, `${Math.round(clamp(track.pressure, 956, 992))} hPa`, w < 560 ? 16 : 28, 34, {size: w < 560 ? 22 : 30, font: SERIF, color: key === 'deepen' ? YELLOW : '#fff'});
      label(ctx, `${Math.round(c * 48)} hours after it formed`, w < 560 ? 16 : 28, 64, {size: w < 560 ? 13 : 16});
    }
  };
}

/* 8. A working locomotive in section. The piston and the wheels share one crank angle. */
export function locomotive(ctx) {
  let w, h, s, key = null, speed = .55, th = 0, ground = 0, puffs = [], lastBeat = 0, ox, oy, cam = null;
  // On a phone the view moves in to the part being read about.
  const parts = {firebox: [340, 270], boiler: [540, 240], dome: [540, 200], piston: [740, 360], rod: [600, 360], wheels: [430, 370], chimney: [780, 140]};
  const smoke = sheet(64, 64), sc = smoke.getContext('2d'), sg = sc.createRadialGradient(32, 32, 0, 32, 32, 32); sg.addColorStop(0, 'rgba(255,250,243,.95)'); sg.addColorStop(.55, 'rgba(255,250,243,.6)'); sg.addColorStop(1, 'rgba(255,250,243,0)'); sc.fillStyle = sg; sc.fillRect(0, 0, 64, 64);
  const view = k => {
    const p = w < 560 && parts[key], z = p ? w / 430 : w < 560 ? w / 860 : Math.min(w / 1000, h / 560), aim = p ? [...p, z] : [500, w < 560 ? 270 : 262, z];
    cam = cam ? cam.map((v, i) => v + (aim[i] - v) * k) : aim; s = cam[2]; ox = w / 2 - cam[0] * s; oy = h / 2 - cam[1] * s;
  };
  const hot = k => key === k;
  return {
    size(W, H) { w = W; h = H; cam = null; view(1); },
    focus(k) { key = k; },
    settle() { view(1); },
    control: {label: 'Regulator', min: 5, max: 100, get: () => speed * 100, set: v => { speed = v / 100; }},
    frame(t, moving) {
      if (moving) view(.06);
      if (moving) { th += speed * .085; ground += speed * .085 * 72; }
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f28c4b'); g.addColorStop(.7, '#ffd9a0'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const rail = oy + 448 * s;
      for (const [c, y, a, v] of [['#d9785a', 150, 42, .05], ['#a2504f', 95, 34, .13], ['#6c3440', 40, 24, .3]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w + 20; x += 20) { const q = (x / s + ground * v) / 100; ctx.lineTo(x, rail - (y + Math.sin(q * .9) * a + Math.sin(q * 2.3) * a * .3) * s); } ctx.lineTo(w, h); ctx.fill(); }
      ctx.fillStyle = '#43222d'; ctx.fillRect(0, rail, w, h); ctx.fillStyle = '#7b4a3c'; for (let x = -(ground % 44) * s; x < w; x += 44 * s) ctx.fillRect(x, rail + 7 * s, 26 * s, 9 * s); ctx.fillStyle = '#e8c9a6'; ctx.fillRect(0, rail, w, 5 * s);
      // Exhaust: four beats to each turn of the wheels.
      const beat = Math.floor(th / (Math.PI / 2)); if (beat !== lastBeat && moving) { lastBeat = beat; puffs.push({x: 792, y: 66, a: 0, r: 16}); if (puffs.length > 34) puffs.shift(); }
      for (const p of puffs) { if (moving) { p.a += .011; p.x -= 1.2 + speed * 3.6; p.y -= 1.7 * (1 - p.a * .6); p.r += .75; } if (p.a < 1) { ctx.globalAlpha = 1 - p.a; const r = p.r * s * 1.5; ctx.drawImage(smoke, ox + p.x * s - r, oy + p.y * s - r, r * 2, r * 2); ctx.globalAlpha = 1; } }
      ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      const box = (x, y, bw, bh, fill, r = 0) => { ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, r); ctx.fill(); };
      const ring = (k, x, y, bw, bh, r = 8) => { if (hot(k)) { ctx.strokeStyle = YELLOW; ctx.lineWidth = 6; ctx.beginPath(); ctx.roundRect(x, y, bw, bh, r); ctx.stroke(); } };
      const green = '#17594b', dark = '#12201f', brass = '#e2b24a';
      // Cab, footplate and frames.
      box(120, 92, 150, 16, '#7d1f26', 5); box(132, 108, 14, 210, green); box(132, 214, 120, 104, green); box(236, 108, 12, 110, green); box(158, 124, 70, 76, '#ffe7bd'); box(110, 318, 760, 13, '#8e2a2c'); box(250, 331, 560, 26, dark);
      // Boiler barrel, cut away: water below, steam above, fire tubes through the water.
      box(268, 150, 520, 150, green, 12); box(268, 150, 520, 18, '#2b7b68', 9); box(392, 172, 300, 108, '#f8ead0', 6);
      ctx.fillStyle = '#4aa8c9'; ctx.beginPath(); ctx.moveTo(392, 280); for (let x = 392; x <= 692; x += 10) ctx.lineTo(x, 207 + Math.sin(x * .07 + t * 4) * 2.4); ctx.lineTo(692, 280); ctx.fill();
      for (let i = 0; i < 4; i++) { const y = 224 + i * 14; ctx.strokeStyle = '#8a4b2c'; ctx.lineWidth = 7; line(ctx, [[392, y], [692, y]]); ctx.stroke(); ctx.strokeStyle = '#ffb35a'; ctx.lineWidth = 3; ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 90; ctx.stroke(); ctx.setLineDash([]); }
      ctx.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 26; i++) { const q = (t * .6 + i * .137) % 1; disc(ctx, 402 + (i * 53) % 282, 276 - q * 66, 1.6 + q * 2.4); ctx.fill(); }
      ring('boiler', 386, 166, 312, 120);
      // Firebox.
      box(272, 178, 112, 146, '#3a1712', 6); for (let i = 0; i < 9; i++) { const x = 284 + i * 11, fh = 44 + 26 * Math.sin(t * 7 + i * 1.9) + 16 * Math.sin(t * 13 + i); for (const [c, q] of [['#e2461b', 1], ['#ff9b2f', .68], ['#ffe07a', .36]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x - 9 * q, 308); ctx.quadraticCurveTo(x - 7 * q, 308 - fh * q * .6, x, 308 - fh * q - 8); ctx.quadraticCurveTo(x + 7 * q, 308 - fh * q * .6, x + 9 * q, 308); ctx.fill(); } } ctx.fillStyle = '#1b1110'; for (let i = 0; i < 9; i++) { disc(ctx, 284 + i * 11, 311, 7); ctx.fill(); }
      ring('firebox', 268, 174, 120, 154);
      // Dome, pipe, smokebox, chimney.
      const steam = hot('dome') || hot('steam') ? YELLOW : '#fff3c4';
      ctx.fillStyle = brass; ctx.beginPath(); ctx.moveTo(506, 152); ctx.lineTo(506, 122); ctx.quadraticCurveTo(540, 82, 574, 122); ctx.lineTo(574, 152); ctx.fill(); ring('dome', 498, 92, 84, 64);
      ctx.strokeStyle = '#7a4d18'; ctx.lineWidth = 15; line(ctx, [[540, 126], [540, 190], [728, 190], [728, 340]]); ctx.stroke(); ctx.strokeStyle = steam; ctx.lineWidth = 9; ctx.setLineDash([12, 9]); ctx.lineDashOffset = -t * 130 * (speed + .15); ctx.stroke(); ctx.setLineDash([]);
      box(700, 146, 128, 160, dark, 8); box(822, 160, 14, 132, '#2c3f3d', 6); ctx.strokeStyle = steam; ctx.lineWidth = 9; line(ctx, [[728, 306], [728, 340]]); ctx.stroke();
      ctx.fillStyle = dark; ctx.beginPath(); ctx.moveTo(772, 148); ctx.lineTo(776, 82); ctx.lineTo(764, 64); ctx.lineTo(820, 64); ctx.lineTo(808, 82); ctx.lineTo(812, 148); ctx.fill(); box(762, 60, 60, 9, brass, 3); ring('chimney', 756, 54, 72, 96);
      ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 8; ctx.setLineDash([9, 12]); ctx.lineDashOffset = -t * 120 * (speed + .15); line(ctx, [[790, 340], [790, 160]]); ctx.stroke(); ctx.setLineDash([]);
      // Bogie, then the drivers. The crank radius sets the piston's stroke.
      const wheel = (x, y, r, a, n, col) => { ctx.strokeStyle = '#cfd6d4'; ctx.lineWidth = 6; disc(ctx, x, y, r - 3); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 9; disc(ctx, x, y, r - 11); ctx.stroke(); ctx.lineWidth = 4.5; for (let i = 0; i < n; i++) { const q = a + i / n * TAU; line(ctx, [[x, y], [x + Math.cos(q) * (r - 12), y + Math.sin(q) * (r - 12)]]); ctx.stroke(); } ctx.fillStyle = col; disc(ctx, x, y, r * .2); ctx.fill(); };
      for (const x of [716, 806]) wheel(x, 416, 32, th * 72 / 32, 9, '#8e2a2c');
      const D = [[342, 376], [506, 376]], r = 34, L = 172, pin = c => [c[0] + Math.cos(th) * r, c[1] + Math.sin(th) * r], P = pin(D[1]), cross = P[0] + Math.sqrt(L * L - (P[1] - 376) ** 2), rod = 72;
      for (const c of D) { wheel(...c, 72, th, 15, '#a3282d'); ctx.fillStyle = '#7d1f26'; ctx.beginPath(); ctx.arc(...c, 58, th + Math.PI - .55, th + Math.PI + .55); ctx.fill(); if (hot('wheels')) { ctx.strokeStyle = YELLOW; ctx.lineWidth = 6; disc(ctx, ...c, 76); ctx.stroke(); } }
      // Cylinder in section, valve chest above. The live side is yellow.
      const cx0 = 716, cx1 = 836, face = cross + rod, back = Math.sin(th) < 0, live = '#ffe36b', spent = '#d9e3e4';
      box(706, 334, 140, 20, '#7a4d18', 4); box(712, 338, 128, 12, '#fff3c4', 3); box(738 + Math.cos(th + Math.PI / 2) * 11, 337, 44, 14, '#4a5a59', 3); box(706, 352, 140, 50, '#7a4d18', 5); box(cx0, 357, face - cx0, 40, back ? live : spent); box(face, 357, cx1 - face, 40, back ? spent : live); box(face - 6, 357, 12, 40, '#2c3f3d', 2); ring('piston', 700, 330, 152, 78);
      const steel = (pts, wd, k) => { ctx.strokeStyle = hot(k) ? YELLOW : '#38484a'; ctx.lineWidth = wd + (hot(k) ? 7 : 3); line(ctx, pts); ctx.stroke(); ctx.strokeStyle = '#dfe7e6'; ctx.lineWidth = wd; ctx.stroke(); };
      steel([[cross, 377], [face, 377]], 5, 'piston'); steel([pin(D[0]), P], 8, 'wheels'); steel([P, [cross, 377]], 9, 'rod'); box(cross - 9, 367, 18, 20, '#2c3f3d', 3); ctx.fillStyle = brass; for (const p of [pin(D[0]), P, [cross, 377]]) { disc(ctx, ...p, 5.5); ctx.fill(); }
      box(870, 316, 12, 60, '#8e2a2c', 2); ctx.fillStyle = dark; disc(ctx, 893, 346, 15); ctx.fill(); ctx.fillRect(880, 341, 10, 10);
      ctx.restore();
      const at = (x, y) => [ox + x * s, oy + y * s], sm = w < 560 ? 12 : 14;
      for (const [k, n, x, y] of [['firebox', 'Firebox', 326, 158], ['boiler', 'Boiler', 640, 186], ['dome', 'Steam dome', 540, 76], ['piston', 'Piston', 776, 424], ['rod', 'Connecting rod', 618, 424], ['wheels', 'Driving wheels', 424, 466], ['chimney', 'Smokestack', 872, 92]]) if (hot(k) || w > 700) tag(ctx, n, ...at(x, y), {on: hot(k), size: sm});
    }
  };
}

/* 9. One molar acid run into 25 ml of one molar base. Every ion is counted. */
export function neutral(ctx) {
  const rnd = seeded(21), BASE = 24, body = (type, i) => ({type, i, x: rnd(), y: rnd(), vx: rnd() - .5, vy: rnd() - .5, on: 0});
  const oh = Array.from({length: BASE}, (_, i) => body('OH', i)), na = Array.from({length: BASE}, (_, i) => body('Na', i)), hp = Array.from({length: 34}, (_, i) => body('H', i)), cl = Array.from({length: 34}, (_, i) => body('Cl', i));
  let w, h, key = null, n = 0, hold = null, dir = 1, narrow;
  const pH = a => { const vb = 25, va = a / BASE * 25, x = (vb - va) / (vb + va), hx = Math.sqrt(x * x / 4 + 1e-14); return 14 + Math.log10(x > 0 ? x / 2 + hx : 1e-14 / (-x / 2 + hx)); };
  // 57.1 kJ per mole of water formed, shared through all the solution.
  const heat = a => 57100 * Math.min(a, BASE) / BASE * .025 / ((25 + a / BASE * 25) * 4.18);
  const ion = (x, y, type, u, hot) => {
    const glow = r => { if (hot) { ctx.strokeStyle = YELLOW; ctx.lineWidth = 4; disc(ctx, x, y, r + 3); ctx.stroke(); } };
    const ball = (dx, dy, r, a, b) => { const g = ctx.createRadialGradient(x + dx - r * .3, y + dy - r * .4, r * .1, x + dx, y + dy, r); g.addColorStop(0, a); g.addColorStop(1, b); ctx.fillStyle = g; disc(ctx, x + dx, y + dy, r); ctx.fill(); };
    if (type === 'Na') { glow(12 * u); ball(0, 0, 11 * u, '#c9a8ff', '#6a3fc0'); label(ctx, 'Na⁺', x, y + 1, {size: 10.5 * u, align: 'center', weight: 700}); }
    if (type === 'Cl') { glow(16 * u); ball(0, 0, 15 * u, '#8fe08a', '#1f8a43'); label(ctx, 'Cl⁻', x, y + 1, {size: 12 * u, align: 'center', weight: 700}); }
    if (type === 'H') { glow(8 * u); ball(0, 0, 7.5 * u, '#fff', '#b8c4d4'); label(ctx, 'H⁺', x, y + 1, {size: 8.5 * u, align: 'center', color: '#10243b', weight: 700}); }
    if (type === 'OH' || type === 'W') { glow(14 * u); ball(0, 0, 12 * u, '#ff9a86', '#c42a2a'); ball(9 * u, -7 * u, 6.5 * u, '#fff', '#b8c4d4'); if (type === 'W') ball(-9 * u, -7 * u, 6.5 * u, '#fff', '#b8c4d4'); label(ctx, type === 'W' ? 'H₂O' : 'OH⁻', x, y + 3 * u, {size: 9 * u, align: 'center', weight: 700}); }
  };
  return {
    size(W, H) { w = W; h = H; narrow = w < 640; },
    focus(k) { key = k; hold = k === 'water' || k === 'heat' ? BASE : null; },
    settle() { if (hold !== null) n = hold; for (const b of [...hp, ...cl]) b.on = b.i < Math.floor(n) ? 1 : 0; },
    control: {label: 'Acid added', min: 0, max: 34, get: () => n, set: v => { hold = v; key = null; }},
    frame(t, moving) {
      if (hold !== null) n += clamp(hold - n, -.3, .3); else if (moving) { n += dir * .045; if (n > 33.5) dir = -4; if (n < 0) { n = 0; dir = 1; } }
      const a = Math.floor(n), p = pH(n), pink = clamp((p - 8.2) / 1.8, 0, 1);
      const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0e5a57'); g.addColorStop(1, '#0a3f45'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const bw = narrow ? w * .8 : Math.min(w * .5, h * .86), bh = narrow ? h * .5 : h * .66, bx = narrow ? w * .1 : w * .27 - bw / 2 + 20, by = narrow ? h * .14 : h * .24, u = clamp(bw / 430, .62, 1.3), top = by + bh * .12;
      // Beaker and solution; phenolphthalein is pink while the mixture is basic.
      ctx.fillStyle = `rgb(${lerp(214, 246, pink)},${lerp(236, 128, pink)},${lerp(238, 178, pink)})`; ctx.beginPath(); ctx.roundRect(bx, top, bw, by + bh - top, [0, 0, 24, 24]); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx, top, bw, 5);
      const add = (list, q, c) => list.map((b, i) => { b.on += ((i < q ? 1 : 0) - b.on) * .12; return b; }).filter(b => b.on > .03);
      const all = [...na, ...oh, ...add(cl, a), ...add(hp, a)], box = [bx + 18, top + 22, bw - 36, by + bh - top - 42];
      for (const b of all) if (moving) { b.x += b.vx * .0034; b.y += b.vy * .0034; if (b.x < 0 || b.x > 1) { b.vx *= -1; b.x = clamp(b.x, 0, 1); } if (b.y < 0 || b.y > 1) { b.vy *= -1; b.y = clamp(b.y, 0, 1); } }
      const at = b => [box[0] + b.x * box[2], box[1] + b.y * box[3]], tip = [bx + bw / 2, top + 8];
      const spect = key === 'salt';
      for (const b of na) ion(...at(b), 'Na', u, spect); for (const b of cl) if (b.on > .03) { const q = at(b); ion(lerp(tip[0], q[0], b.on), lerp(tip[1], q[1], b.on), 'Cl', u, spect); }
      // The first H+ goes to the first OH-, and so on, until the base runs out.
      hp.forEach((b, i) => { if (b.on < .03) return; const o = oh[i], q = o ? at(o) : at(b); if (o && b.on > .93) return; ion(lerp(tip[0], q[0], b.on), lerp(tip[1], q[1], b.on), 'H', u, key === 'hydrogen'); });
      oh.forEach((b, i) => { const done = hp[i].on > .93; ion(...at(b), done ? 'W' : 'OH', u, done ? key === 'water' : key === 'hydroxide'); });
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(bx - 12, by - 2); ctx.lineTo(bx, by + 8); ctx.lineTo(bx, by + bh - 24); ctx.quadraticCurveTo(bx, by + bh, bx + 24, by + bh); ctx.lineTo(bx + bw - 24, by + bh); ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw, by + bh - 24); ctx.lineTo(bx + bw, by - 4); ctx.stroke();
      // Burette.
      ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(tip[0] - 11, 0, 22, by - 24); ctx.fillStyle = '#cfeaf0'; ctx.fillRect(tip[0] - 8, clamp(n / 34, 0, 1) * (by - 40), 16, by - 24 - clamp(n / 34, 0, 1) * (by - 40)); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(tip[0] - 11, by - 24); ctx.lineTo(tip[0] + 11, by - 24); ctx.lineTo(tip[0] + 2, by - 4); ctx.lineTo(tip[0] - 2, by - 4); ctx.fill();
      if (n > 0 && n < 34 && dir === 1) { ctx.fillStyle = '#eaf8fb'; disc(ctx, tip[0], by + (t * 2 % 1) * (top - by), 4); ctx.fill(); }
      // Titration curve, computed from the same count.
      const x0 = narrow ? w * .12 : w * .62, x1 = narrow ? w * .92 : w * .94, y0 = narrow ? h * .93 : h * .7, y1 = narrow ? h * .72 : h * .2, X = v => lerp(x0, x1, v / 34), Y = v => lerp(y0, y1, v / 14);
      ctx.strokeStyle = 'rgba(255,255,255,.3)'; ctx.lineWidth = 1; for (const v of [0, 7, 14]) { line(ctx, [[x0, Y(v)], [x1, Y(v)]]); ctx.stroke(); label(ctx, String(v), x0 - 8, Y(v), {size: 13, align: 'right'}); }
      const curve = (to, c, wd) => { ctx.strokeStyle = c; ctx.lineWidth = wd; ctx.beginPath(); for (let i = 0; i <= to * 8; i++) ctx.lineTo(X(i / 8), Y(pH(i / 8))); ctx.stroke(); }; curve(34, 'rgba(255,255,255,.35)', 2); curve(n, YELLOW, 4); ctx.fillStyle = YELLOW; disc(ctx, X(n), Y(p), 7); ctx.fill();
      label(ctx, `pH ${p.toFixed(1)}`, x0, y1 - (narrow ? 16 : 34), {size: narrow ? 19 : 34, font: SERIF}); const rise = `+${heat(n).toFixed(1)} °C`; label(ctx, rise, x1, y1 - (narrow ? 16 : 34), {size: narrow ? 19 : 34, font: SERIF, align: 'right', color: key === 'heat' ? YELLOW : '#fff'});
      if (!narrow) { label(ctx, 'Acid added', (x0 + x1) / 2, y0 + 22, {size: 15, align: 'center'}); label(ctx, `${Math.min(a, BASE)} water molecules formed from ${BASE} hydroxide ions`, x0, y0 + 52, {size: 15, color: 'rgba(255,255,255,.85)'}); }
    }
  };
}

/* 10. The mole: ingredients as ribbons, joining in the order the passage gives. */
export function mole(ctx) {
  // [name, lane, colour, where it joins, key]
  const items = [['Dried chillies', 0, '#c0281c', .42, 'chillies'], ['Chocolate and lard', 1, '#5a2a18', .42, 'chocolate'], ['Ground almonds', 2, '#e8c38c', .42, 'almonds'], ['Raisins', 3, '#5b2a56', .42, 'almonds'], ['Charred tortilla', 4, '#c98a3a', .42, 'tortilla'], ['Turkey stock', 5, '#fff0b8', .74, 'stock']];
  let w, h, key = null, tall;
  const P = (u, v) => tall ? [v * w, u * h] : [u * w, v * h];
  return {
    size(W, H) { w = W; h = H; tall = w < 640; },
    focus(k) { key = k; },
    frame(t) {
      ctx.fillStyle = '#f7b733'; ctx.fillRect(0, 0, w, h); const S = tall ? Math.min(w / 487, h / 550) : Math.min(w, h) / 560, wide = tall ? w / 7.4 : h / 8.2;
      const lane = i => tall ? .1 + i * .16 : .13 + i * .148, mill = tall ? .43 : .5, pot = tall ? .71 : .8, mid = .46;
      const ribbon = (u0, v0, u1, v1, a, b, c, hot) => { const q = 34, L = [], R = []; for (let i = 0; i <= q; i++) { const k = i / q, u = lerp(u0, u1, k), v = lerp(v0, v1, ease(k)), wd = lerp(a, b, k) / (tall ? w : h) / 2; L.push(P(u, v - wd)); R.unshift(P(u, v + wd)); } line(ctx, [...L, ...R]); ctx.closePath(); ctx.fillStyle = c; ctx.fill(); if (hot) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.stroke(); }
        for (let i = 0; i < 6; i++) { const k = (t * .16 + i / 6) % 1, p = P(lerp(u0, u1, k), lerp(v0, v1, ease(k))); ctx.fillStyle = 'rgba(255,255,255,.4)'; disc(ctx, ...p, 3.4); ctx.fill(); } };
      items.forEach(([, i, c, to, k]) => { if (k === 'stock') ribbon(.13, lane(i), pot, mid + .02, wide * .62, wide * .5, c, key === k); else ribbon(.13, lane(i), mill, mid + (i - 2) * .035, wide * .62, wide * .3, c, key === k); });
      ribbon(mill, mid, pot, mid, wide * 1.35, wide * 1.35, '#3b170e', key === 'grind' || key === 'simmer');
      const draw = {
        chillies(x, y) { for (const [dx, a] of [[-15, .5], [2, .1], [18, -.35]]) { ctx.save(); ctx.translate(x + dx * S, y); ctx.rotate(a); ctx.scale(S, S); ctx.fillStyle = '#8f1713'; ctx.beginPath(); ctx.moveTo(-7, -20); ctx.quadraticCurveTo(12, -14, 5, 26); ctx.quadraticCurveTo(-9, 10, -7, -20); ctx.fill(); ctx.strokeStyle = '#e2584a'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-2, -14); ctx.quadraticCurveTo(5, 0, 3, 14); ctx.stroke(); ctx.strokeStyle = '#47602a'; ctx.lineWidth = 4; line(ctx, [[-3, -20], [-6, -29]]); ctx.stroke(); ctx.restore(); } },
        chocolate(x, y) { ctx.save(); ctx.translate(x, y); ctx.rotate(-.15); ctx.scale(S, S); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { ctx.fillStyle = '#3a1409'; ctx.fillRect(-30 + i * 20, -20 + j * 20, 19, 19); ctx.fillStyle = '#6d3520'; ctx.fillRect(-27 + i * 20, -17 + j * 20, 12, 11); } ctx.restore(); },
        almonds(x, y) { for (const [dx, dy, a] of [[-16, 4, .5], [4, -9, -.4], [16, 9, .9]]) { ctx.save(); ctx.translate(x + dx * S, y + dy * S); ctx.rotate(a); ctx.scale(S, S); ctx.fillStyle = '#a2622b'; ctx.beginPath(); ctx.moveTo(0, -17); ctx.quadraticCurveTo(15, 4, 0, 14); ctx.quadraticCurveTo(-15, 4, 0, -17); ctx.fill(); ctx.strokeStyle = '#d99a5a'; ctx.lineWidth = 1.6; line(ctx, [[0, -11], [0, 9]]); ctx.stroke(); ctx.restore(); } },
        raisins(x, y) { [[-17, 0], [-3, -10], [11, -2], [-5, 9], [21, 9]].forEach(([dx, dy], i) => { ctx.fillStyle = '#2f1230'; ctx.beginPath(); ctx.ellipse(x + dx * S, y + dy * S, 10 * S, 7.5 * S, i, 0, TAU); ctx.fill(); ctx.strokeStyle = '#7d4a7a'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x + dx * S, y + dy * S, 5 * S, 3.6, 5.2); ctx.stroke(); }); },
        tortilla(x, y) { ctx.fillStyle = '#f1d08d'; disc(ctx, x, y, 27 * S); ctx.fill(); ctx.fillStyle = '#5c3214'; for (const [a, b, r] of [[-10, -8, 6], [9, -12, 4], [12, 8, 7], [-8, 11, 5], [1, 1, 3]]) { disc(ctx, x + a * S, y + b * S, r * S); ctx.fill(); } },
        stock(x, y) { ctx.save(); ctx.translate(x, y); ctx.scale(S, S); ctx.fillStyle = '#9c4a22'; ctx.beginPath(); ctx.roundRect(-24, -14, 48, 36, [2, 2, 16, 16]); ctx.fill(); ctx.fillStyle = '#ffe28a'; ctx.beginPath(); ctx.ellipse(0, -14, 24, 7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#9c4a22'; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(26, 0, 9, -1.4, 1.4); ctx.stroke(); ctx.restore(); }
      };
      const art = ['chillies', 'chocolate', 'almonds', 'raisins', 'tortilla', 'stock'], sm = tall ? 11.5 : 15;
      items.forEach(([n, i, , , k]) => { const p = P(tall ? .1 : .1, lane(i)); ctx.fillStyle = '#fff3d0'; disc(ctx, ...p, 38 * S); ctx.fill(); if (key === k) { ctx.strokeStyle = '#8f1713'; ctx.lineWidth = 5; ctx.stroke(); } draw[art[i]](...p); if (tall) tag(ctx, ['Chillies', 'Chocolate', 'Almonds', 'Raisins', 'Tortilla', 'Stock'][i], p[0], p[1] + (i % 2 ? 78 : 54) * S, {on: key === k, size: sm}); else tag(ctx, n, p[0] + 46 * S, p[1], {on: key === k, size: sm, align: 'left'}); });
      // Metate: a sloped volcanic slab with a rolling stone.
      const m = P(mill, mid); ctx.save(); ctx.translate(...m); ctx.scale(S * 1.35, S * 1.35); ctx.fillStyle = '#4d4a4c'; ctx.beginPath(); ctx.moveTo(-62, -8); ctx.quadraticCurveTo(0, 22, 62, -22); ctx.lineTo(66, -6); ctx.quadraticCurveTo(0, 42, -62, 12); ctx.fill(); ctx.fillStyle = '#383638'; ctx.fillRect(-48, 14, 13, 26); ctx.fillRect(38, 8, 13, 32); ctx.fillStyle = '#3b170e'; ctx.beginPath(); ctx.moveTo(-50, -6); ctx.quadraticCurveTo(0, 14, 44, -14); ctx.quadraticCurveTo(0, 2, -50, -6); ctx.fill(); const q = Math.sin(t * 2.4) * 26; ctx.save(); ctx.translate(q, -9 - q * .1); ctx.rotate(q * .05); ctx.fillStyle = '#7b777a'; ctx.beginPath(); ctx.ellipse(0, 0, 15, 12, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#9d999c'; ctx.beginPath(); ctx.ellipse(-3, -4, 7, 4, -.4, 0, TAU); ctx.fill(); ctx.restore(); if (key === 'grind') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(2, 8, 80, 50, 0, 0, TAU); ctx.stroke(); } ctx.restore();
      // Clay pot, bubbling.
      const c = P(pot + (tall ? .03 : .04), mid); ctx.save(); ctx.translate(...c); ctx.scale(S * 1.5, S * 1.5); for (let i = 0; i < 5; i++) { const x = -40 + i * 20, f = 14 + 7 * Math.sin(t * 8 + i * 2); ctx.fillStyle = '#e2461b'; ctx.beginPath(); ctx.moveTo(x - 8, 78); ctx.quadraticCurveTo(x - 5, 66, x, 78 - f * 1.7); ctx.quadraticCurveTo(x + 5, 66, x + 8, 78); ctx.fill(); }
      ctx.fillStyle = '#a8431f'; ctx.beginPath(); ctx.moveTo(-68, -20); ctx.bezierCurveTo(-78, 40, -48, 62, 0, 62); ctx.bezierCurveTo(48, 62, 78, 40, 68, -20); ctx.fill(); ctx.fillStyle = 'rgba(255,190,120,.35)'; ctx.beginPath(); ctx.moveTo(-56, -10); ctx.bezierCurveTo(-62, 26, -44, 46, -26, 50); ctx.bezierCurveTo(-44, 34, -46, 10, -44, -8); ctx.fill(); ctx.fillStyle = '#c95c30'; ctx.beginPath(); ctx.ellipse(0, -20, 72, 21, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#2c0f08'; ctx.beginPath(); ctx.ellipse(0, -20, 62, 16, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,214,170,.6)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(-8, -23, 40, 8, 0, 3.4, 5.4); ctx.stroke();
      for (let i = 0; i < 7; i++) { const k = (t * .7 + i * .29) % 1; ctx.strokeStyle = `rgba(190,110,70,${1 - k})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(-42 + i * 14, -19 + Math.sin(i * 5) * 7, 7 * k, 4 * k, 0, 0, TAU); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(255,248,230,.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round'; for (const x of [-26, 4, 32]) { ctx.beginPath(); for (let i = 0; i <= 14; i++) ctx.lineTo(x + Math.sin(i * .5 + t * 2 + x) * 6, -44 - i * 4); ctx.stroke(); } if (key === 'simmer') { ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 14, 94, 72, 0, 0, TAU); ctx.stroke(); } ctx.restore();
      tag(ctx, 'Ground on the metate', m[0], m[1] + 78 * S, {on: key === 'grind', size: sm + 1});
      tag(ctx, 'Simmered for hours', c[0], c[1] + (tall ? 124 : 140) * S, {on: key === 'simmer', size: sm + 1});
    }
  };
}

/* 11 to 13. A prepared illustration; each phrase travels to its own part of the picture. */
function picture(src, parts, rest) {
  const img = new Image(); img.src = src;
  return ctx => {
    let w, h, key = null, v = null, dim = 0;
    const soft = sheet(24, 14);
    const s = {
      size(W, H) { w = W; h = H; v = null; },
      focus(k) { key = k; },
      frame(t, moving) {
        ctx.fillStyle = rest.ground; ctx.fillRect(0, 0, w, h);
        if (!img.naturalWidth) return;
        if (rest.whole) {
          // Fill the sides with a soft, darkened copy of the picture.
          const sc = soft.getContext('2d'); if (!soft.ready) { sc.drawImage(img, 0, 0, img.naturalWidth, img.naturalHeight * .2, 0, 0, 24, 14); sc.fillStyle = 'rgba(30,12,4,.5)'; sc.fillRect(0, 0, 24, 14); soft.ready = true; }
          ctx.imageSmoothingQuality = 'high'; ctx.drawImage(soft, 0, 0, w, h);
        }
        const iw = img.naturalWidth, ih = img.naturalHeight, cover = rest.whole && w > h ? h / ih : Math.max(w / iw, h / ih), part = parts[key];
        const z = part ? cover * Math.min(part[2], rest.max || 9) : cover * (1 + (rest.whole && w > h ? 0 : .035 + .03 * Math.sin(t * .12))), aim = part ? [part[0], part[1], z] : [.5 + Math.sin(t * .09) * .01, rest.y ?? .5, z];
        if (!v) v = aim.slice(); const k = moving ? .045 : 1; v = v.map((q, i) => q + (aim[i] - q) * k); dim += ((part ? 1 : 0) - dim) * k;
        const dw = iw * v[2], dh = ih * v[2]; let x = w / 2 - v[0] * dw, y = h / 2 - v[1] * dh; x = dw < w ? (w - dw) / 2 : clamp(x, w - dw, 0); y = dh < h ? (h - dh) / 2 : clamp(y, h - dh, 0);
        ctx.drawImage(img, x, y, dw, dh);
        if (part && dim > .02) {
          const cx = x + part[0] * dw, cy = y + part[1] * dh, rx = part[3] * dw, ry = part[4] * dh;
          ctx.fillStyle = `rgba(6,16,18,${.5 * dim})`; ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU, true); ctx.fill('evenodd');
          ctx.strokeStyle = YELLOW; ctx.globalAlpha = dim; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
          tag(ctx, part[5], clamp(cx, 90, w - 90), clamp(cy + ry + 24, 24, h - 24), {on: true, size: 16});
        }
      }
    };
    img.decode?.().then(() => s.redraw?.(), () => {});
    return s;
  };
}
// Each part: centre x, centre y, zoom, half-width, half-height (as fractions of the picture), name.
export const moor = picture('assets/demo-landscape.jpg', {
  heather: [.6, .77, 1.5, .27, .13, 'Subdued purple'], fern: [.27, .85, 1.9, .16, .15, 'Young fern'], sky: [.5, .2, 1.2, .4, .18, 'Deep blue'], frost: [.78, .62, 1.7, .2, .09, 'White with frost'], spire: [.502, .585, 3, .05, .075, 'The village spire']
}, {ground: '#2a3f6b', y: .5});
export const forum = picture('assets/demo-forum.jpg', {
  rostra: [.565, .55, 1.9, .13, .13, 'The Rostra'], curia: [.655, .17, 2, .11, .13, 'The Curia'], saturn: [.18, .32, 1.6, .18, .2, 'Temple of Saturn'], vesta: [.812, .645, 2, .1, .17, 'Temple of Vesta'], arch: [.875, .39, 2, .085, .14, 'Arch of Titus']
}, {ground: '#cdb07e'});
export const ball = picture('assets/demo-ball.jpg', {
  dress: [.5, .62, 1.05, .4, .17, 'White tulle over pink satin'], slippers: [.53, .925, 2.2, .08, .055, 'White satin slippers'], gloves: [.265, .43, 1.8, .11, .14, 'White gloves'], pearls: [.503, .262, 2.8, .085, .03, 'A string of pearls'], lace: [.5, .305, 2.2, .19, .05, 'Bodice edged with lace'], eyes: [.49, .208, 3, .085, .035, 'Bright with excitement']
}, {ground: '#2b1408', whole: true, y: .3});
