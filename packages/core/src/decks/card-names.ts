import { z } from 'zod';
import { DomainError } from '../errors';
import { EXTERNAL_TIMEOUT_MS, withTimeout } from '../external';
import { SCRYFALL_API, type ScryfallClientOptions } from './scryfall';

/**
 * Chave de um nome de carta para o dicionário de nomes impressos (`card_names`): sem acentos,
 * minúsculas, sem pontuação e com espaços únicos. "Áugure Cadáver" e "Augure Cadaver" (como a
 * LigaMagic às vezes exporta) dão a mesma chave; "Barão da Morte" e "Barao da Morte" também.
 */
export function cardNameKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Nomes impressos de uma carta: o inteiro e o de cada face ("A // B", "A", "B"). */
export function printedNameVariants(printed: string): string[] {
  const faces = printed.split(' // ').filter(Boolean);
  return [...new Set([printed, ...(faces.length > 1 ? faces : [])])];
}

const pageSchema = z.object({
  has_more: z.boolean().default(false),
  data: z.array(
    z
      .object({
        name: z.string(),
        printed_name: z.string().optional(),
        card_faces: z
          .array(
            z.object({ name: z.string().optional(), printed_name: z.string().optional() }).loose(),
          )
          .optional(),
      })
      .loose(),
  ),
});

/**
 * Uma página das impressões de um idioma no Scryfall (`lang:pt`, 175 por página): cada nome
 * impresso (o inteiro e o de cada face) com o nome em inglês. Página além do fim: vazia.
 */
export async function fetchPrintedNamesPage(
  page: number,
  {
    fetch: fetchFn,
    userAgent = 'ArcanaKin/0.1',
    lang = 'pt',
  }: Pick<ScryfallClientOptions, 'fetch' | 'userAgent'> & { lang?: string },
): Promise<{ names: { printed: string; name: string }[]; hasMore: boolean }> {
  const q = encodeURIComponent(`lang:${lang}`);
  const response = await withTimeout(
    fetchFn,
    EXTERNAL_TIMEOUT_MS.scryfall,
    'Scryfall',
  )(`${SCRYFALL_API}/cards/search?q=${q}&unique=prints&order=set&page=${page}`, {
    headers: { Accept: 'application/json', 'User-Agent': userAgent },
  });
  if (response.status === 404) return { names: [], hasMore: false };
  if (!response.ok)
    throw new DomainError('upstream_error', `Scryfall respondeu ${response.status}`);
  const body = pageSchema.parse(await response.json());
  const names: { printed: string; name: string }[] = [];
  for (const card of body.data) {
    if (card.printed_name) names.push({ printed: card.printed_name, name: card.name });
    // Duas faces: cada face impressa aponta para a carta inteira (o app guarda "A // B").
    for (const face of card.card_faces ?? [])
      if (face.printed_name) names.push({ printed: face.printed_name, name: card.name });
  }
  return { names, hasMore: body.has_more };
}
