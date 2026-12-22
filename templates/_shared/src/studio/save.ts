export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveOptions<T> {
  key: string;
  /** À incrémenter dès que la forme de T change ; ajouter alors une migration. */
  version: number;
  defaults: () => T;
  validate: (data: unknown) => data is T;
  /** migrations[n] transforme des données de version n en version n + 1. */
  migrations?: Record<number, (data: unknown) => unknown>;
  storage?: StorageLike;
}

export interface LoadResult<T> {
  data: T;
  source: 'new' | 'primary' | 'backup';
  /** Une sauvegarde existait mais n'a pas pu être lue. À signaler au joueur. */
  damaged: boolean;
}

interface Envelope {
  version: number;
  savedAt: number;
  data: unknown;
}

/** Sauvegarde versionnée, validée, avec copie de secours de l'état précédent. */
export class SaveStore<T> {
  private readonly storage: StorageLike;
  private readonly backupKey: string;

  constructor(private readonly options: SaveOptions<T>) {
    this.storage = options.storage ?? browserStorage();
    this.backupKey = `${options.key}.backup`;
  }

  load(): LoadResult<T> {
    const primary = this.read(this.options.key);
    if (primary) return { data: primary, source: 'primary', damaged: false };
    const backup = this.read(this.backupKey);
    if (backup) return { data: backup, source: 'backup', damaged: true };
    const raw = this.storage.getItem(this.options.key);
    // Une sauvegarde illisible est mise de côté, jamais écrasée en silence.
    if (raw !== null) this.tryWrite(`${this.options.key}.unreadable`, raw);
    return { data: this.options.defaults(), source: 'new', damaged: raw !== null };
  }

  /** Faux si le navigateur refuse l'écriture (quota, navigation privée). */
  save(data: T): boolean {
    const previous = this.storage.getItem(this.options.key);
    if (previous !== null && this.decode(previous) !== null) this.tryWrite(this.backupKey, previous);
    return this.tryWrite(this.options.key, this.encode(data));
  }

  clear(): void {
    this.storage.removeItem(this.options.key);
    this.storage.removeItem(this.backupKey);
  }

  exportText(data: T): string {
    return this.encode(data);
  }

  /** Null si le texte n'est pas une sauvegarde valable. N'écrit rien. */
  importText(text: string): T | null {
    return this.decode(text);
  }

  private encode(data: T): string {
    const envelope: Envelope = { version: this.options.version, savedAt: Date.now(), data };
    return JSON.stringify(envelope);
  }

  private read(key: string): T | null {
    const raw = this.storage.getItem(key);
    return raw === null ? null : this.decode(raw);
  }

  private decode(raw: string): T | null {
    try {
      const envelope = JSON.parse(raw) as Partial<Envelope> | null;
      if (!envelope || typeof envelope.version !== 'number') return null;
      if (envelope.version > this.options.version) return null;
      let data = envelope.data;
      for (let v = envelope.version; v < this.options.version; v += 1) {
        const migrate = this.options.migrations?.[v];
        if (!migrate) return null;
        data = migrate(data);
      }
      return this.options.validate(data) ? data : null;
    } catch {
      return null;
    }
  }

  private tryWrite(key: string, value: string): boolean {
    try {
      this.storage.setItem(key, value);
      return true;
    } catch {
      return false;
    }
  }
}

/**
 * Clé propre au jeu et à la préversion : sur GitHub Pages, tous les jeux d'un
 * compte partagent la même origine, donc le même localStorage.
 */
export function saveKey(slot = 'main'): string {
  const scope = import.meta.env.VITE_SAVE_SCOPE || 'prod';
  return `${__GAME_ID__}:${scope}:${slot}`;
}

export function memoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

function browserStorage(): StorageLike {
  try {
    const probe = '__studio_probe__';
    window.localStorage.setItem(probe, '1');
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    return memoryStorage();
  }
}
