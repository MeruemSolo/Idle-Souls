// Screen stack: full-screen overlay screens over the combat arena.
// Only the top screen takes input; ESC or the backdrop closes it.
// Opening a screen replaces the one currently open (single level).
import { el, clear } from '../util.js';
import { sfx } from '../audio.js';

let host = null;
let current = null;        // { name, root, body, renderBody }
let onOpenChange = null;   // (isOpen) => void — game hooks pause here

export function initScreens(hostEl, { onOpenChange: cb } = {}) {
  host = hostEl;
  onOpenChange = cb || null;
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && current) {
      e.stopImmediatePropagation();
      closeScreen();
    }
  });
}

export function isScreenOpen() { return !!current; }
export function openScreenName() { return current ? current.name : null; }

export function openScreen(name, title, hotkey, renderBody) {
  if (current && current.name === name) { closeScreen(); return; }   // toggle
  closeScreen(true);
  sfx.ui();

  const root = el('div', 'screen-overlay');
  const panel = el('div', 'screen-panel');
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());

  const head = el('div', 'screen-head');
  head.appendChild(el('div', 'screen-title', title));
  if (hotkey) head.appendChild(el('div', 'screen-hotkey', hotkey));
  head.appendChild(el('div', 'screen-head-spacer'));
  const btnClose = el('button', 'screen-close', '✕');
  btnClose.title = 'Close (Esc)';
  btnClose.addEventListener('click', () => closeScreen());
  head.appendChild(btnClose);
  panel.appendChild(head);

  const body = el('div', 'screen-body');
  panel.appendChild(body);
  root.appendChild(panel);
  root.addEventListener('pointerdown', () => closeScreen());   // backdrop = back

  current = { name, root, body, renderBody };
  renderBody(body);
  host.appendChild(root);
  requestAnimationFrame(() => root.classList.add('open'));
  if (onOpenChange) onOpenChange(true);
}

export function closeScreen(silent = false) {
  if (!current) return;
  const { root } = current;
  current = null;
  root.classList.remove('open');
  setTimeout(() => root.remove(), 140);
  if (!silent) sfx.ui();
  if (!silent && onOpenChange) onOpenChange(false);
}

/** Re-render the open screen's body (after state changes). */
export function refreshOpenScreen() {
  if (!current) return;
  clear(current.body);
  current.renderBody(current.body);
}
