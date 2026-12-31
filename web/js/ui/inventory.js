// Inventory tab + chest opening modal + item detail modal.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { RARITIES, RARITY_COLORS, sellPrice } from '../data/balance.js';
import { rollChestLoot } from '../data/itemgen.js';
import { itemIconEl, attachTooltip, describeItem, rarityColor } from './items.js';
import { openModal } from './modal.js';
import { toast } from './toast.js';
import { sfx } from '../audio.js';

export function renderInventory(body, state, ctx) {
  clear(body);
  const m = getManifest();

  const head = el('div', 'inv-head');
  head.appendChild(el('span', null, `${state.inventory.length} / ${ctx.INVENTORY_CAP} items`));
  const hint = el('span', 'inv-hint', 'Click an item to equip or sell');
  head.appendChild(hint);
  body.appendChild(head);

  if (!state.inventory.length) {
    body.appendChild(el('div', 'stub',
      'Empty. Monsters drop chests — open them from the bar below.<br><b>Bosses guarantee Legendary chests.</b>'));
    return;
  }

  const sorted = [...state.inventory].sort((a, b) =>
    (b.rarity - a.rarity) || (a.kind < b.kind ? -1 : 1) || (b.dmg || 0) - (a.dmg || 0));

  const grid = el('div', 'inv-grid');
  for (const item of sorted) {
    const cell = itemIconEl(item, m, 58);
    cell.classList.add('inv-cell');
    attachTooltip(cell, item, m, () => {
      if (item.kind === 'armor') return state.equipment[item.slot];
      return state.equipment.weapon;
    });
    cell.addEventListener('click', () => openItemDetail(state, ctx, item));
    grid.appendChild(cell);
  }
  body.appendChild(grid);
}

/* ---------------- item detail modal ---------------- */

function openItemDetail(state, ctx, item) {
  const m = getManifest();
  const box = el('div', 'item-detail');

  const card = el('div', 'detail-card');
  card.style.borderColor = rarityColor(item);
  card.appendChild(itemIconEl(item, m, 92));
  const info = el('div', 'detail-info');
  const title = el('div', 'detail-name', item.name);
  title.style.color = rarityColor(item);
  info.appendChild(title);
  describeItem(item).slice(1).forEach(l => {
    info.appendChild(el('div', l.cls, l.text));
  });
  card.appendChild(info);
  box.appendChild(card);

  const btnRow = el('div', 'detail-buttons');
  const slotKey = item.kind === 'armor' ? item.slot : 'weapon';

  const btnEquip = el('button', null, 'Equip');
  btnEquip.addEventListener('click', () => {
    equipItem(state, ctx, item, slotKey);
    close();
  });
  const btnSell = el('button', null, `Sell · +${fmt(sellPrice(item))} souls`);
  btnSell.addEventListener('click', () => {
    const idx = state.inventory.indexOf(item);
    if (idx >= 0) state.inventory.splice(idx, 1);
    state.souls += sellPrice(item);
    sfx.buy();
    toast({ title: `+${fmt(sellPrice(item))} souls`, sub: item.name });
    close();
    ctx.refresh();
  });
  const btnClose = el('button', 'danger', 'Close');
  btnClose.addEventListener('click', () => close());

  btnRow.appendChild(btnEquip);
  btnRow.appendChild(btnSell);
  btnRow.appendChild(btnClose);
  box.appendChild(btnRow);
  const close = openModal(box);
}

export function equipItem(state, ctx, item, slotKey) {
  const idx = state.inventory.indexOf(item);
  if (idx < 0) return;
  state.inventory.splice(idx, 1);
  const prev = state.equipment[slotKey];
  state.equipment[slotKey] = item;
  if (prev) state.inventory.push(prev);
  ctx.refresh();
  sfx.equip();
  toast({ title: item.name, sub: 'Equipped', color: rarityColor(item) });
}

/* ---------------- chest opening ---------------- */

export function openChest(state, ctx, chestIdx) {
  if ((state.chests[chestIdx] || 0) <= 0) return;
  if (state.inventory.length >= ctx.INVENTORY_CAP) {
    ctx.toastWarn('Inventory is full — sell some items first');
    return;
  }
  const m = getManifest();
  const rarity = RARITIES[chestIdx];
  const color = RARITY_COLORS[rarity];

  state.chests[chestIdx]--;
  sfx.chestOpen();
  const item = rollChestLoot(chestIdx, state.wave);

  const box = el('div', 'chest-open');
  const chestImg = el('img', 'chest-img shaking');
  chestImg.src = url(m.chests[chestIdx]);
  chestImg.draggable = false;
  box.appendChild(chestImg);
  box.appendChild(el('div', 'chest-title', `Opening ${rarity} chest…`));
  box.appendChild(el('div', 'chest-hint', 'click to skip'));
  const close = openModal(box, { className: 'chest-modal' });

  let revealed = false;
  const reveal = () => {
    if (revealed) return;
    revealed = true;
    clearTimeout(timer);
    box.innerHTML = '';
    box.classList.add('revealed');

    const card = el('div', 'detail-card loot-card');
    card.style.borderColor = rarityColor(item);
    card.appendChild(itemIconEl(item, m, 96));
    const info = el('div', 'detail-info');
    const title = el('div', 'detail-name', item.name);
    title.style.color = rarityColor(item);
    info.appendChild(title);
    describeItem(item).slice(0, 8).forEach(l => info.appendChild(el('div', l.cls, l.text)));
    card.appendChild(info);
    box.appendChild(card);

    const btnTake = el('button', null, 'Take');
    btnTake.addEventListener('click', () => {
      sfx.equip();
      state.inventory.push(item);
      close();
      ctx.refresh();
    });
    box.appendChild(btnTake);
  };
  const timer = setTimeout(reveal, 900);
  box.addEventListener('pointerdown', reveal);
}
