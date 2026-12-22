import { SaveStore, saveKey } from './studio/save';

export interface Progress {
  bestTime: number | null;
  wins: number;
}

export const progressStore = new SaveStore<Progress>({
  key: saveKey(),
  version: 1,
  defaults: () => ({ bestTime: null, wins: 0 }),
  validate: (d): d is Progress => {
    if (typeof d !== 'object' || d === null) return false;
    const { bestTime, wins } = d as Partial<Progress>;
    return (bestTime === null || (typeof bestTime === 'number' && bestTime > 0)) && Number.isInteger(wins);
  },
});
