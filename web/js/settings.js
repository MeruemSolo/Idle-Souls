// Persisted user settings (volume, juice accessibility toggles).
const KEY = 'idle-souls-settings-v1';
const LEGACY_MUTE_KEY = 'idle-souls-muted';

const DEFAULTS = {
  volume: 0.8,        // 0..1 master volume
  muted: false,
  shake: 1,           // 0 = off, 0.5 = reduced, 1 = full
  reduceFlash: false, // soften red/spell flashes
};

let cache = null;

export function getSettings() {
  if (cache) return cache;
  cache = { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) Object.assign(cache, JSON.parse(raw));
    else if (localStorage.getItem(LEGACY_MUTE_KEY) === '1') cache.muted = true;   // migrate
  } catch (e) { /* ignore */ }
  return cache;
}

export function setSetting(k, v) {
  getSettings()[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { /* ignore */ }
}
