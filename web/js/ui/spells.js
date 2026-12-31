// Spells tab: buy spells with souls, equip up to four.
import { el, clear, fmt } from '../util.js';
import { url, getManifest } from '../assets.js';
import { SPELLS, SPELL_SCHOOLS, SCHOOL_INFO, spellSoulCost } from '../data/spells.js';
import { toast } from './toast.js';
import { sfx } from '../audio.js';

export function renderSpells(body, state, ctx) {
  clear(body);
  const m = getManifest();

  body.appendChild(el('div', 'inv-hint',
    'Spells cost mana and have individual cooldowns. Equip up to 4.'));

  const list = el('div', 'spell-list');
  for (const school of SPELL_SCHOOLS) {
    const info = SCHOOL_INFO[school];
    const head = el('div', 'spell-school', info.name);
    head.style.color = info.color;
    head.style.borderBottomColor = info.color;
    list.appendChild(head);

    for (const spell of SPELLS.filter(s => s.school === school)) {
      const owned = state.spells.owned.includes(spell.id);
      const equippedIdx = state.spells.equipped.indexOf(spell.id);
      const cost = spellSoulCost(spell, state.wave);
      const afford = state.souls >= cost;

      const row = el('div', 'spell-row');
      const iconWrap = el('div', 'spell-icon');
      iconWrap.style.borderColor = info.color;
      const icon = el('img');
      icon.src = url(m.spells[school][spell.id % 5]);
      icon.draggable = false;
      iconWrap.appendChild(icon);
      row.appendChild(iconWrap);

      const mid = el('div', 'spell-mid');
      mid.appendChild(el('div', 'spell-name', spell.name));
      mid.appendChild(el('div', 'spell-desc', spell.desc));
      mid.appendChild(el('div', 'spell-meta',
        `${spell.manaCost} mana · ${spell.cooldown}s cooldown`));
      row.appendChild(mid);

      if (!owned) {
        const btn = el('button', null, `${fmt(cost)}`);
        btn.disabled = !afford;
        btn.title = 'Buy with souls';
        btn.addEventListener('click', () => {
          if (state.souls < cost) return;
          state.souls -= cost;
          state.spells.owned.push(spell.id);
          sfx.buy();
          toast({ img: url(m.spells[school][spell.id % 5]), title: spell.name, sub: 'Spell learned', color: info.color });
          ctx.refresh();
        });
        row.appendChild(btn);
      } else if (equippedIdx >= 0) {
        const btn = el('button', null, `Slot ${equippedIdx + 1} ✓`);
        btn.title = 'Unequip';
        btn.addEventListener('click', () => {
          state.spells.equipped[equippedIdx] = null;
          sfx.ui();
          ctx.refresh();
        });
        row.appendChild(btn);
      } else {
        const btn = el('button', null, 'Equip');
        btn.addEventListener('click', () => {
          const free = state.spells.equipped.indexOf(null);
          if (free < 0) {
            ctx.toastWarn('All 4 spell slots are full — unequip one first');
            return;
          }
          state.spells.equipped[free] = spell.id;
          sfx.equip();
          ctx.refresh();
        });
        row.appendChild(btn);
      }
      list.appendChild(row);
    }
  }
  body.appendChild(list);
}
