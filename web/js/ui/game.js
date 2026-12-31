// Game screen: layout + live combat wiring + tab system.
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
import { SPELLS, SCHOOL_INFO } from '../data/spells.js';
import { initAudio, isMuted, setMuted, sfx } from '../audio.js';

const INVENTORY_CAP = 60;

export function renderGame(root, state, { onExitToMenu }) {
  root.innerHTML = '';
  const m = getManifest();
  const refs = {};
  refreshAggregation(state);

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

  /* ---------------- middle row ---------------- */
  const mid = el('div', 'mid');

  const equipContainer = el('aside', 'equip-panel');
  mid.appendChild(equipContainer);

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
  refs.spellFlash = el('div', 'combat-flash spell-flash');
  combat.appendChild(refs.spellFlash);
  initToasts(combat);
  mid.appendChild(combat);

  /* ---------------- tabs ---------------- */
  const tabs = el('aside', 'tabs-panel');
  const tabBar = el('div', 'tabs');
  const tabBody = el('div', 'tab-body');

  const ctx = {
    INVENTORY_CAP,
    state,
    refs,
    combat: null,
    toastWarn: (msg) => toast({ title: msg, color: '#e05252' }),
    refresh: () => {
      refreshAggregation(state);
      saveState(state);
      renderEquipPanel(equipContainer, state, ctx);
      renderActiveTab();
      refs.renderChests();
      refs.renderSpellBar();
      if (ctx.combat) ctx.combat.updatePlayerBars();
    },
  };

  const TAB_DEFS = [
    ['Inventory', (b) => renderInventory(b, state, ctx)],
    ['Shop', (b) => renderShop(b, state, ctx)],
    ['Spells', (b) => renderSpells(b, state, ctx)],
    ['Souls', (b) => renderSouls(b, state, ctx)],
  ];
  let activeTab = 0;
  function renderActiveTab() {
    tabBar.querySelectorAll('.tab').forEach((x, i) => x.classList.toggle('active', i === activeTab));
    TAB_DEFS[activeTab][1](tabBody);
  }
  TAB_DEFS.forEach(([name], i) => {
    const t = el('div', 'tab', name);
    t.addEventListener('click', () => { activeTab = i; sfx.ui(); renderActiveTab(); });
    tabBar.appendChild(t);
  });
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
  refs.buffChips = el('div', 'buff-chips');
  bottom.appendChild(refs.buffChips);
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
    chestBar.appendChild(el('div', 'bottom-label', 'Chests'));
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

  root.appendChild(bottom);

  /* ---------------- combat + first render ---------------- */
  renderEquipPanel(equipContainer, state, ctx);
  renderActiveTab();

  const combatEngine = new Combat(state, refs);
  ctx.combat = combatEngine;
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
