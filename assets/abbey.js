// The abbey: a ribbed Gothic nave in WebGL. It raises itself pillar by pillar, then yellow runs
// down the stone where the weight goes. Proportions are typical of the style, not one building.
import {TAU, YELLOW, SANS, clamp, sheet, label} from './scenes.js?v=20261224e';

const HALF = 4.2, BAY = 5, SPRING = 6.6, RISE = 4.9, FIRST = -1, LAST = 8, EYE = 1.75;
// A pointed arch from two circular arcs: u from -1 to 1 across the span, 0 at the springing, 1 at the crown.
const arch = u => { const r = 1.35, c = r - 1; return Math.sqrt(Math.max(0, r * r - (Math.min(1, Math.abs(u)) + c) ** 2)) / Math.sqrt(r * r - c * c); };
const ceil = (x, z) => SPRING + RISE * Math.max(arch(x / HALF), arch(z / BAY * 2 - 1));
const STONE = 0, WEB = 1, RIB = 2, WALL = 3, FLOOR = 4, BOSS = 5, END = 6;

/* Everything is one list of triangles. Each corner: position, normal, material, when it is built (0 to 1),
   and two coordinates: for ribs and shafts, distance from the crown and position across the moulding. */
function build() {
  const out = [], put = (p, n, m, when, a, b) => out.push(p[0], p[1], p[2], n[0], n[1], n[2], m, when, a, b);
  const sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
  // A grid of points from fn(i, j) = {p, n, w, a, b}.
  const grid = (I, J, m, fn) => {
    const g = []; for (let i = 0; i <= I; i++) for (let j = 0; j <= J; j++) g.push(fn(i / I, j / J));
    for (let i = 0; i < I; i++) for (let j = 0; j < J; j++) for (const [x, y] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const v = g[(i + x) * (J + 1) + j + y]; put(v.p, v.n, m, v.w, v.a, v.b); }
  };
  // A turned shape around a vertical axis.
  const lathe = (x, z, rings, m, when) => grid(rings.length - 1, 14, m, (i, j) => {
    const k = Math.round(i * (rings.length - 1)), [r, y] = rings[k], a = j * TAU, lo = rings[Math.max(0, k - 1)], hi = rings[Math.min(rings.length - 1, k + 1)], slope = Math.atan2(lo[0] - hi[0], hi[1] - lo[1]);
    return {p: [x + Math.cos(a) * r, y, z + Math.sin(a) * r], n: [Math.cos(a) * Math.cos(slope), Math.sin(slope), Math.sin(a) * Math.cos(slope)], w: when(y), a: j * 3, b: 2};
  });
  const rise = y => .3 * clamp(y / SPRING, 0, 1);
  // Moulded rib section: [across, depth], a broad hollow each side of a round nose.
  const section = [[-1, -.1], [-1, .34], [-.78, .42], [-.62, .6], [-.5, .68], [-.4, .86], [-.2, .98], [0, 1.02], [.2, .98], [.4, .86], [.5, .68], [.62, .6], [.78, .42], [1, .34], [1, -.1]];
  function rib(curve, side, width, depth) {
    const N = 44, pts = Array.from({length: N + 1}, (_, i) => curve(i / N)), run = [0];
    for (let i = 1; i <= N; i++) run.push(run[i - 1] + Math.hypot(...sub(pts[i], pts[i - 1])));
    const mid = run[N] / 2;
    const at = (i, k) => {
      const T = unit(sub(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)])); let D = cross(side, T); if (D[1] > 0 || (Math.abs(D[1]) < .02 && D[0] * pts[i][0] > 0)) D = D.map(v => -v);
      const [a, d] = section[k], b = section[Math.min(section.length - 1, k + 1)], c = section[Math.max(0, k - 1)], na = b[1] - c[1], nd = -(b[0] - c[0]);
      const n = unit(side.map((v, j) => -v * na * depth - D[j] * nd * width)), q = Math.abs(run[i] - mid);
      return {p: pts[i].map((v, j) => v + side[j] * a * width + D[j] * d * depth), n, w: .6 - .3 * q / mid, a: q, b: a};
    };
    grid(N, section.length - 1, RIB, (i, j) => at(Math.round(i * N), Math.round(j * (section.length - 1))));
    return mid;
  }
  const crossRib = z => u => { const x = (u * 2 - 1) * HALF; return [x, SPRING + RISE * arch(x / HALF), z]; };
  const diagonal = (z, s) => u => { const x = (u * 2 - 1) * HALF; return [x * s, ceil(x, u * BAY), z + u * BAY]; };
  for (let b = FIRST; b < LAST; b++) {
    const z0 = b * BAY, L = Math.hypot(HALF * 2, BAY);
    const across = rib(crossRib(z0), [0, 0, 1], .24, .5), along = [1, -1].map(s => rib(diagonal(z0, s), [BAY / L, 0, -s * HALF * 2 / L], .17, .4));
    for (const s of [-1, 1]) {
      rib(u => [s * (HALF - .02), SPRING + RISE * arch(u * 2 - 1), z0 + u * BAY], [1, 0, 0], .13, .16);
      // Pillar: a core with three shafts, each running up into its own rib.
      lathe(s * HALF, z0, [[.5, 0], [.5, SPRING]], STONE, rise);
      for (const [dx, dz, r, len] of [[.52, 0, .19, across], [.36, .4, .14, along[0]], [.36, -.4, .14, along[0]]]) {
        const x = s * (HALF - dx), z = z0 + dz;
        grid(12, 14, RIB, (i, j) => { const a = j * TAU, y = i * SPRING; return {p: [x + Math.cos(a) * r, y, z + Math.sin(a) * r], n: [Math.cos(a), 0, Math.sin(a)], w: rise(y), a: len + SPRING - y, b: (1 + s * Math.cos(a)) * 1.1}; });
        lathe(x, z, [[r * 1.9, 0], [r * 1.9, .28], [r * 1.6, .36], [r * 1.75, .44], [r * 1.2, .56], [r, .6]], STONE, rise);
        lathe(x, z, [[r, SPRING - .62], [r * 1.25, SPRING - .58], [r * 1.05, SPRING - .52], [r * 1.25, SPRING - .3], [r * 1.9, SPRING - .1], [r * 2, SPRING - .08], [r * 2, SPRING + .06], [0, SPRING + .06]], STONE, rise);
      }
      grid(1, 1, WALL, (i, j) => ({p: [s * HALF, i * (SPRING + RISE), z0 + j * BAY], n: [-s, 0, 0], w: 0, a: i * (SPRING + RISE), b: z0 + j * BAY}));
    }
    lathe(0, z0 + BAY / 2, [[0, SPRING + RISE - .62], [.2, SPRING + RISE - .6], [.36, SPRING + RISE - .5], [.44, SPRING + RISE - .36], [.4, SPRING + RISE - .1]], BOSS, () => .6);
    const G = 28;
    grid(G, G, WEB, (i, j) => {
      const x = (i * 2 - 1) * HALF, z = j * BAY, e = .01, sx = arch(x / HALF) >= arch(j * 2 - 1), y = ceil(x, z);
      const f = sx ? [(SPRING + RISE * arch(clamp((x + e) / HALF, -1, 1)) - SPRING - RISE * arch(clamp((x - e) / HALF, -1, 1))) / (2 * e), 0] : [0, (arch(clamp((z + e) / BAY * 2 - 1, -1, 1)) - arch(clamp((z - e) / BAY * 2 - 1, -1, 1))) * RISE / (2 * e)];
      return {p: [x, y, z0 + z], n: unit([f[0], -1, f[1]]), w: .66 + .26 * (y - SPRING) / RISE, a: sx ? z0 + z : x, b: y * 1.1 + Math.abs(sx ? x : z - BAY / 2) * .55};
    });
  }
  grid(1, 1, FLOOR, (i, j) => ({p: [(i * 2 - 1) * HALF, 0, (FIRST + (LAST - FIRST) * j) * BAY], n: [0, 1, 0], w: 0, a: (i * 2 - 1) * HALF, b: j * (LAST - FIRST) * BAY}));
  grid(1, 1, END, (i, j) => ({p: [(i * 2 - 1) * HALF, j * (SPRING + RISE), LAST * BAY - .01], n: [0, 0, -1], w: 0, a: (i * 2 - 1) * HALF, b: j * (SPRING + RISE)}));
  return new Float32Array(out);
}

