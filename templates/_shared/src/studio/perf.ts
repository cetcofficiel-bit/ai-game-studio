/** Mesure le coût CPU des dernières images (fenêtre glissante). */
export class CostMeter {
  private readonly samples: number[] = [];

  constructor(private readonly size = 240) {}

  measure<T>(work: () => T): T {
    const start = performance.now();
    const result = work();
    this.add(performance.now() - start);
    return result;
  }

  add(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > this.size) this.samples.shift();
  }

  report(): { average: number; p95: number } {
    if (this.samples.length === 0) return { average: 0, p95: 0 };
    const sorted = [...this.samples].sort((a, b) => a - b);
    const sum = sorted.reduce((total, ms) => total + ms, 0);
    const index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
    return { average: sum / sorted.length, p95: sorted[index] ?? 0 };
  }
}
