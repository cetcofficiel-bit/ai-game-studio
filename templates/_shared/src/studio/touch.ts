import type { ActionInput } from './input';

export interface TouchButton<A extends string> {
  action: A;
  /** Texte visible, court. */
  label: string;
  /** Nom lu par les lecteurs d'écran. */
  name: string;
  side: 'left' | 'right';
}

/** Boutons tactiles, affichés par CSS sur les écrans tactiles (voir studio.css). */
export function mountTouchControls<A extends string>(
  parent: HTMLElement,
  input: ActionInput<A>,
  buttons: readonly TouchButton<A>[],
): () => void {
  const root = document.createElement('div');
  root.className = 'touch-controls';
  const groups = { left: document.createElement('div'), right: document.createElement('div') };
  root.append(groups.left, groups.right);

  for (const def of buttons) {
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'touch-button';
    el.textContent = def.label;
    el.setAttribute('aria-label', def.name);
    el.dataset.action = def.action;
    const release = (): void => {
      el.classList.remove('is-down');
      input.setVirtual(def.action, false);
    };
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      // Le doigt peut glisser hors du bouton sans bloquer l'action enfoncée.
      el.setPointerCapture(e.pointerId);
      el.classList.add('is-down');
      input.setVirtual(def.action, true);
    });
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);
    el.addEventListener('lostpointercapture', release);
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    groups[def.side].append(el);
  }
  parent.append(root);
  return () => root.remove();
}