const VERTEX = `attribute vec3 pos; attribute vec3 nor; attribute vec4 info;
uniform vec3 eye; uniform vec4 look; uniform vec2 lens; uniform float built;
varying vec3 P, N; varying vec4 I;
void main() {
  P = pos; N = nor; I = info;
  if (info.x > 4.5 && info.x < 5.5) P.y += 5. * pow(1. - clamp((built * 1.25 - .035 * max(0., floor(pos.z / ${BAY.toFixed(1)})) - .6) / .07, 0., 1.), 2.);
  vec3 d = P - eye;
  float X = d.x * look.x - d.z * look.y, Z = d.x * look.y + d.z * look.x, Y = d.y * look.z - Z * look.w; Z = Z * look.z + d.y * look.w;
  gl_Position = vec4(X * lens.x, Y * lens.y, (Z * 60.1 - 12.) / 59.9, Z);
}`;

const FRAGMENT = `precision highp float;
varying vec3 P, N; varying vec4 I;
uniform vec3 eye; uniform float built, time, flow;
const float H = ${HALF.toFixed(2)}, B = ${BAY.toFixed(2)}, S = ${SPRING.toFixed(2)}, R = ${RISE.toFixed(2)};
// Toward the morning sun, scaled so one unit of travel crosses one unit of nave.
const vec3 SUN = vec3(-1., .82, .34);
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
// Distance to a pointed opening of half-width w, springing at height s (negative inside).
float lancet(vec2 q, float w, float s) { q.x = abs(q.x); return q.y < s ? q.x - w : length(vec2(q.x + w * .9, q.y - s)) - w * 1.9; }
float opening(vec2 q) { return max(lancet(q, 1.3, 6.3), 2.3 - q.y); }
// Two lights and a round window above, cut from the opening.
float glass(vec2 q) {
  float a = max(lancet(vec2(abs(q.x) - .65, q.y), .54, 5.75), 2.45 - q.y), o = length(q - vec2(0., 7.32)) - .5;
  return max(min(a, o), opening(q) + .08);
}
vec3 tint(vec2 q) {
  float o = length(q - vec2(0., 7.32));
  if (o < .56) return mix(vec3(1., .62, .1), vec3(.7, .02, .04), step(.24, o));
  float x = abs(abs(q.x) - .65), band = step(.4, x);
  vec2 c = vec2(floor(x * 3.2), floor(q.y / .55)); float h = hash(c + floor(q.y / 1.65) * 3.);
  vec3 mid = h < .34 ? vec3(.16, .38, .95) : h < .52 ? vec3(.9, .16, .2) : h < .72 ? vec3(1., .76, .28) : vec3(.75, .88, .95);
  vec3 t = mix(mid, mix(vec3(.12, .3, .85), vec3(.85, .13, .18), step(.5, fract(q.y / 1.1))), band); return t * t;
}
vec2 pane(vec3 p) { return vec2(mod(p.z, B) - B * .5, p.y); }
// Sunlight reaching a point: follow the ray back to the south wall and see what it came through.
vec3 sun(vec3 p, float soft) {
  float t = p.x + H; vec2 q = pane(p + SUN * t);
  float g = 1. - smoothstep(-soft, soft, glass(q));
  return g < .004 ? vec3(0.) : g * mix(vec3(1., .86, .62), tint(q) * 1.6, .6) * vec3(1.15, .95, .7);
}
// Coursed stone: tone varies block to block, with a fine joint that fades with distance.
float blocks(vec2 q, vec2 size, float d) {
  float row = floor(q.y / size.y); vec2 c = vec2(q.x / size.x + .5 * mod(row, 2.), q.y / size.y), f = fract(c);
  vec2 e = min(f, 1. - f) * size; float joint = 1. - smoothstep(.008, .026 + d * .0016, min(e.x, e.y));
  return (.9 + .2 * hash(floor(c))) * (1. - .42 * joint * exp(-d * .055)) * (.92 + .16 * noise(q * 5.));
}
vec3 window(vec2 q, float d, out float lit) {
  float g = glass(q); lit = 1. - smoothstep(-.012, .012 + d * .001, g);
  vec2 k = vec2(q.x + q.y, q.x - q.y) * 3.1, e = min(fract(k), 1. - fract(k));
  float lead = 1. - .6 * (1. - smoothstep(.03, .09, min(e.x, e.y))) * exp(-d * .07);
  return tint(q) * lead * (.7 + .6 * noise(q * 3.)) + .012;
}
void main() {
  float when = I.x > 2.5 && I.x < 4. ? .32 * P.y / S : I.y, bay = max(0., floor(P.z / B + .001)), now = built * 1.25 - .035 * bay;
  if (I.x < 3.5 && when > now) discard;
  if (I.x > 4.5 && I.x < 5.5 && now < .6) discard;
  if (I.x > 5.5 && .32 * P.y / S > now) discard;
  vec3 n = normalize(N), v = P - eye; float d = length(v); v /= d; if (dot(n, v) > 0.) n = -n;
  float roof = smoothstep(.62, .95, now), day = smoothstep(.3, .75, built);
  vec3 stone = vec3(.44, .37, .28), glow = vec3(0.); float ao = 1.;
  if (I.x < .5) stone *= .95 + .1 * noise(P.yz * 6.);
  else if (I.x < 1.5) { stone *= blocks(vec2(I.z, I.w), vec2(.8, .3), d) * 1.04; float gx = abs(P.x) / H, gz = abs(mod(P.z, B) / B * 2. - 1.); ao = .55 + .45 * smoothstep(0., .3, abs(gx - gz)); ao *= mix(.6, 1., smoothstep(S, S + 3., P.y)); }
  else if (I.x < 2.5) stone *= (1. - .22 * exp(-d * .06) * (1. - smoothstep(.01, .04, abs(fract(I.z / .62) - .5) * .62))) * 1.12;
  else if (I.x < 3.5) {
    float zz = mod(P.z, B) / B * 2. - 1., c = 1.35 * 1.35 - .1225, top = S + R * sqrt(max(0., 1.8225 - pow(abs(zz) + .35, 2.)) / c);
    if (P.y > top) discard;
    vec2 q = pane(P); float o = opening(q), lit;
    stone *= blocks(vec2(P.z, P.y), vec2(1.05, .46), d);
    // The opening is splayed, so its edge catches the light; then tracery, then glass.
    float splay = smoothstep(.34, .3, o); stone = mix(stone, vec3(.55, .47, .36), splay * .8); ao = mix(ao, .55 + .45 * smoothstep(0., .3, o), splay * step(0., o)); if (o < 0.) stone *= .55;
    vec3 w = window(q, d, lit); glow = w * lit * (P.x < 0. ? 2.6 : 1.3) * mix(.8, 1., day); stone *= 1. - lit;
    ao *= mix(.55, 1., smoothstep(.45, 1.1, B * .5 - abs(q.x)));
  } else if (I.x < 4.5) {
    stone = vec3(.2, .17, .14) * blocks(P.zx, vec2(1.25, .84), d); ao = mix(.45, 1., smoothstep(H - .2, H - 1.5, abs(P.x)));
    // Worn, slightly polished flags pick up the windows.
    vec3 r = reflect(v, normalize(n + .006 * exp(-d * .15) * vec3(noise(P.xz * 3.) - .5, 0., noise(P.zx * 3.) - .5))); float t = (r.x > 0. ? H - P.x : -H - P.x) / r.x, l; vec3 hit = P + r * t;
    if (hit.z < ${(LAST * BAY).toFixed(1)} && hit.y < S + R) { vec3 w = window(pane(hit), 40., l); glow = w * l * (r.x < 0. ? 1.3 : .5) * (.05 + .5 * pow(1. - abs(v.y), 4.)) * day; }
  } else if (I.x < 5.5) stone = vec3(1., .55, .08);
  else {
    float top = S + R * sqrt(max(0., 1.8225 - pow(abs(P.x) / H + .35, 2.)) / 1.7), l; if (P.y > top) discard;
    vec2 q = vec2(P.x * .62, (P.y - 1.6) * .82 + 1.6); vec3 w = window(q, d * .4, l); glow = w * l * 2.4; stone *= (1. - l) * blocks(P.xy, vec2(1., .46), d);
  }
  // Cool light from the windows and sky, warm light thrown back up off the sunlit floor.
  vec3 cool = vec3(.34, .43, .58), warm = vec3(.95, .6, .34);
  vec3 light = cool * (.24 + .22 * abs(n.x) + .1 * n.y) + warm * (.34 * day) * (.5 - .5 * n.y) * (1.25 - .055 * P.y) + warm * .1 * max(0., n.x) ;
  light += (1. - roof) * vec3(.55, .7, .9) * (.45 + .5 * max(0., n.y) + .25 * abs(n.x)); light *= ao;
  light += sun(P + n * .02, .05) * max(0., dot(n, normalize(SUN))) * 5.5 * day;
  vec3 c = stone * light + glow;
  if (I.x > 1.5 && I.x < 2.5) {
    // The weight: yellow running from the crown, along the rib, down the shaft to the floor.
    float s = fract(I.z / 2.6 - time * .42), m = smoothstep(0., .1, s) * smoothstep(.62, .5, s) * (1. - smoothstep(.24, .34, abs(I.w)));
    c = mix(c, vec3(1.7, 1.45, .06), m * flow * exp(-d * .028) * mix(.25, 1., smoothstep(3., 8., d)));
  }
  // Sunlight hanging in the air, sampled along the line of sight.
  vec3 air = vec3(0.); float reach = min(d, 34.), jitter = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
  for (int i = 0; i < 20; i++) { float k = (float(i) + jitter) / 20.; vec3 p = eye + v * reach * k; air += sun(p, .12) * exp(-reach * k * .035); }
  c += air / 20. * reach * .022 * day * (.8 + .6 * max(0., -v.x));
  c = mix(c, vec3(.62, .4, .2), (1. - exp(-pow(d * .02, 2.))) * day);
  if (I.x < 3.5 && now - when < .02 && built < .995) c = mix(c, vec3(2.2, 2., .25), 1. - (now - when) / .02);
  c *= 1.12; c = c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14);
  gl_FragColor = vec4(pow(clamp(c, 0., 1.), vec3(.4545)), 1.);
}`;

