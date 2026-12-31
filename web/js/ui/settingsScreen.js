// Settings screen: audio volume, juice accessibility toggles, save management.
import { el, clear } from '../util.js';
import { getSettings, setSetting } from '../settings.js';
import { initAudio, setVolume, setMuted, sfx } from '../audio.js';
import { wipeSave } from '../state.js';

function rowWrap(label, sub) {
  const w = el('div', 'set-row');
  const t = el('div', 'set-text');
  t.appendChild(el('div', 'set-label', label));
  if (sub) t.appendChild(el('div', 'set-sub', sub));
  w.appendChild(t);
  return w;
}

export function renderSettingsScreen(body, state, ctx, { onWipe }) {
  clear(body);
  const st = getSettings();
  const wrap = el('div', 'settings-wrap');

  wrap.appendChild(el('div', 'stats-card-title', 'Audio'));

  // volume slider
  const volRow = rowWrap('Volume', 'Master sound effects volume');
  const slider = el('input');
  slider.type = 'range';
  slider.min = '0'; slider.max = '100'; slider.step = '5';
  slider.value = String(Math.round(st.volume * 100));
  slider.className = 'set-slider';
  slider.addEventListener('input', () => {
    initAudio();
    setVolume(Number(slider.value) / 100);
  });
  slider.addEventListener('change', () => sfx.buy());
  volRow.appendChild(slider);
  wrap.appendChild(volRow);

  // mute
  const muteRow = rowWrap('Mute all sounds');
  const muteBox = el('input');
  muteBox.type = 'checkbox';
  muteBox.checked = st.muted;
  muteBox.addEventListener('change', () => { initAudio(); setMuted(muteBox.checked); if (!muteBox.checked) sfx.ui(); });
  muteRow.appendChild(muteBox);
  wrap.appendChild(muteRow);

  wrap.appendChild(el('div', 'stats-card-title', 'Effects'));

  // screen shake: off / reduced / full
  const shakeRow = rowWrap('Screen shake', 'Reduce motion if hits feel nauseating');
  const seg = el('div', 'set-seg');
  [['Off', 0], ['Reduced', 0.5], ['Full', 1]].forEach(([label, val]) => {
    const b = el('button', `seg-btn${st.shake === val ? ' active' : ''}`, label);
    b.addEventListener('click', () => {
      setSetting('shake', val);
      seg.querySelectorAll('.seg-btn').forEach(x => x.classList.remove('active'));
      b.classList.add('active');
      sfx.ui();
    });
    seg.appendChild(b);
  });
  shakeRow.appendChild(seg);
  wrap.appendChild(shakeRow);

  // reduce flashing
  const flashRow = rowWrap('Reduce flashing', 'Softens red damage and spell-cast flashes');
  const flashBox = el('input');
  flashBox.type = 'checkbox';
  flashBox.checked = st.reduceFlash;
  flashBox.addEventListener('change', () => { setSetting('reduceFlash', flashBox.checked); sfx.ui(); });
  flashRow.appendChild(flashBox);
  wrap.appendChild(flashRow);

  wrap.appendChild(el('div', 'stats-card-title', 'Save'));

  const wipeRow = rowWrap('Erase save', 'Deletes all progress on this browser — forever');
  const btnWipe = el('button', 'danger', 'Erase…');
  btnWipe.addEventListener('click', () => {
    if (!window.confirm('Erase your save? All progress, gear and souls will be lost forever.')) return;
    wipeSave();
    onWipe();
  });
  wipeRow.appendChild(btnWipe);
  wrap.appendChild(wipeRow);

  body.appendChild(wrap);
}
