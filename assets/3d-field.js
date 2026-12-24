// Waterloo in 3D. Metres east and north of La Haye Sainte. The ground's height and the men are
// exaggerated so the ridge and the troops can be read at a glance.
import {clamp, YELLOW, label} from './scenes.js?v=20261225q';
import {gpu, NOISE, SCREEN, screenMesh, camera, mix, reel, FRAME} from './3d-tools.js?v=20261225q';

const SPAN = 4200, D = Math.PI / 180;
const ridge = x => 270 + (x > 2000 ? 540 + (x - 2000) * .08 : x * .27) - Math.max(0, -x - 500) * .12;
const height = (x, y) => 110 * (Math.exp(-(((y - ridge(x)) / 260) ** 2)) + .85 * Math.exp(-(((y + 1050 - x * .1) / 330) ** 2)) + .16 * Math.sin(x / 390 + 1) * Math.cos(y / 330) + .05 * Math.sin(x / 130) * Math.sin(y / 140));
const GROUND = `
float ridge(float x) { return 270. + (x > 2000. ? 540. + (x - 2000.) * .08 : x * .27) - max(0., -x - 500.) * .12; }
float height(vec2 p) { float a = (p.y - ridge(p.x)) / 260., b = (p.y + 1050. - p.x * .1) / 330.; return 110. * (exp(-a * a) + .85 * exp(-b * b) + .16 * sin(p.x / 390. + 1.) * cos(p.y / 330.) + .05 * sin(p.x / 130.) * sin(p.y / 140.)); }`;
const AIR = `${NOISE}
uniform vec3 eye; uniform float time;
const vec3 SUN = normalize(vec3(-.62, .38, .42));
vec3 sky(vec3 d) {
  float up = max(d.z, 0.), s = max(dot(d, SUN), 0.);
  vec3 c = mix(vec3(.86, .74, .56), vec3(.36, .5, .66), smoothstep(0., .34, up)) + vec3(.5, .3, .1) * pow(s, 7.) + vec3(1., .85, .5) * pow(s, 90.) * .5;
  float az = atan(d.x, d.y), bank = fbm(vec2(az * 5. + time * .004, up * 48.)); c = mix(c, vec3(.5, .49, .53), smoothstep(.4, .66, bank) * smoothstep(.0, .014, up) * smoothstep(.2, .06, up) * .8); c += vec3(.28, .2, .08) * smoothstep(.5, .36, bank) * smoothstep(.12, .03, up) * smoothstep(.0, .03, up) * s;
  vec2 q = d.xy / (up + .16) * 1.1 + vec2(time * .006, 0.); float cloud = smoothstep(.42, .78, fbm(q * vec2(1.1, 2.))), lit = fbm(q * vec2(1.1, 2.) + SUN.xy * .22);
  return mix(c, mix(vec3(.45, .46, .5), vec3(1., .9, .74), smoothstep(.75, .35, lit)), cloud * smoothstep(.0, .16, up) * .9);
}
vec3 haze(vec3 c, vec3 p) { vec3 v = p - eye; float d = length(v); float f = 1. - exp(-pow(d / 5600., 1.7)); return mix(c, sky(normalize(vec3(v.xy, max(v.z, d * .012)))), f); }
vec3 finish(vec3 c) { c = c * (1.06 + .1 * c); return pow(clamp(c / (1. + .18 * c), 0., 1.), vec3(.94)); }`;

// Troops: [group, x, y, turn, files, ranks, spacing]. Groups 4 to 7 are d'Erlon's divisions.
const START = [[330, -830], [610, -790], [890, -750], [1170, -700]], END = [[175, 60], [420, 125], [675, 190], [945, 215]];
function formations() {
  const f = [];
  for (let i = 0; i < 9; i++) { const x = -820 + i * 215; f.push([1, x, ridge(x) + 185, .26, 17, 4, 10.5]); }
  for (let i = 0; i < 3; i++) f.push([2, -1235 + (i - 1) * 215, -440 + i * 45, .2, 16, 4, 10.5]);
  for (let i = 0; i < 3; i++) f.push([3, 1080 + i * 215, 690 + i * 62, .27, 16, 4, 10.5]);
  START.forEach((s, i) => { for (let n = 0; n < 3; n++) f.push([4 + i, s[0], s[1] - n * 78, 0, 15, 5, 10.5]); });
  for (let i = 0; i < 6; i++) f.push([8, -1500 + i * 230, -1330 + i * 26, .1, 15, 3, 11]);
  for (let i = 0; i < 4; i++) f.push([8, -120 + i * 210, -1680, .05, 15, 4, 11]);
  return f;
}
const COATS = {1: [.62, .07, .08], 2: [.66, .05, .07], 3: [.16, .22, .5], 4: [.1, .17, .47], 8: [.1, .17, .42]};

