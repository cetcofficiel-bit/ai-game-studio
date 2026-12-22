import { describe, expect, it } from 'vitest';
import { memoryStorage, SaveStore, type StorageLike } from '../../../src/studio/save';

interface Data {
  coins: number;
}
const isData = (d: unknown): d is Data => typeof d === 'object' && d !== null && typeof (d as Data).coins === 'number';

function store(storage: StorageLike, version = 2): SaveStore<Data> {
  return new SaveStore<Data>({
    key: 'game',
    version,
    storage,
    defaults: () => ({ coins: 0 }),
    validate: isData,
    migrations: { 1: (old) => ({ coins: (old as { gold: number }).gold }) },
  });
}

describe('SaveStore', () => {
  it('relit ce qui a été sauvegardé', () => {
    const storage = memoryStorage();
    store(storage).save({ coins: 7 });
    expect(store(storage).load()).toEqual({ data: { coins: 7 }, source: 'primary', damaged: false });
  });

  it('migre une ancienne version', () => {
    const storage = memoryStorage();
    storage.setItem('game', JSON.stringify({ version: 1, savedAt: 0, data: { gold: 12 } }));
    expect(store(storage).load().data).toEqual({ coins: 12 });
  });

  it('retombe sur la copie de secours si la sauvegarde est corrompue', () => {
    const storage = memoryStorage();
    store(storage).save({ coins: 1 });
    store(storage).save({ coins: 2 });
    storage.setItem('game', '{tronqué');
    expect(store(storage).load()).toEqual({ data: { coins: 1 }, source: 'backup', damaged: true });
  });

  it('ne remplace pas la copie de secours par une sauvegarde corrompue', () => {
    const storage = memoryStorage();
    store(storage).save({ coins: 1 });
    store(storage).save({ coins: 2 });
    storage.setItem('game', 'xxx');
    store(storage).save({ coins: 3 });
    storage.setItem('game', 'xxx');
    expect(store(storage).load().data).toEqual({ coins: 1 });
  });

  it('met de côté une sauvegarde plus récente que le jeu au lieu de la perdre', () => {
    const storage = memoryStorage();
    const future = JSON.stringify({ version: 9, savedAt: 0, data: { coins: 99 } });
    storage.setItem('game', future);
    expect(store(storage).load()).toEqual({ data: { coins: 0 }, source: 'new', damaged: true });
    expect(storage.getItem('game.unreadable')).toBe(future);
  });

  it('signale un échec d’écriture sans planter', () => {
    const full: StorageLike = {
      ...memoryStorage(),
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(store(full).save({ coins: 1 })).toBe(false);
  });

  it('exporte et importe, et refuse un texte invalide', () => {
    const s = store(memoryStorage());
    expect(s.importText(s.exportText({ coins: 5 }))).toEqual({ coins: 5 });
    expect(s.importText('bonjour')).toBeNull();
    expect(s.importText('null')).toBeNull();
  });
});