// Exported so tools/abbey-frames.js can render the picture frames below.
export function engine() {
  const canvas = sheet(8, 8), gl = canvas.getContext('webgl', {antialias: true, alpha: true, preserveDrawingBuffer: true});
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) { const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s); gl.attachShader(program, s); }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(program), ...gl.getAttachedShaders(program).map(s => gl.getShaderInfoLog(s))); return null; }
  gl.useProgram(program);
  const mesh = build(); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
  for (const [name, size, at] of [['pos', 3, 0], ['nor', 3, 12], ['info', 4, 24]]) { const a = gl.getAttribLocation(program, name); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 40, at); }
  gl.enable(gl.DEPTH_TEST);
  const u = n => gl.getUniformLocation(program, n), at = Object.fromEntries(['eye', 'look', 'lens', 'built', 'time', 'flow'].map(n => [n, u(n)]));
  return {canvas, draw(W, H, s) {
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(at.eye, s.eye); gl.uniform4f(at.look, Math.cos(s.yaw), Math.sin(s.yaw), Math.cos(s.pitch), Math.sin(s.pitch)); gl.uniform2f(at.lens, s.f * 2 / s.w, s.f * 2 / s.h);
    gl.uniform1f(at.built, s.built); gl.uniform1f(at.time, s.time); gl.uniform1f(at.flow, s.flow);
    gl.drawArrays(gl.TRIANGLES, 0, mesh.length / 10);
    return !gl.isContextLost();
  }};
}

