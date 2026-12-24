// Homepage: runs the drawings and opens them inside the chapter.
import * as scenes from './scenes.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');

function mount(box) {
  const canvas = box.querySelector('canvas'), ctx = canvas.getContext('2d');
  const scene = scenes[box.dataset.scene](ctx), pause = box.querySelector('[data-pause]');
  const month = box.querySelector('input[type=range]');
  let w = 0, h = 0, t = 0, last = 0, seen = false, paused = calm.matches, raf = 0;
  const draw = moving => {
    if (!w || !h) return;
    scene.frame(t, moving);
    if (month && document.activeElement !== month) month.value = scene.day;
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
  document.addEventListener('visibilitychange', wake);
  document.fonts.ready.then(() => draw(false));

  const showPause = () => { pause.textContent = paused ? 'Play motion' : 'Pause motion'; };
  showPause();
  pause.addEventListener('click', () => { paused = !paused; showPause(); wake(); });
  calm.addEventListener('change', () => { paused = calm.matches; showPause(); wake(); });

  // While paused, a drag still redraws so the picture responds.
  const touched = () => { if (paused) for (let i = 0; i < 12; i++) draw(true); };
  if (scene.drag) {
    let id = null, px, py;
    const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => { id = e.pointerId; canvas.setPointerCapture(id); [px, py] = at(e); scene.drag(px, py, 0, 0); touched(); });
    canvas.addEventListener('pointermove', e => { if (e.pointerId !== id) return; const [x, y] = at(e); scene.drag(x, y, x - px, y - py); px = x; py = y; touched(); });
    const end = () => { id = null; scene.release?.(); };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
    canvas.addEventListener('keydown', e => {
      const d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
      if (d) { e.preventDefault(); scene.nudge(...d); touched(); }
    });
  }
  if (month) month.addEventListener('input', () => { scene.set(+month.value); draw(false); month.setAttribute('aria-valuetext', scene.month); });
  box.querySelector('[data-sound]')?.addEventListener('click', () => { scene.sound(); touched(); });
}

document.querySelectorAll('[data-scene]').forEach(mount);

/* The chapter: drag across a marked sentence, or press it, and its drawing opens below. */
const page = document.querySelector('.chapter'), note = document.querySelector('#chapter-note');
if (page) {
  const marks = [...page.querySelectorAll('mark')];
  const drawing = m => document.getElementById(m.getAttribute('aria-controls'));
  const set = (m, open) => { m.setAttribute('aria-expanded', open); drawing(m).classList.toggle('open', open); drawing(m).inert = !open; };
  marks.forEach(m => {
    m.tabIndex = 0; m.setAttribute('role', 'button');
    set(m, m.hasAttribute('data-open'));
    m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); set(m, m.getAttribute('aria-expanded') !== 'true'); } });
  });
  page.addEventListener('click', e => {
    const close = e.target.closest('[data-close]');
    if (close) { const m = marks.find(x => drawing(x).contains(close)); set(m, false); m.focus({preventScroll: true}); m.scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'}); return; }
    const m = e.target.closest('mark');
    if (m && getSelection().isCollapsed) set(m, m.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('pointerup', () => setTimeout(() => {
    const s = getSelection();
    if (s.isCollapsed || !page.contains(s.anchorNode)) return;
    const words = s.toString().trim().split(/\s+/).length, hit = marks.filter(m => s.containsNode(m, true));
    if (words < 5) note.textContent = 'Select five words or more.';
    else if (!hit.length) note.textContent = 'No drawing is prepared for that sentence. Try one of the four underlined ones.';
    else { hit.forEach(m => set(m, true)); note.textContent = ''; s.removeAllRanges(); }
  }));
}
