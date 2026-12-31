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
    cursedRings: [],            // cursed ring ids owned (0..9)
    bossSouls: [],              // [{ uboss: 1..10, cycle: ngCycle }] held souls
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
    if (!s || s.version !== 1) return null;
    return migrateState(s);
  } catch (e) { return null; }
}

/** Fill in fields introduced after older saves existed. */
function migrateState(s) {
  if (!Array.isArray(s.cursedRings)) s.cursedRings = [];
  if (!Array.isArray(s.chests) || s.chests.length !== 7) s.chests = [0, 0, 0, 0, 0, 0, 0];
  if (!Array.isArray(s.bossSouls)) s.bossSouls = [];
  s.bossSouls = s.bossSouls.map(x =>
    (typeof x === 'number' ? { uboss: x, cycle: 0 } : x));
  if (!s.soulRewards || typeof s.soulRewards !== 'object') s.soulRewards = {};
  if (!Array.isArray(s.inventory)) s.inventory = [];
  if (!Array.isArray(s.ringsCollected)) s.ringsCollected = [];
  return s;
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
