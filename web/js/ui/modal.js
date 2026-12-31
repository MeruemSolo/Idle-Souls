// Minimal modal overlay system.
import { el } from '../util.js';

export function openModal(contentEl, { onClose, className = '' } = {}) {
  const overlay = el('div', `modal-overlay ${className}`);
  const box = el('div', 'modal-box');
  box.appendChild(contentEl);
  overlay.appendChild(box);
  document.body.appendChild(overlay);

  const close = () => {
    overlay.remove();
    document.removeEventListener('keydown', onKey);
    if (onClose) onClose();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onKey);
  return close;
}
