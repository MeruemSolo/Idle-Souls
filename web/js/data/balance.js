// Balance: all combat / progression formulas in one place.
// NOTE (Stage 5): weapon base damage will take over wave-scaled click damage.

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

/* ---------------- player ---------------- */

export function playerMaxHp(st) { return 150; }               // + armor HP in Stage 5
export function playerDefense(st) { return 0; }               // + armor in Stage 5
export function playerHpRegenPct(st) { return 0.015; }        // % of max HP per second

export function playerMaxMana(st) { return 50 + 10 * st.stats.mana; }
export function playerManaRegen(st) { return 2 + 0.6 * st.stats.meditation; }

export function playerCritChance(st) { return Math.min(5 + 0.5 * st.stats.crit, 60); }
export function playerCritMult(st) { return 2; }

export function playerSoulGain(st) { return 1 + 0.05 * st.stats.soulreap; }
export function playerChestChance(st) { return Math.min(0.05 + 0.0025 * st.stats.luck, 0.10); }

/**
 * Click damage. Until real weapons arrive (Stage 5) the base scales mildly
 * with the current wave; the Power stat multiplies it.
 */
export function playerClickDamage(st) {
  const base = 5 * Math.pow(1.09, st.wave - 1);
  return base * (1 + 0.08 * st.stats.power);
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

/* ---------------- stats shop (Stage 6) ---------------- */

const STAT_COST_MULT = {
  power: 1, crit: 1, luck: 1.4, mana: 0.8, meditation: 0.8, soulreap: 1.6,
};
export function statCost(stat, level) {
  return Math.ceil(25 * Math.pow(1.35, level) * (STAT_COST_MULT[stat] || 1));
}
