// Character screen: equipment, chest stash and the (limitless) inventory in one view.
import { el, clear } from '../util.js';
import { url, getManifest } from '../assets.js';
import { RARITIES, RARITY_COLORS } from '../data/balance.js';
import { renderEquipPanel } from './equipPanel.js';
import { renderInventory, openChest } from './inventory.js';

function renderChestSection(parent, state, ctx) {
  const m = getManifest();
  const total = state.chests.reduce((a, b) => a + b, 0);

  parent.appendChild(el('div', 'panel-title', `Chests · ${total}`));
  if (!total) {
    parent.appendChild(el('div', 'inv-hint chest-empty',
      'No chests yet — monsters drop them (5% base chance). Bosses guarantee Legendary ones.'));
    return;
  }
  const row = el('div', 'chest-row');
  state.chests.forEach((count, idx) => {
    if (!count) return;
    const slot = el('div', 'chest-slot big');
    slot.style.borderColor = RARITY_COLORS[RARITIES[idx]];
    const img = el('img');
    img.src = url(m.chests[idx]);
    img.draggable = false;
    slot.appendChild(img);
    slot.appendChild(el('span', 'chest-count', `${count}`));
    slot.title = `Open ${RARITIES[idx]} chest ×${count}`;
    slot.addEventListener('click', () => openChest(state, ctx, idx));
    row.appendChild(slot);
  });
  parent.appendChild(row);
}

export function renderCharacterScreen(body, state, ctx) {
  clear(body);
  const layout = el('div', 'char-layout');

  const left = el('div', 'char-left equip-panel');
  renderEquipPanel(left, state, ctx);
  layout.appendChild(left);

  const right = el('div', 'char-right');
  renderChestSection(right, state, ctx);
  renderInventory(right, state, ctx);
  layout.appendChild(right);

  body.appendChild(layout);
}
