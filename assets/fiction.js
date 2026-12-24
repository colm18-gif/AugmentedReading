// The page for fiction publishers: one complete chapter whose underlined passages open into drawings.
// A step may quote a line from further up the chapter, so a drawing can gather what the reader already knows.
import * as draw from './fiction-scenes.js?v=20261225f';
import {mount, calm} from './stage.js?v=20261225f';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const STEP = 5600, REST = 3200;

// Each step is [key, note]. Its words are read from the chapter itself, so they always match it.
const scenes = {
  alley: {make: draw.walk, caption: 'The measurements are Dr. Mortimer’s. The man ahead stands six feet tall, for scale. Drag to look around, or use the slider to walk.',
    alt: 'A path between two high yew hedges at night, with a man ahead for scale and the chapter’s measurements marked.',
    steps: [['hedge', 'Twice the height of the man ahead of you. From in here you can’t see out.'], ['walk', 'Room for two people side by side.'], ['grass', 'Walk and grass together make twenty feet from hedge to hedge.']]},
  plan: {make: draw.plan, caption: 'What Dr. Mortimer has said so far, put in one place. The chapter doesn’t give the length of the alley or where the gate stands along it, so those are a guess. The tracks are drawn larger than life.',
    alt: 'The yew alley from above, with the moor-gate, the other marks, the place where Sir Charles lay and the summer-house at the far end.',
    steps: [['gate', 'Four feet high, closed and padlocked. It is the only gap in the hedge.'], ['ash', 'Two falls of ash: he stood here for five or ten minutes.'], ['paws', 'The marks no one else gave a thought, some twenty yards from the body.'], ['body', 'He had passed the gate and gone on, away from the house.'], ['out', 'The far way out. He never reached it.']]},
  moor: {make: draw.moor, caption: 'The five and fourteen miles are the chapter’s. The directions and the shape of the land are imagined, and the buildings are drawn larger than life. Drag to turn it, or bring on nightfall.',
    alt: 'The moor in relief, like a survey map with real hills. Baskerville Hall stands in a wood with a few scattered houses around it and Princetown prison far away.',
    steps: [['hall', 'In its ring of trees, on the edge of the farmland.'], ['alley', 'Farms on one side of the Hall, open moor on the other.'], ['grimpen', 'Where Dr. Mortimer lives: the nearest thing to neighbours.'], ['ring', 'Count them. Then try the nightfall slider, and look for the lights.'], ['lafter', 'Mentioned in the narrative Dr. Mortimer read aloud.'], ['house', 'Holmes isn’t certain, so the map isn’t either.'], ['farms', 'Two farms with the whole moor between them.'], ['prison', 'Nearly three times as far away as the edge of that circle.'], ['moor', 'Most of the map is nothing at all.']]},
  tracks: {make: draw.tracks, caption: 'The chapter doesn’t say how far apart the prints were. Move the slider to compare the two readings: the same toe marks, closer together or further apart.',
    alt: 'Lamplight on a gravel path. Whole footprints crowd beside the gate, and beyond it only the toes have marked the ground.',
    steps: [['toes', 'What was said at the inquest: only the toes touched the ground, so he crept.'], ['run', 'What Holmes saw in it: a running man lands on his toes too.'], ['end', 'And here the tracks stop.']]}
};
const saw = new IntersectionObserver((all, me) => { if (all.some(e => e.isIntersecting)) { draw.prepareMoor(); me.disconnect(); } }, {rootMargin: '1500px'});