// The same build as pictures, for browsers with 3D graphics switched off or too slow to use:
// STEPS + 1 frames of building, then LOOP frames of the weight running down.
export const FILM = {W: 1280, H: 700, STEPS: 24, LOOP: 12, eye: [.55, EYE, 1.1], pitch: .34, lens: (W, H) => Math.max(W * .37, H * .72), running: t => clamp((t - .94) / .06, 0, 1), period: 1 / .42};
function film(redraw) {
  const load = name => { const i = new Image(); i.onload = redraw; i.src = `assets/abbey/${name}.webp?v=20261224e`; return i; };
  const loop = Array.from({length: FILM.LOOP}, (_, i) => load('run-' + i)), steps = Array.from({length: FILM.STEPS}, (_, i) => load('build-' + i));
  steps.push(loop[0]);
  const ready = i => i.naturalWidth > 0;
  // Two neighbouring frames and how far between them we are.
  return (built, t) => {
    const set = built < 1 ? steps : loop, at = built < 1 ? built * FILM.STEPS : (t / FILM.period % 1) * FILM.LOOP, i = Math.floor(at);
    const a = set[i], b = set[built < 1 ? i + 1 : (i + 1) % FILM.LOOP];
    if (ready(a)) return [a, ready(b) ? b : a, at - i];
    const near = [...set.keys()].filter(k => ready(set[k])).sort((p, q) => Math.abs(p - i) - Math.abs(q - i))[0];
    return near === undefined ? null : [set[near], set[near], 0];
  };
}

