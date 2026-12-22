export interface Tone {
  from: number;
  to?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
}

/**
 * Effets sonores synthétisés : aucun fichier, donc aucun droit à gérer.
 * Le contexte audio n'est créé qu'après un geste du joueur (règle des navigateurs).
 */
export class Sfx {
  muted = false;
  private context: AudioContext | null = null;

  unlockOn(target: Window = window): void {
    const unlock = (): void => {
      this.context ??= new AudioContext();
      void this.context.resume();
    };
    target.addEventListener('pointerdown', unlock, { once: true });
    target.addEventListener('keydown', unlock, { once: true });
  }

  play({ from, to = from, duration, type = 'triangle', volume = 0.15 }: Tone): void {
    const ctx = this.context;
    if (!ctx || this.muted || ctx.state !== 'running') return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(from, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
}
