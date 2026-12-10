import 'server-only';
import {
  abilityParts,
  fetchScryfallRulings,
  glossaryKeywordsIn,
  type CardRuling,
  type LearnLocale,
} from '@boramarcar/core';
import { cachedExternal, getCardTranslation, upsertCards, type Database } from '@boramarcar/db';
import { resolveCardByName } from './deck-import';

/** Decisões de regras mudam raramente: uma semana no cache. */
const RULINGS_TTL_MS = 7 * 24 * 60 * 60 * 1000;
/** Nada na tela espera o Scryfall sem limite: depois disso, as decisões ficam para a próxima. */
const RULINGS_BUDGET_MS = 4000;

/**
 * Regras da carta para o modo mesa (17.10): a carta (cache; senão, Scryfall), o texto impresso em
 * português quando houver (senão, o Oracle em inglês), a leitura habilidade por habilidade
 * (condição/custo → efeito), as palavras-chave do glossário e as decisões oficiais (em inglês).
 * `rulings: null` quando o Scryfall não respondeu a tempo. `null` quando a carta não existe.
 */
export async function cardRules(db: Database, name: string, locale: LearnLocale) {
  const card = await resolveCardByName(db, name);
  if (!card) return null;
  await upsertCards(db, [card]);
  const translation =
    locale === 'pt-BR' && card.oracleId ? await getCardTranslation(db, card.oracleId) : null;
  const text = translation?.text ?? card.oracleText ?? '';
  const rulings = await Promise.race([
    cachedExternal<CardRuling[]>(
      db,
      `scryfall:rulings:v1:${card.oracleId ?? card.scryfallId}`,
      RULINGS_TTL_MS,
      () => fetchScryfallRulings(card.scryfallId, { fetch }),
    ).catch((error: unknown) => {
      console.warn('[card-rules] decisões indisponíveis', error);
      return null;
    }),
    new Promise<null>((resolve) => setTimeout(() => resolve(null), RULINGS_BUDGET_MS)),
  ]);
  return {
    card: {
      name: card.name,
      printedName: translation?.name ?? null,
      typeLine: translation?.typeLine ?? card.typeLine,
      imageUri: card.imageUri ?? null,
      text,
      /** Em que idioma está `text` (o impresso em português ou o Oracle em inglês). */
      textLang: translation?.text ? ('pt' as const) : ('en' as const),
    },
    abilities: abilityParts(text),
    keywords: glossaryKeywordsIn(`${text}\n${card.oracleText ?? ''}`, locale).map((k) => ({
      id: k.id,
      term: k.term,
      text: k.text,
    })),
    rulings,
  };
}
