// The Pequod's voyage on a 3D Earth: real coastlines, with colour and relief painted from the broad
// pattern of deserts, forests, ice and mountain ranges.
import {clamp, YELLOW} from './scenes.js?v=20261225f';
import {gpu, NOISE, SCREEN, screenMesh, camera, mix, smooth, reel, FRAME} from './3d-tools.js?v=20261225f';

const D = Math.PI / 180, W = 2048, H = 1024;
const sheet = (w, h) => Object.assign(document.createElement('canvas'), {width: w, height: h}), px = ([lo, la]) => [(lo + 180) / 360 * W, (90 - la) / 180 * H];
// Soft blurring by shrinking and stretching, which every browser can do.
function soft(from, by) { const s = sheet(W / by, H / by), c = s.getContext('2d'); c.imageSmoothingQuality = 'high'; let a = from; for (let w = W / 2; w > W / by; w /= 2) { const n = sheet(w, w / 2); const q = n.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(a, 0, 0, w, w / 2); a = n; } c.drawImage(a, 0, 0, W / by, H / by); const o = sheet(W, H), d = o.getContext('2d'); d.imageSmoothingQuality = 'high'; d.drawImage(s, 0, 0, W, H); return o; }
const RANGES = [ // [width in degrees, height, ...points]
  [4, 1, -75, 8, -78, -2, -76, -10, -69, -17, -68, -26, -70, -34, -72, -46], [6, .8, -150, 63, -135, 60, -122, 51, -114, 45, -108, 38, -106, 32], [3, .6, -121, 47, -119, 37, -116, 32], [5, .6, -105, 28, -100, 20, -91, 15, -84, 10], [3, .35, -84, 34, -78, 39, -71, 44],
  [6, 1, 72, 36, 80, 31, 87, 28, 95, 29, 100, 28], [12, .75, 80, 34, 90, 33, 98, 33], [5, .8, 70, 38, 76, 42, 86, 43, 92, 46], [5, .5, 88, 50, 98, 51, 110, 53, 122, 56, 135, 62], [3, .7, 6, 45, 11, 46.5, 15, 47], [3, .45, 20, 49, 25, 46], [2.5, .5, -1, 42.7, 2, 42.5], [3, .5, -8, 31, -2, 34, 8, 36], [4, .6, 36, 38, 44, 40, 47, 34, 53, 30, 58, 29], [3, .7, 40, 43, 47, 42.5],
  [6, .7, 37, 13, 39, 8, 36, 1, 34, -6, 34, -14], [4, .5, 31, -29, 28, -31, 23, -33], [3, .45, 13, -18, 17, -24], [4, .4, 60, 65, 59, 55], [3.5, .5, 8, 60, 14, 65, 20, 69], [3, .4, 145, -17, 149, -28, 147, -37], [3, .6, 137, -4, 145, -6], [2, .5, 100, 2, 104, -4], [2, .45, 106, -7, 114, -8], [2.5, .5, 137, 36, 141, 40], [4, .5, 74, 14, 76, 10], [7, .5, -45, 70, -40, 76], [2.5, .5, 169, -44, 172, -42], [3, .4, 47, -16, 47, -22], [4, .35, 100, 22, 104, 17, 107, 13], [4, .35, 160, 58, 158, 53], [5, .35, -48, -18, -44, -21]
];
const DRY = [[5, 24, 24, 9], [25, 24, 16, 8], [45, 24, 14, 9], [58, 31, 9, 6], [66, 29, 8, 6], [103, 42, 17, 5], [85, 39, 9, 4], [60, 42, 12, 5], [131, -25, 16, 8], [122, -22, 9, 6], [18, -23, 7, 6], [-112, 32, 7, 6], [-70, -23, 4, 8], [-68, -43, 4, 7], [48, 8, 5, 5]];

