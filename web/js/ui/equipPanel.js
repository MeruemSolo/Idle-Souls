// Left panel: equipment slots, ring slots, derived stats. Fully re-rendered on change.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { derivedStats } from '../data/balance.js';
import { RINGS, CURSED_RINGS } from '../data/rings.js';
import { ARMOR_SETS } from '../data/armor.js';
import { itemIconEl, attachTooltip } from './items.js';
import { openModal } from './modal.js';
import { refreshAggregation } from '../data/balance.js';
import { saveState } from '../state.js';

const SLOT_LABELS = {
  weapon: 'Weapon', helmet: 'Helmet', chestplate: 'Chestplate',
  gauntlets: 'Gauntlets', greaves: 'Greaves',
};

export function renderEquipPanel(container, state, ctx) {
  clear(container);
  const m = getManifest();
  const eq = state.equipment;

  container.appendChild(el('div', 'panel-title', 'Equipment'));
  const grid = el('div', 'equip-grid');
  for (const key of ['weapon', 'helmet', 'chestplate', 'gauntlets', 'greaves']) {
    const item = eq[key];
    const slot = el('div', `slot${item ? ' filled' : ' empty'}`);
    const icon = el('img', 'slot-icon');
    icon.src = item ? url(itemSpriteRef(item, m)) : slotPlaceholder(key, m);
    icon.draggable = false;
    slot.appendChild(icon);
    slot.appendChild(el('span', 'slot-name', item ? item.name : SLOT_LABELS[key]));
    if (item) {
      slot.style.borderColor = rarityColorOf(item);
      attachTooltip(slot, item, m);
      slot.addEventListener('click', () => unequipModal(state, ctx, key));
    }
    grid.appendChild(slot);
  }
  container.appendChild(grid);

  // rings
  container.appendChild(el('div', 'panel-title', `Rings · ${state.ringsCollected.length}/30`));
  const ringRow = el('div', 'slots-row');
  for (let i = 0; i < 4; i++) {
    ringRow.appendChild(ringSlotEl(state, ctx, m, i, false));
  }
  container.appendChild(ringRow);
  const bossRingRow = el('div', 'slots-row two');
  for (let i = 0; i < 2; i++) {
    bossRingRow.appendChild(ringSlotEl(state, ctx, m, i, true));
  }
  container.appendChild(bossRingRow);

  // stats
  container.appendChild(el('div', 'panel-title', 'Stats'));
  const d = derivedStats(state);
  const agg = state._agg || refreshAggregation(state);
  const stats = el('div', 'stats-block');
  const lines = [
    ['Click Damage', fmt(d.clickDamage)],
    ['Crit Chance', `${d.critChance.toFixed(1)}%`],
    ['Crit Damage', `×${d.critMult.toFixed(2)}`],
    ['Defense', fmt(d.defense)],
    ['Max HP', fmt(d.maxHp)],
    ['Max Mana', fmt(d.maxMana)],
    ['Mana Regen', `${d.manaRegen.toFixed(1)}/s`],
    ['Chest Drop', `${(d.chestChance * 100).toFixed(1)}%`],
    ['Souls Gained', `+${Math.round((d.soulGain - 1) * 100)}%`],
  ];
  if (agg.dotMult > 1) lines.push(['DoT Damage', `+${Math.round((agg.dotPct))}%`]);
  if (agg.lifestealPct > 0) lines.push(['Lifesteal', `${agg.lifestealPct}%`]);
  if (agg.activeSet) lines.push(['Set Bonus', `${agg.activeSet.name}`]);
  for (const [k, v] of lines) {
    const line = el('div', 'stat-line');
    line.appendChild(el('span', 'k', k));
    line.appendChild(el('span', 'v', v));
    stats.appendChild(line);
  }
  container.appendChild(stats);
}

function itemSpriteRef(item, m) {
  if (item.kind === 'weapon') return m.weapons[item.archetype][item.tier];
  if (item.kind === 'uweapon') return m.uniqueWeapons[item.uboss - 1];
  return m.armor[item.slot][item.set];
}

function rarityColorOf(item) {
  const colors = { 0: '#b8b8b8', 1: '#4caf7d', 2: '#4a7de0', 3: '#9b59d0', 4: '#e0932f', 5: '#e05252', 6: '#f0e6f0', 7: '#ffd700' };
  return colors[item.rarity] || colors[0];
}

function slotPlaceholder(key, m) {
  switch (key) {
    case 'weapon': return url(m.weapons.strength[0]);
    case 'helmet': return url(m.armor.helmet[0]);
    case 'chestplate': return url(m.armor.chestplate[0]);
    case 'gauntlets': return url(m.armor.gauntlets[0]);
    case 'greaves': return url(m.armor.greaves[0]);
    default: return url(m.chests[0]);
  }
}

