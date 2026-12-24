// Homepage: runs the drawings and opens them inside the chapter.
import * as scenes from './scenes.js?v=20261224b';
import {mount, calm} from './stage.js?v=20261224b';

document.querySelectorAll('[data-scene]').forEach(box => {
  const month = box.querySelector('input[type=range]');
  const {scene, touched, redraw} = mount(box, scenes[box.dataset.scene], {onFrame: s => { if (month && document.activeElement !== month) month.value = s.day; }});
  month?.addEventListener('input', () => { scene.set(+month.value); redraw(); month.setAttribute('aria-valuetext', scene.month); });
  box.querySelector('[data-sound]')?.addEventListener('click', () => { scene.sound(); touched(); });
});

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
