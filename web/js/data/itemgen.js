// Item generation: rarity, affixes, chest loot tables.
import { WEAPONS_DB, UNIQUE_WEAPONS, ARCHETYPES } from './weapons.js';
import { ARMOR_DB, ARMOR_SLOTS, SLOT_INFO } from './armor.js';
import { RARITIES } from './balance.js';

/* ---------------- rarity rules ---------------- */

/** Damage / defense multiplier per rarity index 0..6. */
export const RARITY_MULT = [1, 1.25, 1.55, 1.95, 2.5, 3.2, 4.2];
/** Number of affixes per rarity index 0..6. */
export const RARITY_AFFIXES = [0, 1, 2, 3, 4, 5, 6];

/**
 * Chest loot table per the design:
 * chest rarity i -> 90% rarity i item, 10% rarity i+1
 * mythic chest (5) -> 90% mythic, 5% secret, 5% legendary
 * secret chest (6) -> 100% secret
 */
export function itemRarityForChest(chestRarityIdx, rng = Math.random) {
  const r = rng();
  if (chestRarityIdx >= 6) return 6;
  if (chestRarityIdx === 5) return r < 0.90 ? 5 : r < 0.95 ? 6 : 4;
  return r < 0.90 ? chestRarityIdx : chestRarityIdx + 1;
}

/* ---------------- affixes ---------------- */

export const AFFIX_POOL = [
  { stat: 'damagePct', label: v => `+${v}% damage`, roll: () => ri(5, 15) },
  { stat: 'critChance', label: v => `+${v}% crit chance`, roll: () => ri(2, 6) },
  { stat: 'critMultPct', label: v => `+${v}% crit damage`, roll: () => ri(10, 40) },
  { stat: 'maxManaPct', label: v => `+${v}% max mana`, roll: () => ri(5, 15) },
  { stat: 'manaRegen', label: v => `+${v} mana regen/s`, roll: () => ri(5, 20) / 10 },
  { stat: 'maxHpPct', label: v => `+${v}% max HP`, roll: () => ri(5, 15) },
  { stat: 'defenseFlat', label: v => `+${v} defense`, roll: () => ri(3, 12) },
  { stat: 'soulsPct', label: v => `+${v}% souls gained`, roll: () => ri(3, 10) },
  { stat: 'chestPct', label: v => `+${v}% chest drop chance`, roll: () => ri(2, 10) / 10 },
  { stat: 'dotPct', label: v => `+${v}% poison & bleed damage`, roll: () => ri(6, 20) },
];

function ri(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }

function rollAffixes(count) {
  const pool = [...AFFIX_POOL];
  const out = [];
  for (let i = 0; i < count && pool.length; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    const a = pool.splice(idx, 1)[0];
    const value = a.roll();
    out.push({ stat: a.stat, value, label: a.label(value) });
  }
  return out;
}

/* ---------------- generators ---------------- */

/** Weapon base damage at the wave where it dropped (tracks enemy HP curve). */
export function weaponBaseDamage(wave, tier, rarityIdx) {
  return Math.round(8 * Math.pow(1.105, wave - 1) * (1 + tier * 0.12) * RARITY_MULT[rarityIdx]);
}

/** Armor defense/hp at the drop wave. */
export function armorBaseDefense(wave, slot, rarityIdx) {
  return Math.round(1.5 * Math.pow(1.06, wave - 1) * SLOT_INFO[slot].mult * RARITY_MULT[rarityIdx] * 10) / 10;
}

let _uid = 1;
function nextUid() { return `${Date.now().toString(36)}-${_uid++}`; }

/** Generate a weapon item. tier 0..19 inside archetype, or random. */
export function generateWeapon(wave, rarityIdx, archetype = null, tier = null) {
  const arch = archetype || ARCHETYPES[Math.floor(Math.random() * ARCHETYPES.length)];
  const t = tier === null ? Math.floor(Math.random() * 20) : tier;
  const baseId = ARCHETYPES.indexOf(arch) * 20 + t;
  const base = WEAPONS_DB[baseId];
  return {
    uid: nextUid(),
    kind: 'weapon',
    baseId,
    archetype: arch,
    tier: t,
    rarity: rarityIdx,
    wave,
    name: base.name,
    dmg: weaponBaseDamage(wave, t, rarityIdx),
    affixes: rollAffixes(RARITY_AFFIXES[rarityIdx]),
  };
}

/** Generate an armor piece. set 0..19, slot in ARMOR_SLOTS, or random. */
export function generateArmor(wave, rarityIdx, set = null, slot = null) {
  const s = set === null ? Math.floor(Math.random() * 20) : set;
  const sl = slot || ARMOR_SLOTS[Math.floor(Math.random() * ARMOR_SLOTS.length)];
  const base = ARMOR_DB[s][sl];
  const def = armorBaseDefense(wave, sl, rarityIdx);
  return {
    uid: nextUid(),
    kind: 'armor',
    baseId: base.baseId,
    set: s,
    slot: sl,
    rarity: rarityIdx,
    wave,
    name: base.name,
    def,
    hp: Math.round(def * 3),
    affixes: rollAffixes(RARITY_AFFIXES[rarityIdx]),
  };
}

/** Generate a random chest item: 50% weapon / 50% armor. */
export function generateItem(wave, rarityIdx) {
  return Math.random() < 0.5
    ? generateWeapon(wave, rarityIdx)
    : generateArmor(wave, rarityIdx);
}

/** Roll the contents of a chest of the given rarity at the given wave. */
export function rollChestLoot(chestRarityIdx, wave) {
  return generateItem(wave, itemRarityForChest(chestRarityIdx));
}

/** Unique boss weapon — fixed stats, 'unique' rarity (index 7). */
export function makeUniqueWeapon(ubossId, wave) {
  const def = UNIQUE_WEAPONS[ubossId - 1];
  const dmg = Math.round(8 * Math.pow(1.105, wave - 1) * 3.6);
  return {
    uid: nextUid(),
    kind: 'uweapon',
    uboss: ubossId,
    archetype: def.archetype,
    rarity: 7,
    wave,
    name: def.name,
    dmg,
    affixes: def.affixes.map(a => ({ ...a, label: `${a.value > 0 ? '+' : ''}${a.value}${statSuffix(a.stat)}` })),
    affixText: def.affixText,
  };
}

function statSuffix(stat) {
  switch (stat) {
    case 'critChance': return '% crit chance';
    case 'manaRegen': return ' mana regen/s';
    case 'maxHpPct': return '% max HP';
    case 'maxManaPct': return '% max mana';
    case 'damagePct': return '% damage';
    case 'dotPct': return '% poison & bleed damage';
    case 'critMultPct': return '% crit damage';
    case 'soulsPct': return '% souls gained';
    case 'spellDmgPct': return '% spell damage';
    case 'defenseFlat': return ' defense';
    case 'lifestealPct': return '% lifesteal';
    default: return '';
  }
}

/* ---------------- display helpers ---------------- */

export function rarityName(item) {
  return item.rarity === 7 ? 'unique' : RARITIES[item.rarity];
}

/** Resolve the sprite path for an item instance using the manifest. */
export function itemSprite(item, manifest) {
  if (item.kind === 'weapon') return manifest.weapons[item.archetype][item.tier];
  if (item.kind === 'uweapon') return manifest.uniqueWeapons[item.uboss - 1];
  return manifest.armor[item.slot][item.set];
}
