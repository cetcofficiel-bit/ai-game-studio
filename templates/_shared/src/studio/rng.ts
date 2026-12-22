/** Générateur pseudo-aléatoire à graine (mulberry32) : parties rejouables et testables. */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  /** Nombre dans [0, 1[. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Entier dans [min, max], bornes incluses. */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick : liste vide');
    return items[this.int(0, items.length - 1)] as T;
  }

  /** À stocker dans la sauvegarde pour reprendre la même suite. */
  getState(): number {
    return this.state;
  }
}

/** Graine imposée par `?seed=42` pour rejouer une partie ; sinon, graine au hasard. */
export function seedFromUrl(search: string = window.location.search): number {
  const text = new URLSearchParams(search).get('seed');
  return text !== null && /^\d{1,10}$/.test(text) ? Number(text) >>> 0 : Math.floor(Math.random() * 0x100000000);
}
