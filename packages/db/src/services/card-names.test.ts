import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { createTestDb } from '../testing';
import {
  getCardNamesCursor,
  lookupCardNames,
  saveCardNames,
  setCardNamesCursor,
} from './card-names';

let db: Database;
let close: () => Promise<void>;
beforeAll(async () => {
  ({ db, close } = await createTestDb());
});
afterAll(() => close());

describe('dicionário de nomes em português', () => {
  it('acha pelo nome com ou sem acento; não guarda nome igual ao inglês', async () => {
    const saved = await saveCardNames(db, [
      { printed: 'Barão da Morte', name: 'Baron Sengir' },
      { printed: 'Anel Solar', name: 'Sol Ring' },
      { printed: 'Sol Ring', name: 'Sol Ring' },
    ]);
    expect(saved).toBe(2);
    const found = await lookupCardNames(db, ['Barao da Morte', 'ANEL SOLAR', 'Carta Inventada']);
    expect(Object.fromEntries(found)).toEqual({
      'Barao da Morte': 'Baron Sengir',
      'ANEL SOLAR': 'Sol Ring',
    });
  });

  it('a tradução mais recente vale', async () => {
    await saveCardNames(db, [{ printed: 'Nome Velho', name: 'Old' }]);
    await saveCardNames(db, [{ printed: 'Nome Velho', name: 'New' }]);
    expect((await lookupCardNames(db, ['Nome Velho'])).get('Nome Velho')).toBe('New');
  });

  it('guarda onde parou o preenchimento', async () => {
    expect(await getCardNamesCursor(db)).toEqual({ page: 1, completedAt: null });
    await setCardNamesCursor(db, { page: 31, completedAt: null });
    expect(await getCardNamesCursor(db)).toEqual({ page: 31, completedAt: null });
  });
});
