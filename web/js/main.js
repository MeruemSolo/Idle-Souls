// Idle Souls — entry point: boot, screen management, autosave.
import { initAssets } from './assets.js';
import { renderMenu } from './ui/menu.js';
import { renderGame } from './ui/game.js';
import { createNewState, loadState, saveState, wipeSave, hasSave } from './state.js';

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
  showGame();
}

function showGame() {
  currentGame = renderGame(screens.game, currentState, { onExitToMenu: showMenu });
  show('game');
  startAutosave();
}

function startAutosave() {
  stopAutosave();
  autosaveTimer = setInterval(() => {
    if (currentState) saveState(currentState);
  }, 15000);
  window.addEventListener('beforeunload', () => {
    if (currentState) saveState(currentState);
  });
}

function stopAutosave() {
  if (autosaveTimer) { clearInterval(autosaveTimer); autosaveTimer = null; }
}

async function boot() {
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
