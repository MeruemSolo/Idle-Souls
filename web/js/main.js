// Idle Souls — entry point: boot, screen management, autosave.
import { initAssets } from './assets.js';
import { renderMenu } from './ui/menu.js';
import { renderGame } from './ui/game.js';
import { createNewState, loadState, saveState, wipeSave, hasSave } from './state.js';
import { initAudio, sfx } from './audio.js';
import { applyOfflineProgress } from './offline.js';
import { openModal } from './ui/modal.js';
import { el, fmt, fmtTime } from './util.js';
import { url, getManifest } from './assets.js';

const screens = {
  loading: document.getElementById('screen-loading'),
  menu: document.getElementById('screen-menu'),
  game: document.getElementById('screen-game'),
};

let currentState = null;
let currentGame = null;
let autosaveTimer = null;

function show(name) {
  Object.entries(screens).forEach(([k, s]) => s.classList.toggle('hidden', k !== name));
}

function setLoading(done, total) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  document.getElementById('loading-fill').style.width = `${pct}%`;
  document.getElementById('loading-text').textContent = `Summoning assets… ${pct}%`;
}

function showMenu() {
  stopAutosave();
  if (currentGame) { currentGame.stop(); currentGame = null; }
  renderMenu(screens.menu, { onNewGame, onContinue });
  show('menu');
}

function onNewGame() {
  if (hasSave()) wipeSave();
  currentState = createNewState();
  saveState(currentState);
  showGame();
}

function onContinue() {
  const st = loadState();
  currentState = st || createNewState();
  const offline = st ? applyOfflineProgress(st) : null;
  if (offline) saveState(st);
  showGame();
  if (offline) showOfflineModal(offline);
}

function showOfflineModal({ souls, ms, capped }) {
  const m = getManifest();
  const box = el('div', 'offline-box');
  const img = el('img', 'offline-soul');
  img.src = url(m.souls[0]);
  box.appendChild(img);
  box.appendChild(el('div', 'offline-title', 'Welcome back, Ashen One'));
  box.appendChild(el('div', 'offline-sub',
    `Your echo kept fighting for ${fmtTime(ms)}${capped ? ' (capped at 12h)' : ''}.`));
  box.appendChild(el('div', 'offline-gain', `+${fmt(souls)} souls`));
  const btn = el('button', null, 'Claim');
  const close = openModal(box, { className: 'offline-modal' });
  btn.addEventListener('click', () => { sfx.soul(); close(); });
  box.appendChild(btn);
}

function showGame() {
  currentGame = renderGame(screens.game, currentState, { onExitToMenu: showMenu });
  show('game');
  startAutosave();
}

function startAutosave() {
  stopAutosave();
  autosaveTimer = setInterval(() => {
    if (currentState) {
      currentState.playTimeMs = (currentState.playTimeMs || 0) + 15000;
      saveState(currentState);
    }
  }, 15000);
  window.addEventListener('beforeunload', () => {
    if (currentState) saveState(currentState);
  });
}

function stopAutosave() {
  if (autosaveTimer) { clearInterval(autosaveTimer); autosaveTimer = null; }
}

async function boot() {
  // WebAudio needs a user gesture before it can start.
  window.addEventListener('pointerdown', initAudio);
  window.addEventListener('keydown', initAudio);
  show('loading');
  try {
    await initAssets(setLoading);
  } catch (err) {
    document.getElementById('loading-text').textContent =
      'Failed to load assets — please refresh.';
    console.error(err);
    return;
  }
  showMenu();
}

boot();
