import { describe, expect, it } from 'vitest';
import { abilityPart, abilityParts } from './card-rules';

describe('regras da carta: condição × efeito (17.10)', () => {
  it('desencadeada em português e em inglês: condição até a primeira vírgula', () => {
    expect(
      abilityPart(
        'Sempre que outra criatura entrar no campo de batalha sob seu controle, você ganha 1 ponto de vida.',
      ),
    ).toEqual({
      kind: 'triggered',
      condition: 'Sempre que outra criatura entrar no campo de batalha sob seu controle',
      effect: 'você ganha 1 ponto de vida.',
    });
    expect(abilityPart('At the beginning of your upkeep, draw a card.')).toEqual({
      kind: 'triggered',
      condition: 'At the beginning of your upkeep',
      effect: 'draw a card.',
    });
  });

  it('ativada: o custo antes dos dois-pontos (chaves não confundem)', () => {
    expect(abilityPart('{T}: Adicione {C}{C}.')).toEqual({
      kind: 'activated',
      cost: '{T}',
      effect: 'Adicione {C}{C}.',
    });
    expect(abilityPart('{2/W}, Sacrifice Sakura-Tribe Elder: Search your library.')).toMatchObject({
      kind: 'activated',
      cost: '{2/W}, Sacrifice Sakura-Tribe Elder',
    });
  });

  it('estática e palavra-chave; o lembrete entre parênteses sai', () => {
    expect(
      abilityPart('Voar (Esta criatura só pode ser bloqueada por criaturas com voar ou alcance.)'),
    ).toEqual({
      kind: 'static',
      effect: 'Voar',
    });
    expect(abilityPart('Creatures you control get +1/+1.')).toEqual({
      kind: 'static',
      effect: 'Creatures you control get +1/+1.',
    });
  });

  it('o texto inteiro, linha por linha', () => {
    const parts = abilityParts(
      'Flying, vigilance\n\n{T}: Add {G}.\nWhen this enters, draw a card.',
    );
    expect(parts.map((p) => p.kind)).toEqual(['static', 'activated', 'triggered']);
    expect(abilityParts(null)).toEqual([]);
  });
});
