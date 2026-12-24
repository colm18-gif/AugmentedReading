// A painting with depth. A small map beside each picture says how near every part is (red), how much
// it moves in the wind (green) and how much light or mist it takes (blue).
import {YELLOW, TAU, clamp} from './scenes.js?v=20261225d';
import {gpu, NOISE, SCREEN, screenMesh, mix} from './3d-tools.js?v=20261225d';

const PAINT = `varying vec2 uv;
uniform sampler2D photo, map; uniform vec2 middle, span, look, spot, reach; uniform float time, dim, level, kind, edge;
${NOISE}
vec3 at(vec2 q) { return texture2D(photo, q).rgb; }
void main() {
  vec2 p = middle + (uv - .5) * vec2(span.x, -span.y);
  // Step along the line of sight until it meets the painted surface.
  vec2 q = p; for (int i = 0; i < 9; i++) q = mix(q, p + look * (texture2D(map, q).r - .42), .7);
  vec3 m = texture2D(map, q).rgb, c; float t = time;
  if (kind < .5) {
    // The moor: gusts cross the heather, cloud drifts, mist moves through the valley.
    float gust = noise(q * vec2(5., 9.) - vec2(t * .55, t * .1));
    q.x += m.g * (gust * gust) * (.0035 * sin(t * 2.6 + q.x * 46. + q.y * 18.) + .0022 * sin(t * 4.3 + q.x * 130.)) * (.4 + 2. * m.r); q.y += m.g * gust * .0012 * sin(t * 3.4 + q.x * 90.);
    float sky = 1. - smoothstep(.0, .03, m.r); vec2 drift = vec2(-.05, .014) * (.4 + .6 * smoothstep(.5, 0., q.y));
    float a = fract(t * .025), b = fract(a + .5); vec3 moving = mix(at(q + drift * (a - .5)), at(q + drift * (b - .5)), abs(a * 2. - 1.));
    c = mix(at(q), moving, sky * smoothstep(.47, .42, q.y));
    float bank = fbm(vec2(q.x * 3.2 - t * .035, q.y * 13. + t * .012)), veil = fbm(vec2(q.x * 7. - t * .06, q.y * 30.));
    float mist = m.b * smoothstep(.95 - level * .75, 1.35 - level * .75, bank + veil * .35 + level * .28) * (.35 + .65 * level);
    c = mix(c, vec3(1., .87, .62), clamp(mist, 0., .96));
    c += vec3(.07, .035, .0) * smoothstep(.55, 0., distance(q * vec2(1.4, 1.), vec2(1.25, .47))) * (.8 + .2 * sin(t * .4));
  } else if (kind < 1.5) {
    // The ball: silk and tulle breathe, every candle has its own flicker, the floor answers.
    q.x += m.g * .001 * sin(t * 1.3 + q.y * 13. + q.x * 15.); q.y += m.g * .0014 * sin(t * 1.7 + q.x * 51.);
    vec2 r = q; r.x += smoothstep(.62, .75, q.y) * (1. - smoothstep(.62, .7, m.r)) * .0009 * sin(q.y * 210. + t * 2.2);
    c = at(r); float cell = floor(q.x * 33.) + floor(q.y * 7.) * 13., f = noise(vec2(t * 3.1 + cell * 17., cell)) * .7 + noise(vec2(t * 9. + cell * 5., 3.)) * .3;
    float lum = dot(c, vec3(.3, .6, .1));
    c *= mix(.4, 1.12, level) + .1 * level * (noise(vec2(t * 1.6, 1.)) - .5);
    c += m.b * vec3(1., .62, .22) * (.18 + .55 * f) * lum * 2.1 * mix(.5, 1.15, level);
    c = mix(c, c * vec3(.72, .82, 1.15), (1. - level) * .55);
    // Specks of dust turning in the light.
    for (int i = 0; i < 3; i++) { float s = 9. + float(i) * 5.; vec2 g = (p + look * float(i) * .4) * vec2(s, s * edge) + vec2(sin(t * .13 + float(i)), t * (.12 + .05 * float(i))); vec2 n = floor(g); float h = hash(n + float(i) * 31.); if (h > .8) { vec2 o = fract(g) - .5 - .3 * vec2(sin(h * 50. + t * .5), cos(h * 90. + t * .4)); c += vec3(1., .72, .36) * .3 * level * smoothstep(.055, 0., length(o)) * (.5 + .5 * sin(t * 1.3 + h * 80.)); } }
  } else {
    // The Forum: cloud shadows cross the city, trees stir, smoke rises from the hearth of Vesta.
    q.x += m.g * .0018 * sin(t * 2.1 + q.x * 60. + q.y * 30.) * noise(q * 7. - t * .4);
    c = at(q); float shade = smoothstep(.42, .68, fbm(vec2(q.x * 1.7 - t * .035, q.y * 2.6 / (.35 + q.y) - t * .012)));
    c *= mix(vec3(1.07, 1.04, .98), vec3(.56, .61, .74), shade * .85 * smoothstep(.02, .1, m.r));
    c = mix(c, vec3(.93, .87, .76), (1. - smoothstep(.05, .5, m.r)) * .22);
    vec2 v = (q - vec2(.8145, .492)) * vec2(1., -1.); float y = v.y;
    if (y > 0.) { float x = v.x - .03 * y / .2 - .012 * (fbm(vec2(y * 11. - t * .7, 2.)) - .5) * 4. * smoothstep(0., .15, y), wide = .004 + y * .085; float s = exp(-x * x / (wide * wide)) * smoothstep(0., .015, y) * smoothstep(.36, .05, y); c = mix(c, vec3(.93, .91, .88), s * (.35 + .6 * fbm(vec2(x * 40., y * 22. - t * 1.1)))); }
  }
  vec2 z = (p - spot) / max(reach, .001); float inside = 1. - smoothstep(.93, 1.12, length(z));
  float grey = dot(c, vec3(.3, .59, .11));
  c = mix(c, mix(vec3(grey), c, .55) * .36, dim * (1. - inside)); c *= 1. + .1 * dim * inside;
  c *= 1. - .22 * smoothstep(.45, .95, length((uv - .5) * vec2(1.1, 1.))) * (kind < 1.5 ? 1. : .8);
  gl_FragColor = vec4(c, 1.);
}`;

