import { SaveStore, saveKey } from './studio/save';

export interface Progress {
  /** Meilleurs temps en secondes, par nom de niveau. */
  best: Record<string, number>;
  muted: boolean;
}

function isProgress(data: unknown): data is Progress {
  if (typeof data !== 'object' || data === null) return false;
  const { best, muted } = data as Partial<Progress>;
  return (
    typeof muted === 'boolean' &&
    typeof best === 'object' &&
    best !== null &&
    Object.values(best).every((t) => typeof t === 'number' && t > 0)
  );
}

export const progressStore = new SaveStore<Progress>({
  key: saveKey(),
  version: 1,
  defaults: () => ({ best: {}, muted: false }),
  validate: isProgress,
});