function build(g) {
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const solid = [], shade = [], plate = [];
  // Corner: where the thing stands, offset from there, normal, colour, group.
  const put = (to, a, l, n, c, q) => to.push(a[0], a[1], l[0], l[1], l[2], n[0], n[1], n[2], c[0], c[1], c[2], q);
  const face = (a, p, n, c, q) => { for (const i of p.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) put(solid, a, p[i], n, c, q); };
  const box = (a, turn, [x0, x1], [y0, y1], [z0, z1], c, q, taper = 1, top = true) => {
    const co = Math.cos(turn), si = Math.sin(turn), at = (x, y, z) => [x * co - y * si, x * si + y * co, z], k = (z, v, m) => z === z1 ? m + (v - m) * taper : v, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, P = (x, y, z) => at(k(z, x, mx), k(z, y, my), z);
    for (const [A, B, n] of [[[x0, y0], [x1, y0], [0, -1]], [[x1, y0], [x1, y1], [1, 0]], [[x1, y1], [x0, y1], [0, 1]], [[x0, y1], [x0, y0], [-1, 0]]]) face(a, [P(...A, z0), P(...B, z0), P(...B, z1), P(...A, z1)], at(...n, .15), c, q);
    if (top) face(a, [P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], [0, 0, 1], c, q);
  };
  const shadow = (a, wide, long, turn = 0, q = 0, x = 0, y = 0) => { const s = [.85, -.52], p = [-s[1] * wide / 2, s[0] * wide / 2]; const c = [[x + p[0], y + p[1]], [x - p[0], y - p[1]], [x - p[0] + s[0] * long, y - p[1] + s[1] * long], [x + p[0] + s[0] * long, y + p[1] + s[1] * long]]; for (const i of [0, 1, 2, 0, 2, 3]) put(shade, a, [...c[i], 1.2], [0, 0, i > 1 ? .25 : 1], [.06, .05, .03], q); };
  const man = (x, y, turn, q) => {
    const a = [x, y], coat = COATS[q > 4 && q < 8 ? 4 : q], v = .85 + rnd() * .3, c = coat.map(k => k * v), out = turn + (rnd() - .5) * .2;
    box(a, out, [-2.1, 2.1], [-1.3, 1.3], [0, 7.5], q > 3 ? [.78, .75, .68] : [.5, .5, .5], q, 1, false);
    box(a, out, [-2.5, 2.5], [-1.7, 1.7], [7, 14], c, q, 1.15);
    box(a, out, [-1.3, 1.3], [-1.3, 1.3], [14, 20.5], [.1, .09, .09], q, 1.2);
    // Shouldered musket.
    const s = [2.6, 0], co = Math.cos(out), si = Math.sin(out), e = [s[0] * co, s[0] * si]; face(a, [[e[0] - .4, e[1], 8], [e[0] + .4, e[1], 8], [e[0] + .4, e[1], 25], [e[0] - .4, e[1], 25]], [0, -1, .5], [.62, .6, .58], q);
    shadow(a, 4.5, 24, 0, q);
  };
  for (const [q, x, y, turn, files, ranks, gap] of formations()) {
    const co = Math.cos(turn), si = Math.sin(turn), W = files * gap, H = ranks * gap;
    for (let i = 0; i < files; i++) for (let j = 0; j < ranks; j++) { const u = (i - (files - 1) / 2) * gap + (rnd() - .5) * 2.4, v = (j - (ranks - 1) / 2) * gap + (rnd() - .5) * 2.4; man(x + u * co - v * si, y + u * si + v * co, turn, q); }
    const m = 16, n = 8; for (let i = 0; i < n; i++) { const u0 = -W / 2 - m + (W + 2 * m) * i / n, u1 = -W / 2 - m + (W + 2 * m) * (i + 1) / n, v = H / 2 + m; const c = [[u0, -v], [u1, -v], [u1, v], [u0, v]].map(([u, w]) => [u * co - w * si, u * si + w * co, 2.2]); for (const k of [0, 1, 2, 0, 2, 3]) put(plate, [x, y], c[k], [0, 0, 1], [1, .92, .2], q); }
    // A tricolour, or a red and white colour for the Allies, in the middle of the front rank.
    if (q !== 8 || rnd() > .5) { const a = [x - si * H / 2, y + co * H / 2]; box(a, 0, [-.6, .6], [-.6, .6], [0, 50], [.3, .22, .12], q); (q > 3 ? [[.12, .2, .6], [.95, .93, .88], [.8, .1, .12]] : q === 3 ? [[.95, .5, .1], [.95, .93, .88], [.12, .2, .6]] : [[.95, .93, .88], [.75, .08, .1], [.95, .93, .88]]).forEach((c, i) => { for (const n of [-1, 1]) face(a, [[1 + i * 8, i % 2 * 2 * n * .1, 30], [9 + i * 8, (i + 1) % 2 * 2, 29], [9 + i * 8, (i + 1) % 2 * 2, 47], [1 + i * 8, i % 2 * 2, 48]], [0, n, .4], c, q); }); }
  }
  const house = (x, y, turn, l, w, h, wall = [.86, .8, .7]) => {
    const a = [x, y]; box(a, turn, [-l / 2, l / 2], [-w / 2, w / 2], [-12, h], wall, 0, 1, false);
    const co = Math.cos(turn), si = Math.sin(turn), at = (u, v, z) => [u * co - v * si, u * si + v * co, z], r = h + w * .5, e = 2.5, roof = [.52 + rnd() * .1, .24, .15];
    for (const s of [-1, 1]) { face(a, [at(-l / 2 - e, s * (w / 2 + e), h - 2), at(l / 2 + e, s * (w / 2 + e), h - 2), at(l / 2 + e, 0, r), at(-l / 2 - e, 0, r)], at(0, s * .7, .7), roof, 0); face(a, [at(s * l / 2, -w / 2, h), at(s * l / 2, w / 2, h), at(s * l / 2, 0, r)], at(s, 0, 0), wall, 0); }
    for (let i = -1; i < 2; i++) for (const s of [-1, 1]) face(a, [at(i * l * .28 - 3, s * (w / 2 + .3), 7), at(i * l * .28 + 3, s * (w / 2 + .3), 7), at(i * l * .28 + 3, s * (w / 2 + .3), 15), at(i * l * .28 - 3, s * (w / 2 + .3), 15)], at(0, s, 0), [.2, .17, .15], 0);
    shadow(a, Math.max(l, w) * .8, h * 1.9, 0);
  };
  const wall = (x, y, turn, l) => box([x, y], turn, [-l / 2, l / 2], [-2, 2], [-14, 13], [.72, .56, .45], 0);
  // Hougoumont: walled yard and garden. Then the other farms.
  house(-1240, -770, 0, 92, 30, 26); house(-1285, -815, 1.57, 80, 26, 24, [.75, .5, .38]); house(-1195, -815, 1.57, 74, 26, 28); house(-1240, -862, 0, 60, 26, 24, [.75, .5, .38]); box([-1212, -790], 0, [-7, 7], [-7, 7], [0, 44], [.86, .8, .7], 0); box([-1212, -790], 0, [-8, 8], [-8, 8], [44, 66], [.3, .3, .34], 0, .05);
  wall(-1085, -745, 0, 200); wall(-1085, -875, 0, 200); wall(-985, -810, 1.57, 130);
  house(-26, 22, 0, 66, 24, 24); house(-46, -16, 1.57, 62, 24, 26); house(-20, -52, 0, 58, 22, 22, [.75, .5, .38]); wall(12, -14, 1.57, 74);
  house(1270, 500, .2, 72, 26, 26); house(1312, 455, 1.7, 66, 24, 24, [.75, .5, .38]); house(1232, 452, 1.7, 54, 24, 22); house(1420, 440, .3, 50, 22, 20); house(1130, 500, 0, 46, 22, 20);
  house(170, -1060, 0, 60, 24, 24); house(214, -1096, 1.57, 48, 22, 22);
  for (let i = 0; i < 16; i++) house(1250 + (rnd() - .5) * 420, -1830 + (rnd() - .5) * 320, rnd() * 3, 44 + rnd() * 30, 22, 20 + rnd() * 8, rnd() > .5 ? [.75, .5, .38] : [.86, .8, .7]);
  for (let i = 0; i < 14; i++) house(-90 + (rnd() - .5) * 190, 1050 + i * 48, rnd() > .5 ? 0 : 1.57, 44 + rnd() * 24, 22, 20 + rnd() * 8, rnd() > .5 ? [.75, .5, .38] : [.86, .8, .7]);
  box([-60, 1500], 0, [-14, 14], [-14, 14], [0, 60], [.8, .74, .66], 0); box([-60, 1500], 0, [-12, 12], [-12, 12], [60, 84], [.33, .36, .4], 0, .1);
  const tree = (x, y, s) => {
    s *= 1.15;
    const a = [x, y], c0 = [.2 + rnd() * .1, .29 + rnd() * .09, .1], R = 5, L = 6; box(a, 0, [-1.6 * s, 1.6 * s], [-1.6 * s, 1.6 * s], [-4, 14 * s], [.27, .2, .12], 0, 1, false);
    for (const [ox, oy, oz, r] of [[0, 0, 26, 14], [7, 3, 21, 10], [-6, -5, 20, 11]]) {
      const P = (i, j) => { const f = i / R * Math.PI, u = j / L * 6.283 + i * .5, k = r * s * (1 + .16 * Math.sin(j % L * 2.4 + i * 1.7 + x)); return [[ox * s + Math.sin(f) * Math.cos(u) * k, oy * s + Math.sin(f) * Math.sin(u) * k, oz * s + Math.cos(f) * k * .95], [Math.sin(f) * Math.cos(u), Math.sin(f) * Math.sin(u), Math.cos(f)]]; };
      for (let i = 0; i < R; i++) for (let j = 0; j < L; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) put(solid, a, q[k][0], q[k][1], c0.map(v => v * (.62 + .5 * (q[k][1][2] * .5 + .5))), 0); }
    }
    shadow(a, 24 * s, 46 * s, 0);
  };
  const wood = (x, y, n, s) => { for (let i = 0; i < n; i++) tree(x + (rnd() - .5) * s, y + (rnd() - .5) * s, .85 + rnd() * .6); };
  wood(-1190, -1110, 46, 390); wood(1570, 400, 20, 380); wood(1700, -1500, 26, 520); wood(-1900, 900, 30, 600); wood(300, 1900, 34, 900); wood(-2300, -500, 24, 700); wood(2500, 200, 26, 800);
  for (let i = 0; i < 26; i++) tree(-22 + i * .1, 420 + i * 62, .8); for (let i = 0; i < 16; i++) tree(-840 + i * 14 - 60, -640 - i * 5, .55);
  // Guns on both ridges.
  const guns = []; for (let i = 0; i < 16; i++) guns.push([170 + i * 74, -905 + i * 8, 0]); for (let i = 0; i < 13; i++) { const x = -720 + i * 135; if (Math.abs(x) > 40) guns.push([x, ridge(x) + 12, Math.PI]); }
  for (const [x, y, turn] of guns) { const a = [x, y]; box(a, turn, [-1.5, 1.5], [-13, 11], [7.5, 11], turn ? [.45, .38, .2] : [.3, .26, .16], 0); for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const p = i => [s * 5.5, Math.cos(i / 8 * 6.283) * 7, 7 + Math.sin(i / 8 * 6.283) * 7]; face(a, [[s * 5.5, 0, 7], p(k), p(k + 1)], [s, 0, .3], k % 2 ? [.33, .24, .14] : [.4, .3, .18], 0); } shadow(a, 12, 18, 0); }
  const smoke = []; guns.forEach(([x, y, turn], i) => { for (let n = 0; n < 5; n++) for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) smoke.push(x, y + (turn ? -16 : 16), u, v, (i * .377 + (turn ? .5 : 0)) % 1, n, turn ? -1 : 1); });
  const N = 210, land = []; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) land.push(((i + u) / N * 2 - 1) * SPAN, ((j + v) / N * 2 - 1) * SPAN);
  const F = [['anchor', 2], ['local', 3], ['nor', 3], ['col', 3], ['unit', 1]];
  return {solid: g.mesh(solid, F), shade: g.mesh(shade, F), plate: g.mesh(plate, F), smoke: g.mesh(smoke, [['at', 2], ['corner', 2], ['seed', 1], ['nth', 1], ['side', 1]]), land: g.mesh(land, [['pos', 2]])};
}

