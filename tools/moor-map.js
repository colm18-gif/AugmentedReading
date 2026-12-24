// Bakes assets/fiction/*: the relief and colours of the moor drawing on fiction.html, near and far.
// Serve the site first (python3 -m http.server 8123), then: node tools/moor-map.js [http://localhost:8123]
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const site = process.argv[2] || 'http://localhost:8123', out = path.join(__dirname, '../assets/fiction');
  const browser = await chromium.launch(), page = await browser.newPage();
  page.on('console', m => console.log(m.text()));
  await page.goto(site + '/404-blank-page');
  const files = await page.evaluate(async () => {
    const {places, near, far} = await import('/assets/fiction-moor-places.js');
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k, step = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
    const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b); };
    const fbm = (x, y, o) => { let s = 0, a = .5, n = 0; for (let i = 0; i < o; i++) { s += a * noise(x, y); n += a; a *= .5; [x, y] = [x * 1.6 - y * 1.2 + 7.3, x * 1.2 + y * 1.6 + 3.1]; } return s / n; };
    const homes = Object.entries(places);
    // How moorland a spot is: farmed valley to the west, moor on the right of the Hall.
    const wild = (x, y) => step(-1.6, 1.5, x + .22 * y + (fbm(x * .5 + 9, y * .5, 3) - .5) * 3.2);
    const wood = (x, y) => { const r = Math.hypot(x * 1.05, y * .95); return step(.98, .8, r + (noise(x * 4, y * 4) - .5) * .35) * step(.2, .27, Math.hypot(x, y + .03)); };
    const rock = (x, y, m) => step(.71, .82, fbm(x * 1.35 + 60, y * 1.35 + 11, 2)) * step(.45, .75, m);
    function open(x, y, fine) {
      const m = wild(x, y), a = fbm(x * .42 + 20, y * .42 + 5, fine), ridge = 1 - Math.abs(2 * fbm(x * .27 + 3, y * .27 + 40, 4) - 1);
      let z = mix(.16 + a * .16, .2 + a * .42 + ridge ** 3 * .34, m);
      // Tors: rock standing out of the highest ground.
      return z + rock(x, y, m) * .07 * (.5 + .5 * noise(x * 13, y * 13));
    }
    // Level a little ground around each house.
    const levels = homes.map(([k, [x, y]]) => [x, y, k === 'hall' || k === 'prison' ? 1.3 : .6, open(x, y, 3)]);
    function ground(x, y, fine) {
      let z = open(x, y, fine);
      for (const [px, py, r, l] of levels) { const d = Math.hypot(x - px, y - py); if (d < r) z = mix(l, z, step(r * .15, r, d)); }
      return z;
    }
    const river = (x, y) => Math.abs(x + 3.2 + Math.sin(y * .7) * .7 + Math.sin(y * 1.9 + 1) * .25 + (fbm(x, y, 2) - .5) * .5);
    const files = {};
    function bake(name, [cx, cy, span], size, hsize) {
      const n = size, H = new Float32Array(n * n), px = span / n;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = ground(cx + (i / n - .5) * span, cy - (j / n - .5) * span, 7);
      const c = Object.assign(document.createElement('canvas'), {width: n, height: n}), g = c.getContext('2d'), im = g.createImageData(n, n), D = im.data, trees = new Float32Array(n * n);
      const every = .02;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const o = j * n + i, x = cx + (i / n - .5) * span, y = cy - (j / n - .5) * span, z = H[o], r = H[o + (i < n - 1 ? 1 : 0)], d = H[o + (j < n - 1 ? n : 0)];
        const sx = (z - r) / px, sy = (d - z) / px, steep = Math.hypot(sx, sy), m = wild(x, y), g1 = noise(x * 30, y * 30), g2 = fbm(x * 2.2, y * 2.2, 4);
        // Heather and bleached grass on the moor, small fields in the valley.
        let col = [mix(150, 112, g2), mix(128, 84, g2), mix(92, 96, g2)];
        const grass = step(.5, .62, fbm(x * 1.1 + 31, y * 1.1, 4)); col = [mix(col[0], 176, grass * .75), mix(col[1], 160, grass * .75), mix(col[2], 104, grass * .75)];
        if (m < 1) {
          const u = x * 3.1 + fbm(x, y, 2) * 2.2, v = y * 3.6 + fbm(x + 50, y, 2) * 2.2, f = hash(Math.floor(u), Math.floor(v)), hedge = Math.min(u - Math.floor(u), v - Math.floor(v)) < .07;
          const field = hedge ? [62, 78, 56] : f < .3 ? [138, 148, 92] : f < .66 ? [116, 134, 84] : f < .85 ? [168, 158, 108] : [128, 106, 80];
          const k = step(.75, .35, m); col = col.map((q, e) => mix(q, field[e], k));
        }
        const stone = rock(x, y, m) * step(.3, .6, noise(x * 22, y * 22) + steep * .3); col = col.map((q, e) => mix(q, [150, 146, 138][e], stone));
        // The mire: dark, wet ground between the Hall and the farms.
        const bog = step(.52, .62, fbm(x * .9 + 14, y * .9 + 77, 3)) * step(.3, .8, m) * step(.5, .38, z); col = col.map((q, e) => mix(q, [70, 84, 62][e], bog * .8));
        const w = wood(x, y); if (w > .5) { const k = noise(x * 17, y * 17); trees[o] = .035 + k * .035; col = [mix(34, 70, k), mix(56, 92, k), mix(40, 54, k)]; }
        else if (m < .5 && noise(x * 3 + 5, y * 3) > .72 && noise(x * 17, y * 17) > .4) { trees[o] = .03; col = [58, 82, 50]; }
        const rv = river(x, y); if (rv < .05) col = [104, 138, 146];
        const light = clamp(.92 - sx * 1.15 + sy * 1.0, .42, 1.42) * (.93 + g1 * .14);
        // Contour lines, heavier every fifth, as on a survey map.
        const b = Math.floor(z / every), near1 = Math.floor(r / every) !== b || Math.floor(d / every) !== b, k5 = near1 && Math.max(b, Math.floor(r / every), Math.floor(d / every)) % 5 === 0;
        for (let e = 0; e < 3; e++) { let q = col[e] * light; if (near1 && w < .5 && rv > .05) q = mix(q, [120, 58, 30][e], k5 ? .6 : .26); D[o * 4 + e] = q; }
        D[o * 4 + 3] = 255;
      }
      g.putImageData(im, 0, 0); files[name + '.webp'] = c.toDataURL('image/webp', .8).split(',')[1];
      // Relief: red holds the coarse height, green the remainder.
      const hc = Object.assign(document.createElement('canvas'), {width: hsize, height: hsize}), hg = hc.getContext('2d'), hi = hg.createImageData(hsize, hsize), q = n / hsize; let top = 0;
      for (let j = 0; j < hsize; j++) for (let i = 0; i < hsize; i++) {
        let s = 0; for (let b = 0; b < q; b++) for (let a = 0; a < q; a++) { const k = (j * q + b) * n + i * q + a; s += H[k] + trees[k]; } s /= q * q; top = Math.max(top, s);
        const v = Math.round(clamp(s, 0, .999) * 4095), o = (j * hsize + i) * 4; hi.data[o] = v >> 4; hi.data[o + 1] = (v & 15) << 4; hi.data[o + 3] = 255;
      }
      hg.putImageData(hi, 0, 0); files[name + '-height.png'] = hc.toDataURL('image/png').split(',')[1]; console.log(name, 'highest', top.toFixed(3));
    }
    bake('moor-near', near, 2048, 512); bake('moor-far', far, 1024, 512);
    return files;
  });
  for (const [name, data] of Object.entries(files)) { fs.writeFileSync(path.join(out, name), Buffer.from(data, 'base64')); console.log(name, Math.round(data.length * .75 / 1024) + ' KB'); }
  await browser.close();
})();
