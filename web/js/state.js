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
    chests: [0, 0, 0, 0, 0, 0, 0],   // unopened chests per rarity index 0..6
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
    const aggCache = st._agg;
    delete st._agg;                      // never persist the aggregation cache
    localStorage.setItem(SAVE_KEY, JSON.stringify(st));
    if (aggCache) st._agg = aggCache;
  } catch (e) { /* storage full / private mode — ignore */ }
}

export function wipeSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) { /* ignore */ }
}
