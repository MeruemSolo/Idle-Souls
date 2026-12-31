// Main menu screen.
import { el } from '../util.js';
import { url } from '../assets.js';
import { getManifest } from '../assets.js';
import { hasSave } from '../state.js';

export function renderMenu(root, { onNewGame, onContinue }) {
  root.innerHTML = '';

  const m = getManifest();
  const bg = el('div', 'menu-bg');
  bg.style.backgroundImage = `url(${url(m.menu)})`;
  root.appendChild(bg);
  root.appendChild(el('div', 'menu-vignette'));

  const content = el('div', 'menu-content');
  content.appendChild(el('div', 'menu-title', 'IDLE SOULS'));
  content.appendChild(el('div', 'menu-sub', 'A thousand waves of the damned'));

  const save = hasSave();
  if (save) {
    const btnContinue = el('button', null, 'Continue');
    btnContinue.addEventListener('click', onContinue);
    content.appendChild(btnContinue);
  }

  const btnNew = el('button', save ? 'danger' : null, save ? 'New Game' : 'Begin the Hunt');
  btnNew.addEventListener('click', () => {
    if (save && !window.confirm('Start a new game? Your current save will be erased.')) return;
    onNewGame();
  });
  content.appendChild(btnNew);

  content.appendChild(el('div', 'menu-note',
    'Click the damned to harvest their souls · 10 locations · 1000 waves'));

  root.appendChild(content);
}
