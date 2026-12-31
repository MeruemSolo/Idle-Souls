// Game screen: full-bleed combat arena, overlay HUD, full-screen menu screens.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { RARITIES, RARITY_COLORS, refreshAggregation } from '../data/balance.js';
import { saveState } from '../state.js';
import { TOTAL_WAVES } from '../data/locations.js';
import { Combat } from '../combat.js';
import { initToasts, toast } from './toast.js';
import { renderEquipPanel } from './equipPanel.js';
import { renderInventory, openChest } from './inventory.js';
import { renderSouls } from './souls.js';
import { renderShop } from './shop.js';
import { renderSpells } from './spells.js';
import { renderStatsScreen } from './statsScreen.js';
import { renderSettingsScreen } from './settingsScreen.js';
import { initScreens, openScreen, closeScreen, refreshOpenScreen } from './screens.js';
import { SPELLS, SCHOOL_INFO } from '../data/spells.js';
import { initAudio, isMuted, setMuted, sfx } from '../audio.js';

const INVENTORY_CAP = 60;

export function renderGame(root, state, { onExitToMenu }) {
  root.innerHTML = '';
  const m = getManifest();
  const refs = {};
  refreshAggregation(state);

  /* ---------------- combat arena (full screen) ---------------- */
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
  refs.spellFlash = el('div', 'combat-flash spell-flash');
  combat.appendChild(refs.spellFlash);
  initToasts(combat);
  root.appendChild(combat);

  /* ---------------- top HUD ---------------- */
  const top = el('div', 'topbar overlay');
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

  const btnMute = el('button', 'mute-btn', isMuted() ? '🔇' : '🔊');
  btnMute.title = 'Toggle sound';
  btnMute.addEventListener('click', () => {
    initAudio();
    setMuted(!isMuted());
    btnMute.textContent = isMuted() ? '🔇' : '🔊';
    if (!isMuted()) sfx.ui();
  });
  top.appendChild(btnMute);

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

  /* ---------------- shared context ---------------- */
  const ctx = {
    INVENTORY_CAP,
    state,
    refs,
    combat: null,
    toastWarn: (msg) => toast({ title: msg, color: '#e05252' }),
    refresh: () => {
      refreshAggregation(state);
      saveState(state);
      refreshOpenScreen();
      refs.renderChests();
      refs.renderSpellBar();
      if (ctx.combat) ctx.combat.updatePlayerBars();
    },
  };

  /* ---------------- screens ---------------- */
  initScreens(root);
  const SCREENS = [
    { key: 'e', name: 'equipment', title: 'Equipment', icon: '⚔', render: (b) => renderEquipPanel(b, state, ctx) },
    { key: 'i', name: 'inventory', title: 'Inventory', icon: '🎒', render: (b) => renderInventory(b, state, ctx) },
    { key: 'b', name: 'shop', title: 'Shop', icon: '⚖', render: (b) => renderShop(b, state, ctx) },
    { key: 'k', name: 'spells', title: 'Spells', icon: '✦', render: (b) => renderSpells(b, state, ctx) },
    { key: 'n', name: 'souls', title: 'Boss Souls', icon: '◉', render: (b) => renderSouls(b, state, ctx) },
    { key: 't', name: 'stats', title: 'Statistics', icon: '📜', render: (b) => renderStatsScreen(b, state) },
    { key: 'g', name: 'settings', title: 'Settings', icon: '⚙', render: (b) => renderSettingsScreen(b, state, ctx, {
      onWipe: () => { closeScreen(true); combatEngine.stop(); onExitToMenu(); },
    }) },
  ];

  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const def = SCREENS.find(s => s.key === k);
    if (def) openScreen(def.name, def.title, def.key.toUpperCase(), def.render);
  });

  /* ---------------- bottom HUD ---------------- */
  const bottom = el('footer', 'bottom-bar overlay');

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
  refs.buffChips = el('div', 'buff-chips');
  bars.appendChild(refs.buffChips);
  bottom.appendChild(bars);

  const spellBar = el('div', 'spell-bar');
  refs.spellSlots = [];
  refs.renderSpellBar = () => {
    clear(spellBar);
    refs.spellSlots = [];
    for (let i = 0; i < 4; i++) {
      const id = state.spells.equipped[i];
      const s = el('div', `spell-slot${id === null || id === undefined ? ' empty' : ''}`);
      const ic = el('img');
      ic.draggable = false;
      if (id !== null && id !== undefined) {
        const spell = SPELLS[id];
        ic.src = url(m.spells[spell.school][id % 5]);
        s.style.borderColor = SCHOOL_INFO[spell.school].color;
        s.title = `${spell.name} — ${spell.manaCost} mana, ${spell.cooldown}s CD\n${spell.desc}`;
      } else {
        ic.src = url(m.spells.ember[0]);
      }
      s.appendChild(ic);
      const cover = el('div', 'cd-cover');
      s.appendChild(cover);
      s._cover = cover;
      s.appendChild(el('span', 'spell-key', `${i + 1}`));
      s.addEventListener('click', () => { if (ctx.combat) ctx.combat.castSpell(i); });
      refs.spellSlots.push(s);
      spellBar.appendChild(s);
    }
    if (ctx.combat) ctx.combat.updateSpellBar();
  };
  refs.renderSpellBar();
  bottom.appendChild(spellBar);

  const chestBar = el('div', 'chest-bar');
  refs.renderChests = () => {
    clear(chestBar);
    state.chests.forEach((count, idx) => {
      if (!count) return;
      const slot = el('div', 'chest-slot');
      const img = el('img');
      img.src = url(m.chests[idx]);
      img.draggable = false;
      slot.appendChild(img);
      slot.appendChild(el('span', 'chest-count', `${count}`));
      slot.style.cursor = 'pointer';
      slot.title = `Open ${RARITIES[idx]} chest ×${count}`;
      slot.addEventListener('click', () => openChest(state, ctx, idx));
      chestBar.appendChild(slot);
    });
  };
  refs.renderChests();
  bottom.appendChild(chestBar);

  bottom.appendChild(el('div', 'tb-spacer'));

  const rail = el('div', 'screen-rail');
  for (const def of SCREENS) {
    const b = el('button', 'rail-btn');
    b.appendChild(el('span', 'rail-icon', def.icon));
    b.appendChild(el('span', 'rail-key', def.key.toUpperCase()));
    b.title = `${def.title} (${def.key.toUpperCase()})`;
    b.addEventListener('click', () => openScreen(def.name, def.title, def.key.toUpperCase(), def.render));
    rail.appendChild(b);
  }
  bottom.appendChild(rail);

  root.appendChild(bottom);

  /* ---------------- combat engine ---------------- */
  const combatEngine = new Combat(state, refs);
  ctx.combat = combatEngine;
  combatEngine.start();

  btnMenu.addEventListener('click', () => {
    closeScreen(true);
    combatEngine.stop();
    saveState(state);
    onExitToMenu();
  });

  return {
    stop: () => combatEngine.stop(),
  };
}
