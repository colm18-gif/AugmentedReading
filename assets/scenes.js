// The five homepage drawings. Each factory takes a canvas and returns {size, frame, drag?, ...}.
// Yellow always marks the thing the highlighted sentence is about.
import {land, grid, mask, caffeine} from './scene-data.js?v=20261224c';

export const TAU = Math.PI * 2;
export const YELLOW = '#f8ef3f';
export const SANS = '"Atkinson Hyperlegible Next", Arial, sans-serif';
export const SERIF = 'Literata, Georgia, serif';
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
export const sheet = (w, h) => Object.assign(document.createElement('canvas'), {width: Math.ceil(w), height: Math.ceil(h)});

export function label(c, text, x, y, {size = 15, color = '#fff', align = 'left', font = SANS, weight = 500} = {}) {
  if (label.off) return;
  c.font = `${weight} ${size}px ${font}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = 'middle';
  c.fillText(text, x, y);
}

/* A low over the North Atlantic: real coastline, illustrative winds. */
export function storm(ctx, {track} = {}) {
  const coast = new Path2D(land), lines = new Path2D(grid);
  let w, h, k, ox, oy, base, wind, wc, cloud, parts = [];
  let low, target = null, narrow;
  const peak = () => 118 * k * 2 * (track ? track.size : 1);
  // Pressure falls towards the centre; winds are strongest at `peak` and turn slightly inwards.
  function flow(x, y) {
    const dx = x - low.x, dy = y - low.y, r = Math.hypot(dx, dy) || 1, q = r / peak();
    const speed = q * Math.exp(1 - q), tx = dy / r, ty = -dx / r;
    return [(tx - .34 * dx / r) * speed + .1, (ty - .34 * dy / r) * speed - .02, speed];
  }
  const seed = p => {
    const a = Math.random() * TAU, r = peak() * (.15 + 4.6 * Math.sqrt(Math.random()));
    p.x = low.x + Math.cos(a) * r; p.y = low.y + Math.sin(a) * r;
    p.life = 40 + Math.random() * 130;
    return p;
  };
  function makeCloud() {
    cloud = sheet(640, 640);
    const c = cloud.getContext('2d');
    let s = 11;
    const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
    for (let arm = 0; arm < 2; arm++) for (let i = 0; i < 420; i++) {
      const f = i / 420, ang = -f * 5.4 + arm * 2.7 + (rnd() - .5) * .5;
      const rad = 26 + f * 250 + (rnd() - .5) * (22 + 50 * f), sz = 16 + rnd() * 36 * (1.1 - f * .5);
      const x = 320 + Math.cos(ang) * rad, y = 320 + Math.sin(ang) * rad;
      const g = c.createRadialGradient(x, y, 0, x, y, sz);
      const a = (arm ? .055 : .12) * (1 - f * .72);
      g.addColorStop(0, `rgba(238,248,246,${a})`); g.addColorStop(1, 'rgba(238,248,246,0)');
      c.fillStyle = g; c.fillRect(x - sz, y - sz, sz * 2, sz * 2);
    }
  }
  return {
    size(W, H, dpr) {
      w = W; h = H; narrow = w < 560;
      k = Math.max(w / 1050, h / 1000);
      // Keep Ireland inside the right half of the frame.
      ox = w * (narrow ? .74 : .72) - 147 * k; oy = h * .55 - 28 * k;
      if (track) { ox = w * (narrow ? .66 : .6); oy = h * .62; }
      base = sheet(w * dpr, h * dpr);
      const b = base.getContext('2d');
      b.scale(dpr, dpr);
      const sea = b.createLinearGradient(0, 0, w, h);
      sea.addColorStop(0, '#0a4a50'); sea.addColorStop(1, '#0b3340');
      b.fillStyle = sea; b.fillRect(0, 0, w, h);
      b.translate(ox, oy); b.scale(k, k);
      b.strokeStyle = 'rgba(190,232,224,.13)'; b.lineWidth = 1 / k; b.stroke(lines);
      // Shallow water, then land with a light edge.
      b.lineJoin = 'round';
      b.strokeStyle = 'rgba(74,160,150,.16)'; b.lineWidth = 26; b.stroke(coast);
      b.strokeStyle = 'rgba(94,184,168,.2)'; b.lineWidth = 11; b.stroke(coast);
      b.fillStyle = '#2f7a5f'; b.fill(coast);
      b.strokeStyle = '#8fd0a6'; b.lineWidth = 1.1 / k; b.stroke(coast);
      wind = sheet(w, h); wc = wind.getContext('2d');
      low = {x: w * (narrow ? .4 : .42), y: h * .45};
      if (!cloud) makeCloud();
      parts = Array.from({length: Math.round(clamp(w * h / 420, 500, 1900))}, () => seed({}));
      for (let i = 0; i < 70; i++) this.step();
    },
    step() {
      wc.globalCompositeOperation = 'destination-out';
      wc.fillStyle = 'rgba(0,0,0,.045)'; wc.fillRect(0, 0, w, h);
      wc.globalCompositeOperation = 'source-over';
      const slow = new Path2D(), mid = new Path2D(), fast = new Path2D();
      for (const p of parts) {
        const [u, v, s] = flow(p.x, p.y), nx = p.x + u * 3.1, ny = p.y + v * 3.1;
        const path = s > .9 ? fast : s > .5 ? mid : slow;
        path.moveTo(p.x, p.y); path.lineTo(nx, ny);
        p.x = nx; p.y = ny;
        if (--p.life < 0 || Math.hypot(nx - low.x, ny - low.y) < peak() * .12) seed(p);
      }
      wc.lineWidth = 1; wc.strokeStyle = 'rgba(214,240,234,.42)'; wc.stroke(slow);
      wc.lineWidth = 1.3; wc.strokeStyle = 'rgba(255,255,255,.72)'; wc.stroke(mid);
      wc.lineWidth = 1.7; wc.strokeStyle = YELLOW; wc.stroke(fast);
    },
    frame(t, moving) {
      if (moving) {
        const goal = track ? low : target || {x: w * (narrow ? .4 : .42) + Math.sin(t * .11) * w * .035, y: h * .45 + Math.cos(t * .09) * h * .03};
        low.x += (goal.x - low.x) * (target ? .1 : .01); low.y += (goal.y - low.y) * (target ? .1 : .01);
        this.step();
      }
      ctx.drawImage(base, 0, 0, w, h);
      const R = peak() * 3.1;
      ctx.save(); ctx.translate(low.x, low.y); ctx.rotate(-t * .05); ctx.drawImage(cloud, -R, -R, R * 2, R * 2); ctx.restore();
      ctx.drawImage(wind, 0, 0, w, h);
      // Isobars, packed tightest where the wind is strongest.
      const centre = track ? Math.round(track.pressure) : 960, gap = track ? track.size * 9.8 : 8;
      [.42, .7, .92, 1.14, 1.42, 1.85, 2.5].forEach((q, i) => {
        const r = q * peak();
        ctx.beginPath(); ctx.ellipse(low.x + r * .05, low.y, r * 1.06, r * .95, -.4, 0, TAU);
        ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 1.1; ctx.stroke();
        if (i % 2 === 0 && r > 46) {
          const y = low.y + r * .97;
          ctx.fillStyle = 'rgba(9,56,64,.86)'; ctx.fillRect(low.x - 17, y - 9, 34, 18);
          label(ctx, String(Math.round(centre + i * gap)), low.x, y, {size: 13, align: 'center', color: '#e3f3ee'});
        }
      });
      label(ctx, 'L', low.x, low.y, {size: 34, weight: 700, font: SERIF, align: 'center'});
      const at = (x, y) => [ox + x * k, oy + y * k];
      label(ctx, 'Ireland', ...at(144, 32), {size: narrow ? 13 : 15, align: 'center', weight: 600});
      if (h > 420) label(ctx, 'Iceland', ...at(-88, -378), {size: narrow ? 13 : 15, align: 'center', weight: 600});
    },
    map: (x, y) => [ox + x * k, oy + y * k],
    place(x, y) { target = null; low.x = x; low.y = y; },
    drag(x, y) { target = {x: clamp(x, 0, w), y: clamp(y, 0, h)}; },
    nudge(dx, dy) { this.drag((target || low).x + dx * 30, (target || low).y + dy * 30); }
  };
}

/* The lean of the Earth through one year, with true day length at 53 degrees north. */
export function seasons(ctx) {
  const texture = new Uint8Array(360 * 180);
  let at = 0;
  mask.forEach((n, i) => { if (i % 2) texture.fill(1, at, at + n); at += n; });
  const TILT = 23.44 * Math.PI / 180, S = Math.sin(TILT), C = Math.cos(TILT), E = .36, LAT = 53 * Math.PI / 180;
  const ce = Math.cos(E), se = Math.sin(E);
  const names = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  let w, h, ball, bc, img, n, stars, manual = null;
  const project = p => [p[0], p[1] * se + p[2] * ce];
  const dayLength = decl => {
    const c = (Math.sin(-.833 * Math.PI / 180) - Math.sin(LAT) * Math.sin(decl)) / (Math.cos(LAT) * Math.cos(decl));
    return Math.acos(clamp(c, -1, 1)) * 24 / Math.PI;
  };
  return {
    size(W, H) {
      w = W; h = H; n = Math.round(clamp(Math.min(w * .3, h * .38), 90, 230));
      ball = sheet(n, n); bc = ball.getContext('2d'); img = bc.createImageData(n, n);
      let s = 5; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
      stars = Array.from({length: 150}, () => [rnd() * w, rnd() * h, rnd() * 1.3 + .3]);
    },
    set(day) { manual = day; },
    frame(t) {
      // Day 0 is the December solstice.
      const day = manual === null ? (t * 6) % 365 : manual, a = day / 365 * TAU;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#211a52'); g.addColorStop(1, '#3b2a78');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      for (const [x, y, r] of stars) ctx.fillRect(x, y, r, r);
      const R = Math.min(w * .35, h * .78, w / 2 - n * .62), cx = w / 2, cy = h * (w < 560 ? .54 : .53);
      const pos = [Math.cos(a) * R, Math.sin(a) * R, 0];
      ctx.strokeStyle = 'rgba(255,255,255,.38)'; ctx.lineWidth = 1.2; ctx.setLineDash([3, 6]);
      ctx.beginPath(); ctx.ellipse(cx, cy, R, R * se, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      const sun = () => {
        const r = n * .2, glow = ctx.createRadialGradient(cx, cy, r * .5, cx, cy, r * 4.4);
        glow.addColorStop(0, 'rgba(255,196,92,.62)'); glow.addColorStop(1, 'rgba(255,170,80,0)');
        ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(cx, cy, r * 4.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffce63'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe39a'; ctx.beginPath(); ctx.arc(cx - r * .14, cy - r * .16, r * .7, 0, TAU); ctx.fill();
      };
      const [px, py] = project(pos), ex = cx + px, ey = cy - py, rad = n / 2;
      const light = [-Math.cos(a), -Math.sin(a), 0], spin = t * .5;
      const axis = [S, 0, C], e1 = [C, 0, -S];
      const earth = () => {
        const d = img.data;
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
          const o = 4 * (j * n + i), sx = (i + .5 - rad) / rad, sy = (rad - j - .5) / rad, q = sx * sx + sy * sy;
          if (q > 1) { d[o + 3] = 0; continue; }
          const sz = Math.sqrt(1 - q), X = sx, Y = sy * se - sz * ce, Z = sy * ce + sz * se;
          const sl = X * axis[0] + Z * axis[2], lat = Math.asin(clamp(sl, -1, 1));
          const lon = Math.atan2(Y, X * e1[0] + Z * e1[2]) + spin;
          const u = Math.floor((lon / TAU + 100.5) % 1 * 360), v = Math.min(179, Math.floor((.5 - lat / Math.PI) * 180));
          const isLand = texture[v * 360 + u], lit = clamp((X * light[0] + Y * light[1]) * 5 + .5, 0, 1);
          const shade = .2 + .8 * lit * (.62 + .38 * Math.max(0, X * light[0] + Y * light[1]));
          const ice = Math.abs(lat) > 1.36 || (isLand && lat < -1.1);
          const col = ice ? [236, 244, 248] : isLand ? [104, 178, 108] : [38, 110, 178];
          // The 53rd parallel: yellow in daylight, violet at night.
          const band = Math.abs(lat - LAT) < 2.4 / rad;
          if (band) { d[o] = lit > .5 ? 248 : 150; d[o + 1] = lit > .5 ? 239 : 128; d[o + 2] = lit > .5 ? 63 : 214; }
          else { d[o] = col[0] * shade; d[o + 1] = col[1] * shade; d[o + 2] = col[2] * shade + 22 * (1 - lit); }
          d[o + 3] = clamp((1 - Math.sqrt(q)) * rad * 1.4, 0, 1) * 255;
        }
        bc.putImageData(img, 0, 0);
        const [ux, uy] = project(axis), L = rad * 1.32;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(ex - ux * L, ey + uy * L); ctx.lineTo(ex + ux * L, ey - uy * L); ctx.stroke();
        ctx.drawImage(ball, ex - rad, ey - rad);
        ctx.beginPath(); ctx.moveTo(ex + ux * rad * .97, ey - uy * rad * .97); ctx.lineTo(ex + ux * L, ey - uy * L); ctx.stroke();
        label(ctx, 'N', ex + ux * L * 1.12, ey - uy * L * 1.12, {size: 15, weight: 700, align: 'center'});
      };
      if (pos[1] > 0) { earth(); sun(); } else { sun(); earth(); }
      const decl = Math.asin(-Math.cos(a) * S), hours = dayLength(decl), half = Math.round(hours * 2) / 2;
      const date = new Date(2025, 11, 21 + Math.round(day));
      const big = w < 560 ? 24 : 34, x0 = w < 560 ? 18 : 32;
      label(ctx, names[date.getMonth()], x0, big * 1.15, {size: big, font: SERIF, weight: 500});
      label(ctx, `About ${String(half).replace('.5', '½')} hours of daylight at 53° north`, x0, big * 2.15, {size: w < 560 ? 14 : 16, color: YELLOW});
      this.day = day; this.month = names[date.getMonth()];
    }
  };
}

/* Caffeine, from computed 3D coordinates. */
export function molecule(ctx) {
  const {atoms, bonds} = caffeine;
  const look = {C: ['#5b4a45', '#241a18', .5], N: ['#6f9bff', '#1f3fae', .5], O: ['#ff7a63', '#b3201c', .5], H: ['#ffffff', '#c9b9ac', .32]};
  let w, h, yaw = .5, pitch = .62, held = false;
  return {
    size(W, H) { w = W; h = H; },
    frame(t, moving) {
      if (moving && !held) yaw += .0045;
      const g = ctx.createRadialGradient(w * .5, h * .4, 0, w * .5, h * .5, Math.max(w, h) * .7);
      g.addColorStop(0, '#f0a63c'); g.addColorStop(1, '#c4631c');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const s = Math.min(w / 9.4, h / 9.6), cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
      const P = atoms.map(([el, x, y, z]) => {
        const X = x * cy + z * sy, Z = -x * sy + z * cy, Y = y * cp - Z * sp, D = y * sp + Z * cp, f = 14 / (14 - D);
        return {el, x: w / 2 + X * s * f, y: h / 2 - Y * s * f, z: D, f};
      });
      const shadow = h / 2 + s * 4.1;
      ctx.fillStyle = 'rgba(94,38,8,.16)';
      ctx.beginPath(); ctx.ellipse(w / 2, shadow, s * 3.9, s * .34, 0, 0, TAU); ctx.fill();
      const items = [
        ...bonds.map(([a, b, ring]) => ({z: (P[a].z + P[b].z) / 2 - .05, a: P[a], b: P[b], ring})),
        ...P.map(p => ({z: p.z, p}))
      ].sort((a, b) => a.z - b.z);
      ctx.lineCap = 'butt';
      for (const {a, b, ring, p} of items) {
        if (p) {
          const [hi, lo, size] = look[p.el], r = size * s * p.f;
          const gr = ctx.createRadialGradient(p.x - r * .35, p.y - r * .4, r * .1, p.x, p.y, r);
          gr.addColorStop(0, hi); gr.addColorStop(1, lo);
          ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
          if (p.el !== 'H' && s > 34) label(ctx, p.el, p.x, p.y + 1, {size: s * .38, align: 'center', weight: 700});
        } else {
          ctx.strokeStyle = ring ? '#6b3208' : '#7a3b10'; ctx.lineWidth = s * (ring ? .36 : .2);
          // Each bond runs between the two atoms' surfaces, not their centres.
          const len = Math.hypot(b.x - a.x, b.y - a.y, (b.z - a.z) * s) || 1, ra = look[a.el][2] * s * a.f * .86 / len, rb = look[b.el][2] * s * b.f * .86 / len;
          ctx.beginPath(); ctx.moveTo(a.x + (b.x - a.x) * ra, a.y + (b.y - a.y) * ra); ctx.lineTo(b.x - (b.x - a.x) * rb, b.y - (b.y - a.y) * rb); ctx.stroke();
          ctx.strokeStyle = ring ? YELLOW : '#fbe3c4'; ctx.lineWidth = s * (ring ? .27 : .13); ctx.stroke();
        }
      }
      const x0 = w < 560 ? 18 : 32, big = w < 560 ? 24 : 34;
      label(ctx, 'Caffeine', x0, big * 1.15, {size: big, font: SERIF, weight: 500, color: '#2b1204'});
      label(ctx, 'Two fused rings, in yellow', x0, big * 2.15, {size: w < 560 ? 14 : 16, color: '#2b1204', weight: 600});
      const key = [['C', 'carbon'], ['N', 'nitrogen'], ['O', 'oxygen'], ['H', 'hydrogen']];
      let kx = x0;
      for (const [el, name] of key) {
        ctx.fillStyle = look[el][el === 'H' ? 0 : 1]; ctx.beginPath(); ctx.arc(kx + 6, h - 24, 6, 0, TAU); ctx.fill();
        label(ctx, name, kx + 17, h - 23, {size: 14, color: '#2b1204', weight: 600});
        kx += ctx.measureText(name).width + 31;
      }
    },
    drag(x, y, dx, dy) { held = true; yaw += dx * .01; pitch = clamp(pitch + dy * .01, -1.5, 1.5); },
    release() { held = false; },
    nudge(dx, dy) { yaw += dx * .15; pitch = clamp(pitch + dy * .15, -1.5, 1.5); }
  };
}

/* An ideal plucked string: harmonic amplitudes follow from where it is pulled. */
export function string(ctx) {
  let w, h, pluck = .22, from = 0, audio;
  const amp = n => 2 * Math.sin(n * Math.PI * pluck) / (n * n * Math.PI * Math.PI * pluck * (1 - pluck));
  const names = ['Whole', 'Halves', 'Thirds', 'Quarters'];
  return {
    size(W, H) { w = W; h = H; },
    frame(t) {
      const g = ctx.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#8c1d3f'); g.addColorStop(1, '#5c0f33');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const small = w < 560, x0 = small ? 84 : Math.max(130, w * .13), x1 = w - (small ? 22 : Math.max(60, w * .08)), L = x1 - x0;
      const age = t - from, om = 2.6, top = h * .24, A = h * .15;
      const curve = (y, scale, fn, color, width) => {
        ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineJoin = 'round'; ctx.beginPath();
        for (let i = 0; i <= 220; i++) ctx.lineTo(x0 + L * i / 220, y - scale * fn(i / 220));
        ctx.stroke();
      };
      const sum = tt => x => { let s = 0; for (let n = 1; n <= 24; n++) s += amp(n) * Math.sin(n * Math.PI * x) * Math.cos(n * om * tt); return s; };
      for (let i = 7; i > 0; i--) curve(top, A, sum(age - i * .07), `rgba(248,239,63,${.17 - i * .02})`, 2);
      curve(top, A, sum(age), YELLOW, small ? 3 : 4);
      ctx.fillStyle = '#ffd9c2';
      for (const x of [x0, x1]) { ctx.beginPath(); ctx.arc(x, top, 6, 0, TAU); ctx.fill(); }
      label(ctx, 'What you', small ? 14 : 30, top - 9, {size: small ? 13 : 16, weight: 600, color: YELLOW});
      label(ctx, 'hear', small ? 14 : 30, top + 10, {size: small ? 13 : 16, weight: 600, color: YELLOW});
      for (let n = 1; n <= 4; n++) {
        const y = h * (.4 + n * .108), a = h * .062;
        ctx.strokeStyle = 'rgba(255,255,255,.2)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
        const k = clamp(amp(n) * n * 1.1, -1, 1) * a;
        curve(y, k, x => Math.sin(n * Math.PI * x), 'rgba(255,205,190,.28)', 1);
        curve(y, -k, x => Math.sin(n * Math.PI * x), 'rgba(255,205,190,.28)', 1);
        curve(y, k, x => Math.sin(n * Math.PI * x) * Math.cos(n * om * age), '#ffc9b5', 2.2);
        label(ctx, names[n - 1], small ? 14 : 30, y, {size: small ? 13 : 16});
      }
      const px = x0 + L * pluck;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(px, top + A + 8); ctx.lineTo(px - 8, top + A + 22); ctx.lineTo(px + 8, top + A + 22); ctx.fill();
      label(ctx, 'plucked here', px + 15, top + A + 17, {size: 14});
      this.x0 = x0; this.L = L; this.now = t;
    },
    drag(x) { pluck = clamp((x - this.x0) / this.L, .06, .7); from = this.now; },
    nudge(dx) { pluck = clamp(pluck + dx * .03, .06, .7); from = this.now; },
    sound() {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      const now = audio.currentTime, out = audio.createGain();
      out.gain.value = .22; out.connect(audio.destination);
      for (let n = 1; n <= 12; n++) {
        const o = audio.createOscillator(), g = audio.createGain();
        o.frequency.value = 196 * n;
        g.gain.setValueAtTime(0, now); g.gain.linearRampToValueAtTime(Math.abs(amp(n)), now + .006);
        g.gain.exponentialRampToValueAtTime(.0001, now + 3.2 / (1 + n * .32));
        o.connect(g).connect(out); o.start(now); o.stop(now + 3.3);
      }
      from = this.now;
    }
  };
}

/* A ribbed vault, built from pointed arches in perspective. */
export function vault(ctx) {
  const HALF = 1.5, BAY = 2.1, BAYS = 7, SPRING = 2.1, RISE = 1.75, EYE = 1.15;
  // A pointed arch from two circular arcs; u runs from -1 to 1, result from 0 (springing) to 1 (crown).
  const arch = u => { const r = 1.35, c = r - 1; return Math.sqrt(Math.max(0, r * r - (Math.abs(u) + c) ** 2)) / Math.sqrt(r * r - c * c); };
  const ceil = (x, z) => SPRING + RISE * Math.max(arch(x / HALF), arch(z / BAY * 2 - 1));
  let w, h, f, yaw = 0, pitch = .3, gy = 0, gp = .3;
  function turn(x, y, z, cam) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const dz = z - cam, X = x * cy - dz * sy, Z = x * sy + dz * cy, Y = y - EYE;
    return [X, Y * cp - Z * sp, Z * cp + Y * sp];
  }
  const NEAR = .12, flat = ([x, y, d]) => [w / 2 + x / d * f, h * .52 - y / d * f, d];
  const view = (x, y, z, cam) => { const p = turn(x, y, z, cam); return p[2] < NEAR ? null : flat(p); };
  // Stone colour from light (0 to 1), fading to a pale haze with distance.
  const stone = (l, d) => { const k = clamp(d / 17, 0, .9), m = (a, b, c) => Math.round((a + (b - a) * l) * (1 - k) + c * k); return `rgb(${m(92, 236, 250)},${m(66, 196, 226)},${m(74, 150, 190)})`; };
  function poly(pts, cam, fill) {
    // Cut the shape at the near plane so stone beside the viewer still fills the frame.
    const v = pts.map(p => turn(...p, cam)), q = [];
    v.forEach((a, i) => {
      const b = v[(i + 1) % v.length];
      if (a[2] >= NEAR) q.push(flat(a));
      if ((a[2] >= NEAR) !== (b[2] >= NEAR)) { const k = (NEAR - a[2]) / (b[2] - a[2]); q.push(flat(a.map((n, j) => n + (b[j] - n) * k))); }
    });
    if (q.length < 3) return;
    ctx.beginPath(); q.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath();
    ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = fill; ctx.lineWidth = .8; ctx.stroke();
  }
  function rib(fn, cam, width, color, dash, shift) {
    let prev = null;
    ctx.strokeStyle = color; ctx.lineCap = dash ? 'round' : 'butt';
    ctx.setLineDash(dash || []); ctx.lineDashOffset = shift || 0;
    if (dash) {
      // Drawn as two falls from the crown, so the marks run down both sides.
      for (const side of [-1, 1]) {
        ctx.beginPath(); let d = 0, on = false;
        for (let i = 0; i <= 24; i++) { const p = view(...fn(.5 + side * i / 48), cam); if (p) { ctx.lineTo(p[0], p[1]); d = p[2]; on = true; } }
        if (on) { ctx.lineWidth = clamp(width * f / d, 1.5, 9); ctx.stroke(); }
      }
      ctx.setLineDash([]); return;
    }
    for (let i = 0; i <= 28; i++) {
      const p = view(...fn(i / 28), cam);
      if (p && prev) { ctx.lineWidth = Math.max(1, width * f / p[2]); ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(p[0] + (p[0] - prev[0]) * .06, p[1] + (p[1] - prev[1]) * .06); ctx.stroke(); }
      prev = p;
    }
  }
  return {
    size(W, H) { w = W; h = H; f = Math.max(w * .5, h * .72); },
    frame(t) {
      yaw += (gy + Math.sin(t * .17) * .05 - yaw) * .06; pitch += (gp - pitch) * .06;
      const cam = .3 + (Math.sin(t * .12) + 1) * .25;
      ctx.fillStyle = 'rgb(250,226,190)'; ctx.fillRect(0, 0, w, h);
      const N = 8;
      for (let b = BAYS - 1; b >= 0; b--) {
        const z0 = b * BAY;
        for (let j = N - 1; j >= 0; j--) {
          const za = z0 + j / N * BAY, zb = z0 + (j + 1) / N * BAY, d = zb - cam;
          for (const s of [-1, 1]) {
            poly([[0, 0, za], [s * HALF, 0, za], [s * HALF, 0, zb], [0, 0, zb]], cam, stone(.42 + .12 * ((j >> 1) % 2), d));
            poly([[s * HALF, 0, za], [s * HALF, SPRING, za], [s * HALF, SPRING, zb], [s * HALF, 0, zb]], cam, stone(s > 0 ? .5 : .3, d));
          }
          for (let i = 0; i < N * 2; i++) {
            const xa = -HALF + i / N * HALF, xb = xa + HALF / N, xm = (xa + xb) / 2, zm = (za + zb) / 2;
            const nx = (ceil(xb, zm - z0) - ceil(xa, zm - z0)) / (xb - xa), nz = (ceil(xm, zb - z0) - ceil(xm, za - z0)) / (zb - za);
            const L = Math.hypot(nx, nz, 1), l = clamp(.42 + (nx * .5 + nz * .22) / L * .9, .05, 1);
            poly([[xa, ceil(xa, za - z0), za], [xb, ceil(xb, za - z0), za], [xb, ceil(xb, zb - z0), zb], [xa, ceil(xa, zb - z0), zb]], cam, stone(l, d));
          }
        }
        // Side walls above the springing, with a lit window in each bay.
        for (const s of [-1, 1]) {
          const wall = (inset, y0) => { const p = []; for (let i = 0; i <= 20; i++) { const u = -Math.cos(i / 20 * Math.PI) * inset; p.push([s * HALF, SPRING - .02 + RISE * arch(u / inset) * inset, z0 + (u + 1) / 2 * BAY]); } p.push([s * HALF, y0, z0 + (inset + 1) / 2 * BAY], [s * HALF, y0, z0 + (1 - inset) / 2 * BAY]); return p; };
          poly(wall(1, SPRING - .05), cam, stone(s > 0 ? .5 : .3, z0 + BAY - cam));
          poly(wall(.62, .75), cam, stone(.12, z0 + BAY - cam));
          poly(wall(.5, .85), cam, s < 0 ? '#fff6d8' : '#ffe6b4');
        }
        const d = z0 - cam, dark = stone(.16, d + 1), lit = stone(.92, d + 1);
        const diag = s => u => { const x = (u * 2 - 1) * HALF; return [x * s, ceil(x, u * BAY) - .02, z0 + u * BAY]; };
        const cross = u => { const x = (u * 2 - 1) * HALF; return [x, SPRING + RISE * arch(x / HALF) - .03, z0]; };
        for (const r of [diag(1), diag(-1), cross]) { rib(r, cam, r === cross ? .15 : .1, dark); rib(r, cam, r === cross ? .1 : .06, lit); }
        for (const s of [-1, 1]) {
          const p = v => [s * HALF, SPRING * v, z0];
          rib(p, cam, .3, dark); rib(p, cam, .22, stone(.7, d + 1)); rib(v => [s * (HALF - .05), SPRING * v, z0], cam, .06, lit);
        }
        if (b < 5) {
          for (const r of [diag(1), diag(-1), cross]) rib(r, cam, .035, YELLOW, [10, 16], -t * 34);
          for (const s of [-1, 1]) {
            const a = view(s * HALF * .97, SPRING, z0, cam), c = view(s * HALF * .97, 0, z0, cam);
            if (a && c) { ctx.setLineDash([10, 16]); ctx.lineDashOffset = -t * 34; ctx.lineWidth = clamp(.045 * f / a[2], 1.5, 9); ctx.strokeStyle = YELLOW; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); ctx.setLineDash([]); }
          }
        }
      }
    },
    drag(x, y, dx, dy) { gy = clamp(gy - dx * .003, -.6, .6); gp = clamp(gp + dy * .003, -.05, .85); },
    nudge(dx, dy) { gy = clamp(gy + dx * .1, -.6, .6); gp = clamp(gp - dy * .1, -.05, .85); }
  };
}