/* parts: [centre x, centre y, zoom, half-width, half-height, name], as fractions of the picture. */
export const painting = (src, mapSrc, parts, {kind, y = .5, max = 9, depth = .03, level = .5, control, tag}) => {
  let photo, map;
  return ctx => {
    if (!photo) { photo = new Image(); photo.src = src; map = new Image(); map.src = mapSrc; }
    const g = gpu(), {gl} = g, paint = g.program(SCREEN, PAINT), screen = screenMesh(g);
    let w, h, key = null, v = null, dim = 0, ready = false, spot = [.5, .5, 1, 1], turn = [0, 0], want = [0, 0], amount = level;
    const load = () => {
      if (!photo.naturalWidth || !map.naturalWidth) return false;
      const c = document.createElement('canvas'); c.width = photo.naturalWidth > 2048 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096 ? 4096 : 2048; c.height = c.width / 2; c.getContext('2d').drawImage(photo, 0, 0, c.width, c.height);
      g.texture(0, c); g.texture(1, map); return ready = true;
    };
    const s = {
      size(W, H) { w = W; h = H; v = null; },
      focus(k) { key = k; },
      settle() { v = null; dim = key ? 1 : 0; },
      drag(x, Y, dx, dy) { want = [clamp(want[0] - dx * .004, -1, 1), clamp(want[1] - dy * .004, -1, 1)]; },
      nudge(dx, dy) { want = [clamp(want[0] + dx * .25, -1, 1), clamp(want[1] + dy * .25, -1, 1)]; },
      control: control && {label: control, min: 0, max: 100, get: () => amount * 100, set: q => { amount = q / 100; }},
      draw(t, moving, sharp) {
        ctx.fillStyle = '#17232a'; ctx.fillRect(0, 0, w, h);
        if (!ready && !load()) return;
        const iw = photo.naturalWidth, ih = photo.naturalHeight, cover = Math.max(w / iw, h / ih), part = parts[key];
        const z = part ? cover * Math.min(part[2], max) : cover * (1.07 + .02 * Math.sin(t * .12)), aim = part ? [part[0], part[1], z] : [.5, y, z];
        if (!v) { v = aim.slice(); turn = want.slice(); }
        const k = moving ? .045 : 1; v = v.map((q, i) => q + (aim[i] - q) * k); dim += ((part ? 1 : 0) - dim) * k; turn = turn.map((q, i) => q + (want[i] - q) * (moving ? .1 : 1));
        if (part) spot = part[3] && [part[0], part[1], part[3], part[4]];
        // Keep the frame's edge out of sight, with room for the depth to move.
        const sx = w / (iw * v[2]), sy = h / (ih * v[2]), room = .008, X = clamp(v[0], sx / 2 + room, 1 - sx / 2 - room), Y = clamp(v[1], sy / 2 + room, 1 - sy / 2 - room);
        const sway = depth / Math.sqrt(v[2] / cover), look = [(Math.sin(t * .31) * .55 + turn[0] * 1.3) * sway, (Math.sin(t * .23 + 1) * .3 + turn[1] * .8) * sway];
        g.fit(w * sharp, h * sharp);
        paint.set({photo: 0, map: 1, middle: [X, Y], span: [sx, sy], look, spot: spot.slice(0, 2), reach: spot.slice(2), time: t, dim, level: kind === 1 ? Math.max(amount, .7 * dim) : kind === 0 ? mix(amount, Math.min(amount, .4), dim) : 0, kind, edge: ih / iw}); paint.draw(screen);
        ctx.drawImage(g.canvas, 0, 0, w, h);
        if (part && dim > .02) {
          const cx = w / 2 + (part[0] - X) / sx * w, cy = h / 2 + (part[1] - Y) / sy * h, rx = part[3] / sx * w, ry = part[4] / sy * h;
          ctx.strokeStyle = YELLOW; ctx.globalAlpha = dim; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
          tag(ctx, part[5], clamp(cx, 90, w - 90), clamp(cy + ry + 24, 24, h - 24), {on: true, size: 16});
        }
      }
    };
    for (const i of [photo, map]) i.decode?.().then(() => s.redraw?.(), () => {});
    return s;
  };
};
