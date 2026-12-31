// Armor database: 20 sets x 4 slots. Set index 0..19 maps to sprite index
// (0..9 = Abyss family, 10..19 = Ashen family).

export const ARMOR_SLOTS = ['helmet', 'chestplate', 'gauntlets', 'greaves'];

export const SLOT_INFO = {
  helmet: { name: 'Helmet', mult: 0.6 },
  chestplate: { name: 'Chestplate', mult: 1.0 },
  gauntlets: { name: 'Gauntlets', mult: 0.5 },
  greaves: { name: 'Greaves', mult: 0.7 },
};

/**
 * Set bonuses apply while all 4 pieces of the set are equipped.
 * bonus = single affix { stat, value, label }.
 */
export const ARMOR_SETS = [
  { name: 'Crimson Crescent', bonus: { stat: 'critChance', value: 6, label: '+6% crit chance' } },
  { name: 'Frostbitten', bonus: { stat: 'maxHpPct', value: 18, label: '+18% max HP' } },
  { name: 'Thornmire', bonus: { stat: 'dotPct', value: 25, label: '+25% poison & bleed damage' } },
  { name: 'Duskguard', bonus: { stat: 'defenseFlat', value: 20, label: '+20 defense' } },
  { name: 'Lanternkeeper', bonus: { stat: 'soulsPct', value: 15, label: '+15% souls gained' } },
  { name: 'Wolfpack', bonus: { stat: 'damagePct', value: 15, label: '+15% damage' } },
  { name: 'Tideworn', bonus: { stat: 'manaRegen', value: 3, label: '+3 mana regen/s' } },
  { name: 'Stoneheart', bonus: { stat: 'maxHpPct', value: 12, label: '+12% max HP' } },
  { name: 'Hexweaver', bonus: { stat: 'spellDmgPct', value: 20, label: '+20% spell damage' } },
  { name: 'Gilded Thorn', bonus: { stat: 'chestPct', value: 1.5, label: '+1.5% chest drop chance' } },
  { name: 'Ashen Vanguard', bonus: { stat: 'damagePct', value: 18, label: '+18% damage' } },
  { name: 'Frostforged', bonus: { stat: 'defenseFlat', value: 26, label: '+26 defense' } },
  { name: 'Murkstalker', bonus: { stat: 'dotPct', value: 30, label: '+30% poison & bleed damage' } },
  { name: 'Ironclad', bonus: { stat: 'maxHpPct', value: 22, label: '+22% max HP' } },
  { name: 'Lightbringer', bonus: { stat: 'critMultPct', value: 35, label: '+35% crit damage' } },
  { name: 'Direwolf', bonus: { stat: 'critChance', value: 8, label: '+8% crit chance' } },
  { name: 'Deepdweller', bonus: { stat: 'maxManaPct', value: 20, label: '+20% max mana' } },
  { name: 'Boulderking', bonus: { stat: 'defenseFlat', value: 32, label: '+32 defense' } },
  { name: 'Shadowflame', bonus: { stat: 'damagePct', value: 22, label: '+22% damage' } },
  { name: 'Sunspire', bonus: { stat: 'soulsPct', value: 20, label: '+20% souls gained' } },
];

/**
 * ARMOR_DB[setIndex][slot] = { baseId, name, set, slot }.
 * baseId === setIndex (sprite index inside each slot folder).
 */
export const ARMOR_DB = [];
ARMOR_SETS.forEach((set, si) => {
  const pieces = {};
  ARMOR_SLOTS.forEach(slot => {
    pieces[slot] = {
      baseId: si,
      name: `${set.name} ${SLOT_INFO[slot].name}`,
      set: si,
      slot,
    };
  });
  ARMOR_DB.push(pieces);
});