// The farmland, painted once from above.
function paintGround() {
  const n = 1024, a = document.createElement('canvas'); a.width = a.height = n; const x = a.getContext('2d'), im = x.createImageData(n, n), crops = [[176, 156, 94], [152, 148, 82], [116, 126, 68], [186, 168, 112], [134, 114, 76], [102, 116, 64], [160, 146, 88], [126, 132, 74]];
  const h = (i, j) => { const v = Math.sin(i * 12.9898 + j * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const X = (i / n * 2 - 1) * SPAN, Y = (1 - j / n * 2) * SPAN, u = X / 420 + .35 * Math.sin(Y / 610), row = Math.floor(u), v = Y / (250 + 110 * h(row, 5)) + h(row, 1) + .12 * Math.sin(X / 300), col = Math.floor(v), c = crops[Math.floor(h(row, col) * 8)], fu = u - row, fv = v - col;
    const edge = Math.min(fu, 1 - fu) * 420 < 6 || Math.min(fv, 1 - fv) * 260 < 5 ? .7 : 1, furrow = 1 + .05 * Math.sin((h(row, col) > .5 ? X : Y) / 4.2), k = (.93 + .14 * h(i, j)) * edge * furrow, o = 4 * (j * n + i);
    im.data[o] = c[0] * k; im.data[o + 1] = c[1] * k; im.data[o + 2] = c[2] * k; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0);
  const b = document.createElement('canvas'); b.width = b.height = 2048; const c = b.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(a, 0, 0, 2048, 2048);
  const at = (X, Y) => [(X / SPAN + 1) * 1024, (1 - Y / SPAN) * 1024], road = (pts, w) => { c.lineCap = c.lineJoin = 'round'; for (const [s, e] of [['rgba(78,62,32,.7)', 3], ['#cdb88a', 0], ['rgba(120,96,56,.5)', -w * .7]]) { c.strokeStyle = s; c.lineWidth = Math.max(.6, w + e); c.beginPath(); pts.forEach(p => c.lineTo(...at(...p))); c.stroke(); } };
  road(Array.from({length: 67}, (_, i) => -4200 + i * 127).map(X => [X, ridge(X) - 8]), 3.4); road([[-60, 4200], [-60, 2400], [-40, 1500], [0, 262], [14, 0], [150, -900], [190, -1080], [320, -3200], [360, -4200]], 5); road([[-40, 1100], [-700, 300], [-1190, -700], [-1330, -1300], [-1500, -4200]], 3); road([[1270, 480], [1100, 420], [900, 510]], 2.4); road([[1290, 420], [1500, -400], [1300, -1700]], 2.4);
  c.fillStyle = 'rgba(150,120,78,.75)'; for (const [X, Y, r] of [[-1240, -815, 17], [-20, -16, 14], [1275, 475, 17], [190, -1080, 11], [1250, -1830, 40]]) { c.beginPath(); c.ellipse(...at(X, Y), r, r * .9, 0, 0, 7); c.fill(); }
  c.fillStyle = 'rgba(86,112,44,.8)'; c.fillRect(...at(-1180, -750), 48, 30); c.fillStyle = 'rgba(56,66,28,.55)'; c.beginPath(); c.ellipse(...at(-1190, -1110), 52, 50, 0, 0, 7); c.fill();
  return b;
}

const LAND_V = `attribute vec2 pos; uniform mat4 view; varying vec3 P; ${GROUND} void main() { P = vec3(pos, height(pos)); gl_Position = view * vec4(P, 1.); }`;
const LAND_F = `varying vec3 P; uniform sampler2D ground; uniform float crest; ${AIR} ${GROUND}
void main() {
  vec2 p = P.xy; float d = distance(P, eye), e = 6. + d * .004;
  vec3 n = normalize(vec3(height(p - vec2(e, 0.)) - height(p + vec2(e, 0.)), height(p - vec2(0., e)) - height(p + vec2(0., e)), 2. * e));
  vec3 c = texture2D(ground, p / ${(SPAN * 2).toFixed(1)} + .5).rgb; c *= c;
  float near = exp(-d / 900.); c *= mix(1., .62 + .76 * fbm(p * .11), .75 * near + .2); c *= mix(1., .7 + .6 * noise(p * vec2(1.1, .35)), near * near);
  c *= .8 + .4 * fbm(p * .0032 + 4.);
  float cloud = smoothstep(.4, .66, fbm(p * .00055 - vec2(time * .012, 0.)));
  c *= vec3(2.75, 2.1, 1.35) * max(0., dot(n, SUN)) * mix(1., .16, cloud) + vec3(.4, .5, .68) * (.55 + .45 * n.z) * .66;
  // Smoke and damp lying in the low ground.
  c = mix(c, vec3(.62, .58, .52), smoothstep(62., 4., P.z) * smoothstep(.34, .72, fbm(p * .0021 - vec2(time * .02, 0.))) * .55 * smoothstep(300., 1500., d));
  float band = (p.y - ridge(p.x) + 34.) / 30.; c = mix(c, vec3(1.25, 1.1, .12), crest * exp(-band * band) * smoothstep(1900., 1500., abs(p.x - 100.)) * (.72 + .2 * sin(p.x * .012 - time * 2.4)));
  gl_FragColor = vec4(finish(haze(sqrt(max(c, 0.)), P)), 1.);
}`;
const THING_V = `attribute vec2 anchor; attribute vec3 local, nor, col; attribute float unit; uniform mat4 view; uniform vec2 march[4]; uniform float time, going; varying vec3 P, N, C; varying float U; ${GROUND}
void main() {
  vec2 a = anchor; float step_ = 0.;
  if (unit > 3.5 && unit < 7.5) { a += march[int(unit - 3.5)]; step_ = going * abs(sin(time * 5. + anchor.x * .7 + anchor.y * .31)) * 1.3; }
  vec2 q = a + local.xy; float flat_ = step(local.z, 3.) * step(.9, nor.z);
  P = vec3(q, height(mix(a, q, flat_)) + local.z + step_ * (1. - flat_)); N = nor; C = col; U = unit; gl_Position = view * vec4(P, 1.);
}`;
const THING_F = `varying vec3 P, N, C; varying float U; uniform vec2 hot; uniform float fade, pass_; ${AIR}
void main() {
  if (U > 3.5 && U < 7.5 && hash(floor(gl_FragCoord.xy)) > fade) discard;
  if (pass_ > 1.5) { if (U < hot.x || U > hot.y) discard; gl_FragColor = vec4(1., .93, .2, .62 + .12 * sin(time * 3.)); return; }
  if (pass_ > .5) { gl_FragColor = vec4(C, .5 * N.z * exp(-distance(P, eye) / 5200.)); return; }
  vec3 n = normalize(N), c = C * C; c *= vec3(2.7, 2.2, 1.6) * max(0., dot(n, SUN)) + vec3(.6, .7, .88) * (.62 + .38 * n.z);
  gl_FragColor = vec4(finish(haze(sqrt(c), P)), 1.);
}`;
const SMOKE_V = `attribute vec2 at, corner; attribute float seed, nth, side; uniform mat4 view; uniform vec3 right, above; uniform float time; varying vec2 Q; varying float A, S; varying vec3 P; ${GROUND}
void main() {
  float k = fract(time * .11 + seed) * 1.25 - nth * .012, life = clamp(k, 0., 1.); Q = corner; S = seed * 40. + nth * 7.;
  vec2 p = at + vec2(life * 90. + (fract(S * .37) - .5) * 34. * life, side * (nth * 7. + 46. * sqrt(life)));
  float r = 7. + 62. * pow(life, .6); P = vec3(p, height(p) + 9. + life * 40. + fract(S * .71) * 16. * life) + (right * corner.x + above * corner.y) * r;
  A = k < 0. || k > 1. ? 0. : pow(1. - life, 1.3) * .62; if (k > 0. && k < .02 && nth < .5) A = 2.; gl_Position = view * vec4(P, 1.);
}`;
const SMOKE_F = `varying vec2 Q; varying float A, S; varying vec3 P; ${AIR}
void main() { float r = length(Q); if (r > 1. || A <= 0.) discard; if (A > 1.) { gl_FragColor = vec4(1., .72, .25, 1. - r); return; } float n = fbm(Q * 1.6 + S); float a = A * smoothstep(1., .25, r + (n - .5) * .9); vec3 c = mix(vec3(.62, .6, .6), vec3(1., .95, .86), clamp(.55 + .4 * dot(Q, vec2(-.6, .7)) + (n - .5), 0., 1.)); gl_FragColor = vec4(haze(c, P), a); }`;
const SKY_F = `varying vec2 uv; uniform vec3 right, above, ahead; uniform vec2 lens; ${AIR} void main() { vec2 q = (uv * 2. - 1.) * lens; gl_FragColor = vec4(finish(sky(normalize(ahead + right * q.x + above * q.y))), 1.); }`;

const PLACES = {'La Haye Sainte': [-20, -16, 60], Hougoumont: [-1212, -790, 95], Papelotte: [1290, 470, 70], 'La Belle Alliance': [190, -1080, 60]};
// Where to stand for each phrase: point looked at, distance, bearing looked along (0 is north), tilt down.
const VIEWS = {
  '': [150, -120, 2700, 0, 15], infantry: [40, 330, 1250, 158, 12], ridge: [300, 330, 1330, -4, 0], left: [1290, 600, 1000, -28, 13], right: [-1160, -640, 1050, 24, 15], advance: [640, 0, 700, -16, 10], split: [330, 90, 1500, 10, 33]
};

// How many pictures of each view, and how far the advance has got in the first and last.
export const FIELD = {whole: [16, 0, 1], advance: [16, 0, 1], split: [10, 0, 1], infantry: [1, .45, .45], ridge: [1, 0, 0], left: [1, .45, .45], right: [1, .45, .45]};
const marching = go => START.flatMap((a, i) => [(END[i][0] - a[0]) * go * .92, (END[i][1] - a[1]) * go * .92]);
function pose(v, turn, fov, w, h) {
  const yaw = (v[3] + turn[0]) * D, tilt = clamp(v[4] + turn[1], -2, 80) * D, look = [v[0], v[1], height(v[0], v[1]) + 12], eye = [look[0] - Math.sin(yaw) * Math.cos(tilt) * v[2], look[1] - Math.cos(yaw) * Math.cos(tilt) * v[2], look[2] + Math.sin(tilt) * v[2]];
  eye[2] = Math.max(eye[2], height(eye[0], eye[1]) + 24);
  return {yaw, eye, fov, cam: camera(eye, look, fov, w, h, 12, 14000)};
}

function painter() {
  const g = gpu(), {gl} = g, land = g.program(LAND_V, LAND_F), thing = g.program(THING_V, THING_F), puff = g.program(SMOKE_V, SMOKE_F), above = g.program(SCREEN, SKY_F), screen = screenMesh(g), m = build(g);
  g.texture(0, (() => { const p = paintGround(), f = document.createElement('canvas'); f.width = f.height = 2048; const c = f.getContext('2d'); c.scale(1, -1); c.drawImage(p, 0, -2048); return f; })());
  gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  return (p, key, go, t, fade, going, W, H) => {
    const {cam, eye, fov} = p, air = {eye, time: t, view: cam.matrix}, hot = {infantry: [.5, 1.5], right: [1.5, 2.5], left: [2.5, 3.5], advance: [3.5, 7.5], split: [3.5, 7.5]}[key] || [99, 99];
    g.fit(W, H); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
    gl.depthMask(false); above.set({...air, right: cam.right, above: cam.up, ahead: cam.ahead, lens: [Math.tan(fov / 2) * W / H, Math.tan(fov / 2)]}); above.draw(screen); gl.depthMask(true);
    land.set({...air, ground: 0, crest: key === 'ridge' ? 1 : 0}); land.draw(m.land);
    const troops = {...air, march: marching(go), hot, fade, going};
    thing.set({...troops, pass_: 0}); thing.draw(m.solid);
    gl.enable(gl.BLEND); gl.depthMask(false); thing.set({...troops, pass_: 2}); thing.draw(m.plate); thing.set({...troops, pass_: 1}); thing.draw(m.shade);
    puff.set({...air, right: cam.right, above: cam.up}); puff.draw(m.smoke); gl.depthMask(true);
    return g.canvas;
  };
}
// Every picture in the set, for tools/3d-frames.js.
export function* fieldFrames() {
  const paint = painter();
  for (const key in FIELD) { const [n, from, to] = FIELD[key], view = VIEWS[key === 'whole' ? '' : key].slice(); for (let i = 0; i < n; i++) { const go = mix(from, to, i / Math.max(1, n - 1)), v = view.slice(); if (key === 'advance') v[1] = follow(go); yield [`${key}-${i}`, paint(pose(v, [0, 0], FRAME.fov, FRAME.w, FRAME.h), key, go, 3 + i * .5, 1, 0, FRAME.w, FRAME.h)]; } }
}
const follow = go => mix(-760, 130, go * .84) + 40;

// solid: draw live in 3D. Otherwise show the prepared pictures.
export const field = (tag, solid) => ctx => {
  const paint = solid && painter(), show = !solid && reel(ctx, 'waterloo', () => s.redraw?.());
  let w, h, key = null, now = null, turn = [0, 0], want = [0, 0], go = 0, rest = 0, held = false, last = 0;
  const aim = t => { const v = VIEWS[key || ''].slice(); if (!key) v[3] = 13 * Math.sin(t * .07); if (key === 'advance') v[1] = follow(go); if (w < h * 1.3) v[2] *= key === 'ridge' ? 1 : 1.45; return v; };
  const s = {
    size(W, H) { w = W; h = H; },
    focus(k) { if (k !== key) { want = [0, 0]; if (k === 'advance') { go = 0; rest = 0; held = false; } } key = k; },
    // Shown without motion, the columns stand part-way across.
    settle() { now = null; if (!held && go < .3) go = .5; },
    drag(x, y, dx, dy) { want = [want[0] - dx * .25, clamp(want[1] + dy * .15, -20, 45)]; if (!solid) want[0] = clamp(want[0], -25, 25); },
    nudge(dx, dy) { s.drag(0, 0, -dx * 32, -dy * 32); },
    control: {label: 'The advance', min: 0, max: 100, get: () => go * 100, set: v => { go = v / 100; held = true; }},
    draw(t, moving, sharp) {
      const dt = clamp(t - last, 0, .1); last = t;
      // The columns cross the valley, stand on the slope a while, then the advance begins again.
      if (moving && !held) { if (go < 1) go = Math.min(1, go + dt / 13); else if ((rest += dt) > 6) { go = 0; rest = 0; } }
      let p, place = q => q, over = () => {};
      if (solid) {
        const to = aim(t); if (!now) { now = to.slice(); turn = want.slice(); } const k = moving ? 1 - Math.exp(-dt * 1.9) : 0;
        now = now.map((v, i) => v + (to[i] - v) * k); turn = moving ? turn.map((v, i) => v + (want[i] - v) * Math.min(1, k * 4)) : want.slice();
        p = pose(now, turn, 34 * D, w, h);
        ctx.drawImage(paint(p, key, go, t, held ? 1 : clamp(Math.min(go * 25 + .02, (6 - rest) * 1.4), 0, 1), go < 1 && !held ? 1 : 0, w * sharp, h * sharp), 0, 0, w, h);
      } else {
        const set = key || 'whole', [n, from, to] = FIELD[set], v = VIEWS[key || ''].slice(); if (key === 'advance') v[1] = follow(go);
        ({place, over} = show(set, n, n < 2 ? 0 : held ? Math.round(go * (n - 1)) : go * (n - 1), w, h, want, t, moving));
        p = pose(v, [0, 0], FRAME.fov, FRAME.w, FRAME.h); if (n < 2) p.go = from;
      }
      const {eye, cam, yaw} = p, march = marching(p.go ?? go), narrow = w < 560, size = narrow ? 13 : 14, used = [];
      const name = (text, x, y, up, on) => {
        const p = place(cam.see([x, y, height(x, y) + up])); if (!p) return;
        for (let i = 1; i < 26; i++) { const f = i / 26, X = mix(eye[0], x, f), Y = mix(eye[1], y, f); if (height(X, Y) > mix(eye[2], height(x, y) + up, f)) return; }
        const half = text.length * size * .29 + 10; if (p[0] < half || p[0] > w - half || p[1] < 14 || p[1] > h - 14 || used.some(u => Math.abs(u[0] - p[0]) < u[2] + half && Math.abs(u[1] - p[1]) < 26)) return;
        used.push([p[0], p[1], half]); tag(ctx, text, p[0], p[1], {size: on ? size + 1 : size, on});
      };
      if (key === 'ridge') { tag(ctx, 'What the French gunners could see', w / 2, h - 24, {size: size + 1}); name('The ridge at Mont-Saint-Jean', 300, ridge(300), 46, true); }
      if (key === 'split') name('The Allied centre', 60, ridge(60), 60, true);
      name('Wellington’s infantry', key === 'infantry' ? 100 : -60, ridge(0) + 190, 58, key === 'infantry'); if (key === 'left') name('Dutch-Belgians', 1300, 752, 62, true); if (key === 'right') name('The Guards', -1235, -395, 62, true);
      name('D’Erlon’s corps', 750 + march[2], -770 + march[3], 62, key === 'advance' || key === 'split');
      for (const n in PLACES) name(n, ...PLACES[n], false);
      const nx = w - 30, ny = 40; ctx.save(); ctx.translate(nx, ny); ctx.fillStyle = 'rgba(8,24,28,.78)'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, 7); ctx.fill(); ctx.rotate(-yaw); ctx.fillStyle = YELLOW; ctx.beginPath(); for (const [x, y] of [[0, -27], [6, -17], [-6, -17]]) ctx.lineTo(x, y); ctx.fill(); ctx.restore(); label(ctx, 'N', nx, ny + 5, {size: 13, weight: 700, align: 'center'});
      over();
    }
  };
  return s;
};
