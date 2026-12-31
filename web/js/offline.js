// Offline progress: souls trickle in while the game is closed.
import { mobSouls, playerSoulGain, refreshAggregation } from './data/balance.js';

const MAX_OFFLINE_MS = 12 * 3600 * 1000;   // gains capped at 12 hours
const MIN_OFFLINE_MS = 60 * 1000;          // ignore absences under a minute
const IDLE_KILLS_PER_MIN = 8;              // assumed auto-grind pace

/**
 * Grant offline souls. Returns { souls, ms } or null when nothing was gained.
 * No gains once the final boss is down (the world is empty until NG+).
 */
export function applyOfflineProgress(st) {
  if (st.ngPlusReady) return null;
  const elapsed = Date.now() - (st.lastSavedAt || Date.now());
  if (elapsed < MIN_OFFLINE_MS) return null;

  refreshAggregation(st);
  const capped = Math.min(elapsed, MAX_OFFLINE_MS);
  const minutes = capped / 60000;
  const kills = minutes * IDLE_KILLS_PER_MIN;
  const souls = Math.round(kills * mobSouls(st.wave, st.ng) * playerSoulGain(st));
  if (souls <= 0) return null;

  st.souls += souls;
  return { souls, ms: capped, capped: elapsed > MAX_OFFLINE_MS };
}
