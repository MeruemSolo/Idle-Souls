// Static world data: 10 locations x 100 waves, monsters and bosses.

export const TOTAL_WAVES = 1000;
export const WAVES_PER_LOCATION = 100;
export const MONSTERS_PER_WAVE = 5;

export const LOCATIONS = [
  {
    id: 1,
    name: 'Cursed Graveyard',
    bg: 'locations/loc01.jpg',
    monsters: ['Skeleton Swordsman', 'Risen Shambler', 'Grave Ghoul', 'Hooded Wraith',
      'Bone Hound', 'Hollow Knight', 'Grave Digger', 'Weeping Banshee',
      'Carrion Vulture', 'Corpse Bride'],
    bosses: ['Coffin Guard', 'The Lantern Widow', 'Bell Golem', 'Grave Tyrant'],
    uniqueBoss: 'Death, the Reaper',
  },
  {
    id: 2,
    name: 'Whispering Forest',
    bg: 'locations/loc02.jpg',
    monsters: ['Thorn Sprite', 'Mossback Troll', 'Fae Trickster', 'Thorn Hound',
      'Rootbound Husk', 'Willow Hag', 'Spore Shaman', 'Antler Sentinel',
      'Gloom Owl', 'Elder Treant'],
    bosses: ['Bark Colossus', 'The Pale Stag', 'Witch of Boughs', 'Heartwood Ancient'],
    uniqueBoss: 'The Antlered Warden',
  },
  {
    id: 3,
    name: 'Scorched Desert',
    bg: 'locations/loc03.jpg',
    monsters: ['Sand Reaver', 'Dust Wraith', 'Scarab Swarm', 'Sun-bleached Husk',
      'Dune Stalker', 'Glass Cobra', 'Mirage Dervish', 'Sirocco Djinn',
      'Obsidian Scarab', 'Sandstorm Colossus'],
    bosses: ['The Sunken Sphinx', 'Dune Reaper', 'Glass Viper Queen', 'Sirocco Lord'],
    uniqueBoss: 'Kronos, the Hourglass Reaper',
  },
  {
    id: 4,
    name: 'Festering Swamp',
    bg: 'locations/loc04.jpg',
    monsters: ['Bog Lurker', 'Plague Toad', 'Mire Witch', 'Rotting Wader',
      'Swamp Wisp', 'Leechfiend', 'Fenscale Lizard', 'Mud Golem',
      'Fever Swarm', 'Bog Titan'],
    bosses: ['The Drowned Choir', 'Plague Toadmother', 'Mire Hag', 'Rotroot Titan'],
    uniqueBoss: 'The Verdant Witch',
  },
  {
    id: 5,
    name: 'The Catacombs',
    bg: 'locations/loc05.jpg',
    monsters: ['Crypt Skeleton', 'Bone Archer', 'Tomb Warden', 'Ossuary Hound',
      'Coffin Fiend', 'Catacomb Crawler', 'Sepulcher Mage', 'Skull Swarm',
      'Grave Rat King', 'Buried Zealot'],
    bosses: ['Graveyard Golem', 'Chained Wraith', 'Crypt Devourer', 'Coffin Golem'],
    uniqueBoss: 'The Crimson King',
  },
  {
    id: 6,
    name: 'Frozen Wastes',
    bg: 'locations/loc06.jpg',
    monsters: ['Frostbite Wolf', 'Ice Wraith', 'Frozen Husk', 'Rime Golem',
      'Snow Stalker', 'Glacial Bat', 'Winter Revenant', 'Frost Troll',
      'Ice Elemental', 'Blizzard Yeti'],
    bosses: ['Rimejaw', 'The Frozen Choir', 'Glacier Golem', 'Wraith of Thaws'],
    uniqueBoss: 'The Frost Dragon',
  },
  {
    id: 7,
    name: 'Sunken Temple',
    bg: 'locations/loc07.jpg',
    monsters: ['Tide Zealot', 'Coral Husk', 'Drowned Sailor', 'Temple Eel',
      'Naga Guard', 'Pearl Golem', 'Abyss Jellyfish', 'Siren of the Deep',
      'Deep Crab', 'Kraken Spawn'],
    bosses: ['The Tide Caller', 'Naga Matriarch', 'Coral Tyrant', 'Drowned Abbot'],
    uniqueBoss: 'The Abyssal Kraken',
  },
  {
    id: 8,
    name: 'Fallen Castle',
    bg: 'locations/loc08.jpg',
    monsters: ['Fallen Knight', 'Banner Wraith', 'Castle Gargoyle', 'Court Specter',
      'Ruined Guard', 'Oathbreaker', 'Giant Keep Rat', 'Broken Sentinel',
      'Throne Mimic', 'Cursed Courtier'],
    bosses: ['The Usurper', 'Bannerlord Wraith', 'Gargoyle Alpha', 'The Hollow Monarch'],
    uniqueBoss: 'Dracula, the Vampire Lord',
  },
  {
    id: 9,
    name: 'Volcanic Hellscape',
    bg: 'locations/loc09.jpg',
    monsters: ['Ember Imp', 'Lava Hound', 'Magma Golem', 'Cinder Bat',
      'Flame Zealot', 'Obsidian Fiend', 'Ash Wraith', 'Fire Elemental',
      'Brimstone Demon', 'Inferno Drake'],
    bosses: ['The Molten Herald', 'Ashbringer', 'Brimstone Overlord', 'Magma Heart'],
    uniqueBoss: 'The Cinder Dragon',
  },
  {
    id: 10,
    name: 'The Void',
    bg: 'locations/loc10.jpg',
    monsters: ['Void Wisp', 'Null Stalker', 'Eclipse Fiend', 'Void Spider',
      'Whispering Maw', 'Star Eater', 'Null Priest', 'Void Reaver',
      'Chaos Spawn', 'Abyssal Horror'],
    bosses: ['The Null Herald', 'Eclipse Warden', 'Maw of Stars', 'Chaos Incarnate'],
    uniqueBoss: 'The Void Eater',
  },
];

/** 0-based location index for a 1-based wave. */
export function locationIndexForWave(wave) {
  return Math.min(9, Math.floor((wave - 1) / WAVES_PER_LOCATION));
}

/** 1-based wave number inside its location (1..100). */
export function waveInLocation(wave) {
  return ((wave - 1) % WAVES_PER_LOCATION) + 1;
}

/** Normal boss waves: every 20th wave, except full hundreds. */
export function isBossWave(wave) {
  return wave % 20 === 0 && wave % WAVES_PER_LOCATION !== 0;
}

/** Unique boss waves: 100, 200, …, 1000. */
export function isUniqueBossWave(wave) {
  return wave % WAVES_PER_LOCATION === 0;
}

/** Which of the 4 location bosses appears on a boss wave (0..3). */
export function bossIndexForWave(wave) {
  return (Math.floor(waveInLocation(wave) / 20) - 1 + 4) % 4;
}
