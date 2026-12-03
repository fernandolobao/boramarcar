/**
 * Levantamento do Bracket Arcana: baixa todas as criaturas lendárias do Scryfall (os
 * comandantes possíveis), roda os classificadores nelas e mostra, por mecânica, quantas
 * lendárias a usam, quantas são populares (EDHREC ≤ 3000) e em quantas o modelo não vê nada.
 * Use antes de mexer em pesos ou classificadores e depois de cada coleção nova: o que aparece
 * no topo da tabela com "em branco" alto é o próximo sinal a modelar (ver docs/arcana/metodo.md).
 *
 *   pnpm --filter @boramarcar/core arcana:survey
 *   pnpm --filter @boramarcar/core arcana:survey -- --branco "gatilho de ataque"
 *   pnpm --filter @boramarcar/core arcana:survey -- --consulta "t:planeswalker" --palavras
 *
 * Só leitura no Scryfall (sem dados pessoais); respeita o limite de pedidos.
 */
import { cardFeatures } from '../src/arcana/features';

type Legend = {
  name: string;
  cmc: number;
  typeLine: string;
  oracleText: string;
  power: string | null;
  toughness: string | null;
  keywords: string[];
  edhrecRank: number | null;
};

/** O que usamos da resposta do Scryfall (uma carta ou uma face). */
type ScryfallFace = {
  oracle_text?: string;
  power?: string;
  toughness?: string;
};
type ScryfallCard = ScryfallFace & {
  name: string;
  cmc: number;
  type_line: string;
  keywords?: string[];
  edhrec_rank?: number;
  card_faces?: ScryfallFace[];
};

const print = (line: string) => process.stdout.write(`${line}\n`);

async function fetchLegends(): Promise<Legend[]> {
  const out: Legend[] = [];
  // `--consulta "<busca do Scryfall>"`: outras cartas (planeswalkers, encantamentos, mágicas…),
  // das mais jogadas para as menos (EDHREC), até `--limite` (800).
  const arg = (name: string) => {
    const i = process.argv.indexOf(name);
    return i > 0 ? process.argv[i + 1] : undefined;
  };
  const query = arg('--consulta');
  const limit = Number(arg('--limite') ?? (query ? 800 : Infinity));
  let url: string | null =
    'https://api.scryfall.com/cards/search?q=' +
    encodeURIComponent(query ? `${query} game:paper` : 't:legendary t:creature game:paper') +
    '&unique=cards' +
    (query ? '&order=edhrec' : '');
  while (url) {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ArcanaKin/1.0', Accept: 'application/json' },
    });
    if (res.status === 429) {
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    const body = (await res.json()) as {
      data: ScryfallCard[];
      has_more: boolean;
      next_page?: string;
    };
    for (const c of body.data) {
      const faces = c.card_faces ?? [c];
      out.push({
        name: c.name,
        cmc: c.cmc,
        typeLine: c.type_line,
        oracleText: c.oracle_text ?? faces.map((f) => f.oracle_text ?? '').join('\n'),
        power: c.power ?? faces[0]?.power ?? null,
        toughness: c.toughness ?? faces[0]?.toughness ?? null,
        keywords: c.keywords ?? [],
        edhrecRank: c.edhrec_rank ?? null,
      });
    }
    url = body.has_more && out.length < limit ? (body.next_page ?? null) : null;
    await new Promise((r) => setTimeout(r, 300));
  }
  return out.slice(0, limit);
}