function paint(world) {
  // A coast that crosses the date line is followed past the edge, and drawn at both ends of the map.
  const trace = c => { for (const r of world) { const polar = r.some((v, i) => i % 2 && v < -85); for (const shift of polar ? [0] : [-360, 0, 360]) { let turn = 0; c.beginPath(); for (let i = 0; i < r.length; i += 2) { if (i && !polar) turn += r[i] - r[i - 2] > 180 ? -360 : r[i] - r[i - 2] < -180 ? 360 : 0; c.lineTo(...px([r[i] + turn + shift, r[i + 1]])); } c.closePath(); c.fill(); } } };
  const land = sheet(W, H), l = land.getContext('2d'); l.fillStyle = '#000'; l.fillRect(0, 0, W, H); l.fillStyle = '#fff'; trace(l);
  const col = sheet(W, H), c = col.getContext('2d'), g = c.createLinearGradient(0, 0, 0, H);
  for (const [la, k] of [[90, '#f4f7f8'], [74, '#e4e9e6'], [68, '#8d9178'], [58, '#4d6440'], [46, '#6b7f47'], [36, '#97945a'], [26, '#a89a5c'], [14, '#7f8f48'], [5, '#3f6b35'], [-8, '#447036'], [-18, '#86904e'], [-28, '#9b9258'], [-38, '#748550'], [-50, '#6d7b58'], [-62, '#e8eef0'], [-90, '#fafcfd']]) g.addColorStop((90 - la) / 180, k);
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  for (const [lo, la, rx, ry] of DRY) { const [x, y] = px([lo, la]); c.save(); c.translate(x, y); c.scale(rx / 360 * W * 1.25, ry / 180 * H * 1.25); const q = c.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, 'rgba(217,186,124,.98)'); q.addColorStop(.6, 'rgba(210,178,116,.85)'); q.addColorStop(1, 'rgba(206,174,112,0)'); c.fillStyle = q; c.fillRect(-1, -1, 2, 2); c.restore(); }
  { const [x, y] = px([-42, 74]); c.fillStyle = '#f1f5f7'; c.beginPath(); c.ellipse(x, y, 100, 80, 0, 0, 7); c.fill(); }
  const high = sheet(W, H), m = high.getContext('2d'); m.fillStyle = '#000'; m.fillRect(0, 0, W, H); m.lineCap = m.lineJoin = 'round';
  for (const [wide, up, ...p] of RANGES) for (const f of [1, .55]) { m.strokeStyle = `rgba(255,255,255,${up * .55})`; m.lineWidth = wide * f / 360 * W; m.beginPath(); for (let i = 0; i < p.length; i += 2) m.lineTo(...px([p[i], p[i + 1]])); m.stroke(); }
  // One picture of facts: red is land, green is nearness to a coast, blue is mountains.
  const a = l.getImageData(0, 0, W, H), near = soft(land, 32).getContext('2d').getImageData(0, 0, W, H).data, hill = soft(high, 16).getContext('2d').getImageData(0, 0, W, H).data;
  for (let i = 0; i < a.data.length; i += 4) { a.data[i + 1] = near[i]; a.data[i + 2] = hill[i]; } l.putImageData(a, 0, 0);
  return [land, soft(col, 8)];
}

