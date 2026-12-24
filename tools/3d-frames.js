// Renders the prepared pictures the demo shows when 3D graphics are off: assets/waterloo and assets/voyage.
// Run it again whenever 3d-field.js or 3d-globe.js changes.
// Serve the site first (python3 -m http.server 8123), then: node tools/3d-frames.js waterloo|voyage [http://localhost:8123]
const {chromium} = require('playwright'), fs = require('fs'), path = require('path');
(async () => {
  const set = process.argv[2], site = process.argv[3] || 'http://localhost:8123', out = path.join(__dirname, '../assets', set);
  fs.mkdirSync(out, {recursive: true});
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.goto(site + '/404-blank-page');
  const frames = await page.evaluate(async set => {
    const all = {}, c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 1280; c.height = 720;
    const from = set === 'waterloo' ? (await import('/assets/3d-field.js')).fieldFrames() : (await import('/assets/3d-globe.js')).globeFrames((await import('/assets/world-data.js')).world, (await import('/assets/demo-scenes.js')).passage);
    for (const [name, canvas] of from) { x.drawImage(canvas, 0, 0); all[name] = c.toDataURL('image/webp', .72).split(',')[1]; }
    return all;
  }, set);
  for (const [name, data] of Object.entries(frames)) fs.writeFileSync(path.join(out, name + '.webp'), Buffer.from(data, 'base64'));
  await browser.close();
})();
