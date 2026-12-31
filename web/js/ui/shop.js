// Shop tab: six soul-bought stat lines with escalating costs.
import { el, clear, fmt } from '../util.js';
import { statCost } from '../data/balance.js';
import { toast } from './toast.js';
import { sfx } from '../audio.js';

export const STAT_DEFS = [
  {
    key: 'power', name: 'Power', color: '#e05252',
    desc: '+8% damage per level',
    fmtTotal: (lvl) => `+${8 * lvl}% damage`,
  },
  {
    key: 'crit', name: 'Crit', color: '#e0d05a',
    desc: '+0.5% crit chance per level',
    fmtTotal: (lvl) => `+${(0.5 * lvl).toFixed(1)}% crit chance`,
  },
  {
    key: 'luck', name: 'Luck', color: '#4caf7d',
    desc: '+0.25% chest drop chance per level (caps at 10%)',
    fmtTotal: (lvl) => `+${(0.25 * lvl).toFixed(2)}% chest drop`,
  },
  {
    key: 'mana', name: 'Mana', color: '#4a7de0',
    desc: '+10 max mana per level',
    fmtTotal: (lvl) => `+${10 * lvl} max mana`,
  },
  {
    key: 'meditation', name: 'Meditation', color: '#9b59d0',
    desc: '+0.6 mana regen per level',
    fmtTotal: (lvl) => `+${(0.6 * lvl).toFixed(1)} mana regen/s`,
  },
  {
    key: 'soulreap', name: 'Soul Reap', color: '#c9a227',
    desc: '+5% souls gained per level',
    fmtTotal: (lvl) => `+${5 * lvl}% souls`,
  },
];

export function renderShop(body, state, ctx) {
  clear(body);
  body.appendChild(el('div', 'inv-hint',
    'Levels are bought with souls and reset when a New Game Plus begins.'));

  const list = el('div', 'shop-list');
  for (const def of STAT_DEFS) {
    const lvl = state.stats[def.key];
    const cost = statCost(def.key, lvl);
    const afford = state.souls >= cost;

    const card = el('div', 'shop-card');
    const dot = el('div', 'shop-dot');
    dot.style.background = def.color;
    dot.style.boxShadow = `0 0 10px ${def.color}`;
    card.appendChild(dot);

    const mid = el('div', 'shop-mid');
    mid.appendChild(el('div', 'shop-name', `${def.name} · Lv ${lvl}`));
    mid.appendChild(el('div', 'shop-desc', def.desc));
    mid.appendChild(el('div', 'shop-total', def.fmtTotal(lvl)));
    card.appendChild(mid);

    const btn = el('button', null, `Buy · ${fmt(cost)}`);
    btn.disabled = !afford;
    btn.addEventListener('click', () => {
      if (state.souls < cost) return;
      state.souls -= cost;
      state.stats[def.key]++;
      sfx.buy();
      toast({ title: `${def.name} → Lv ${state.stats[def.key]}`, color: def.color });
      ctx.refresh();
    });
    card.appendChild(btn);
    list.appendChild(card);
  }
  body.appendChild(list);
}
