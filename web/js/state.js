// Game state: creation, persistence (localStorage), derived stats stub.

const SAVE_KEY = 'idle-souls-save-v1';

export function createNewState() {
  const now = Date.now();
  return {
    version: 1,
    createdAt: now,
    lastSavedAt: now,
    playTimeMs: 0,
    ng: 0,                      // NG cycle: 0 = first playthrough, 1 = NG+, …
    souls: 0,
    wave: 1,                    // 1..1000
    waveKills: 0,               // monsters killed in the current wave (0..4)
    stats: {                    // soul-bought levels (reset by NG+)
      power: 0,                 // +% damage
      crit: 0,                  // +% crit chance
      luck: 0,                  // + chest drop chance (cap 10%)
      mana: 0,                  // + max mana
      meditation: 0,            // + mana regen
      soulreap: 0,              // +% souls gained
    },
    equipment: {
      weapon: null,
      helmet: null,
      chestplate: null,
      gauntlets: null,
      greaves: null,
      rings: [null, null, null, null],
      bossRings: [null, null],
    },
    spells: {
      owned: [],                                  // spell ids
      equipped: [null, null, null, null],         // spell ids
    },
    inventory: [],              // item instances (weapons/armor)
    chests: [],                 // unopened chests: rarity index 0..6
    ringsCollected: [],         // normal ring ids already dropped (0..29)
    bossSouls: [],              // unique boss ids (1..10) whose soul is held
    soulRewards: {},            // `${ngCycle}:${ubossId}` -> 'weapon' | 'ring'
    finalBossDead: false,
    ngPlusReady: false,
    totalKills: 0,
    deaths: 0,
  };
}

export function hasSave() {
  try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
}

export function loadState() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    return s && s.version === 1 ? s : null;
  } catch (e) { return null; }
}

export function saveState(st) {
  try {
    st.lastSavedAt = Date.now();
    localStorage.setItem(SAVE_KEY, JSON.stringify(st));
  } catch (e) { /* storage full / private mode — ignore */ }
}

export function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}

/**
 * Fully derived combat numbers from state.
 * Stub for Stage 2 — real formulas arrive with items/balance in Stages 3–4.
 */
export function derivedStats(st) {
  return {
    maxHp: 100,
    maxMana: 50 + st.stats.mana * 5,
    manaRegen: 2 + st.stats.meditation * 0.5,
    clickDamage: 5 * (1 + st.stats.power * 0.06),
    critChance: 5 + st.stats.crit * 0.5,
    critMult: 2,
    defense: 0,
    chestChance: Math.min(0.05 + st.stats.luck * 0.0025, 0.10),
    soulGain: 1 + st.stats.soulreap * 0.05,
  };
}
