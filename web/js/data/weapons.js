// Weapon database: 4 archetypes x 20 weapons + 10 unique boss weapons.

export const ARCHETYPES = ['strength', 'magic', 'poison', 'bleed'];

export const ARCHETYPE_INFO = {
  strength: { name: 'Strength', desc: 'Raw devastating blows.' },
  magic: { name: 'Magic', desc: 'Deals bonus damage scaling with max mana.' },
  poison: { name: 'Poison', desc: 'Applies stacking poison damage over time.' },
  bleed: { name: 'Bleed', desc: 'Applies stacking bleed damage over time.' },
};

const NAMES = {
  strength: [
    'Rusted Greatsword', "Soldier's Cleaver", 'Graveyard Axe', 'Ogre Maul',
    "Knight's Claymore", 'Bone Crusher', "Executioner's Blade", 'Warhammer of Dawn',
    'Spiked Maul', 'Iron Reaver', 'Tomb Breaker', 'Skullsplitter',
    'Doombringer', "Goliath's Fist", 'Thundermaul', 'Wyrm Slayer',
    'Colossus Blade', "Titan's Grip", "Warlord's Edge", 'Worldrender',
  ],
  magic: [
    "Apprentice's Wand", 'Mystic Rod', 'Crystal Staff', 'Runed Scepter',
    'Moonwell Orb', 'Starlight Wand', 'Arcane Focus', 'Voidstone Staff',
    'Elderwood Staff', 'Sapphire Scepter', 'Mana Weaver', 'Stormcaller',
    'Dreamshaper', 'Soulchanneler', 'Astral Rod', 'Celestial Staff',
    'Netherflame Wand', 'Chronos Scepter', 'Staff of Secrets', "Archmage's Legacy",
  ],
  poison: [
    'Venom Fang', 'Snake Kris', "Adder's Kiss", 'Toxic Shiv',
    'Plague Bearer', "Widow's Sting", 'Scorpion Tail', 'Miasma Blade',
    'Rotten Edge', "Serpent's Fang", 'Blight Dagger', 'Venomspine',
    'Corroder', 'Festering Claw', 'Nightshade Kris', 'Toxin Injector',
    'Plaguefang', 'Vile Stinger', 'Acidic Razor', 'Basilisk Tooth',
  ],
  bleed: [
    'Rusted Shiv', 'Jagged Edge', "Butcher's Cleaver", 'Crimson Claw',
    'Flaying Knife', 'Bloodletter', 'Rending Talon', 'Serrated Fang',
    'Gore Ripper', 'Hemorrhage', 'Crimson Scythe', 'Flesh Render',
    'Sawtooth Blade', 'Crimson Talwar', 'Viscera Splitter', 'Red Harvest',
    'Artery Seeker', 'Crimson Fang', 'Mutilator', 'Sanguine Reaper',
  ],
};

/** WEAPONS_DB[baseId] = { name, archetype, tier } — baseId = archIdx*20 + tier. */
export const WEAPONS_DB = [];
ARCHETYPES.forEach((arch, ai) => {
  NAMES[arch].forEach((name, tier) => {
    WEAPONS_DB.push({ baseId: ai * 20 + tier, name, archetype: arch, tier });
  });
});

/**
 * Unique boss weapons — exchanged for boss souls (Stage 5).
 * Indexed by unique boss id (1..10).
 */
export const UNIQUE_WEAPONS = [
  { uboss: 1, name: 'Graveglass Reaper Scythe', archetype: 'bleed',
    affixText: 'Harvests the living: +50% bleed damage, +15% crit chance.',
    affixes: [{ stat: 'dotPct', value: 50 }, { stat: 'critChance', value: 15 }] },
  { uboss: 2, name: 'Elderbough Thornbow', archetype: 'poison',
    affixText: 'Thorns of the first forest: +45% poison damage, +10% max HP.',
    affixes: [{ stat: 'dotPct', value: 45 }, { stat: 'maxHpPct', value: 10 }] },
  { uboss: 3, name: 'Hourglass Reaper', archetype: 'magic',
    affixText: 'Time bends: +20% damage, +20% mana regen.',
    affixes: [{ stat: 'damagePct', value: 20 }, { stat: 'manaRegen', value: 4 }] },
  { uboss: 4, name: 'Mireheart Hexstaff', archetype: 'magic',
    affixText: 'Hex of the bog witch: +35% spell damage, +15% max mana.',
    affixes: [{ stat: 'spellDmgPct', value: 35 }, { stat: 'maxManaPct', value: 15 }] },
  { uboss: 5, name: 'Sanguine Throne Greatsword', archetype: 'strength',
    affixText: 'Rule through ruin: +40% crit damage, +10% damage.',
    affixes: [{ stat: 'critMultPct', value: 40 }, { stat: 'damagePct', value: 10 }] },
  { uboss: 6, name: 'Glacierheart Dragonlance', archetype: 'strength',
    affixText: 'Cold enough to stop hearts: +30% damage, +15 defense.',
    affixes: [{ stat: 'damagePct', value: 30 }, { stat: 'defenseFlat', value: 15 }] },
  { uboss: 7, name: 'Abyssal Trident', archetype: 'poison',
    affixText: 'Drowns the foe: +50% poison damage, +10% souls gained.',
    affixes: [{ stat: 'dotPct', value: 50 }, { stat: 'soulsPct', value: 10 }] },
  { uboss: 8, name: 'Crimson Regent Rapier', archetype: 'bleed',
    affixText: 'A thirst unending: +45% bleed damage, 3% lifesteal.',
    affixes: [{ stat: 'dotPct', value: 45 }, { stat: 'lifestealPct', value: 3 }] },
  { uboss: 9, name: 'Cindermaw Waraxe', archetype: 'strength',
    affixText: 'Burns with dragonfire: +35% damage, +10% crit chance.',
    affixes: [{ stat: 'damagePct', value: 35 }, { stat: 'critChance', value: 10 }] },
  { uboss: 10, name: 'Voidwyrm Eclipse Blade', archetype: 'magic',
    affixText: 'Devours light itself: +45% damage, +10% max mana.',
    affixes: [{ stat: 'damagePct', value: 45 }, { stat: 'maxManaPct', value: 10 }] },
];
