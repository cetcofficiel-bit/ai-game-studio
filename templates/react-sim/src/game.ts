import { RULES } from './core/content';
import { apply, catchUp, isSimState, newGame, tick, type Command, type SimState } from './core/sim';
import { FixedStepLoop } from './studio/loop';
import { CostMeter } from './studio/perf';
import { SaveStore, saveKey } from './studio/save';

interface SaveData {
  sim: SimState;
  leftAt: number;
}

export interface View {
  sim: SimState;
  speed: number;
  /** Message ponctuel pour le joueur. */
  notice: string | null;
}

const isSaveData = (d: unknown): d is SaveData =>
  typeof d === 'object' && d !== null && typeof (d as SaveData).leftAt === 'number' && isSimState((d as SaveData).sim);

/** Relie la simulation pure, la sauvegarde et React (via useSyncExternalStore). */
export class Game {
  readonly cost = new CostMeter();
  private view: View;
  private dirty = false;
  private readonly listeners = new Set<() => void>();
  private readonly loop: FixedStepLoop;
  private readonly store = new SaveStore<SaveData>({
    key: saveKey(),
    version: 1,
    defaults: () => ({ sim: newGame(Date.now()), leftAt: Date.now() }),
    validate: isSaveData,
  });

  constructor() {
    const { data, source, damaged } = this.store.load();
    const away = source === 'new' ? 0 : (Date.now() - data.leftAt) / 1000;
    const resumed = away >= 5;
    this.view = {
      sim: resumed ? catchUp(data.sim, away) : data.sim,
      speed: 1,
      notice: damaged
        ? source === 'backup'
          ? 'Sauvegarde abîmée : la copie précédente a été restaurée.'
          : 'Sauvegarde illisible : nouvelle partie. L’ancienne a été mise de côté.'
        : resumed
          ? 'L’atelier a continué de tourner pendant votre absence.'
          : null,
    };
    this.loop = new FixedStepLoop({
      stepHz: 1 / RULES.tickSeconds,
      maxSteps: 20,
      meter: this.cost,
      update: () => {
        for (let i = 0; i < this.view.speed; i += 1) this.setSim(tick(this.view.sim));
      },
      // Un seul rendu React par image, même après plusieurs pas.
      render: () => this.flush(),
    });
  }

  start(): void {
    this.loop.start();
    window.setInterval(() => this.save(), 10_000);
    // pagehide et visibilitychange : seuls signaux fiables à la fermeture sur mobile.
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.save();
    });
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  readonly getView = (): View => this.view;

  dispatch(command: Command): void {
    this.setSim(apply(this.view.sim, command));
    this.flush();
    this.save();
  }

  setSpeed(speed: number): void {
    this.update({ speed });
  }

  dismissNotice(): void {
    this.update({ notice: null });
  }

  reset(): void {
    this.update({ sim: newGame(Date.now()), notice: null });
    this.save();
  }

  exportSave(): string {
    return this.store.exportText({ sim: this.view.sim, leftAt: Date.now() });
  }

  importSave(text: string): boolean {
    const data = this.store.importText(text);
    if (!data) return false;
    this.update({ sim: data.sim, notice: 'Partie importée.' });
    this.save();
    return true;
  }

  private save(): void {
    const ok = this.store.save({ sim: this.view.sim, leftAt: Date.now() });
    if (!ok && this.view.notice === null)
      this.update({ notice: 'Sauvegarde impossible : le navigateur refuse l’écriture.' });
  }

  private update(patch: Partial<View>): void {
    this.view = { ...this.view, ...patch };
    this.dirty = true;
    this.flush();
  }

  private setSim(sim: SimState): void {
    if (sim === this.view.sim) return;
    this.view = { ...this.view, sim };
    this.dirty = true;
  }

  private flush(): void {
    if (!this.dirty) return;
    this.dirty = false;
    for (const listener of this.listeners) listener();
  }
}
