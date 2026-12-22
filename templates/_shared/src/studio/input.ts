export type Bindings<A extends string> = Record<A, readonly string[]>;

/** Index des boutons du mapping « standard » de l'API Gamepad. */
export type GamepadBindings<A extends string> = Partial<Record<A, readonly number[]>>;

/**
 * Entrées par action (« jump ») et non par touche.
 * Les touches sont des `KeyboardEvent.code` : positions physiques, donc
 * `KeyW/KeyA` correspond à Z/Q sur un clavier AZERTY sans configuration.
 */
export class ActionInput<A extends string> {
  private readonly actionsByCode = new Map<string, A[]>();
  private readonly codesDown = new Set<string>();
  private readonly virtualDown = new Set<A>();
  private readonly padDown = new Set<A>();
  private readonly pressed = new Set<A>();

  constructor(
    bindings: Bindings<A>,
    private readonly gamepad: GamepadBindings<A> = {},
  ) {
    for (const action of Object.keys(bindings) as A[]) {
      for (const code of bindings[action]) {
        const list = this.actionsByCode.get(code) ?? [];
        list.push(action);
        this.actionsByCode.set(code, list);
      }
    }
  }

  attach(target: Window = window): () => void {
    const down = (e: KeyboardEvent): void => {
      if (isTextField(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.keyDown(e.code, e.repeat)) e.preventDefault();
    };
    const up = (e: KeyboardEvent): void => this.keyUp(e.code);
    const blur = (): void => this.clear();
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', blur);
    return () => {
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      target.removeEventListener('blur', blur);
    };
  }

  /** Renvoie vrai si la touche est utilisée par le jeu. */
  keyDown(code: string, repeat = false): boolean {
    const actions = this.actionsByCode.get(code);
    if (!actions) return false;
    if (!repeat) for (const action of actions) if (!this.isDown(action)) this.pressed.add(action);
    this.codesDown.add(code);
    return true;
  }

  keyUp(code: string): void {
    this.codesDown.delete(code);
  }

  /** Bouton tactile ou test. */
  setVirtual(action: A, down: boolean): void {
    if (down) {
      if (!this.isDown(action)) this.pressed.add(action);
      this.virtualDown.add(action);
    } else {
      this.virtualDown.delete(action);
    }
  }

  /** À appeler une fois par image : l'API Gamepad fonctionne par interrogation. */
  pollGamepad(): void {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return;
    const pad = navigator.getGamepads().find((p) => p?.connected) ?? null;
    for (const action of Object.keys(this.gamepad) as A[]) {
      const isDown = pad !== null && (this.gamepad[action] ?? []).some((i) => pad.buttons[i]?.pressed);
      if (isDown && !this.isDown(action)) this.pressed.add(action);
      if (isDown) this.padDown.add(action);
      else this.padDown.delete(action);
    }
  }

  isDown(action: A): boolean {
    if (this.virtualDown.has(action) || this.padDown.has(action)) return true;
    for (const code of this.codesDown) if (this.actionsByCode.get(code)?.includes(action)) return true;
    return false;
  }

  /** -1, 0 ou 1. Deux directions opposées s'annulent. */
  axis(negative: A, positive: A): number {
    return Number(this.isDown(positive)) - Number(this.isDown(negative));
  }

  /**
   * Vrai une seule fois par appui. L'appui reste mémorisé jusqu'à sa lecture :
   * il n'est pas perdu si aucune étape de simulation ne tombe sur cette image.
   */
  consumePressed(action: A): boolean {
    return this.pressed.delete(action);
  }

  /** Oublie tout (perte de focus, changement d'écran, pause). */
  clear(): void {
    this.codesDown.clear();
    this.virtualDown.clear();
    this.padDown.clear();
    this.pressed.clear();
  }
}

function isTextField(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}
