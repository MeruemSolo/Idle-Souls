// Shared item rendering: icons, tooltips, descriptions.
import { el, fmt } from '../util.js';
import { url } from '../assets.js';
import { RARITIES, RARITY_COLORS } from '../data/balance.js';
import { rarityName, itemSprite } from '../data/itemgen.js';
import { ARMOR_SETS, SLOT_INFO } from '../data/armor.js';
import { ARCHETYPE_INFO } from '../data/weapons.js';

export function rarityColor(item) {
  return RARITY_COLORS[rarityName(item)];
}

export function itemIconEl(item, m, size = 56) {
  const wrap = el('div', 'item-icon');
  wrap.style.width = `${size}px`;
  wrap.style.height = `${size}px`;
  wrap.style.borderColor = rarityColor(item);
  const img = el('img');
  img.src = url(itemSprite(item, m));
  img.draggable = false;
  wrap.appendChild(img);
  return wrap;
}

/** Text lines describing an item's stats. */
export function describeItem(item) {
  const lines = [];
  const rName = rarityName(item);
  const kindLabel = item.kind === 'armor'
    ? SLOT_INFO[item.slot].name
    : item.kind === 'ring'
    ? (item.rarity === 5 ? 'Cursed Ring' : 'Ring')
    : `${ARCHETYPE_INFO[item.archetype].name} Weapon`;
  lines.push({ text: `${rName[0].toUpperCase() + rName.slice(1)} · ${kindLabel}`, cls: 'tip-kind', color: RARITY_COLORS[rName] });

  if (item.kind === 'weapon' || item.kind === 'uweapon') {
    lines.push({ text: `Damage: ${fmt(item.dmg)}`, cls: 'tip-main' });
    lines.push({ text: ARCHETYPE_INFO[item.archetype].desc, cls: 'tip-dim' });
  } else if (item.kind === 'armor') {
    lines.push({ text: `Defense: ${fmt(item.def)}`, cls: 'tip-main' });
    lines.push({ text: `Bonus HP: +${fmt(item.hp)}`, cls: 'tip-main' });
  }

  (item.affixes || []).forEach(a => {
    lines.push({ text: a.label || `${a.value > 0 ? '+' : ''}${a.value} ${a.stat}`, cls: a.value < 0 ? 'tip-debuff' : 'tip-affix' });
  });

  if ((item.kind === 'uweapon' || item.kind === 'ring') && item.affixText) {
    lines.push({ text: item.affixText, cls: 'tip-unique' });
  }
  if (item.kind === 'armor') {
    const set = ARMOR_SETS[item.set];
    lines.push({ text: `Set: ${set.name} — ${set.bonus.label} (4/4)`, cls: 'tip-set' });
  }
  if (item.kind === 'uweapon') {
    lines.push({ text: 'Unique boss weapon', cls: 'tip-unique' });
  }
  return lines;
}

/* ---------------- tooltip singleton ---------------- */

let tipEl = null;

function hideTip() {
  if (tipEl) { tipEl.remove(); tipEl = null; }
}

/** Diff lines vs. the currently equipped item (Diablo-style ▲▼). */
export function compareLines(item, other) {
  const lines = [];
  if (!other || other === item) return lines;
  const isWeapon = (it) => it.kind === 'weapon' || it.kind === 'uweapon';
  if (isWeapon(item) && isWeapon(other)) {
    if (item.dmg !== other.dmg) lines.push(diffLine('damage', item.dmg - other.dmg));
  } else if (item.kind === 'armor' && other.kind === 'armor' && item.slot === other.slot) {
    if (item.def !== other.def) lines.push(diffLine('defense', item.def - other.def));
    if (item.hp !== other.hp) lines.push(diffLine('HP', item.hp - other.hp));
  }
  return lines;
}

function diffLine(label, d) {
  return {
    text: `${d > 0 ? '▲ +' : '▼ '}${fmt(d)} ${label} vs equipped`,
    cls: d > 0 ? 'tip-up' : 'tip-down',
  };
}

function showTip(anchor, item, m, compareWith = null) {
  hideTip();
  tipEl = el('div', 'tooltip');
  const title = el('div', 'tip-title', item.name);
  title.style.color = rarityColor(item);
  tipEl.appendChild(title);
  describeItem(item).forEach(l => {
    const d = el('div', l.cls, l.text);
    if (l.color) d.style.color = l.color;
    tipEl.appendChild(d);
  });
  const diffs = compareLines(item, compareWith);
  if (diffs.length) {
    tipEl.appendChild(el('div', 'tip-divider'));
    diffs.forEach(l => tipEl.appendChild(el('div', l.cls, l.text)));
  }
  document.body.appendChild(tipEl);

  const r = anchor.getBoundingClientRect();
  const tr = tipEl.getBoundingClientRect();
  let x = r.right + 10;
  let y = r.top;
  if (x + tr.width > window.innerWidth - 8) x = r.left - tr.width - 10;
  if (x < 8) x = 8;
  if (y + tr.height > window.innerHeight - 8) y = window.innerHeight - tr.height - 8;
  tipEl.style.left = `${x}px`;
  tipEl.style.top = `${Math.max(8, y)}px`;
}

export function attachTooltip(elm, item, m, getCompare = null) {
  elm.addEventListener('mouseenter', () => showTip(elm, item, m, getCompare ? getCompare() : null));
  elm.addEventListener('mouseleave', hideTip);
}
