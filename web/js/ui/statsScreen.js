// Stats screen: full character sheet — derived combat stats, progression, collection.
import { el, clear, fmt, fmtTime } from '../util.js';
import { derivedStats } from '../data/balance.js';
import { LOCATIONS, locationIndexForWave, TOTAL_WAVES } from '../data/locations.js';
import { SPELLS } from '../data/spells.js';

function row(label, value, color) {
  const r = el('div', 'stat-row');
  r.appendChild(el('span', 'stat-label', label));
  const v = el('span', 'stat-value', value);
  if (color) v.style.color = color;
  r.appendChild(v);
  return r;
}

export function renderStatsScreen(body, state) {
  clear(body);
  const d = derivedStats(state);
  const loc = LOCATIONS[locationIndexForWave(state.wave)];

  const grid = el('div', 'stats-grid');

  const combat = el('div', 'stats-card');
  combat.appendChild(el('div', 'stats-card-title', 'Combat'));
  combat.appendChild(row('Click damage', fmt(d.clickDamage)));
  combat.appendChild(row('Crit chance', `${d.critChance.toFixed(1)}%`));
  combat.appendChild(row('Crit multiplier', `×${d.critMult.toFixed(2)}`));
  combat.appendChild(row('Spell damage', `×${d.spellDmgMult.toFixed(2)}`));
  combat.appendChild(row('DoT damage', `×${d.dotMult.toFixed(2)}`));
  combat.appendChild(row('Lifesteal', `${(d.lifesteal * 100).toFixed(1)}%`));
  grid.appendChild(combat);

  const defense = el('div', 'stats-card');
  defense.appendChild(el('div', 'stats-card-title', 'Survival'));
  defense.appendChild(row('Max HP', fmt(d.maxHp)));
  defense.appendChild(row('Defense', fmt(d.defense)));
  defense.appendChild(row('Max mana', fmt(d.maxMana)));
  defense.appendChild(row('Mana regen', `${d.manaRegen.toFixed(1)}/s`));
  defense.appendChild(row('Souls gained', `+${Math.round((d.soulGain - 1) * 100)}%`));
  defense.appendChild(row('Chest drop chance', `${(d.chestChance * 100).toFixed(2)}%`));
  grid.appendChild(defense);

  const prog = el('div', 'stats-card');
  prog.appendChild(el('div', 'stats-card-title', 'Progression'));
  prog.appendChild(row('Wave', `${state.wave} / ${TOTAL_WAVES}`));
  prog.appendChild(row('Location', loc.name));
  prog.appendChild(row('NG cycle', state.ng === 0 ? 'First journey' : `NG+${state.ng}`, '#ffd700'));
  prog.appendChild(row('Total kills', fmt(state.totalKills || 0)));
  prog.appendChild(row('Deaths', fmt(state.deaths || 0), state.deaths ? '#e05252' : null));
  prog.appendChild(row('Time played', fmtTime(state.playTimeMs || 0)));
  grid.appendChild(prog);

  const coll = el('div', 'stats-card');
  coll.appendChild(el('div', 'stats-card-title', 'Collection'));
  coll.appendChild(row('Rings', `${state.ringsCollected.length} / 30`));
  coll.appendChild(row('Cursed rings', `${state.cursedRings.length} / 10`));
  coll.appendChild(row('Spells known', `${state.spells.owned.length} / ${SPELLS.length}`));
  coll.appendChild(row('Boss rewards claimed', `${Object.keys(state.soulRewards).length} / 20`));
  const chestTotal = state.chests.reduce((a, b) => a + b, 0);
  coll.appendChild(row('Chests in stash', `${chestTotal}`));
  coll.appendChild(row('Inventory', `${state.inventory.length} items`));
  grid.appendChild(coll);

  body.appendChild(grid);
}
