// Main menu screen — full-screen gothic entry.
import { el } from '../util.js';
import { url } from '../assets.js';
import { getManifest } from '../assets.js';
import { hasSave } from '../state.js';
import { initAudio, sfx } from '../audio.js';

export function renderMenu(root, { onNewGame, onContinue }) {
  root.innerHTML = '';

  const m = getManifest();
  const bg = el('div', 'menu-bg');
  bg.style.backgroundImage = `url(${url(m.menu)})`;
  root.appendChild(bg);
  root.appendChild(el('div', 'menu-vignette'));

  const content = el('div', 'menu-content');

  const titleWrap = el('div', 'menu-titlewrap');
  titleWrap.appendChild(el('div', 'menu-ornament', '❖ ❖ ❖'));
  titleWrap.appendChild(el('div', 'menu-title', 'IDLE SOULS'));
  titleWrap.appendChild(el('div', 'menu-sub', 'A thousand waves of the damned'));
  titleWrap.appendChild(el('div', 'menu-ornament', '❖ ❖ ❖'));
  content.appendChild(titleWrap);

  const nav = el('nav', 'menu-nav');
  const save = hasSave();

  const makeBtn = (label, sub, cls, fn) => {
    const b = el('button', `menu-btn ${cls || ''}`);
    b.appendChild(el('span', 'mb-gem', '❧'));
    const txt = el('span', 'mb-text');
    txt.appendChild(el('span', 'mb-label', label));
    if (sub) txt.appendChild(el('span', 'mb-sub', sub));
    b.appendChild(txt);
    b.addEventListener('click', () => { initAudio(); sfx.ui(); fn(); });
    b.addEventListener('mouseenter', () => sfx.ui());
    return b;
  };

  if (save) {
    nav.appendChild(makeBtn('Continue', 'Your hunt resumes', 'primary', onContinue));
    nav.appendChild(makeBtn('New Game', 'Abandon the old soul', 'danger', () => {
      if (!window.confirm('Start a new game? Your current save will be erased.')) return;
      onNewGame();
    }));
  } else {
    nav.appendChild(makeBtn('Begin the Hunt', 'Wave 1 of 1000 awaits', 'primary', onNewGame));
  }
  content.appendChild(nav);

  content.appendChild(el('div', 'menu-note',
    'Click the damned to harvest their souls · 10 locations · 1000 waves · infinite NG+'));
  content.appendChild(el('div', 'menu-keys',
    'E equipment · B shop · K spells · N souls · T stats · G settings · 1–4 cast · Esc close'));

  root.appendChild(content);
}
