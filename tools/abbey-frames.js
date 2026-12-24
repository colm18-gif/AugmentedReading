// Renders assets/abbey/*.webp from assets/abbey.js. Run it again whenever that drawing changes.
// Serve the site first (python3 -m http.server 8123), then: node tools/abbey-frames.js [http://localhost:8123]
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const site = process.argv[2] || 'http://localhost:8123', out = path.join(__dirname, '../assets/abbey');
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.goto(site + '/404-blank-page');
  const frames = await page.evaluate(async () => {
    const {engine, FILM} = await import('/assets/abbey.js'), gl = engine(), {W, H} = FILM, c = document.createElement('canvas'), ctx = c.getContext('2d');
    c.width = W; c.height = H;
    const shot = (built, time) => {
      const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#5d9fd0'); sky.addColorStop(1, '#fbe3bd'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      gl.draw(W, H, {eye: FILM.eye, yaw: 0, pitch: FILM.pitch, f: FILM.lens(W, H), w: W, h: H, built, time, flow: FILM.running(built)});
      ctx.drawImage(gl.canvas, 0, 0); return c.toDataURL('image/webp', .7).split(',')[1];
    };
    const all = {};
    for (let i = 0; i < FILM.STEPS; i++) all['build-' + i] = shot(i / FILM.STEPS, 0);
    for (let i = 0; i < FILM.LOOP; i++) all['run-' + i] = shot(1, i / FILM.LOOP * FILM.period);
    return all;
  });
  for (const [name, data] of Object.entries(frames)) fs.writeFileSync(path.join(out, name + '.webp'), Buffer.from(data, 'base64'));
  await browser.close();
})();