const COMMON = `${NOISE}
uniform vec3 sun; uniform float time;
float noise3(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec2 a = i.xy + i.z * vec2(37., 17.), b = a + vec2(37., 17.); return mix(mix(mix(hash(a), hash(a + vec2(1, 0)), f.x), mix(hash(a + vec2(0, 1)), hash(a + 1.), f.x), f.y), mix(mix(hash(b), hash(b + vec2(1, 0)), f.x), mix(hash(b + vec2(0, 1)), hash(b + 1.), f.x), f.y), f.z); }
float fbm3(vec3 p) { float s = 0., a = .5; for (int i = 0; i < 5; i++) { s += a * noise3(p); p = p.yzx * 2.03 + 11.3; a *= .5; } return s; }
vec3 finish(vec3 c) { return pow(clamp((c * (2.51 * c + .03)) / (c * (2.43 * c + .59) + .14), 0., 1.), vec3(.4545)); }`;
const GLOBE = `varying vec2 uv; uniform sampler2D facts, tones; uniform vec3 eye, right, above, ahead; uniform vec2 lens, mid; ${COMMON}
// Longitude is measured from the middle of the view, so the join in the map is always round the back.
vec2 place(vec3 n) { return vec2(atan(n.y * mid.x - n.x * mid.y, n.x * mid.x + n.y * mid.y) / 6.28318 + atan(mid.y, mid.x) / 6.28318 + .5, .5 - asin(clamp(n.z, -1., 1.)) / 3.14159); }
float cloud(vec3 n) { vec3 w = n * 2.6 + .55 * vec3(fbm3(n * 2.1 + time * .004), fbm3(n * 2.1 + 9.), fbm3(n * 2.1 + 4.)); float band = .06 * cos(asin(clamp(n.z, -1., 1.)) * 6.); return smoothstep(.53, .8, fbm3(w * vec3(1., 1., 1.7) + vec3(time * .006, 0., 0.)) + band); }
float relief(vec3 n, float hill) { return fbm3(n * 34.) * .35 + hill * (fbm3(n * 58.) * 1.5 + .5); }
void main() {
  vec2 q = (uv * 2. - 1.) * lens; vec3 d = normalize(ahead + right * q.x + above * q.y);
  float b = dot(eye, d), h = b * b - dot(eye, eye) + 1.;
  // Space, stars, and the air glowing round the edge of the world.
  vec2 st = vec2(atan(d.y, d.x) * 60., asin(d.z) * 60.), id = floor(st); float s = hash(id); vec3 c = mix(vec3(.0015, .004, .009), vec3(.004, .012, .024), uv.y);
  if (s > .955) c += vec3(1., .94, .84) * smoothstep(.13, .0, length(fract(st) - .5 - .3 * (vec2(hash(id + 3.), hash(id + 5.)) - .5))) * (.25 + 5. * (s - .955)) * (.75 + .25 * sin(time * 2. + s * 900.));
  float miss = length(eye - d * b), day; vec3 close = normalize(eye - d * b); day = smoothstep(-.35, .55, dot(close, sun));
  c += vec3(.16, .42, 1.) * day * exp(-max(0., miss - 1.) * 30.) * .6 * step(b, 0.);
  if (h > 0. && b < 0.) {
    float t = -b - sqrt(h); vec3 n = normalize(eye + d * t); vec2 m = place(n);
    float wob = fbm3(n * 60.) - .5, fine = fbm3(n * 190.) - .5; vec2 j = m + vec2(wob, fbm3(n * 60. + 20.) - .5) * vec2(.0022, .0036) + fine * .0008;
    vec4 f = texture2D(facts, j); float land = smoothstep(.42, .58, f.r), hill = f.b, sea = 1. - land;
    float sunny = dot(n, sun), light = smoothstep(-.12, .35, sunny), e = .006; vec3 tx = normalize(cross(vec3(0., 0., 1.), n)), ty = cross(n, tx);
    float r0 = relief(n, hill), rx = relief(normalize(n + tx * e), hill), ry = relief(normalize(n + ty * e), hill);
    vec3 bump = normalize(n - (tx * (rx - r0) + ty * (ry - r0)) * 4.5);
    vec3 tone = texture2D(tones, m + wob * .02).rgb; tone *= tone; tone = mix(vec3(dot(tone, vec3(.3, .6, .1))), tone, .74); tone = mix(tone, vec3(.23, .17, .1), hill * .55); tone = mix(tone, vec3(.8, .84, .88), smoothstep(.62, .95, hill * (.6 + fbm3(n * 58.))));
    vec3 ground = tone * (.62 + .8 * fbm3(n * 24.)) * (max(0., dot(bump, sun)) * 1.75 + .02);
    // Shallow water glows beside the coasts; the open sea is dark and glitters toward the sun.
    float shelf = smoothstep(.05, .45, f.g + wob * .1); vec3 water = mix(vec3(.004, .021, .05), vec3(.02, .15, .17), shelf * shelf) * (max(0., sunny) * 2. + .03) * (.8 + .4 * fbm3(n * 9.));
    vec3 wave = normalize(n + .035 * (vec3(noise3(n * 150. + time * .5), noise3(n * 150. + 7. - time * .4), noise3(n * 150. + 13.)) - .5)); float g = max(0., dot(reflect(d, wave), sun)); water += vec3(1., .8, .52) * (pow(g, 26.) * .2 + pow(g, 190.) * 1.3);
    c = mix(water, ground, land); c += vec3(.9, .95, 1.) * exp(-pow((f.r - .3) / .16, 2.)) * .07 * light;
    float k = cloud(n), shade = cloud(normalize(n + sun * .016)); c *= 1. - .5 * shade; c = mix(c, vec3(1., .98, .95) * (max(0., sunny) * 1.55 + .04) * (.72 + .4 * k), k * .86);
    float rim = pow(1. - max(0., dot(n, -d)), 4.); c = mix(c, vec3(.22, .5, 1.) * (light * 1.15 + .02), rim * .72);
    c += vec3(1., .38, .12) * exp(-pow((sunny - .02) / .1, 2.)) * .05;
  }
  gl_FragColor = vec4(finish(c), 1.);
}`;
const SHIP_V = 'attribute vec3 pos, nor, col; uniform mat4 view; uniform vec3 at_, east, north, up_; uniform float big, roll; varying vec3 N, C; varying float Z; void main() { vec3 p = pos; float c = cos(roll), s = sin(roll); p.xz = vec2(p.x * c - p.z * s, p.x * s + p.z * c); vec3 q = at_ + (east * p.x + north * p.y + up_ * p.z) * big; N = east * nor.x + north * nor.y + up_ * nor.z; C = col; Z = pos.z; gl_Position = view * vec4(q, 1.); }';
const SHIP_F = `varying vec3 N, C; varying float Z; ${COMMON} void main() { vec3 n = normalize(N); float l = abs(dot(n, sun)) * .6 + max(0., dot(n, sun)) * .7; gl_FragColor = vec4(finish(C * (l * 1.9 + .42) * smoothstep(-1.4, .4, Z + 1.)), 1.); }`;
const LINE_V = 'attribute vec3 pos, side; attribute float k; uniform mat4 view; uniform float wide, lift; varying float K; void main() { K = k; gl_Position = view * vec4(pos * lift + side * wide, 1.); }';
const LINE_F = 'varying float K; uniform float upto, dashed; uniform vec4 tint; void main() { if (dashed > .5 ? (K < upto || fract(K * .5) > .45) : K > upto) discard; gl_FragColor = tint; }';

