import type { CostMeter } from './perf';

export interface LoopOptions {
  /** Fréquence de simulation. Le rendu reste calé sur l'écran. */
  stepHz?: number;
  /** Nombre maximal de pas rattrapés par image (évite la « spirale de la mort »). */
  maxSteps?: number;
  /** Mesure le coût CPU de chaque image. */
  meter?: CostMeter;
  update: (dt: number) => void;
  /** alpha ∈ [0, 1[ : position entre les deux derniers pas, pour interpoler le rendu. */
  render: (alpha: number, frameDt: number) => void;
}

/** Boucle à pas fixe : la simulation donne le même résultat à 30, 60 ou 144 Hz. */
export class FixedStepLoop {
  readonly dt: number;
  frames = 0;
  steps = 0;
  private readonly maxSteps: number;
  private accumulator = 0;
  private last: number | null = null;
  private raf = 0;
  private running = false;

  constructor(private readonly options: LoopOptions) {
    this.dt = 1 / (options.stepHz ?? 60);
    this.maxSteps = options.maxSteps ?? 5;
  }

  /** Avance d'une image. Exposé pour les tests ; `start()` l'appelle à chaque frame. */
  advance(frameDt: number): number {
    const elapsed = Math.max(0, frameDt);
    this.accumulator += elapsed;
    let done = 0;
    // Tolérance : évite de perdre un pas à cause des arrondis flottants.
    while (this.accumulator + 1e-9 >= this.dt && done < this.maxSteps) {
      this.options.update(this.dt);
      this.accumulator = Math.max(0, this.accumulator - this.dt);
      done += 1;
    }
    if (this.accumulator >= this.dt) this.accumulator = 0;
    this.steps += done;
    this.frames += 1;
    this.options.render(this.accumulator / this.dt, elapsed);
    return done;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = null;
    document.addEventListener('visibilitychange', this.onVisibility);
    this.raf = requestAnimationFrame(this.tick);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener('visibilitychange', this.onVisibility);
  }

  private readonly tick = (now: number): void => {
    if (!this.running) return;
    const frameDt = this.last === null ? 0 : (now - this.last) / 1000;
    this.last = now;
    const { meter } = this.options;
    if (meter) meter.measure(() => this.advance(frameDt));
    else this.advance(frameDt);
    this.raf = requestAnimationFrame(this.tick);
  };

  // Au retour sur l'onglet, le temps passé en arrière-plan n'est pas simulé.
  private readonly onVisibility = (): void => {
    this.last = null;
  };
}
