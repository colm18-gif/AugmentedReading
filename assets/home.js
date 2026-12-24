// Homepage: runs the drawings and opens them inside the chapter.
import * as scenes from './scenes.js?v=20261224c';
import {mount, calm} from './stage.js?v=20261224c';

document.querySelectorAll('[data-scene]').forEach(box => {
  const month = box.querySelector('input[type=range]');
  const {scene, touched, redraw} = mount(box, scenes[box.dataset.scene], {onFrame: s => { if (month && document.activeElement !== month) month.value = s.day; }});
  month?.addEventListener('input', () => { scene.set(+month.value); redraw(); month.setAttribute('aria-valuetext', scene.month); });
  box.querySelector('[data-sound]')?.addEventListener('click', () => { scene.sound(); touched(); });
});

/* The chapter: press a marked sentence and its drawing opens below. */
const page = document.querySelector('.chapter');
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
    if (m) set(m, m.getAttribute('aria-expanded') !== 'true');
  });
}
