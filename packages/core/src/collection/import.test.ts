import { describe, expect, it } from 'vitest';
import { parseCollectionList } from './import';

describe('importar lista para a coleção', () => {
  it('lista em texto: quantidade, edição, número e foil; proxies e fichas ficam de fora', () => {
    const list = parseCollectionList(
      [
        '2 Sol Ring (CMM) 400',
        '1x Cultivate *F*',
        '1 Lightning Bolt #proxy',
        '',
        'Tokens',
        '1 Treasure',
      ].join('\n'),
    );
    expect(list).toEqual([
      { name: 'Sol Ring', quantity: 2, foil: false, setCode: 'cmm', collectorNumber: '400' },
      { name: 'Cultivate', quantity: 1, foil: true },
    ]);
  });

  it('planilha com cabeçalho em inglês, aspas e vírgula no nome', () => {
    const csv = [
      'Count,Name,Edition,Collector Number,Foil',
      '3,"Borrowing 100,000 Arrows",ptk,49,',
      '1,Sol Ring,cmm,400,foil',
    ].join('\n');
    expect(parseCollectionList(csv)).toEqual([
      {
        name: 'Borrowing 100,000 Arrows',
        quantity: 3,
        foil: false,
        setCode: 'ptk',
        collectorNumber: '49',
      },
      { name: 'Sol Ring', quantity: 1, foil: true, setCode: 'cmm', collectorNumber: '400' },
    ]);
  });

  it('planilha em português com ponto e vírgula, sem quantidade (vale 1) e com id do Scryfall', () => {
    const csv = [
      'Nome;Quantidade;Edição;Acabamento;Scryfall ID',
      'Cultivate;;m21;Sim;',
      'Sol Ring;2;;;0afa0e33-4804-4b00-b625-c2d6b61090fc',
    ].join('\n');
    expect(parseCollectionList(csv)).toEqual([
      { name: 'Cultivate', quantity: 1, foil: true, setCode: 'm21' },
      {
        name: 'Sol Ring',
        quantity: 2,
        foil: false,
        scryfallId: '0afa0e33-4804-4b00-b625-c2d6b61090fc',
      },
    ]);
  });

  it('linhas repetidas somam; o mesmo nome em acabamentos diferentes fica separado', () => {
    expect(parseCollectionList('1 Sol Ring\n2 Sol Ring\n1 Sol Ring *F*')).toEqual([
      { name: 'Sol Ring', quantity: 3, foil: false },
      { name: 'Sol Ring', quantity: 1, foil: true },
    ]);
  });

  it('texto sem nada reconhecível dá lista vazia', () => {
    expect(parseCollectionList('')).toEqual([]);
    expect(parseCollectionList('olá, tudo bem?')).toEqual([]);
  });
});
