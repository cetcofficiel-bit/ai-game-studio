import type { Position } from '../../shared/protocol';

/** Affiche les autres joueurs légèrement dans le passé, entre deux états reçus. */
export class Interpolator {
  private readonly samples: (Position & { t: number })[] = [];

  constructor(private readonly delay = 100) {}

  push(p: Position, now: number): void {
    this.samples.push({ x: p.x, z: p.z, t: now });
    if (this.samples.length > 30) this.samples.shift();
  }

  at(now: number): Position | null {
    const t = now - this.delay;
    const first = this.samples[0];
    const last = this.samples.at(-1);
    if (!first || !last) return null;
    if (t <= first.t) return first;
    if (t >= last.t) return last;
    for (let i = this.samples.length - 1; i > 0; i -= 1) {
      const a = this.samples[i - 1]!;
      const b = this.samples[i]!;
      if (t >= a.t) {
        const k = b.t === a.t ? 1 : (t - a.t) / (b.t - a.t);
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
      }
    }
    return first;
  }
}
