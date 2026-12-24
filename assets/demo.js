// The demo: a shelf of thirteen books. In each one the underlined passage opens a drawing beneath
// it, and the words of the passage steer the drawing.
import {books} from './demo-books.js?v=20261224b';
import {mount, calm} from './stage.js?v=20261224b';

const shelf = document.querySelector('#shelf'), reader = document.querySelector('#reader');
const $ = (s, root = reader) => root.querySelector(s);
const title = document.title, STEP = 5200, REST = 3000;
let close = null;

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

function show(book) {
  close?.(); close = null;
  $('.reader-source').textContent = book.source || ''; $('.reader-source').hidden = !book.source;
  $('h1').textContent = book.title; $('.before').textContent = book.before; $('.after').textContent = book.after;
  $('figcaption').textContent = book.caption;
  const mark = el('mark', {tabIndex: 0}), phrases = [];
  for (const part of book.passage) {
    if (!part) { mark.append(el('span', {className: 'gap'})); continue; }
    if (typeof part === 'string') { mark.append(part); continue; }
    const node = el('span', {className: 'phrase', textContent: part[0]});
    phrases.push({node, words: part[0].replace(/[,.]$/, ''), key: part[1], note: part[2]});
    mark.append(node);
  }
  $('.passage-line').replaceChildren(mark);

  const at = books.indexOf(book), beside = {prev: books[(at + books.length - 1) % books.length], next: books[(at + 1) % books.length]};
  for (const side in beside) {
    const a = $(`[data-${side}]`), b = beside[side];
    a.href = '#' + b.id; $('b', a).textContent = b.title; $('img', a).src = `assets/covers/${b.id}.jpg`;
  }

  const figure = $('.scene'), box = $('.stage'), say = $('.say'), dial = $('.dial'), note = $('#reader-note');
  let stage = null, step = -1, timer = 0, touring = false;
  const ends = new AbortController(), till = {signal: ends.signal};

  // Step -1 is the whole picture; 0 onward is one phrase at a time.
  function go(i) {
    step = i;
    const p = phrases[i];
    phrases.forEach((q, n) => { q.node.classList.toggle('now', n === i); if (stage) q.node.setAttribute('aria-pressed', n === i); });
    $('.say-words').textContent = p ? p.words : 'The whole picture';
    $('.say-note').textContent = p ? p.note : 'Step through the passage, or press any phrase in it.';
    $('.say-count').textContent = p ? `${i + 1} of ${phrases.length}` : `${phrases.length} phrases`;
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
      // Hold still while the reader has paused the picture or scrolled away from it.
      const r = box.getBoundingClientRect(), away = r.bottom < 80 || r.top > innerHeight - 80;
      if (!stage.isPaused() && !document.hidden && !away) {
        if (step + 1 >= phrases.length) { stopTour(); go(-1); return; }
        go(step + 1);
      }
      tour();
    }, step < 0 ? REST : STEP);
  }
  const take = i => { stopTour(); go((i + phrases.length + 2) % (phrases.length + 1) - 1); };

  // The one control a drawing may have: a slider or a switch.
  let sync = () => {};
  function setUpDial(scene) {
    dial.replaceChildren(); sync = () => {};
    const c = scene.control; if (!c) return;
    if (c.toggle) {
      const b = el('button', {type: 'button'});
      sync = () => { b.textContent = `${c.label}: ${c.get() ? 'on' : 'off'}`; b.setAttribute('aria-pressed', c.get()); };
      b.addEventListener('click', () => { const on = !c.get(); stopTour(); go(-1); c.set(on); sync(); if (stage.isPaused()) { scene.settle?.(); stage.redraw(); } });
      dial.append(b);
    } else {
      const i = el('input', {type: 'range', id: 'dial', min: c.min, max: c.max, step: 'any'}), l = el('label', {textContent: c.label, htmlFor: 'dial'});
      sync = () => { if (document.activeElement !== i || !i.held) i.value = c.get(); };
      i.addEventListener('input', () => { const v = +i.value; if (!i.held) { i.held = true; stopTour(); go(-1); i.value = v; } c.set(v); if (stage.isPaused()) { scene.settle?.(); stage.redraw(); } });
      i.addEventListener('change', () => { i.held = false; });
      dial.append(l, i);
    }
    sync();
  }

  function open(first = -1) {
    note.textContent = '';
    if (stage) return take(first);
    figure.classList.add('open'); figure.inert = false; mark.classList.add('open');
    mark.removeAttribute('role'); mark.removeAttribute('tabindex'); mark.removeAttribute('aria-expanded');
    phrases.forEach(p => { p.node.tabIndex = 0; p.node.setAttribute('role', 'button'); });
    // A fresh canvas and pause button each time, so nothing is left over from the last book.
    const canvas = el('canvas', {tabIndex: 0}); canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', book.alt);
    $('canvas', box).replaceWith(canvas);
    const pause = $('[data-pause]', box); pause.replaceWith(pause.cloneNode(true));
    stage = mount(box, book.make, {onFrame: () => sync(), onTouch: stopTour});
    canvas.classList.toggle('fixed', !stage.scene.drag);
    if (!stage.scene.drag) canvas.tabIndex = -1;
    stage.scene.redraw = stage.redraw;
    setUpDial(stage.scene);
    go(first);
    if (first < 0 && !calm.matches) { touring = true; say.removeAttribute('aria-live'); tour(); } else stopTour();
    // Bring the drawing and its caption line into view, keeping the end of the passage when it fits.
    setTimeout(() => {
      if (!stage) return;
      const r = figure.getBoundingClientRect(), top = Math.max(0, r.bottom - innerHeight + 12), limit = r.top - 84;
      if (top > 0) scrollBy({top: Math.min(top, limit), behavior: calm.matches ? 'auto' : 'smooth'});
    }, calm.matches ? 0 : 620);
  }
  function shut(back) {
    stopTour(); stage?.stop(); stage = null; ends.signal.aborted || go(-1);
    figure.classList.remove('open'); figure.inert = true; mark.classList.remove('open');
    mark.tabIndex = 0; mark.setAttribute('role', 'button'); mark.setAttribute('aria-expanded', 'false');
    phrases.forEach(p => { p.node.removeAttribute('tabindex'); p.node.removeAttribute('role'); p.node.removeAttribute('aria-pressed'); p.node.classList.remove('now'); });
    if (back) { mark.focus({preventScroll: true}); mark.scrollIntoView({block: 'center', behavior: calm.matches ? 'auto' : 'smooth'}); }
  }
  shut(false);

  const press = target => {
    const i = phrases.findIndex(p => p.node.contains(target));
    if (!stage) open(); else if (i >= 0) take(i);
  };
  mark.addEventListener('click', e => { if (getSelection().isCollapsed) press(e.target); });
  mark.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); press(e.target); } });
  $('[data-back]').addEventListener('click', () => take(step - 1), till);
  $('[data-on]').addEventListener('click', () => take(step + 1), till);
  $('[data-close]').addEventListener('click', () => shut(true), till);
  document.addEventListener('pointerup', () => setTimeout(() => {
    const s = getSelection();
    if (s.isCollapsed || !reader.contains(s.anchorNode)) return;
    if (!s.containsNode(mark, true)) { if (s.toString().trim().split(/\s+/).length > 3) note.textContent = 'No drawing is prepared for that sentence. Try the underlined passage.'; return; }
    const hit = phrases.findIndex(p => s.containsNode(p.node, true)), all = phrases.filter(p => s.containsNode(p.node, true)).length;
    s.removeAllRanges();
    open(all === 1 ? hit : -1);
  }), till);
  close = () => { ends.abort(); shut(false); };
}

function route(first) {
  const book = books.find(b => b.id === location.hash.slice(1));
  if (!book && location.hash.length > 1 && location.hash !== '#shelf') return;
  shelf.hidden = !!book; reader.hidden = !book;
  document.title = book ? `${book.title} · ${title}` : title;
  if (book) show(book); else { close?.(); close = null; }
  if (first && !book) return;
  scrollTo({top: 0, behavior: 'instant'});
  (book ? $('h1') : $('h1', shelf)).focus({preventScroll: true});
}
addEventListener('hashchange', () => route(false));
route(true);