// A three-masted whaler, bow toward +y, about two units long.
function shipMesh(g) {
  const o = [], tri = (a, b, c, col, n) => { if (!n) { const u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map(v => v / l); } for (const p of [a, b, c]) o.push(...p, ...n, ...col); }, quad = (a, b, c, d, col) => { tri(a, b, c, col); tri(a, c, d, col); };
  const ribs = [[-1, .17, .34], [-.8, .23, .27], [-.4, .27, .2], [.1, .27, .2], [.55, .22, .24], [.85, .11, .3], [1.02, .01, .36]], dark = [.05, .035, .025], band = [.62, .56, .45], deck = [.42, .28, .15];
  for (let i = 0; i < ribs.length - 1; i++) for (const s of [-1, 1]) { const [y, w, z] = ribs[i], [Y, V, Z] = ribs[i + 1]; quad([s * w * .55, y, -.12], [s * V * .55, Y, -.12], [s * V, Y, Z - .12], [s * w, y, z - .12], dark); quad([s * w, y, z - .12], [s * V, Y, Z - .12], [s * V, Y, Z - .06], [s * w, y, z - .06], band); quad([s * w, y, z - .06], [s * V, Y, Z - .06], [s * V, Y, Z], [s * w, y, z], dark); tri([0, y, z - .05], [s * w, y, z - .05], [s * V, Y, Z - .05], deck, [0, 0, 1]); tri([0, y, z - .05], [s * V, Y, Z - .05], [0, Y, Z - .05], deck, [0, 0, 1]); }
  quad([-.17, -1, -.1], [.17, -1, -.1], [.17, -1, .34], [-.17, -1, .34], dark);
  const pole = (a, b, r) => { for (const [x, y] of [[r, 0], [0, r]]) quad([a[0] - x, a[1] - y, a[2]], [a[0] + x, a[1] + y, a[2]], [b[0] + x * .5, b[1] + y * .5, b[2]], [b[0] - x * .5, b[1] - y * .5, b[2]], [.2, .12, .06]); };
  pole([0, .95, .33], [0, 1.5, .55], .02);
  const cloth = [.93, .87, .74];
  [[-.62, 1.45], [.02, 1.75], [.6, 1.6]].forEach(([y, top]) => {
    pole([0, y, .1], [0, y, top], .022);
    for (const [z0, z1, w0, w1] of [[.34, .82, .46, .42], [.86, 1.22, .4, .32], [1.25, 1.52, .3, .22]]) { if (z1 > top) continue; const n = 5, P = (i, j) => { const u = i / n * 2 - 1, v = j / n, w = mix(w0, w1, v); return [u * w, y + .03 + .15 * (1 - u * u * .6) * Math.sin(Math.PI * (.12 + v * .82)), mix(z0, z1, v)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) quad(P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1), cloth); }
  });
  tri([0, .66, 1.3], [0, 1.45, .56], [.05, .8, .5], cloth); tri([0, .66, 1.05], [0, 1.2, .48], [.04, .75, .42], cloth); quad([0, -.68, .42], [.06, -1.12, .46], [.06, -1.0, .9], [0, -.66, 1.0], cloth);
  return g.mesh(o, [['pos', 3], ['nor', 3], ['col', 3]]);
}

