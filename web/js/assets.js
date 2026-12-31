// Asset manifest loader + image cache.
const BASE = 'assets/';
let manifest = null;
const cache = new Map();

export async function initAssets(onProgress) {
  const res = await fetch(BASE + 'manifest.json', { cache: 'no-cache' });
  manifest = await res.json();
  const core = coreList();
  await preload(core, onProgress);
  // Warm everything else in the background so later screens are instant.
  setTimeout(() => { preload(restList(), () => {}); }, 100);
  return manifest;
}

export function getManifest() {
  return manifest;
}

export function url(rel) {
  return BASE + rel;
}

/** Cached <img> element for a manifest-relative path. */
export function img(rel) {
  if (!cache.has(rel)) {
    const i = new Image();
    i.src = url(rel);
    i.draggable = false;
    cache.set(rel, i);
  }
  return cache.get(rel);
}

/** Creates a fresh <img> (not cached) — safe to mutate/style freely. */
export function imgEl(rel, cls) {
  const i = new Image();
  i.src = url(rel);
  i.draggable = false;
  if (cls) i.className = cls;
  return i;
}

function flatten(x, out) {
  if (typeof x === 'string') { out.push(x); return; }
  if (Array.isArray(x)) { x.forEach(v => flatten(v, out)); return; }
  if (x && typeof x === 'object') { Object.values(x).forEach(v => flatten(v, out)); }
}

function coreList() {
  const out = [];
  out.push(manifest.menu);
  manifest.locations.forEach(l => out.push(l));
  manifest.monsters['1'].forEach(m => out.push(m));
  manifest.bosses['1'].forEach(b => out.push(b));
  out.push(manifest.uniqueBosses[0]);
  manifest.chests.forEach(c => out.push(c));
  manifest.souls.forEach(s => out.push(s));
  return out;
}

function restList() {
  const core = new Set(coreList());
  const all = [];
  flatten(manifest, all);
  return all.filter(p => !core.has(p));
}

async function preload(list, onProgress) {
  let done = 0;
  const step = () => { done++; onProgress(done, list.length); };
  await Promise.all(list.map(rel => new Promise(resolve => {
    const i = new Image();
    i.onload = async () => {
      try { await i.decode(); } catch (e) { /* ignore */ }
      cache.set(rel, i);
      step(); resolve();
    };
    i.onerror = () => { step(); resolve(); };
    i.src = url(rel);
  })));
}
