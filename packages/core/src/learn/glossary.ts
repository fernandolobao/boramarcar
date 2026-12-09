import type { LearnLocale, LessonId } from './index';

/**
 * Glossário (12.3): palavras-chave e termos do jogo explicados com texto **nosso**, com o nome
 * oficial em português e em inglês (o das cartas em inglês). O glossário oficial completo fica no
 * site da Wizards (`OFFICIAL_LINKS.glossary`). Usado em /aprender/glossario e no modo mesa.
 */
export interface GlossaryText {
  term: string;
  text: string;
}

export interface GlossaryEntry {
  /** Vira a âncora (`/aprender/glossario#voar`). */
  id: string;
  /** Palavra-chave impressa nas cartas ou termo do jogo. */
  kind: 'keyword' | 'term';
  /** Lição da trilha que explica o assunto com mais calma. */
  lesson?: LessonId;
  'pt-BR': GlossaryText;
  en: GlossaryText;
}

export const GLOSSARY: readonly GlossaryEntry[] = [
  // Palavras-chave das criaturas e das cartas.
  {
    id: 'voar',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Voar',
      text: 'Só pode ser bloqueada por criaturas com voar ou alcance.',
    },
    en: { term: 'Flying', text: 'Can only be blocked by creatures with flying or reach.' },
  },
  {
    id: 'alcance',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': { term: 'Alcance', text: 'Pode bloquear criaturas com voar.' },
    en: { term: 'Reach', text: 'Can block creatures with flying.' },
  },
  {
    id: 'atropelar',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Atropelar',
      text: 'Ao ser bloqueada, o dano que passar do necessário para destruir os bloqueadores vai para o jogador (ou planeswalker) atacado.',
    },
    en: {
      term: 'Trample',
      text: 'When blocked, damage beyond what is needed to destroy the blockers goes to the attacked player (or planeswalker).',
    },
  },
  {
    id: 'toque-mortifero',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Toque mortífero',
      text: 'Qualquer quantidade de dano que esta fonte causa a uma criatura é suficiente para destruí-la.',
    },
    en: {
      term: 'Deathtouch',
      text: 'Any amount of damage this source deals to a creature is enough to destroy it.',
    },
  },
  {
    id: 'iniciativa',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Iniciativa',
      text: 'Causa dano de combate antes das criaturas sem iniciativa. Se destruir o oponente do combate, não recebe dano de volta.',
    },
    en: {
      term: 'First strike',
      text: 'Deals combat damage before creatures without first strike. If it destroys its opponent in combat, it takes no damage back.',
    },
  },
  {
    id: 'golpe-duplo',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Golpe duplo',
      text: 'Causa dano de combate duas vezes: junto com as criaturas com iniciativa e de novo no dano normal.',
    },
    en: {
      term: 'Double strike',
      text: 'Deals combat damage twice: along with first-strike creatures and again in regular damage.',
    },
  },
  {
    id: 'vigilancia',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Vigilância',
      text: 'Atacar não vira a criatura, então ela continua pronta para bloquear.',
    },
    en: {
      term: 'Vigilance',
      text: "Attacking doesn't tap the creature, so it stays ready to block.",
    },
  },
  {
    id: 'impeto',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Ímpeto',
      text: 'Pode atacar e usar habilidades com {T} no mesmo turno em que entrou no campo de batalha.',
    },
    en: {
      term: 'Haste',
      text: 'Can attack and use {T} abilities the same turn it came onto the battlefield.',
    },
  },
  {
    id: 'vinculo-com-a-vida',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Vínculo com a vida',
      text: 'O dano que esta fonte causa também faz você ganhar a mesma quantidade de vida.',
    },
    en: {
      term: 'Lifelink',
      text: 'Damage dealt by this source also makes you gain that much life.',
    },
  },
  {
    id: 'ameacar',
    kind: 'keyword',
    lesson: 'combate',
    'pt-BR': {
      term: 'Ameaçar',
      text: 'Só pode ser bloqueada por duas ou mais criaturas.',
    },
    en: { term: 'Menace', text: 'Can only be blocked by two or more creatures.' },
  },
  {
    id: 'defensor',
    kind: 'keyword',
    'pt-BR': { term: 'Defensor', text: 'Não pode atacar.' },
    en: { term: 'Defender', text: "Can't attack." },
  },
  {
    id: 'indestrutivel',
    kind: 'keyword',
    'pt-BR': {
      term: 'Indestrutível',
      text: 'Não é destruída por dano nem por efeitos que dizem "destruir". Ainda pode ser exilada, sacrificada ou ficar com resistência 0.',
    },
    en: {
      term: 'Indestructible',
      text: 'Isn\'t destroyed by damage or by effects that say "destroy". It can still be exiled, sacrificed or reduced to 0 toughness.',
    },
  },
  {
    id: 'resistencia-a-magia',
    kind: 'keyword',
    'pt-BR': {
      term: 'Resistência a magia',
      text: 'Não pode ser alvo de mágicas nem habilidades que os oponentes controlam. Você ainda pode escolhê-la como alvo.',
    },
    en: {
      term: 'Hexproof',
      text: "Can't be the target of spells or abilities your opponents control. You can still target it.",
    },
  },
  {
    id: 'resguardo',
    kind: 'keyword',
    'pt-BR': {
      term: 'Resguardo',
      text: 'Quando um oponente a escolhe como alvo, a mágica ou habilidade é anulada, a menos que ele pague o custo de resguardo.',
    },
    en: {
      term: 'Ward',
      text: 'When an opponent targets it, the spell or ability is countered unless they pay the ward cost.',
    },
  },
  {
    id: 'protecao',
    kind: 'keyword',
    'pt-BR': {
      term: 'Proteção',
      text: 'Proteção contra uma qualidade (uma cor, por exemplo): não pode ser bloqueada, ser alvo, ser encantada ou equipada, nem receber dano de nada com essa qualidade.',
    },
    en: {
      term: 'Protection',
      text: "Protection from a quality (a color, for example): it can't be blocked, targeted, enchanted or equipped by, or dealt damage by, anything with that quality.",
    },
  },
  {
    id: 'lampejo',
    kind: 'keyword',
    lesson: 'tipos-de-carta',
    'pt-BR': {
      term: 'Lampejo',
      text: 'Pode ser lançada a qualquer momento em que você poderia lançar uma mágica instantânea.',
    },
    en: { term: 'Flash', text: 'You may cast it any time you could cast an instant.' },
  },
  {
    id: 'equipar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Equipar',
      text: 'Pague o custo para prender este Equipamento a uma criatura sua. Só no seu turno, quando você poderia lançar um feitiço.',
    },
    en: {
      term: 'Equip',
      text: 'Pay the cost to attach this Equipment to a creature you control. Only on your turn, when you could cast a sorcery.',
    },
  },
  {
    id: 'encantar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Encantar',
      text: 'Diz a que esta Aura se prende quando entra (por exemplo, "Encantar criatura"). Se aquilo sair do jogo, a Aura vai para o cemitério.',
    },
    en: {
      term: 'Enchant',
      text: 'Says what this Aura attaches to (for example, "Enchant creature"). If that leaves, the Aura goes to the graveyard.',
    },
  },
  {
    id: 'videncia',
    kind: 'keyword',
    'pt-BR': {
      term: 'Vidência',
      text: 'Vidência N: olhe as N cartas do topo do seu grimório e coloque quantas quiser no fundo; as outras voltam ao topo na ordem que você escolher.',
    },
    en: {
      term: 'Scry',
      text: 'Scry N: look at the top N cards of your library and put any number of them on the bottom; the rest go back on top in any order.',
    },
  },
  {
    id: 'recapitular',
    kind: 'keyword',
    'pt-BR': {
      term: 'Recapitular',
      text: 'Você pode lançar esta carta do seu cemitério pagando o custo de recapitular. Depois disso, ela é exilada.',
    },
    en: {
      term: 'Flashback',
      text: "You may cast this card from your graveyard by paying its flashback cost. Then it's exiled.",
    },
  },
  {
    id: 'cascata',
    kind: 'keyword',
    'pt-BR': {
      term: 'Cascata',
      text: 'Ao lançar esta mágica, exile cartas do topo do grimório até achar uma que não seja terreno e custe menos; você pode lançá-la sem pagar. As outras vão para o fundo.',
    },
    en: {
      term: 'Cascade',
      text: 'When you cast this spell, exile cards from the top of your library until you find a nonland card that costs less; you may cast it for free. The rest go to the bottom.',
    },
  },
  // Termos do jogo.
  {
    id: 'virar',
    kind: 'term',
    lesson: 'mana-e-terrenos',
    'pt-BR': {
      term: 'Virar e desvirar',
      text: 'Virar ({T}) é girar a carta de lado para usá-la, como gerar mana ou atacar. Ela desvira no início do seu próximo turno.',
    },
    en: {
      term: 'Tap and untap',
      text: 'Tapping ({T}) is turning the card sideways to use it, like making mana or attacking. It untaps at the start of your next turn.',
    },
  },
  {
    id: 'enjoo-de-invocacao',
    kind: 'term',
    lesson: 'combate',
    'pt-BR': {
      term: 'Enjoo de invocação',
      text: 'Uma criatura que não está sob seu controle desde o início do seu turno não pode atacar nem usar habilidades com {T}.',
    },
    en: {
      term: 'Summoning sickness',
      text: "A creature you haven't controlled since the start of your turn can't attack or use {T} abilities.",
    },
  },
  {
    id: 'pilha',
    kind: 'term',
    lesson: 'a-pilha',
    'pt-BR': {
      term: 'Pilha',
      text: 'Onde mágicas e habilidades esperam para resolver. Todos podem responder; a última a entrar resolve primeiro.',
    },
    en: {
      term: 'Stack',
      text: 'Where spells and abilities wait to resolve. Everyone can respond; the last one in resolves first.',
    },
  },
  {
    id: 'grimorio',
    kind: 'term',
    lesson: 'o-que-e-magic',
    'pt-BR': { term: 'Grimório', text: 'O seu deck durante a partida, virado para baixo.' },
    en: { term: 'Library', text: 'Your deck during the game, face down.' },
  },
  {
    id: 'cemiterio',
    kind: 'term',
    lesson: 'o-que-e-magic',
    'pt-BR': {
      term: 'Cemitério',
      text: 'A pilha de descarte, virada para cima: mágicas usadas, criaturas destruídas e cartas descartadas.',
    },
    en: {
      term: 'Graveyard',
      text: 'The discard pile, face up: used spells, destroyed creatures and discarded cards.',
    },
  },
  {
    id: 'exilio',
    kind: 'term',
    lesson: 'o-que-e-magic',
    'pt-BR': {
      term: 'Exílio',
      text: 'Fora do jogo. Diferente do cemitério, quase nada traz cartas de volta do exílio.',
    },
    en: {
      term: 'Exile',
      text: 'Out of the game. Unlike the graveyard, almost nothing brings cards back from exile.',
    },
  },
  {
    id: 'permanente',
    kind: 'term',
    lesson: 'tipos-de-carta',
    'pt-BR': {
      term: 'Permanente',
      text: 'Tudo que fica no campo de batalha: terrenos, criaturas, artefatos, encantamentos, planeswalkers e fichas.',
    },
    en: {
      term: 'Permanent',
      text: 'Everything that stays on the battlefield: lands, creatures, artifacts, enchantments, planeswalkers and tokens.',
    },
  },
  {
    id: 'ficha',
    kind: 'term',
    'pt-BR': {
      term: 'Ficha',
      text: 'Uma permanente criada por um efeito, sem ser uma carta do deck (por exemplo, uma criatura Soldado 1/1). Se sair do campo de batalha, deixa de existir.',
    },
    en: {
      term: 'Token',
      text: 'A permanent created by an effect rather than a card from the deck (for example, a 1/1 Soldier creature). If it leaves the battlefield, it ceases to exist.',
    },
  },
  {
    id: 'marcador',
    kind: 'term',
    'pt-BR': {
      term: 'Marcador',
      text: 'Algo colocado sobre uma permanente ou um jogador para contar (+1/+1, lealdade, veneno…). Um +1/+1 e um -1/-1 na mesma criatura se anulam.',
    },
    en: {
      term: 'Counter',
      text: 'Something placed on a permanent or player to keep count (+1/+1, loyalty, poison…). A +1/+1 and a -1/-1 counter on the same creature cancel out.',
    },
  },
  {
    id: 'alvo',
    kind: 'term',
    lesson: 'a-pilha',
    'pt-BR': {
      term: 'Alvo',
      text: 'Quando uma carta diz "alvo", você escolhe ao lançar. Se o alvo deixar de ser válido antes de resolver, aquela parte não acontece.',
    },
    en: {
      term: 'Target',
      text: 'When a card says "target", you choose when you cast it. If the target is no longer legal when it resolves, that part does nothing.',
    },
  },
  {
    id: 'sacrificar',
    kind: 'term',
    'pt-BR': {
      term: 'Sacrificar',
      text: 'Colocar uma permanente sua no cemitério. Não é destruir: indestrutível não impede.',
    },
    en: {
      term: 'Sacrifice',
      text: "Putting a permanent you control into the graveyard. It isn't destroying: indestructible doesn't stop it.",
    },
  },
  {
    id: 'lendario',
    kind: 'term',
    lesson: 'commander-o-formato',
    'pt-BR': {
      term: 'Lendário',
      text: 'Você não pode ter duas permanentes lendárias com o mesmo nome; se acontecer, escolha uma e a outra vai para o cemitério.',
    },
    en: {
      term: 'Legendary',
      text: "You can't have two legendary permanents with the same name; if that happens, choose one and the other goes to the graveyard.",
    },
  },
  {
    id: 'habilidade-desencadeada',
    kind: 'term',
    lesson: 'a-pilha',
    'pt-BR': {
      term: 'Habilidade desencadeada',
      text: 'Começa com "quando", "sempre que" ou "no": acontece sozinha quando algo ocorre e vai para a pilha.',
    },
    en: {
      term: 'Triggered ability',
      text: 'Starts with "when", "whenever" or "at": it happens on its own when something occurs and goes on the stack.',
    },
  },
  {
    id: 'habilidade-ativada',
    kind: 'term',
    lesson: 'a-pilha',
    'pt-BR': {
      term: 'Habilidade ativada',
      text: 'Tem o formato "custo: efeito". Você paga o custo quando quiser usá-la, e o efeito vai para a pilha.',
    },
    en: {
      term: 'Activated ability',
      text: 'Has the form "cost: effect". You pay the cost whenever you want to use it, and the effect goes on the stack.',
    },
  },
  {
    id: 'valor-de-mana',
    kind: 'term',
    lesson: 'mana-e-terrenos',
    'pt-BR': {
      term: 'Valor de mana',
      text: 'O total do custo de mana: {2}{G} vale 3. Terrenos valem 0.',
    },
    en: { term: 'Mana value', text: 'The total of the mana cost: {2}{G} is 3. Lands are 0.' },
  },
  {
    id: 'mulligan',
    kind: 'term',
    lesson: 'o-que-e-magic',
    'pt-BR': {
      term: 'Mulligan',
      text: 'Trocar a mão inicial: embaralhe, compre 7 e coloque no fundo uma carta para cada mulligan feito.',
    },
    en: {
      term: 'Mulligan',
      text: 'Swapping your opening hand: shuffle, draw 7 and put one card on the bottom for each mulligan taken.',
    },
  },
  {
    id: 'imposto-do-comandante',
    kind: 'term',
    lesson: 'commander-o-formato',
    'pt-BR': {
      term: 'Imposto do comandante',
      text: 'Cada vez que você lança o comandante da zona de comando, ele custa {2} a mais do que da vez anterior.',
    },
    en: {
      term: 'Commander tax',
      text: 'Each time you cast your commander from the command zone, it costs {2} more than the previous time.',
    },
  },
  {
    id: 'dano-de-comandante',
    kind: 'term',
    lesson: 'mesa-de-commander',
    'pt-BR': {
      term: 'Dano de comandante',
      text: 'Quem recebe 21 de dano de combate de um mesmo comandante perde a partida.',
    },
    en: {
      term: 'Commander damage',
      text: 'A player who takes 21 combat damage from the same commander loses the game.',
    },
  },
  // Mecânicas comuns nos decks (Commander e simulações do Bracket Arcana), 12/2026.
  {
    id: 'manto',
    kind: 'keyword',
    'pt-BR': {
      term: 'Manto',
      text: 'Não pode ser alvo de mágicas nem de habilidades (nem das suas).',
    },
    en: {
      term: 'Shroud',
      text: "Can't be the target of spells or abilities (not even yours).",
    },
  },
  {
    id: 'proeza',
    kind: 'keyword',
    'pt-BR': {
      term: 'Proeza',
      text: 'Sempre que você lança uma mágica que não é criatura, esta criatura ganha +1/+1 até o fim do turno.',
    },
    en: {
      term: 'Prowess',
      text: 'Whenever you cast a noncreature spell, this creature gets +1/+1 until end of turn.',
    },
  },
  {
    id: 'reforco',
    kind: 'keyword',
    'pt-BR': {
      term: 'Reforço',
      text: 'Custo extra opcional ao lançar; se você pagar, a mágica faz algo a mais.',
    },
    en: {
      term: 'Kicker',
      text: 'An optional extra cost when you cast it; if you pay it, the spell does more.',
    },
  },
  {
    id: 'reciclar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Reciclar',
      text: 'Pague o custo e descarte esta carta da mão para comprar uma carta.',
    },
    en: {
      term: 'Cycling',
      text: 'Pay the cost and discard this card from your hand to draw a card.',
    },
  },
  {
    id: 'convocar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Convocar',
      text: 'Cada criatura que você vira ao lançar esta mágica paga {1} ou um mana da cor dela.',
    },
    en: {
      term: 'Convoke',
      text: "Each creature you tap while casting this spell pays for {1} or one mana of that creature's color.",
    },
  },
  {
    id: 'escavar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Escavar',
      text: 'Cada carta que você exila do seu cemitério ao lançar esta mágica paga {1}.',
    },
    en: {
      term: 'Delve',
      text: 'Each card you exile from your graveyard while casting this spell pays for {1}.',
    },
  },
  {
    id: 'tempestade',
    kind: 'keyword',
    'pt-BR': {
      term: 'Tempestade',
      text: 'Ao lançar esta mágica, copie-a uma vez para cada mágica lançada antes dela neste turno.',
    },
    en: {
      term: 'Storm',
      text: 'When you cast this spell, copy it for each spell cast before it this turn.',
    },
  },
  {
    id: 'afinidade',
    kind: 'keyword',
    'pt-BR': {
      term: 'Afinidade',
      text: 'Custa {1} a menos para cada permanente do tipo indicado (ex.: artefato) que você controla.',
    },
    en: {
      term: 'Affinity',
      text: 'Costs {1} less for each permanent of the given type (e.g. artifact) you control.',
    },
  },
  {
    id: 'persistir',
    kind: 'keyword',
    'pt-BR': {
      term: 'Persistir',
      text: 'Quando morre sem marcador -1/-1, volta ao campo de batalha com um marcador -1/-1.',
    },
    en: {
      term: 'Persist',
      text: 'When it dies without a -1/-1 counter on it, it returns to the battlefield with a -1/-1 counter.',
    },
  },
  {
    id: 'imorredouro',
    kind: 'keyword',
    'pt-BR': {
      term: 'Imorredouro',
      text: 'Quando morre sem marcador +1/+1, volta ao campo de batalha com um marcador +1/+1.',
    },
    en: {
      term: 'Undying',
      text: 'When it dies without a +1/+1 counter on it, it returns to the battlefield with a +1/+1 counter.',
    },
  },
  {
    id: 'infectar',
    kind: 'keyword',
    lesson: 'como-se-vence',
    'pt-BR': {
      term: 'Infectar',
      text: 'Causa dano a criaturas como marcadores -1/-1 e a jogadores como marcadores de veneno.',
    },
    en: {
      term: 'Infect',
      text: 'Deals damage to creatures as -1/-1 counters and to players as poison counters.',
    },
  },
  {
    id: 'toxico',
    kind: 'keyword',
    lesson: 'como-se-vence',
    'pt-BR': {
      term: 'Tóxico',
      text: 'Quando causa dano de combate a um jogador, ele também recebe esse número de marcadores de veneno.',
    },
    en: {
      term: 'Toxic',
      text: 'When it deals combat damage to a player, that player also gets that many poison counters.',
    },
  },
  {
    id: 'marcadores-de-veneno',
    kind: 'term',
    lesson: 'como-se-vence',
    'pt-BR': {
      term: 'Marcadores de veneno',
      text: 'Quem tem 10 ou mais marcadores de veneno perde o jogo.',
    },
    en: {
      term: 'Poison counters',
      text: 'A player with ten or more poison counters loses the game.',
    },
  },
  {
    id: 'aniquilador',
    kind: 'keyword',
    'pt-BR': {
      term: 'Aniquilador',
      text: 'Sempre que esta criatura ataca, o jogador defensor sacrifica esse número de permanentes.',
    },
    en: {
      term: 'Annihilator',
      text: 'Whenever this creature attacks, the defending player sacrifices that many permanents.',
    },
  },
  {
    id: 'ninjutsu',
    kind: 'keyword',
    'pt-BR': {
      term: 'Ninjutsu',
      text: 'Devolva à mão uma criatura sua atacante e não bloqueada para pôr esta carta no campo de batalha virada e atacando.',
    },
    en: {
      term: 'Ninjutsu',
      text: 'Return an unblocked attacking creature you control to your hand to put this card onto the battlefield tapped and attacking.',
    },
  },
  {
    id: 'triturar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Triturar',
      text: 'Pôr as cartas do topo de um grimório no cemitério.',
    },
    en: {
      term: 'Mill',
      text: "Put cards from the top of a library into its owner's graveyard.",
    },
  },
  {
    id: 'vigiar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Vigiar',
      text: 'Olhe as cartas do topo do seu grimório; ponha quantas quiser no cemitério e o resto de volta no topo, na ordem que quiser.',
    },
    en: {
      term: 'Surveil',
      text: 'Look at the top cards of your library; put any number into your graveyard and the rest back on top in any order.',
    },
  },
  {
    id: 'proliferar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Proliferar',
      text: 'Escolha permanentes e jogadores que tenham marcadores; cada um ganha mais um marcador de um tipo que já tem.',
    },
    en: {
      term: 'Proliferate',
      text: 'Choose permanents and players with counters; each gets another counter of a kind it already has.',
    },
  },
  {
    id: 'investigar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Investigar',
      text: 'Crie uma ficha de Pista: um artefato com "{2}, sacrifique esta Pista: compre uma carta".',
    },
    en: {
      term: 'Investigate',
      text: 'Create a Clue token: an artifact with "{2}, sacrifice this Clue: draw a card."',
    },
  },
  {
    id: 'tesouro',
    kind: 'term',
    'pt-BR': {
      term: 'Tesouro',
      text: 'Ficha de artefato com "{T}, sacrifique este Tesouro: adicione um mana de qualquer cor".',
    },
    en: {
      term: 'Treasure',
      text: 'An artifact token with "{T}, sacrifice this Treasure: add one mana of any color."',
    },
  },
  {
    id: 'monarca',
    kind: 'term',
    'pt-BR': {
      term: 'Monarca',
      text: 'Quem é o monarca compra uma carta a mais na etapa final do próprio turno; quem causa dano de combate ao monarca passa a ser o monarca.',
    },
    en: {
      term: 'Monarch',
      text: 'The monarch draws an extra card at the beginning of their end step; a player who deals combat damage to the monarch becomes the monarch.',
    },
  },
  {
    id: 'descobrir',
    kind: 'keyword',
    'pt-BR': {
      term: 'Descobrir',
      text: 'Exile cartas do topo do grimório até achar uma que não seja terreno com valor de mana igual ou menor que o número; lance-a sem pagar o custo ou ponha-a na mão. O resto vai para o fundo, em ordem aleatória.',
    },
    en: {
      term: 'Discover',
      text: 'Exile cards from the top of your library until you exile a nonland card with mana value equal to or less than the number; cast it without paying its mana cost or put it into your hand. The rest go on the bottom in a random order.',
    },
  },
  {
    id: 'explorar',
    kind: 'keyword',
    'pt-BR': {
      term: 'Explorar',
      text: 'Revele a carta do topo do grimório; se for terreno, ponha-a na mão; senão, ponha um marcador +1/+1 nesta criatura e escolha deixar a carta no topo ou pô-la no cemitério.',
    },
    en: {
      term: 'Explore',
      text: 'Reveal the top card of your library; if it is a land, put it into your hand; otherwise, put a +1/+1 counter on this creature and leave the card on top or put it into your graveyard.',
    },
  },
  {
    id: 'parceiro',
    kind: 'keyword',
    lesson: 'commander-a-fundo',
    'pt-BR': {
      term: 'Parceiro',
      text: 'Pode ser comandante junto com outra criatura com parceiro (os dois na zona de comando).',
    },
    en: {
      term: 'Partner',
      text: 'Can be your commander together with another creature with partner (both in the command zone).',
    },
  },
];