let openNow = null;
for (const [id, scene] of Object.entries(scenes)) {
  const figure = document.querySelector(`#d-${id}`), marks = [...document.querySelectorAll(`mark[data-scene=${id}]`)];
  if (id === 'moor') saw.observe(figure);
  const steps = scene.steps.map(([key, note]) => {
    // The moor and the plan both name an alley and a hall, so look inside this drawing's own passages first.
    const own = marks.map(m => m.querySelector(`[data-step=${key}]`)).find(Boolean), node = own || [...document.querySelectorAll(`.chapter [data-step=${key}]`)].find(n => !n.closest('mark'));
    const words = node.textContent.trim().replace(/[,.]$/, '');
    return {key, note, node, own: !!own, words: '“' + words[0].toUpperCase() + words.slice(1) + '”'};
  });
  figure.innerHTML = `<div><div class="stage"><canvas></canvas><div class="tools"><div class="dial"></div><button type="button" data-pause>Pause motion</button><button type="button" data-close>Close and keep reading</button></div></div>
<div class="say"><div><p class="say-words"></p><p class="say-note"></p></div><div class="say-steps"><button type="button" data-back>Previous</button><span class="say-count"></span><button type="button" data-on>Next</button></div></div><figcaption></figcaption></div>`;
  const $ = s => figure.querySelector(s), box = $('.stage'), say = $('.say'), dial = $('.dial');
  $('figcaption').textContent = scene.caption;
  let stage = null, step = -1, timer = 0, touring = false, sync = () => {}, opener = marks[0];

  // Step -1 is the whole picture; 0 onward is one part of the text at a time.
  function go(i) {
    step = i; const p = steps[i];
    steps.forEach((q, n) => { q.node.classList.toggle('now', n === i); if (stage && q.own) q.node.setAttribute('aria-pressed', n === i); });
    $('.say-words').textContent = p ? p.words : 'The whole picture';
    $('.say-note').textContent = p ? p.note : 'Step through what the chapter says, one line at a time.';
    $('.say-count').textContent = p ? `${i + 1} of ${steps.length}` : `${steps.length} lines`;
    say.classList.toggle('on', !!p);
    if (!stage) return;
    stage.scene.focus(p ? p.key : null); sync();
    if (stage.isPaused()) { stage.scene.settle?.(); stage.redraw(); }
  }
  const stopTour = () => { touring = false; clearTimeout(timer); say.setAttribute('aria-live', 'polite'); };
  function tour() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!touring) return;
      const r = box.getBoundingClientRect(), away = r.bottom < 80 || r.top > innerHeight - 80;
      if (!stage.isPaused() && !document.hidden && !away) { if (step + 1 >= steps.length) { stopTour(); go(-1); return; } go(step + 1); }
      tour();
    }, step < 0 ? REST : STEP);
  }
  const take = i => { stopTour(); go((i + steps.length + 2) % (steps.length + 1) - 1); };

  function setUpDial(s) {
    dial.replaceChildren(); sync = () => {}; const c = s.control; if (!c) return;
    const i = el('input', {type: 'range', id: 'dial-' + id, min: c.min, max: c.max, step: 'any'}); let held = false;
    sync = () => { if (!held) i.value = c.get(); };
    i.addEventListener('input', () => { held = true; stopTour(); if (step >= 0 && id !== 'moor') { const v = +i.value; go(-1); i.value = v; } c.set(+i.value); if (stage.isPaused()) { s.settle?.(); stage.redraw(); } });
    i.addEventListener('change', () => { held = false; });
    dial.append(el('label', {textContent: c.label, htmlFor: i.id}), i); sync();
  }
  function open(from) {
    openNow?.(); openNow = () => shut(false); opener = from;
    figure.classList.add('open'); figure.inert = false;
    marks.forEach(m => { m.setAttribute('aria-expanded', 'true'); m.removeAttribute('role'); m.removeAttribute('tabindex'); });
    steps.forEach(p => { if (p.own) { p.node.tabIndex = 0; p.node.setAttribute('role', 'button'); } });
    const canvas = el('canvas', {tabIndex: 0}); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', scene.alt);
    $('canvas').replaceWith(canvas); const pause = $('[data-pause]'); pause.replaceWith(pause.cloneNode(true));
    stage = mount(box, scene.make, {onFrame: () => sync(), onTouch: stopTour});
    canvas.classList.toggle('fixed', !stage.scene.drag); if (!stage.scene.drag) canvas.tabIndex = -1;
    stage.scene.redraw = stage.redraw; setUpDial(stage.scene); go(-1);
    if (!calm.matches) { touring = true; say.removeAttribute('aria-live'); tour(); } else stopTour();
    // Bring the drawing into view, keeping the end of the passage when it fits.
    setTimeout(() => { if (!stage) return; const r = figure.getBoundingClientRect(), top = Math.max(0, r.bottom - innerHeight + 12); if (top > 0) scrollBy({top: Math.min(top, r.top - 84), behavior: calm.matches ? 'auto' : 'smooth'}); }, calm.matches ? 0 : 640);
  }
  function shut(back) {
    // Drawings above the reader's line close without moving that line.
    const line = !back && stage && figure.getBoundingClientRect(), above = line && line.bottom < innerHeight * .5;
    if (stage) { stopTour(); stage.stop(); stage = null; go(-1); openNow = null; }
    if (above) { figure.style.transition = 'none'; }
    figure.classList.remove('open'); figure.inert = true;
    if (above) { scrollBy({top: figure.getBoundingClientRect().height - line.height, behavior: 'instant'}); requestAnimationFrame(() => { figure.style.transition = ''; }); }
    marks.forEach(m => { m.tabIndex = 0; m.setAttribute('role', 'button'); m.setAttribute('aria-expanded', 'false'); m.setAttribute('aria-controls', figure.id); });
    steps.forEach(p => { for (const a of ['tabindex', 'role', 'aria-pressed']) p.node.removeAttribute(a); p.node.classList.remove('now'); });
    if (back) { opener.focus({preventScroll: true}); opener.scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'}); }
  }
  shut(false);
  const press = (target, from) => { const i = steps.findIndex(p => p.own && p.node.contains(target)); if (!stage) open(from); else if (i >= 0) take(i); };
  for (const m of marks) {
    m.addEventListener('click', e => press(e.target, m));
    m.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(e.target, m); } });
  }
  figure.addEventListener('click', e => { if (e.target.matches('[data-back]')) take(step - 1); if (e.target.matches('[data-on]')) take(step + 1); if (e.target.matches('[data-close]')) shut(true); });
}

mount(document.querySelector('.front-scene'), draw.opening);