/** Mecânicas a vigiar (padrões no texto, sem o lembrete entre parênteses). */
const MECHANICS: Record<string, RegExp> = {
  'fichas (criar criaturas)':
    /create (a|an|one|two|three|four|x|that many|\d+)[^.]*creature tokens?/,
  'ganho de vida': /you gain (\d+|x|that much) life|lifelink/,
  'paga por ganho de vida': /whenever you gain (one or more )?life/,
  'tesouro/ouro (mana de uma vez)': /\b(treasure|gold) tokens?|eldrazi (spawn|scion)/,
  'terreno-ficha/powerstone (fonte de mana)': /\b(planet|powerstone) tokens?|land tokens?/,
  comida: /\bfood tokens?/,
  'pista/sangue/junk/shard (compra)': /\b(clue|blood|junk|shard) tokens?|\binvestigate\b/,
  'mutagen/papel/map (+1/+1)': /\b(mutagen|role|map) tokens?/,
  incubator: /incubator|\bincubate\b/,
  'multiplicador de fichas':
    /tokens? would be created under your control|would create one or more tokens/,
  sacrifício: /sacrifice (a|another|an?|one or more) (creature|permanent|artifact|token)/,
  'gatilho de morte': /whenever (a|another|one or more)[^.]*(creature|creatures)[^.]*(dies|die)/,
  'terreno entra (landfall)': /whenever a land (you control )?enters|landfall/,
  'mágicas (instantânea/feitiço)':
    /whenever you cast (an|a) (instant|sorcery|noncreature)|instant or sorcery spell/,
  artefatos: /artifacts? you control|whenever an artifact/,
  encantamentos: /enchantments? you control|whenever you cast an enchantment/,
  'criatura entra (ETB)': /whenever (a|another) (nontoken )?creature[^.]*enters/,
  'piscar (blink)': /exile[^.]*(then )?return (it|that card|them)[^.]*battlefield/,
  cemitério: /from your graveyard/,
  'gatilho de ataque': /whenever [^.]* attacks/,
  'dano de combate a jogador': /deals combat damage to (a|an opponent|a player)/,
  'compra (gatilho)': /whenever you draw/,
  'roubar (ganhar controle)': /gain control of/,
  'copiar (fichas-cópia)': /token that'?s a copy/,
  'equipamento/voltron': /equipment|equipped creature/,
  tribal: /choose a creature type|other [a-z]+s you control|[a-z]+s you control get/,
  'redução de custo': /costs? \{\d+\} less|costs? less to cast/,
  'o Anel (the Ring tempts you)': /the ring tempts you/,
  'preparar (criatura // feitiço)': /\bprepared?\b/,
  'dano por mágica (Guttersnipe)':
    /whenever you cast (an|a) (instant|sorcery|noncreature)[^.]*damage to each opponent/,
  'dreno por morte (aristocratas)':
    /\bdies?\b[^.]*(each opponent|target player|target opponent) loses/,
  'dano a cada ataque':
    /attacks?,[^.]*(damage to (each opponent|(the )?defending player|the player)|loses \d+ life)/,
  'mana por criatura/terreno': /add [^.]*for each [a-z ]*you control/,
  'virar permanentes do oponente':
    /\btap (target|up to (one|two|three|x)|all|each)[^.]*(creatures?|permanents?|artifacts?|lands?)[^.]*(an opponent|your opponents|defending player|you don't) control/,
  'desvirar (untap)': /\buntap (target|all|each|up to|another|it|this|those|that)\b/,
  'ninjutsu e sneak (trocar por um atacante)': /^(commander ninjutsu|ninjutsu|sneak) \{/m,
  'habilidade ativada ({T} ou custo:)': /(^|\n)[^\n]*\{(\d+|[wubrgcxt])\}[^\n:]*: /,
  'habilidade desencadeada (gatilho)':
    /\bwhenever\b|\bat the beginning of\b|\bwhen [^,]* (enters|dies)\b/,
  'sacrificar: mana/compra/dano (altares e saídas)':
    /sacrifice (a|an|another) [a-z ]*(creature|artifact|permanent|token|land)[^:.]*:/,
  'terrenos a mais por turno': /play (an|two) additional lands?/,
  'motor de mágica (pump/cópia)':
    /whenever you cast an? (instant or sorcery|noncreature) spell[^.]*(creatures you control get|copy)/,
  'provocar (goad)': /\bgoad/,
  'monarca/iniciativa/masmorra': /monarch|initiative|venture into the dungeon/,
};

/** Nenhum sinal além de "ataca": o modelo não sabe o que a carta faz. */
const blank = (c: Legend) => {
  const f = cardFeatures({ ...c, arcanaTags: null, roles: [] });
  return (
    // Habilidade de mana: no app, conta como fonte e aceleração (cor produzida e "add {…}").
    !/\badd \{|\badd (one|two|three) mana/.test(text(c)) &&
    !f.answers.length &&
    !f.damage.some((d) => d !== 'combat') &&
    !f.evasive &&
    !f.grantsEvasion &&
    !f.overrun &&
    !f.anthem &&
    !f.extraCombat &&
    !f.amplifier &&
    !f.protectsEngine &&
    !f.lifeDefense.some((x) => x !== 'blocker') &&
    !f.recursion &&
    !f.sacOutlet &&
    !f.lock &&
    !f.tutor &&
    !f.counters &&
    !f.counterBoost &&
    !f.tokens &&
    !f.repeatLifegain &&
    !f.lifegainDrain &&
    !f.ringTempts &&
    !f.ramp &&
    !f.draw &&
    !f.artifactTokens &&
    !f.tokenDoubler &&
    !f.copies &&
    !f.etb &&
    !f.anthemSize &&
    !f.attackDrain &&
    !f.deathDrain &&
    !f.spellDrain &&
    !f.dynamicMana &&
    !f.sacValue &&
    !f.sacCost &&
    !f.ritualMana &&
    !f.attachBonus &&
    !f.landfall &&
    !f.extraLands &&
    !f.spellPump &&
    !f.spellCopy &&
    !f.spellPumpSelf &&
    !f.attackPump &&
    !f.equippedDoubleStrike &&
    !f.manaBoost &&
    !f.combatDouble &&
    !f.revealDrain &&
    f.dynamicMana !== 'power' &&
    !f.tapsBlockers &&
    !f.stealAttacker &&
    !f.dynamicPower &&
    !f.deathDouble &&
    !f.swapCost &&
    !f.etbDouble &&
    !f.creatureMana &&
    !f.mill &&
    !f.millBoost &&
    !f.monarch &&
    !f.goad &&
    !f.triggerDouble &&
    !f.deathMana
  );
};

const legends = await fetchLegends();
const text = (c: Legend) => (c.oracleText ?? '').replace(/\([^)]*\)/g, '').toLowerCase();
const popular = (c: Legend) => c.edhrecRank !== null && c.edhrecRank <= 3000;
print(
  `cartas: ${legends.length} · populares: ${legends.filter(popular).length} · em branco: ${legends.filter(blank).length}`,
);
print('mecânica | lendárias | populares | em branco | exemplos populares');
const rows = Object.entries(MECHANICS)
  .map(([name, re]) => {
    const hit = legends.filter((c) => re.test(text(c)));
    const pop = hit.filter(popular).sort((a, b) => a.edhrecRank! - b.edhrecRank!);
    return {
      name,
      n: hit.length,
      pop: pop.length,
      blank: hit.filter(blank).length,
      ex: pop.slice(0, 3).map((c) => c.name),
    };
  })
  .sort((a, b) => b.pop - a.pop);
for (const r of rows) print(`${r.name} | ${r.n} | ${r.pop} | ${r.blank} | ${r.ex.join('; ')}`);

// `-- --branco "<mecânica>"`: os textos das lendárias em branco daquela mecânica (as populares
// primeiro), para achar o padrão que falta.
const which = process.argv.indexOf('--branco');
if (which > 0) {
  // "*": todas as cartas em branco, das mais jogadas para as menos.
  const re =
    process.argv[which + 1] === '*'
      ? /./
      : MECHANICS[process.argv[which + 1] as keyof typeof MECHANICS];
  if (!re) throw new Error(`Mecânica desconhecida: ${process.argv[which + 1]}`);
  const list = legends
    .filter((c) => re.test(text(c)) && blank(c))
    .sort((a, b) => (a.edhrecRank ?? 1e9) - (b.edhrecRank ?? 1e9));
  for (const c of list.slice(0, 40))
    print(`\n# ${c.name} (${c.edhrecRank ?? '-'})\n${text(c).replace(/\n/g, ' / ')}`);
}

// `-- --palavras`: as palavras-chave do Scryfall (mecânicas de cada coleção) com quantas lendárias
// as usam, quantas são populares e quantas estão em branco. Mecânica nova de coleção aparece aqui.
if (process.argv.includes('--palavras')) {
  const byKeyword = new Map<string, Legend[]>();
  for (const c of legends)
    for (const k of c.keywords) byKeyword.set(k, [...(byKeyword.get(k) ?? []), c]);
  print('\npalavra-chave | lendárias | populares | em branco | exemplos em branco');
  for (const [k, list] of [...byKeyword]
    .sort((a, b) => b[1].filter(blank).length - a[1].filter(blank).length)
    .slice(0, 60)) {
    const empty = list.filter(blank).sort((a, b) => (a.edhrecRank ?? 1e9) - (b.edhrecRank ?? 1e9));
    print(
      `${k} | ${list.length} | ${list.filter(popular).length} | ${empty.length} | ${empty
        .slice(0, 3)
        .map((c) => c.name)
        .join('; ')}`,
    );
  }
}