/** Entradas no idioma pedido, em ordem alfabética do termo. */
export function glossaryFor(locale: LearnLocale) {
  const collator = new Intl.Collator(locale, { sensitivity: 'base' });
  const other: LearnLocale = locale === 'en' ? 'pt-BR' : 'en';
  return GLOSSARY.map((e) => ({
    id: e.id,
    kind: e.kind,
    lesson: e.lesson,
    ...e[locale],
    /** O nome no outro idioma (o das cartas impressas nele). */
    otherTerm: e[other].term,
    otherLocale: other,
  })).sort((a, b) => collator.compare(a.term, b.term));
}

/** Busca sem acento nem maiúsculas, no termo nos dois idiomas e no texto. */
export function searchGlossary(locale: LearnLocale, query: string) {
  const fold = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const q = fold(query.trim());
  const list = glossaryFor(locale);
  if (!q) return list;
  const byId = new Map(GLOSSARY.map((e) => [e.id, e]));
  return list.filter((e) => {
    const entry = byId.get(e.id)!;
    return [entry['pt-BR'].term, entry.en.term, e.text].some((s) => fold(s).includes(q));
  });
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Palavras-chave do glossário que aparecem no texto de uma carta (mesa de testes): procura o termo
 * em inglês e em português como palavra inteira, sem maiúsculas; devolve na ordem em que aparecem,
 * no idioma pedido. Só as palavras-chave impressas (`kind: 'keyword'`), não os termos do jogo.
 */
export function glossaryKeywordsIn(text: string, locale: LearnLocale) {
  if (!text.trim()) return [];
  const found: { index: number; entry: GlossaryEntry }[] = [];
  for (const entry of GLOSSARY) {
    if (entry.kind !== 'keyword') continue;
    let first = -1;
    for (const term of [entry.en.term, entry['pt-BR'].term]) {
      const match = new RegExp(`(?<!\\p{L})${escapeRegExp(term)}(?!\\p{L})`, 'iu').exec(text);
      if (match && (first < 0 || match.index < first)) first = match.index;
    }
    if (first >= 0) found.push({ index: first, entry });
  }
  return found
    .sort((a, b) => a.index - b.index)
    .map(({ entry }) => ({ id: entry.id, lesson: entry.lesson, ...entry[locale] }));
}

/**
 * Termos que não marcamos no texto da carta: "Counter" também é "anular" ("counter target spell"),
 * e a definição do glossário (marcador) estaria errada ali.
 */
const AMBIGUOUS_IN_CARD_TEXT = new Set(['counter']);

export type GlossarySegment =
  { text: string } | { text: string; id: string; term: string; definition: string };

/**
 * O texto da carta em trechos, marcando a **primeira** vez que aparece cada palavra-chave ou termo
 * do glossário (em inglês, como o Scryfall manda, ou em português), como palavra inteira e sem
 * diferenciar maiúsculas. Sem sobreposição: quando dois termos começam no mesmo lugar, vale o mais
 * longo. Cada trecho marcado traz o termo e a definição no idioma pedido (janela da carta).
 */
export function glossarySegments(text: string, locale: LearnLocale): GlossarySegment[] {
  if (!text) return [];
  const hits: { start: number; end: number; entry: GlossaryEntry }[] = [];
  for (const entry of GLOSSARY) {
    if (AMBIGUOUS_IN_CARD_TEXT.has(entry.en.term.toLowerCase())) continue;
    let best: RegExpExecArray | null = null;
    for (const term of [entry.en.term, entry['pt-BR'].term]) {
      const match = new RegExp(`(?<!\\p{L})${escapeRegExp(term)}(?!\\p{L})`, 'iu').exec(text);
      if (match && (!best || match.index < best.index)) best = match;
    }
    if (best) hits.push({ start: best.index, end: best.index + best[0].length, entry });
  }
  hits.sort((a, b) => a.start - b.start || b.end - a.end);
  const segments: GlossarySegment[] = [];
  let cursor = 0;
  for (const hit of hits) {
    if (hit.start < cursor) continue;
    if (hit.start > cursor) segments.push({ text: text.slice(cursor, hit.start) });
    const { term, text: definition } = hit.entry[locale];
    segments.push({ text: text.slice(hit.start, hit.end), id: hit.entry.id, term, definition });
    cursor = hit.end;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) });
  return segments;
}
