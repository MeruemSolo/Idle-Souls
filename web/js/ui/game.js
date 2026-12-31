// Game screen: layout + live combat wiring.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { derivedStats } from '../data/balance.js';
import { RARITIES, RARITY_COLORS } from '../data/balance.js';
import { saveState } from '../state.js';
import {
  LOCATIONS, locationIndexForWave, TOTAL_WAVES,
} from '../data/locations.js';
import { Combat } from '../combat.js';
import { initToasts } from './toast.js';

const SLOT_LABELS = {
  weapon: 'Weapon', helmet: 'Helmet', chestplate: 'Chestplate',
  gauntlets: 'Gauntlets', greaves: 'Greaves',
};

export function renderGame(root, state, { onExitToMenu }) {
  root.innerHTML = '';
  const m = getManifest();
  const derived = derivedStats(state);
  const refs = {};

  /* ---------------- top bar ---------------- */
  const top = el('div', 'topbar');
  top.appendChild(el('div', 'tb-logo', 'IDLE SOULS'));

  const soulsChip = el('div', 'chip');
  const soulImg = el('img');
  soulImg.src = url(m.souls[0]);
  soulsChip.appendChild(soulImg);
  soulsChip.appendChild(el('span', 'lbl', 'Souls'));
  refs.soulsVal = el('span', 'val', fmt(state.souls));
  soulsChip.appendChild(refs.soulsVal);
  top.appendChild(soulsChip);

  const waveChip = el('div', 'chip wave');
  waveChip.appendChild(el('span', 'lbl', 'Wave'));
  refs.waveVal = el('span', 'val', `${state.wave} / ${TOTAL_WAVES}`);
  refs.locVal = el('span', 'lbl', '');
  waveChip.appendChild(refs.waveVal);
  waveChip.appendChild(refs.locVal);
  top.appendChild(waveChip);

  top.appendChild(el('div', 'tb-spacer'));

  const btnSave = el('button', null, 'Save');
  btnSave.addEventListener('click', () => {
    saveState(state);
    btnSave.textContent = 'Saved ✓';
    setTimeout(() => { btnSave.textContent = 'Save'; }, 1200);
  });
  const btnMenu = el('button', null, 'Menu');
  top.appendChild(btnSave);
  top.appendChild(btnMenu);
  root.appendChild(top);

  /* ---------------- middle row ---------------- */
  const mid = el('div', 'mid');

  // equipment panel
  const equip = el('aside', 'equip-panel');
  equip.appendChild(el('div', 'panel-title', 'Equipment'));
  const grid = el('div', 'equip-grid');
  for (const key of ['weapon', 'helmet', 'chestplate', 'gauntlets', 'greaves']) {
    const slot = el('div', 'slot empty');
    const icon = el('img', 'slot-icon');
    icon.src = slotPlaceholder(key, m);
    slot.appendChild(icon);
    slot.appendChild(el('span', 'slot-name', SLOT_LABELS[key]));
    grid.appendChild(slot);
  }
  equip.appendChild(grid);

  equip.appendChild(el('div', 'panel-title', `Rings · ${state.ringsCollected.length}/30`));
  const ringRow = el('div', 'slots-row');
  for (let i = 0; i < 4; i++) ringRow.appendChild(ringSlot(m, `Ring ${i + 1}`));
  equip.appendChild(ringRow);
  const bossRingRow = el('div', 'slots-row two');
  for (let i = 0; i < 2; i++) bossRingRow.appendChild(ringSlot(m, `Cursed ${i + 1}`, true));
  equip.appendChild(bossRingRow);

  equip.appendChild(el('div', 'panel-title', 'Stats'));
  const stats = el('div', 'stats-block');
  const statLines = [
    ['Click Damage', fmt(derived.clickDamage)],
    ['Crit Chance', `${derived.critChance.toFixed(1)}%`],
    ['Max HP', fmt(derived.maxHp)],
    ['Max Mana', fmt(derived.maxMana)],
    ['Mana Regen', `${derived.manaRegen.toFixed(1)}/s`],
    ['Chest Drop', `${(derived.chestChance * 100).toFixed(1)}%`],
    ['Souls Gained', `+${Math.round((derived.soulGain - 1) * 100)}%`],
  ];
  for (const [k, v] of statLines) {
    const line = el('div', 'stat-line');
    line.appendChild(el('span', 'k', k));
    line.appendChild(el('span', 'v', v));
    stats.appendChild(line);
  }
  equip.appendChild(stats);
  mid.appendChild(equip);

  // combat area
  const combat = el('main', 'combat-area');
  refs.combatArea = combat;
  refs.bg = el('div', 'loc-bg');
  combat.appendChild(refs.bg);
  combat.appendChild(el('div', 'combat-vignette'));
  refs.flash = el('div', 'combat-flash');
  combat.appendChild(refs.flash);

  const wrap = el('div', 'enemy-wrap');
  const plate = el('div', 'enemy-nameplate');
  refs.name = el('div', 'enemy-name', '');
  refs.sub = el('div', 'enemy-sub', '');
  plate.appendChild(refs.name);
  plate.appendChild(refs.sub);
  wrap.appendChild(plate);

  const hp = el('div', 'hpbar');
  refs.hpFill = el('div', 'fill');
  hp.appendChild(refs.hpFill);
  refs.hpText = el('div', 'hp-text', '');
  hp.appendChild(refs.hpText);
  wrap.appendChild(hp);

  refs.sprite = el('img', 'enemy-sprite');
  refs.sprite.alt = '';
  refs.sprite.draggable = false;
  wrap.appendChild(refs.sprite);
  combat.appendChild(wrap);
  combat.appendChild(el('div', 'combat-hint', 'Click the enemy to strike'));
  initToasts(combat);
  mid.appendChild(combat);

  // tabs panel
  const tabs = el('aside', 'tabs-panel');
  const tabBar = el('div', 'tabs');
  const tabBody = el('div', 'tab-body');
  const TABS = [
    ['Inventory', 'Your spoils will gather here.<br><b>Stage 5</b>'],
    ['Shop', 'Spend souls on power.<br><b>Stage 6</b>'],
    ['Spells', 'Thirty spells await.<br><b>Stage 6</b>'],
    ['Souls', 'Boss souls are exchanged here.<br><b>Stage 5</b>'],
  ];
  TABS.forEach(([name, stubHtml], i) => {
    const t = el('div', `tab${i === 0 ? ' active' : ''}`, name);
    t.addEventListener('click', () => {
      tabBar.querySelectorAll('.tab').forEach(x => x.classList.remove('active'));
      t.classList.add('active');
      clear(tabBody);
      tabBody.appendChild(el('div', 'stub', stubHtml));
    });
    tabBar.appendChild(t);
  });
  tabBody.appendChild(el('div', 'stub', TABS[0][1]));
  tabs.appendChild(tabBar);
  tabs.appendChild(tabBody);
  mid.appendChild(tabs);

  root.appendChild(mid);

  /* ---------------- bottom bar ---------------- */
  const bottom = el('footer', 'bottom-bar');

  const bars = el('div', 'player-bars');
  const hpBar = el('div', 'pbar hp');
  refs.playerHpFill = el('div', 'fill');
  hpBar.appendChild(refs.playerHpFill);
  refs.playerHpText = el('span', null, '');
  hpBar.appendChild(refs.playerHpText);
  refs.hpBarWrap = hpBar;
  const manaBar = el('div', 'pbar mana');
  refs.manaFill = el('div', 'fill');
  manaBar.appendChild(refs.manaFill);
  refs.manaText = el('span', null, '');
  manaBar.appendChild(refs.manaText);
  bars.appendChild(hpBar);
  bars.appendChild(manaBar);
  bottom.appendChild(bars);

  bottom.appendChild(el('div', 'bottom-label', 'Spells'));
  const spellBar = el('div', 'spell-bar');
  for (let i = 0; i < 4; i++) {
    const s = el('div', 'spell-slot empty');
    const ic = el('img');
    ic.src = url(m.spells.ember[0]);
    s.appendChild(ic);
    s.appendChild(el('span', 'spell-key', `${i + 1}`));
    spellBar.appendChild(s);
  }
  bottom.appendChild(spellBar);

  const chestBar = el('div', 'chest-bar');
  chestBar.appendChild(el('div', 'bottom-label', 'Chests'));
  refs.renderChests = () => {
    clear(chestBar);
    chestBar.appendChild(el('div', 'bottom-label', 'Chests'));
    state.chests.forEach((count, idx) => {
      if (!count) return;
      const slot = el('div', 'chest-slot');
      const img = el('img');
      img.src = url(m.chests[idx]);
      slot.appendChild(img);
      slot.appendChild(el('span', 'chest-count', `${count}`));
      slot.title = `${RARITIES[idx][0].toUpperCase() + RARITIES[idx].slice(1)} chest ×${count}`;
      chestBar.appendChild(slot);
    });
  };
  refs.renderChests();
  bottom.appendChild(chestBar);

  root.appendChild(bottom);

  /* ---------------- combat start ---------------- */
  const combatEngine = new Combat(state, refs);
  combatEngine.start();

  btnMenu.addEventListener('click', () => {
    combatEngine.stop();
    saveState(state);
    onExitToMenu();
  });

  return {
    stop: () => combatEngine.stop(),
  };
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

function ringSlot(m, label, cursed = false) {
  const slot = el('div', 'slot ring-slot empty');
  const icon = el('img', 'slot-icon');
  icon.src = cursed ? url(m.cursedRings[0]) : url(m.rings[0]);
  slot.appendChild(icon);
  slot.appendChild(el('span', 'slot-name', label));
  return slot;
}
