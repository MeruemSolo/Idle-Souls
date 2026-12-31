// Spell database: 6 schools x 5 spells = 30.
// Effects are executed by the spell engine (Stage 6).
//
// type: 'damage'  — instant mult x click damage
//       'dot'     — mult x click damage over `duration` s, school-colored
//       'buff'    — { stat, pct, duration } temporary player buff
//       'heal'    — restore pct of max HP
//       'slow'    — enemy attack interval +pct for `duration` s
//       'freeze'  — enemy cannot attack for `duration` s
// Damage `mult` scales with click damage, so spells never fall off.

export const SPELL_SCHOOLS = ['ember', 'rime', 'storm', 'blood', 'necromancy', 'void'];

export const SCHOOL_INFO = {
  ember: { name: 'Ember', color: '#e07840' },
  rime: { name: 'Rime', color: '#6ab5e0' },
  storm: { name: 'Storm', color: '#e0d05a' },
  blood: { name: 'Blood', color: '#c03a4a' },
  necromancy: { name: 'Necromancy', color: '#7dc08a' },
  void: { name: 'Void', color: '#9b59d0' },
};

let _id = 0;
const S = (school, name, manaCost, cooldown, effect, desc) =>
  ({ id: _id++, school, name, manaCost, cooldown, effect, desc });

export const SPELLS = [
  /* ---- ember ---- */
  S('ember', 'Ember Bolt', 15, 6, { type: 'damage', mult: 3 },
    'Hurl a bolt of flame: 3x click damage.'),
  S('ember', 'Flame Wave', 25, 10, { type: 'damage', mult: 5 },
    'A wave of fire: 5x click damage.'),
  S('ember', 'Ignite', 30, 14, { type: 'dot', dotType: 'burn', mult: 8, duration: 5 },
    'Set the foe ablaze: 8x click damage over 5s.'),
  S('ember', 'Meteor', 45, 20, { type: 'damage', mult: 12 },
    'Call down a meteor: 12x click damage.'),
  S('ember', 'Inferno', 60, 30, { type: 'dot', dotType: 'burn', mult: 20, duration: 8 },
    'Immolate everything: 20x click damage over 8s.'),

  /* ---- rime ---- */
  S('rime', 'Frost Shard', 12, 5, { type: 'damage', mult: 2.5 },
    'A shard of ice: 2.5x click damage.'),
  S('rime', 'Ice Lance', 22, 9, { type: 'damage', mult: 4.5 },
    'Piercing lance of rime: 4.5x click damage.'),
  S('rime', 'Chill', 20, 15, { type: 'slow', pct: 40, duration: 6 },
    'Slow the enemy\u2019s attacks by 40% for 6s.'),
  S('rime', 'Blizzard', 38, 18, { type: 'damage', mult: 8 },
    'A freezing storm: 8x click damage.'),
  S('rime', 'Absolute Zero', 55, 32, { type: 'freeze', duration: 4, mult: 6 },
    'Freeze the enemy for 4s and deal 6x click damage.'),

  /* ---- storm ---- */
  S('storm', 'Spark', 10, 4, { type: 'damage', mult: 2 },
    'A jolt of lightning: 2x click damage.'),
  S('storm', 'Chain Lightning', 24, 9, { type: 'damage', mult: 4, bonusCrit: 25 },
    '4x click damage with +25% crit chance.'),
  S('storm', 'Thunderclap', 32, 14, { type: 'damage', mult: 6, stun: 1.5 },
    '6x click damage and stun for 1.5s.'),
  S('storm', 'Tempest', 42, 19, { type: 'damage', mult: 9 },
    'Unleash the tempest: 9x click damage.'),
  S('storm', 'Judgement', 65, 28, { type: 'damage', mult: 15, alwaysCrit: true },
    '15x click damage — always crits.'),

  /* ---- blood ---- */
  S('blood', 'Blood Bolt', 14, 6, { type: 'damage', mult: 3 },
    'A bolt of boiling blood: 3x click damage.'),
  S('blood', 'Siphon', 26, 12, { type: 'damage', mult: 3.5, healPct: 50 },
    '3.5x click damage; heal for 50% of it.'),
  S('blood', 'Crimson Pact', 30, 25, { type: 'buff', stat: 'damagePct', pct: 25, duration: 10 },
    '+25% damage for 10s.'),
  S('blood', 'Hemorrhage', 34, 16, { type: 'dot', dotType: 'bleed', mult: 10, duration: 6 },
    'Tear the veins: 10x click damage over 6s.'),
  S('blood', 'Exsanguinate', 58, 30, { type: 'damage', mult: 14, healPct: 100 },
    '14x click damage; heal for all of it.'),

  /* ---- necromancy ---- */
  S('necromancy', 'Bone Spear', 16, 7, { type: 'damage', mult: 3 },
    'Impale with a spear of bone: 3x click damage.'),
  S('necromancy', 'Soul Harvest', 28, 40, { type: 'buff', stat: 'soulsPct', pct: 50, duration: 30 },
    '+50% souls gained for 30s.'),
  S('necromancy', 'Raise Dead', 32, 22, { type: 'dot', dotType: 'necrotic', mult: 4, duration: 8 },
    'The dead claw at your foe: 4x click damage over 8s.'),
  S('necromancy', 'Death Ward', 40, 35, { type: 'heal', pct: 30 },
    'Restore 30% of max HP.'),
  S('necromancy', 'Army of the Damned', 70, 45, { type: 'dot', dotType: 'necrotic', mult: 18, duration: 10 },
    'An army gnaws the enemy: 18x click damage over 10s.'),

  /* ---- void ---- */
  S('void', 'Void Spike', 18, 8, { type: 'damage', mult: 3.5 },
    'A spike of nothingness: 3.5x click damage.'),
  S('void', 'Null Field', 24, 20, { type: 'buff', stat: 'enemyDmgDown', pct: 35, duration: 8 },
    'Enemy deals 35% less damage for 8s.'),
  S('void', 'Dark Matter', 36, 16, { type: 'damage', mult: 7 },
    'Condensed darkness: 7x click damage.'),
  S('void', 'Event Horizon', 48, 24, { type: 'damage', mult: 11, slow: 30, slowDuration: 5 },
    '11x click damage and slow the enemy by 30% for 5s.'),
  S('void', 'Annihilation', 80, 40, { type: 'damage', mult: 25 },
    'Unmake the foe: 25x click damage.'),
];

/** Soul price to unlock a spell (Stage 6). */
export function spellSoulCost(spell, wave) {
  const tierInSchool = spell.id % 5;
  return Math.ceil(150 * Math.pow(3.2, tierInSchool) * (1 + wave * 0.02));
}
