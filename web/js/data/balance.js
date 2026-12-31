// Balance: all combat / progression formulas in one place.
import { RINGS, CURSED_RINGS } from './rings.js';
import { ARMOR_SETS } from './armor.js';

export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic', 'secret'];
export const RARITY_COLORS = {
  common: '#b8b8b8', uncommon: '#4caf7d', rare: '#4a7de0', epic: '#9b59d0',
  legendary: '#e0932f', mythic: '#e05252', secret: '#f0e6f0', unique: '#ffd700',
};

/* ---------------- enemies ---------------- */

/** NG+ cycles multiply all enemy HP (Dark Souls style). */
export function ngHpMult(ng) { return Math.pow(2.5, ng); }

export function mobHp(wave, ng) { return 12 * Math.pow(1.12, wave - 1) * ngHpMult(ng); }
export function bossHp(wave, ng) { return mobHp(wave, ng) * 12; }
export function uniqueHp(wave, ng) { return mobHp(wave, ng) * 40; }

export function mobDamage(wave, ng) { return 3 * Math.pow(1.06, wave - 1) * (1 + 0.5 * ng); }
export function bossDamage(wave, ng) { return mobDamage(wave, ng) * 2.5; }
/** Unique bosses hit harder each phase (phase = 1..3). */
export function uniqueDamage(wave, ng, phase) { return mobDamage(wave, ng) * (2.2 + 0.8 * phase); }

export function mobSouls(wave, ng) { return (4 + wave * 0.5) * (1 + 0.25 * ng); }
export function bossSouls(wave, ng) { return mobSouls(wave, ng) * 15; }
export function uniqueSouls(wave, ng) { return mobSouls(wave, ng) * 60; }

export const ENEMY_ATTACK_INTERVAL = { mob: 2.3, boss: 1.9, unique: 2.1 };
/** Unique bosses attack faster in later phases. */
export function phaseIntervalMult(phase) { return Math.pow(0.82, phase - 1); }
/** Phase boundaries: below 66% -> phase 2, below 33% -> phase 3. */
export const PHASE_THRESHOLDS = [0.66, 0.33];

/* ---------------- equipment aggregation ---------------- */

const AFFIX_KEYS = ['damagePct', 'critChance', 'critMultPct', 'maxManaPct', 'manaRegen',
  'maxHpPct', 'defenseFlat', 'soulsPct', 'chestPct', 'dotPct', 'lifestealPct', 'spellDmgPct'];

function emptyAgg() {
  const a = { weaponDmg: 0, defense: 0, hpFlat: 0 };
  for (const k of AFFIX_KEYS) a[k] = 0;
  return a;
}

function applyAffix(agg, aff) {
  if (aff.stat in agg) agg[aff.stat] += aff.value;
}

/** Sum every equipped item, ring and set bonus into one bonuses object. */
export function aggregateEquipment(st) {
  const agg = emptyAgg();
  const eq = st.equipment;
  const worn = [eq.weapon, eq.helmet, eq.chestplate, eq.gauntlets, eq.greaves].filter(Boolean);

  for (const it of worn) {
    if (it.kind === 'weapon' || it.kind === 'uweapon') agg.weaponDmg += it.dmg;
    else { agg.defense += it.def || 0; agg.hpFlat += it.hp || 0; }
    (it.affixes || []).forEach(a => applyAffix(agg, a));
  }

  (eq.rings || []).forEach(id => {
    if (id === null || id === undefined) return;
    (RINGS[id].affixes || []).forEach(a => applyAffix(agg, a));
  });
  (eq.bossRings || []).forEach(id => {
    if (id === null || id === undefined) return;
    (CURSED_RINGS[id].affixes || []).forEach(a => applyAffix(agg, a));
  });

  // full-set bonus (4 pieces of one set)
  const setCount = {};
  for (const it of worn) {
    if (it.kind === 'armor') setCount[it.set] = (setCount[it.set] || 0) + 1;
  }
  agg.activeSet = null;
  for (const [setId, c] of Object.entries(setCount)) {
    if (c >= 4) {
      const bonus = ARMOR_SETS[setId].bonus;
      applyAffix(agg, bonus);
      agg.activeSet = { set: Number(setId), name: ARMOR_SETS[setId].name, bonus };
    }
  }
  return agg;
}

/* ---------------- player ---------------- */