export function vault(ctx) {
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  let w, h, f, sharp = 1, slow = 0, gl, yaw = 0, pitch = .34, gy = 0, gp = .34, built = 1, begun = false, held = false, last = 0;
  let pictures;
  return {
    size(W, H, dpr) { w = W; h = H; sharp = Math.min(dpr, 1.5); f = FILM.lens(W, H); },
    // The slider's position, and how it is read out.
    get value() { return built * 100; },
    get says() { return built < .3 ? 'pillars rising' : built < .5 ? 'ribs springing' : built < .65 ? 'keystones going in' : built < .97 ? 'stone filling in between the ribs' : 'finished'; },
    set(v) { built = v / 100; held = begun = true; },
    frame(t, moving) {
      if (gl === undefined) { gl = engine(); }
      if (moving && !begun && !still.matches) { begun = true; built = .06; last = t; }
      if (moving && begun && !held) built = Math.min(1, built + clamp(t - last, 0, .1) / 9);
      // On a slow graphics card, trade sharpness for smooth movement.
      if (moving) { slow = t - last > .045 ? slow + 1 : Math.max(0, slow - 1); if (gl && slow > 12) { if (sharp > .5) sharp = Math.max(.5, sharp * .7); else gl = null; slow = 0; } }
      last = t; yaw += (gy + Math.sin(t * .13) * .05 - yaw) * .07; pitch += (gp - pitch) * .07;
      const sky = ctx.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#5d9fd0'); sky.addColorStop(1, '#fbe3bd'); ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
      let eye = [.55 + Math.sin(t * .09) * .25, EYE, 1.1 + (1 - Math.cos(t * .07)) * 1.1], flow = FILM.running(built);
      // The camera the picture was made with, and where its middle and scale land in this box.
      let turn = yaw, tilt = pitch, lens = f, midX = w / 2, midY = h / 2;
      if (gl) {
        if (!gl.draw(Math.round(w * sharp), Math.round(h * sharp), {eye, yaw, pitch, f, w, h, built, time: t, flow})) { gl = undefined; return; }
        ctx.drawImage(gl.canvas, 0, 0, w, h);
      } else {
        pictures ||= film(() => this.frame(last, false));
        const now = pictures(built, t); if (!now) return;
        // Slightly larger than the box, so there is room to look around.
        const k = Math.max(w / FILM.W, h / FILM.H) * 1.12, W = FILM.W * k, H = FILM.H * k;
        eye = FILM.eye; turn = 0; tilt = FILM.pitch; lens = FILM.lens(FILM.W, FILM.H) * k;
        midX -= clamp(yaw * lens, (w - W) / 2, (W - w) / 2); midY += clamp((pitch - FILM.pitch) * lens, (h - H) / 2, (H - h) / 2);
        ctx.drawImage(now[0], midX - W / 2, midY - H / 2, W, H);
        ctx.globalAlpha = now[2]; ctx.drawImage(now[1], midX - W / 2, midY - H / 2, W, H); ctx.globalAlpha = 1;
      }
      if (flow < .5) return;
      ctx.globalAlpha = (flow - .5) * 2;
      const see = (x, y, z) => { const cy = Math.cos(turn), sy = Math.sin(turn), dx = x - eye[0], dz = z - eye[2], dy = y - eye[1], X = dx * cy - dz * sy, Z = dx * sy + dz * cy, d = Z * Math.cos(tilt) + dy * Math.sin(tilt); return d > .5 && [midX + X / d * lens, midY - (dy * Math.cos(tilt) - Z * Math.sin(tilt)) / d * lens]; };
      const rx = HALF * .5, spots = [['Keystone', see(0, SPRING + RISE - .7, BAY * 2.5), 0, 30], ['Rib', see(-rx, ceil(-rx, BAY * .25) - .4, BAY * 2.25), -46, 26], ['Pillar', see(HALF - .7, SPRING * .55, BAY * 2), -62, 0]], size = w < 560 ? 13 : 15;
      for (const [name, p, dx, dy] of spots) {
        if (!p || p[0] < 60 || p[0] > w - 20 || p[1] < 10 || p[1] > h - 40) continue;
        ctx.font = `600 ${size}px ${SANS}`; const W = ctx.measureText(name).width + 14, x = p[0] + dx, y = p[1] + dy;
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = YELLOW; ctx.beginPath(); ctx.arc(...p, 4, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(8,24,28,.82)'; ctx.fillRect(x - W / 2, y - size / 2 - 5, W, size + 10); label(ctx, name, x, y + 1, {size, align: 'center', weight: 600});
      }
      ctx.globalAlpha = 1;
    },
    drag(x, y, dx, dy) { gy = clamp(gy - dx * .003, -.75, .75); gp = clamp(gp + dy * .003, -.05, 1.3); },
    nudge(dx, dy) { gy = clamp(gy + dx * .1, -.75, .75); gp = clamp(gp - dy * .1, -.05, 1.3); }
  };
}
