// Ring database: 30 normal rings (drop from the 40 normal bosses, no repeats)
// and 10 cursed boss rings (exchanged for unique boss souls).

/**
 * Normal rings — modest, non-game-breaking perks.
 * affixes: [{ stat, value }] (same keys as item affixes).
 */
export const RINGS = [
  { name: 'Ring of Embers', affixes: [{ stat: 'damagePct', value: 4 }] },
  { name: 'Serpent Band', affixes: [{ stat: 'dotPct', value: 8 }] },
  { name: 'Whisper Loop', affixes: [{ stat: 'manaRegen', value: 1 }] },
  { name: 'Iron Circle', affixes: [{ stat: 'defenseFlat', value: 6 }] },
  { name: 'Moonstone Ring', affixes: [{ stat: 'maxManaPct', value: 8 }] },
  { name: 'Thornband', affixes: [{ stat: 'dotPct', value: 6 }, { stat: 'damagePct', value: 2 }] },
  { name: "Tidecaller's Ring", affixes: [{ stat: 'manaRegen', value: 1.5 }] },
  { name: 'Ashen Signet', affixes: [{ stat: 'damagePct', value: 5 }] },
  { name: 'Band of Echoes', affixes: [{ stat: 'critChance', value: 3 }] },
  { name: 'Gloomstone Ring', affixes: [{ stat: 'maxHpPct', value: 6 }] },
  { name: 'Sunfire Band', affixes: [{ stat: 'damagePct', value: 4 }, { stat: 'critChance', value: 2 }] },
  { name: 'Frostbound Loop', affixes: [{ stat: 'maxHpPct', value: 8 }] },
  { name: 'Ring of Thorns', affixes: [{ stat: 'dotPct', value: 10 }] },
  { name: 'Mistveil Band', affixes: [{ stat: 'defenseFlat', value: 4 }, { stat: 'maxManaPct', value: 5 }] },
  { name: 'Ring of Vitality', affixes: [{ stat: 'maxHpPct', value: 5 }, { stat: 'manaRegen', value: 0.5 }] },
  { name: 'Grave Signet', affixes: [{ stat: 'soulsPct', value: 6 }] },
  { name: 'Stormband', affixes: [{ stat: 'critChance', value: 4 }] },
  { name: 'Bloodstone Ring', affixes: [{ stat: 'lifestealPct', value: 1 }] },
  { name: 'Ring of the Moth', affixes: [{ stat: 'chestPct', value: 0.6 }] },
  { name: 'Obsidian Circle', affixes: [{ stat: 'damagePct', value: 6 }] },
  { name: 'Silvermoon Band', affixes: [{ stat: 'maxManaPct', value: 10 }] },
  { name: 'Ring of the Stag', affixes: [{ stat: 'maxHpPct', value: 4 }, { stat: 'defenseFlat', value: 4 }] },
  { name: 'Emberstone Loop', affixes: [{ stat: 'critMultPct', value: 12 }] },
  { name: 'Duskwing Band', affixes: [{ stat: 'critChance', value: 3 }, { stat: 'soulsPct', value: 3 }] },
  { name: 'Ring of Tides', affixes: [{ stat: 'manaRegen', value: 2 }] },
  { name: 'Bonechime Ring', affixes: [{ stat: 'soulsPct', value: 5 }, { stat: 'maxHpPct', value: 3 }] },
  { name: 'Starfall Band', affixes: [{ stat: 'critMultPct', value: 10 }, { stat: 'damagePct', value: 3 }] },
  { name: 'Ring of the Fox', affixes: [{ stat: 'chestPct', value: 0.8 }] },
  { name: 'Verdant Loop', affixes: [{ stat: 'dotPct', value: 7 }, { stat: 'maxHpPct', value: 4 }] },
  { name: 'Ancient Signet', affixes: [{ stat: 'damagePct', value: 5 }, { stat: 'maxManaPct', value: 5 }] },
];

/**
 * Cursed boss rings — powerful boons with cruel prices.
 * Indexed by unique boss id - 1.
 */
export const CURSED_RINGS = [
  { name: "Reaper's Tithe", boss: 'Death, the Reaper',
    affixes: [{ stat: 'damagePct', value: 35 }, { stat: 'maxHpPct', value: -20 }],
    flavor: '+35% damage, −20% max HP' },
  { name: "Warden's Oath", boss: 'The Antlered Warden',
    affixes: [{ stat: 'defenseFlat', value: 60 }, { stat: 'damagePct', value: -12 }],
    flavor: '+60 defense, −12% damage' },
  { name: "Kronos's Hour", boss: 'Kronos, the Hourglass Reaper',
    affixes: [{ stat: 'manaRegen', value: 6 }, { stat: 'maxManaPct', value: -25 }],
    flavor: '+6 mana regen/s, −25% max mana' },
  { name: "Witch's Hex", boss: 'The Verdant Witch',
    affixes: [{ stat: 'dotPct', value: 60 }, { stat: 'damagePct', value: -15 }],
    flavor: '+60% poison & bleed, −15% direct damage' },
  { name: "King's Scepter", boss: 'The Crimson King',
    affixes: [{ stat: 'soulsPct', value: 45 }, { stat: 'defenseFlat', value: -25 }],
    flavor: '+45% souls gained, −25 defense' },
  { name: 'Frost Heart', boss: 'The Frost Dragon',
    affixes: [{ stat: 'maxHpPct', value: 45 }, { stat: 'manaRegen', value: -2.5 }],
    flavor: '+45% max HP, −2.5 mana regen/s' },
  { name: "Kraken's Grasp", boss: 'The Abyssal Kraken',
    affixes: [{ stat: 'damagePct', value: 30 }, { stat: 'maxManaPct', value: -30 }],
    flavor: '+30% damage, −30% max mana' },
  { name: "Vampire's Thirst", boss: 'Dracula, the Vampire Lord',
    affixes: [{ stat: 'lifestealPct', value: 5 }, { stat: 'maxHpPct', value: -18 }],
    flavor: '5% lifesteal, −18% max HP' },
  { name: 'Cinder Brand', boss: 'The Cinder Dragon',
    affixes: [{ stat: 'critMultPct', value: 60 }, { stat: 'critChance', value: -10 }],
    flavor: '+60% crit damage, −10% crit chance' },
  { name: 'Void Hunger', boss: 'The Void Eater',
    affixes: [{ stat: 'damagePct', value: 55 }, { stat: 'maxHpPct', value: -35 }],
    flavor: '+55% damage, −35% max HP' },
];