// Which way the view faces at each stop, in degrees west of north, to keep land in sight.
const FACE = {nantucket: 40, cape: 12, indian: 30, sunda: 0, pacific: 45, japan: 38};
// route: {track: unit vectors, mark: index of each waypoint, stops, names}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const vec = (lo, la) => [Math.cos(la * D) * Math.cos(lo * D), Math.cos(la * D) * Math.sin(lo * D), Math.sin(la * D)], where = v => [Math.atan2(v[1], v[0]) / D, Math.asin(v[2]) / D];
const along = (track, p) => { const i = clamp(Math.floor(p), 0, track.length - 2), f = clamp(p - i, 0, 1); return unit(track[i].map((v, j) => mix(v, track[i + 1][j], f))); };
export const VOYAGE = {whole: 72, stops: ['nantucket', 'cape', 'indian', 'sunda', 'pacific', 'japan']};

// From far off when looking at the whole; low over the water, with the horizon in sight, at a stop.
function pose(eye, near, spin, key, fov, w, h) {
  const z = smooth(near), free = Math.min(1, Math.hypot(...spin) / 40), low = z * (1 - free), tall = w < h * 1.2, dist = mix(tall ? 4.6 : 3.75, tall ? 2.1 : 1.56, z);
  const down = vec(eye[0] + spin[0], clamp(eye[1] * mix(.75, 1, z) + spin[1], -84, 84)), pole = unit([0, 1, 2].map(i => (i === 2 ? 1 : 0) - down[i] * down[2])), side = cross(pole, down), b = (key ? FACE[key] : 0) * D, ahead = pole.map((v, i) => v * Math.cos(b) + side[i] * -Math.sin(b)), back = 24 * low * D;
  const E = down.map((v, i) => (v * Math.cos(back) - ahead[i] * Math.sin(back)) * dist), look = down.map((v, i) => (v + ahead[i] * .06 * low) * mix(0, 1.03, low));
  return {E, z, low, tall, fov, cam: camera(E, look, fov, w, h, .02, 12, unit(ahead.map((v, i) => v + down[i] * low)))};
}