function ringSlotEl(state, ctx, m, idx, cursed) {
  const eqArr = cursed ? state.equipment.bossRings : state.equipment.rings;
  const ringId = eqArr[idx];
  const slot = el('div', `slot ring-slot${ringId !== null && ringId !== undefined ? ' filled' : ' empty'}`);
  const icon = el('img', 'slot-icon');
  icon.draggable = false;
  if (ringId !== null && ringId !== undefined) {
    icon.src = cursed ? url(m.cursedRings[ringId]) : url(m.rings[ringId]);
    slot.style.borderColor = cursed ? '#e05252' : '#e0932f';
    const data = cursed ? CURSED_RINGS[ringId] : RINGS[ringId];
    slot.appendChild(icon);
    slot.appendChild(el('span', 'slot-name', data.name));
    // pseudo-item tooltip
    attachTooltip(slot, ringAsItem(data, cursed), m);
  } else {
    icon.src = cursed ? url(m.cursedRings[0]) : url(m.rings[0]);
    slot.appendChild(icon);
    slot.appendChild(el('span', 'slot-name', cursed ? `Cursed ${idx + 1}` : `Ring ${idx + 1}`));
  }
  slot.addEventListener('click', () => openRingPicker(state, ctx, idx, cursed));
  return slot;
}

/** Wrap ring data into a tooltip-compatible pseudo item. */
function ringAsItem(data, cursed) {
  return {
    kind: 'ring',
    rarity: cursed ? 5 : 4,
    name: data.name,
    affixes: (data.affixes || []).map(a => ({ ...a, label: ringAffixLabel(a) })),
    affixText: data.flavor,
  };
}

function ringAffixLabel(a) {
  const sign = a.value > 0 ? '+' : '';
  switch (a.stat) {
    case 'damagePct': return `${sign}${a.value}% damage`;
    case 'critChance': return `${sign}${a.value}% crit chance`;
    case 'critMultPct': return `${sign}${a.value}% crit damage`;
    case 'maxManaPct': return `${sign}${a.value}% max mana`;
    case 'manaRegen': return `${sign}${a.value} mana regen/s`;
    case 'maxHpPct': return `${sign}${a.value}% max HP`;
    case 'defenseFlat': return `${sign}${a.value} defense`;
    case 'soulsPct': return `${sign}${a.value}% souls gained`;
    case 'chestPct': return `${sign}${a.value}% chest drop chance`;
    case 'dotPct': return `${sign}${a.value}% poison & bleed damage`;
    case 'lifestealPct': return `${sign}${a.value}% lifesteal`;
    default: return `${sign}${a.value} ${a.stat}`;
  }
}

function openRingPicker(state, ctx, slotIdx, cursed) {
  const m = getManifest();
  const eqArr = cursed ? state.equipment.bossRings : state.equipment.rings;
  const owned = cursed ? state.cursedRings : state.ringsCollected;
  const box = el('div', 'picker-box');
  box.appendChild(el('div', 'picker-title', cursed ? 'Cursed Rings' : `Rings · slot ${slotIdx + 1}`));

  const grid = el('div', 'picker-grid');
  const current = eqArr[slotIdx];
  let has = false;

  owned.forEach(id => {
    const equippedElsewhere = eqArr.includes(id) && eqArr[slotIdx] !== id;
    if (equippedElsewhere) return;
    has = true;
    const data = cursed ? CURSED_RINGS[id] : RINGS[id];
    const cell = el('div', 'picker-cell');
    const img = el('img');
    img.src = cursed ? url(m.cursedRings[id]) : url(m.rings[id]);
    img.draggable = false;
    cell.appendChild(img);
    cell.appendChild(el('div', 'picker-name', data.name));
    cell.style.borderColor = cursed ? '#e05252' : '#e0932f';
    if (eqArr[slotIdx] === id) cell.classList.add('equipped');
    attachTooltip(cell, ringAsItem(data, cursed), m);
    cell.addEventListener('click', () => {
      eqArr[slotIdx] = id;
      close();
      ctx.refresh();
    });
    grid.appendChild(cell);
  });

  if (!has) {
    grid.appendChild(el('div', 'stub', cursed
      ? 'No cursed rings yet. Exchange unique boss souls in the Souls tab.'
      : 'No rings yet. Normal bosses (waves 20/40/60/80) drop them.'));
  }
  box.appendChild(grid);

  if (current !== null && current !== undefined) {
    const btnUnequip = el('button', 'danger', 'Unequip');
    btnUnequip.addEventListener('click', () => {
      eqArr[slotIdx] = null;
      close();
      ctx.refresh();
    });
    box.appendChild(btnUnequip);
  }
  const close = openModal(box, { className: 'ring-picker' });
}

function unequipModal(state, ctx, key) {
  const item = state.equipment[key];
  const m = getManifest();
  const box = el('div', 'item-detail');
  const card = el('div', 'detail-card');
  card.style.borderColor = rarityColorOf(item);
  const icon = itemIconEl(item, m, 84);
  card.appendChild(icon);
  const info = el('div', 'detail-info');
  const title = el('div', 'detail-name', item.name);
  title.style.color = rarityColorOf(item);
  info.appendChild(title);
  card.appendChild(info);
  box.appendChild(card);

  const btnRow = el('div', 'detail-buttons');
  const btnUnequip = el('button', null, 'Unequip');
  btnUnequip.addEventListener('click', () => {
    if (state.inventory.length >= ctx.INVENTORY_CAP) {
      ctx.toastWarn('Inventory is full');
      return;
    }
    state.equipment[key] = null;
    state.inventory.push(item);
    close();
    ctx.refresh();
  });
  const btnClose = el('button', 'danger', 'Close');
  btnClose.addEventListener('click', () => close());
  btnRow.appendChild(btnUnequip);
  btnRow.appendChild(btnClose);
  box.appendChild(btnRow);
  const close = openModal(box);
}
