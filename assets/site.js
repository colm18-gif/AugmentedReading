// Navigation remains available without JavaScript; collapse it only when enhanced.
const menu = document.querySelector('.menu-toggle');
const links = document.querySelector('#primary-links');
if (menu && links) {
  menu.closest('nav').classList.add('nav-enhanced');
  const smallScreen = window.matchMedia('(max-width: 900px)');
  function syncMenu() {
    links.hidden = smallScreen.matches;
    menu.setAttribute('aria-expanded', String(!links.hidden));
  }
  syncMenu();
  smallScreen.addEventListener('change', syncMenu);
  menu.addEventListener('click', () => {
    links.hidden = !links.hidden;
    menu.setAttribute('aria-expanded', String(!links.hidden));
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && smallScreen.matches && !links.hidden) {
      links.hidden = true;
      menu.setAttribute('aria-expanded', 'false');
      menu.focus();
    }
  });
}