export function playerMaxHp(st) {
  const agg = st._agg || aggregateEquipment(st);
  return Math.round((150 + agg.hpFlat) * (1 + agg.maxHpPct / 100));
}
export function playerDefense(st) {
  const agg = st._agg || aggregateEquipment(st);
  return Math.max(0, agg.defense + agg.defenseFlat);
}
export function playerHpRegenPct(st) { return 0.015; }        // % of max HP per second

export function playerMaxMana(st) {
  const agg = st._agg || aggregateEquipment(st);
  return Math.round((50 + 10 * st.stats.mana) * (1 + agg.maxManaPct / 100));
}
export function playerManaRegen(st) {
  const agg = st._agg || aggregateEquipment(st);
  return Math.max(0.2, 2 + 0.6 * st.stats.meditation + agg.manaRegen);
}

export function playerCritChance(st) {
  const agg = st._agg || aggregateEquipment(st);
  return Math.min(Math.max(0, 5 + 0.5 * st.stats.crit + agg.critChance), 60);
}
export function playerCritMult(st) {
  const agg = st._agg || aggregateEquipment(st);
  return 2 * (1 + agg.critMultPct / 100);
}

export function playerSoulGain(st) {
  const agg = st._agg || aggregateEquipment(st);
  return 1 + 0.05 * st.stats.soulreap + agg.soulsPct / 100;
}
export function playerChestChance(st) {
  const agg = st._agg || aggregateEquipment(st);
  // Luck raises the base 5% up to the 10% cap; item bonuses can push slightly beyond.
  return Math.min(0.05 + 0.0025 * st.stats.luck, 0.10) + agg.chestPct / 100;
}

export function playerDotMult(st) {
  const agg = st._agg || aggregateEquipment(st);
  return 1 + agg.dotPct / 100;
}
export function playerLifesteal(st) {
  const agg = st._agg || aggregateEquipment(st);
  return agg.lifestealPct / 100;
}
export function playerSpellDmgMult(st) {
  const agg = st._agg || aggregateEquipment(st);
  return 1 + agg.spellDmgPct / 100;
}

/**
 * Click damage: equipped weapon base, or bare hands scaled by wave.
 * Multiplied by the Power stat and all damage% bonuses.
 */
export function playerClickDamage(st) {
  const agg = st._agg || aggregateEquipment(st);
  const base = agg.weaponDmg > 0 ? agg.weaponDmg : 5 * Math.pow(1.09, st.wave - 1);
  return base * (1 + 0.08 * st.stats.power) * (1 + agg.damagePct / 100);
}

/** Damage taken after armor mitigation (diminishing returns). */
export function mitigateDamage(rawDmg, defense, wave) {
  const k = 25 * Math.pow(1.06, wave - 1);
  return rawDmg * (k / (k + Math.max(0, defense)));
}

/** Refresh the cached aggregation after any equipment change. */
export function refreshAggregation(st) {
  st._agg = aggregateEquipment(st);
  return st._agg;
}

/** All derived numbers in one object (for UI panels). */
export function derivedStats(st) {
  return {
    maxHp: playerMaxHp(st),
    maxMana: playerMaxMana(st),
    manaRegen: playerManaRegen(st),
    clickDamage: playerClickDamage(st),
    critChance: playerCritChance(st),
    critMult: playerCritMult(st),
    defense: playerDefense(st),
    chestChance: playerChestChance(st),
    soulGain: playerSoulGain(st),
    dotMult: playerDotMult(st),
    lifesteal: playerLifesteal(st),
    spellDmgMult: playerSpellDmgMult(st),
  };
}

/* ---------------- chests ---------------- */

/** Drop rarity of a chest found on a monster (index into RARITIES). */
export const CHEST_WEIGHTS = [60, 25, 10, 3.9, 0.99, 0.1, 0.01];
export function rollChestRarity() {
  const total = CHEST_WEIGHTS.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < CHEST_WEIGHTS.length; i++) {
    r -= CHEST_WEIGHTS[i];
    if (r <= 0) return i;
  }
  return 0;
}

/** Souls granted for selling an item (scaled by its drop wave and rarity). */
export function sellPrice(item) {
  const mult = [1, 1.5, 2, 3, 4.5, 7, 12, 20][item.rarity] || 1;
  return Math.round((3 + (item.wave || 1) * 0.5) * mult);
}

/* ---------------- stats shop (Stage 6) ---------------- */

const STAT_COST_MULT = {
  power: 1, crit: 1, luck: 1.4, mana: 0.8, meditation: 0.8, soulreap: 1.6,
};
export function statCost(stat, level) {
  return Math.ceil(25 * Math.pow(1.35, level) * (STAT_COST_MULT[stat] || 1));
}