function painter(world, track) {
  const g = gpu(), {gl} = g, sphere = g.program(SCREEN, GLOBE), hull = g.program(SHIP_V, SHIP_F), rope = g.program(LINE_V, LINE_F), screen = screenMesh(g), ship = shipMesh(g), end = track.length - 1;
  paint(world).forEach((c, i) => g.texture(i, c, true));
  const sides = track.map((p, i) => unit(cross(unit(track[Math.min(end, i + 1)].map((v, j) => v - track[Math.max(0, i - 1)][j])), p))), strip = [];
  for (let i = 0; i < end; i++) for (const [n, s] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]]) strip.push(...track[i + n], ...sides[i + n].map(v => v * s), i + n);
  const line = g.mesh(strip, [['pos', 3], ['side', 3], ['k', 1]]);
  // A plain ball in the depth buffer, so the route and ship go behind the world.
  const ball = g.mesh(Array.from({length: 48 * 96}, (_, n) => { const i = n % 96, j = Math.floor(n / 96), P = (a, b) => vec(a * 3.75 - 180, b * 3.75 - 90).map(v => v * .9995); return [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j), P(i + 1, j + 1), P(i, j + 1)].flat(); }).flat(), [['pos', 3]]), mask = g.program('attribute vec3 pos; uniform mat4 view; void main() { gl_Position = view * vec4(pos, 1.); }', 'void main() { gl_FragColor = vec4(0.); }');
  let head = null;
  return (p, pos, t, ease, W, H) => {
    const {E, z, low, tall, fov, cam} = p, view = cam.matrix, here = along(track, pos), sun = unit(cam.right.map((v, i) => v * -.62 + cam.up[i] * .5 - cam.ahead[i] * mix(.75, .3, low)));
    g.fit(W, H); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
    sphere.set({facts: 0, tones: 1, eye: E, right: cam.right, above: cam.up, ahead: cam.ahead, lens: [Math.tan(fov / 2) * W / H, Math.tan(fov / 2)], mid: unit(E.slice(0, 2)), sun, time: t}); sphere.draw(screen);
    gl.enable(gl.DEPTH_TEST); gl.colorMask(false, false, false, false); mask.set({view}); mask.draw(ball); gl.colorMask(true, true, true, true);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); const thin = mix(.0075, .0042, z) * (tall ? 1.3 : 1);
    rope.set({view, wide: thin * .55, lift: 1.004, upto: pos, dashed: 1, tint: [1, 1, 1, .75]}); rope.draw(line); rope.set({wide: thin, lift: 1.005, dashed: 0, tint: [.97, .93, .2, 1]}); rope.draw(line);
    if (dot(here, E) > 1) {
      const i = clamp(Math.round(pos), 1, end - 1), go = unit(track[Math.min(end, i + 2)].map((v, j) => v - track[Math.max(0, i - 2)][j])); head = head ? unit(head.map((v, j) => mix(v, go[j], ease))) : go;
      // Seen from far above, the ship leans up the page so its sails still show.
      const mast = unit(here.map((v, j) => v + cam.up[j] * 1.5 * (1 - low))), lean = dot(head, mast), north = unit(head.map((v, j) => v - mast[j] * lean)), east = cross(north, mast);
      hull.set({view, at_: here.map(v => v * 1.004), east, north, up_: mast, big: mix(.1, .055, z) * (tall ? 1.25 : 1), roll: Math.sin(t * 1.3) * .09, sun, time: t}); hull.draw(ship);
    }
    return g.canvas;
  };
}
// Every picture in the set, for tools/3d-frames.js.
export function* globeFrames(world, {track, mark, stops}) {
  const paint = painter(world, track), one = (pos, key, t) => paint(pose(where(along(track, pos)), key ? 1 : 0, [0, 0], key, FRAME.fov, FRAME.w, FRAME.h), pos, t, 1, FRAME.w, FRAME.h);
  for (let i = 0; i < VOYAGE.whole; i++) yield [`whole-${i}`, one(i / (VOYAGE.whole - 1) * (track.length - 1), null, i * .15)];
  for (const s of VOYAGE.stops) yield [`${s}-0`, one(mark[stops[s]], s, 3)];
}

