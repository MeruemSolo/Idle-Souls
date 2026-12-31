// Small toast notifications (top-center of the combat area).
import { el } from '../util.js';

let container = null;

export function initToasts(root) {
  container = el('div', 'toast-container');
  root.appendChild(container);
}

/** toast({ img, title, sub, color }) — auto-dismisses. */
export function toast({ img, title, sub, color }) {
  if (!container) return;
  while (container.children.length >= 4) container.firstChild.remove();

  const t = el('div', 'toast');
  if (color) t.style.borderColor = color;
  if (img) {
    const i = el('img');
    i.src = img;
    t.appendChild(i);
  }
  const tx = el('div', 'toast-text');
  const ti = el('div', 'toast-title', title);
  if (color) ti.style.color = color;
  tx.appendChild(ti);
  if (sub) tx.appendChild(el('div', 'toast-sub', sub));
  t.appendChild(tx);
  container.appendChild(t);

  setTimeout(() => { t.classList.add('out'); }, 2600);
  setTimeout(() => { t.remove(); }, 3100);
}
