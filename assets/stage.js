// The runner behind every drawing: sizing, motion, pausing, dragging and arrow keys.
// Files are addressed with ?v= so a browser never mixes this release with files it kept from the last.
// Change the same value everywhere (demo.html, index.html, every import) when any of them changes.
export const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Runs one drawing in a box. Returns the handles a page needs to steer it.
export function mount(box, make, {onFrame, onTouch} = {}) {
  const canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
  const scene = make(ctx), pause = box.querySelector('[data-pause]');
  let w = 0, h = 0, t = 0, last = 0, seen = false, paused = calm.matches, raf = 0;
  const draw = moving => {
    if (!w || !h) return;
    scene.frame(t, moving);
    onFrame?.(scene);
  };
  function loop(now) {
    raf = 0;
    if (!seen || paused || document.hidden) return;
    const gap = now - last;
    t += Math.min(.05, gap / 1000 || 0); last = now;
    // On a machine that can't keep up, trade sharpness for smooth motion, once.
    if (sharp > 1 && gap < 500 && (pace = pace * .95 + gap * .05) > 34) { sharp = 1; fit(); }
    draw(true);
    raf = requestAnimationFrame(loop);
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  let sharp = Math.min(devicePixelRatio || 1, 2), pace = 16;
  function fit() {
    canvas.width = w * sharp; canvas.height = h * sharp;
    ctx.setTransform(sharp, 0, 0, sharp, 0, 0);
    scene.size(w, h, sharp); draw(false);
  }
  const sizer = new ResizeObserver(() => {
    const W = Math.round(canvas.clientWidth), H = Math.round(canvas.clientHeight);
    if (!W || !H || (W === w && H === h)) return;
    w = W; h = H; fit();
  });
  sizer.observe(canvas);
  const watcher = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); });
  watcher.observe(canvas);
  const ends = new AbortController(), till = {signal: ends.signal};
  document.addEventListener('visibilitychange', wake, till);
  document.fonts.ready.then(() => draw(false));

  const showPause = () => { pause.textContent = paused ? 'Play motion' : 'Pause motion'; };
  showPause();
  pause.addEventListener('click', () => { paused = !paused; showPause(); wake(); });
  calm.addEventListener('change', () => { paused = calm.matches; showPause(); wake(); }, till);

  // While paused, a drag still redraws so the picture responds.
  const touched = () => { if (paused) for (let i = 0; i < 12; i++) draw(true); };
  if (scene.drag) {
    let id = null, px, py;
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { id = e.pointerId; canvas.setPointerCapture(id); [px, py] = at(e); onTouch?.(); scene.drag(px, py, 0, 0); touched(); });
    canvas.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const [x, y] = at(e); scene.drag(x, y, x - px, y - py); px = x; py = y; touched(); });
    const end = () => { id = null; scene.release?.(); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('keydown', e => {
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
      if (d) { e.preventDefault(); onTouch?.(); scene.nudge(...d); touched(); }
    });
  }
  return {
    scene, touched, redraw: () => draw(false), isPaused: () => paused,
    stop() { scene.end?.(); ends.abort(); sizer.disconnect(); watcher.disconnect(); cancelAnimationFrame(raf); seen = false; }
  };
}