// solid: draw live in 3D. Otherwise show the prepared pictures.
export const globe = (world, route, tag, solid) => ctx => {
  const {track, mark, stops, names} = route, draw = solid && painter(world, track), show = !solid && reel(ctx, 'voyage', () => s.redraw?.()), end = track.length - 1;
  let w, h, key = null, pos = 0, target = null, hold = null, eye = [-60, 25], spin = [0, 0], want = [0, 0], near = 0, last = 0;
  const s = {
    size(W, H) { w = W; h = H; },
    focus(k) { key = k; target = k ? mark[stops[k]] : null; hold = null; want = [0, 0]; },
    settle() { if (target !== null) pos = target; eye = where(along(track, pos)); near = key ? 1 : 0; spin = want.slice(); },
    control: {label: 'Voyage', min: 0, max: 1000, get: () => pos / end * 1000, set: v => { hold = v / 1000 * end; key = null; target = null; }},
    drag(x, y, dx, dy) { want = [want[0] - dx * .3, clamp(want[1] + dy * .3, -70, 70)]; if (!solid) want[0] = clamp(want[0], -25, 25); },
    nudge(dx, dy) { s.drag(0, 0, -dx * 26, -dy * 26); },
    draw(t, moving, sharp) {
      const dt = clamp(t - last, 0, .1), k = moving ? 1 - Math.exp(-dt * 2) : 0; last = t;
      if (hold !== null) pos = hold; else if (moving) { if (target !== null) { const gap = target - pos; pos += clamp(gap * 1.6, -90, 90) * dt; if (Math.abs(gap) < .02) pos = target; } else pos = pos >= end ? 0 : Math.min(end, pos + dt * 13); }
      const [lo, la] = where(along(track, pos)), f = hold !== null ? (moving ? .25 : 1) : k;
      eye[0] += ((lo - eye[0] + 540) % 360 - 180) * f; eye[1] += (la - eye[1]) * f; near += ((key ? 1 : 0) - near) * k * .8; spin = spin.map((v, i) => v + (want[i] - v) * (moving ? Math.min(1, dt * 8) : 1));
      let p, place = q => q, over = () => {};
      if (solid) { p = pose(eye, near, spin, key, 34 * D, w, h); ctx.drawImage(draw(p, pos, t, moving ? Math.min(1, dt * 3) : 1, w * sharp, h * sharp), 0, 0, w, h); }
      else {
        // At a stop, sail there across the whole globe first, then close in.
        const there = key && Math.abs(target - pos) < 6, n = VOYAGE.whole, at = pos / end * (n - 1); ({place, over} = there ? show(key, 1, 0, w, h, want, t, moving) : show('whole', n, hold === null ? at : Math.round(at), w, h, want, t, moving));
        p = pose(there ? where(track[target]) : where(along(track, Math.round(at) / (n - 1) * end)), there ? 1 : 0, [0, 0], there ? key : null, FRAME.fov, FRAME.w, FRAME.h);
      }
      const size = w < 560 ? 13 : 14, {E, cam, z} = p;
      for (const s in stops) {
        const v = track[mark[stops[s]]]; if (dot(v, E) <= 1) continue; const q = place(cam.see(v.map(c => c * 1.004))); if (!q || q[0] < 40 || q[0] > w - 40 || q[1] < 20 || q[1] > h - 20) continue;
        const on = key === s;
        ctx.fillStyle = on ? YELLOW : '#fff'; ctx.beginPath(); ctx.arc(q[0], q[1], on ? 6 : 4.5, 0, 7); ctx.fill(); ctx.strokeStyle = '#04141c'; ctx.lineWidth = 2; ctx.stroke();
        tag(ctx, names[s], clamp(q[0], 70, w - 70), clamp(q[1] + (on ? 32 : s === 'sunda' || s === 'pacific' ? 24 : -22), 14, h - 14), {on, size: on ? size + 1 : size});
      }
      over();
    }
  };
  return s;
};
