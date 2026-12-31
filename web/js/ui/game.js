// Game screen: layout, top bar, equipment panel, combat area, tabs, bottom bar.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { derivedStats, saveState } from '../state.js';
import {
  LOCATIONS, locationIndexForWave, waveInLocation,
  isBossWave, isUniqueBossWave, bossIndexForWave,
} from '../data/locations.js';

const SLOT_LABELS = {
  weapon: 'Weapon', helmet: 'Helmet', chestplate: 'Chestplate',
  gauntlets: 'Gauntlets', greaves: 'Greaves',
};

export function renderGame(root, state, { onExitToMenu }) {
  root.innerHTML = '';
  const m = getManifest();
  const derived = derivedStats(state);

  /* ---------------- top bar ---------------- */
  const top = el('div', 'topbar');
  top.appendChild(el('div', 'tb-logo', 'IDLE SOULS'));

  const loc = LOCATIONS[locationIndexForWave(state.wave)];

  const soulsChip = el('div', 'chip');
  const soulImg = el('img');
  soulImg.src = url(m.souls[0]);
  soulsChip.appendChild(soulImg);
  soulsChip.appendChild(el('span', 'lbl', 'Souls'));
  const soulsVal = el('span', 'val', fmt(state.souls));
  soulsChip.appendChild(soulsVal);
  top.appendChild(soulsChip);

  const waveChip = el('div', 'chip wave');
  waveChip.appendChild(el('span', 'lbl', 'Wave'));
  waveChip.appendChild(el('span', 'val', `${state.wave} / 1000`));
  waveChip.appendChild(el('span', 'lbl', `· ${loc.name}${state.ng > 0 ? ` · NG+${state.ng}` : ''}`));
  top.appendChild(waveChip);

  top.appendChild(el('div', 'tb-spacer'));

  const btnSave = el('button', null, 'Save');
  btnSave.addEventListener('click', () => { saveState(state); btnSave.textContent = 'Saved ✓'; setTimeout(() => { btnSave.textContent = 'Save'; }, 1200); });
  const btnMenu = el('button', null, 'Menu');
  btnMenu.addEventListener('click', () => { saveState(state); onExitToMenu(); });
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

  equip.appendChild(el('div', 'panel-title', 'Rings'));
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
  const bg = el('div', 'loc-bg');
  bg.style.backgroundImage = `url(${url(loc.bg)})`;
  combat.appendChild(bg);
  combat.appendChild(el('div', 'combat-vignette'));

  const wrap = el('div', 'enemy-wrap');
  const plate = el('div', 'enemy-nameplate');
  const wInLoc = waveInLocation(state.wave);
  let enemyName, enemySub, enemySprite;
  if (isUniqueBossWave(state.wave)) {
    enemyName = loc.uniqueBoss;
    enemySub = `Unique Boss · Wave ${state.wave}`;
    enemySprite = m.uniqueBosses[locationIndexForWave(state.wave)];
  } else if (isBossWave(state.wave)) {
    const bi = bossIndexForWave(state.wave);
    enemyName = loc.bosses[bi];
    enemySub = `Boss · Wave ${state.wave}`;
    enemySprite = m.bosses[String(loc.id)][bi];
  } else {
    const mi = (wInLoc + state.waveKills - 1) % 10;
    enemyName = loc.monsters[mi];
    enemySub = `Wave ${state.wave} · ${state.waveKills + 1} / 5`;
    enemySprite = m.monsters[String(loc.id)][mi];
  }
  plate.appendChild(el('div', 'enemy-name', enemyName));
  plate.appendChild(el('div', 'enemy-sub', enemySub));
  wrap.appendChild(plate);

  const hp = el('div', 'hpbar');
  const hpFill = el('div', 'fill');
  hp.appendChild(hpFill);
  hp.appendChild(el('div', 'hp-text', '100 / 100'));
  wrap.appendChild(hp);

  const sprite = el('img', 'enemy-sprite');
  sprite.src = url(enemySprite);
  sprite.alt = enemyName;
  wrap.appendChild(sprite);
  combat.appendChild(wrap);
  combat.appendChild(el('div', 'combat-hint', 'Combat unlocks in Stage 3'));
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
  hpBar.appendChild(el('div', 'fill'));
  hpBar.firstChild.style.width = '100%';
  hpBar.appendChild(el('span', null, `${derived.maxHp} / ${derived.maxHp}`));
  const manaBar = el('div', 'pbar mana');
  manaBar.appendChild(el('div', 'fill'));
  manaBar.firstChild.style.width = '100%';
  manaBar.appendChild(el('span', null, `${derived.maxMana} / ${derived.maxMana}`));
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
  bottom.appendChild(chestBar);

  root.appendChild(bottom);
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
