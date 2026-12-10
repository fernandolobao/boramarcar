import type { LearnLocale, Lesson } from './index';

/**
 * Bloco "Cenários de batalha": decisões de mesa (ler a mesa, atacar ou segurar, truques de combate,
 * remoção e limpa-mesa). Texto **nosso** (Política de Conteúdo de Fãs), nos dois idiomas, com as
 * mesmas seções. Os desafios do bloco (`challenges-battle.ts`) põem cada ideia em uma situação.
 */
export const BATTLE_TRACK: Record<LearnLocale, { title: string; intro: string }> = {
  'pt-BR': {
    title: 'Cenários de batalha',
    intro:
      'Decisões que aparecem em toda partida: ler a mesa, atacar ou segurar, a hora do truque de combate e quando usar remoção e limpa-mesa.',
  },
  en: {
    title: 'Battle scenarios',
    intro:
      'Decisions that come up in every game: reading the board, attacking or holding back, when to use a combat trick, and when to use removal and board wipes.',
  },
};

export const BATTLE_LESSONS: Record<LearnLocale, Lesson[]> = {
  'pt-BR': [
    {
      id: 'ler-a-mesa',
      track: 'battle',
      title: 'Ler a mesa',
      summary: 'Antes de agir: vidas, criaturas desviradas, mana aberta e o dano que vem na volta.',
      minutes: 4,
      sections: [
        {
          id: 'o-que-olhar',
          heading: 'O que olhar antes de cada decisão',
          paragraphs: [
            'Vidas de todo mundo, criaturas desviradas (quem pode bloquear), terrenos desvirados dos oponentes (quanta mana eles têm para responder) e quantas cartas eles têm na mão.',
            'O cemitério também conta: ele mostra que remoções e mágicas já saíram e o que o deck do oponente faz.',
          ],
        },
        {
          id: 'na-volta',
          heading: 'Conte o dano que vem na volta',
          paragraphs: [
            'Antes de atacar, some o que os oponentes podem causar no turno deles se as suas criaturas estiverem viradas. Se a soma passa da sua vida, alguma criatura precisa ficar em casa.',
            'Criaturas com voar só são bloqueadas por quem voa ou tem alcance: um Serra Angel do oponente passa por cima dos seus bloqueadores de chão.',
          ],
          cards: ['Serra Angel'],
        },
        {
          id: 'ameaca',
          heading: 'Quem é a ameaça (multijogador)',
          paragraphs: [
            'No Commander, a pergunta não é só "quem tem menos vida", mas "quem vai ganhar primeiro se ninguém fizer nada". Um motor de cartas ou de mana na mesa costuma ser mais perigoso que uma criatura grande.',
            'Bater em quem está mais perto de ganhar (ou ajudar a mesa a segurar essa pessoa) costuma valer mais que acabar com quem já está fraco.',
          ],
        },
      ],
      remember: [
        'Vidas, bloqueadores, mana aberta e cartas na mão: olhe tudo antes de agir.',
        'Some o dano que vem na volta antes de atacar com tudo.',
        'No multijogador, a ameaça é quem vai ganhar primeiro, não quem tem menos vida.',
      ],
    },
    {
      id: 'atacar-ou-segurar',
      track: 'battle',
      title: 'Atacar ou segurar',
      summary: 'A corrida de dano, o ataque que vence agora e quando um bloqueador vale mais.',
      minutes: 4,
      sections: [
        {
          id: 'corrida',
          heading: 'A corrida: quem mata primeiro',
          paragraphs: [
            'Conte em quantos turnos você mata o oponente e em quantos ele mata você. Se você ganha a corrida, ataque; se perde, segure bloqueadores até virar o jogo.',
            'Um ataque "bom" é aquele em que o oponente não tem um bloqueio bom: ou ele perde a criatura, ou toma o dano.',
          ],
        },
        {
          id: 'letal',
          heading: 'Procure o letal',
          paragraphs: [
            'Cada bloqueador para uma criatura atacante (sem atropelar, o dano dela não passa). Com mais atacantes do que bloqueadores, some o dano dos que vão passar no pior caso.',
            'Se esse pior caso já é igual ou maior que a vida do oponente, ataque com tudo: é a vitória.',
          ],
          cards: ['Hill Giant'],
        },
        {
          id: 'vigilancia',
          heading: 'Atacar sem abrir a guarda',
          paragraphs: [
            'Vigilância deixa a criatura atacar sem virar: ela continua pronta para bloquear no turno do oponente.',
            'No multijogador, atacar deixa você exposto para todos os oponentes, não só para quem levou o ataque.',
          ],
          cards: ['Serra Angel'],
        },
      ],
      remember: [
        'Quem ganha a corrida ataca; quem perde segura bloqueadores.',
        'Mais atacantes que bloqueadores: some o dano que passa no pior caso.',
        'Vigilância ataca e continua bloqueando.',
      ],
    },
    {
      id: 'truques-de-combate',
      track: 'battle',
      title: 'Truques de combate',
      summary: 'A hora certa da mágica instantânea no combate e o peso da mana aberta.',
      minutes: 4,
      sections: [
        {
          id: 'depois-do-bloqueio',
          heading: 'Depois dos bloqueios',
          paragraphs: [
            'Um truque como Giant Growth rende mais depois que os bloqueadores são declarados: o oponente já se comprometeu e não pode mudar o bloqueio.',
            'Lançado antes, o truque mostra a sua carta e o oponente simplesmente bloqueia de outro jeito (ou não bloqueia).',
          ],
          cards: ['Giant Growth'],
        },
        {
          id: 'mana-aberta',
          heading: 'Mana aberta conta uma história',
          paragraphs: [
            'Um oponente que ataca uma criatura pequena contra a sua maior, com terrenos desvirados e cartas na mão, pode ter um truque. Às vezes vale não bloquear e tomar o dano.',
            'Deixar mana aberta também protege você: o oponente fica na dúvida sobre o que você tem.',
          ],
        },
        {
          id: 'a-pilha-no-combate',
          heading: 'Truque contra truque',
          paragraphs: [
            'Mágicas instantâneas usam a pilha: se você aumenta a sua criatura e o oponente responde com um Lightning Bolt, o Raio resolve primeiro, antes do seu aumento.',
          ],
          cards: ['Lightning Bolt'],
        },
      ],
      remember: [
        'Truque de combate depois dos bloqueios, quando o oponente já escolheu.',
        'Mana aberta e cartas na mão: respeite um possível truque.',
        'Na pilha, o último a entrar resolve primeiro.',
      ],
    },
    {
      id: 'remocao-e-limpa-mesa',
      track: 'battle',
      title: 'Remoção e limpa-mesa',
      summary: 'Em quem usar a remoção, quando lançar um limpa-mesa e como não exagerar na mesa.',
      minutes: 4,
      sections: [
        {
          id: 'o-alvo-certo',
          heading: 'O alvo certo',
          paragraphs: [
            'A remoção vai na criatura que mais pesa no jogo, não necessariamente na maior: a que mata você, a que gera cartas ou mana todo turno, ou o comandante.',
            'Remoção instantânea, como Murder, pode esperar o momento certo: o ataque do oponente ou o fim do turno dele.',
          ],
          cards: ['Murder'],
        },
        {
          id: 'limpa-mesa',
          heading: 'Quando lançar um limpa-mesa',
          paragraphs: [
            'Wrath of God destrói todas as criaturas. Ele vale mais quando o oponente tem mais criaturas (ou criaturas melhores) do que você.',
            'Com um limpa-mesa na mão, não lance as suas criaturas antes dele: elas iriam embora junto.',
          ],
          cards: ['Wrath of God'],
        },
        {
          id: 'nao-exagerar',
          heading: 'Não coloque tudo na mesa',
          paragraphs: [
            'Contra quem pode ter um limpa-mesa, guarde uma ou duas criaturas na mão: se a mesa for limpa, você recomeça mais rápido.',
          ],
        },
      ],
      remember: [
        'Remova a criatura que mais pesa, não só a maior.',
        'Limpa-mesa quando você está atrás na mesa; lance as suas criaturas depois.',
        'Guarde algumas criaturas na mão contra limpa-mesa.',
      ],
    },
  ],
  en: [
    {
      id: 'ler-a-mesa',
      track: 'battle',
      title: 'Reading the board',
      summary:
        'Before you act: life totals, untapped creatures, open mana and the damage coming back.',
      minutes: 4,
      sections: [
        {
          id: 'o-que-olhar',
          heading: 'What to look at before each decision',
          paragraphs: [
            "Everyone's life total, untapped creatures (who can block), your opponents' untapped lands (how much mana they have to respond) and how many cards they hold.",
            "The graveyard matters too: it shows which removal and spells are already gone and what your opponent's deck does.",
          ],
        },
        {
          id: 'na-volta',
          heading: 'Count the damage coming back',
          paragraphs: [
            'Before attacking, add up what your opponents can deal on their turn if your creatures are tapped. If it is more than your life, some creature needs to stay home.',
            "Creatures with flying can only be blocked by creatures with flying or reach: an opponent's Serra Angel goes over your ground blockers.",
          ],
          cards: ['Serra Angel'],
        },
        {
          id: 'ameaca',
          heading: 'Who is the threat (multiplayer)',
          paragraphs: [
            'In Commander, the question is not just "who has the least life" but "who wins first if nobody does anything". A card or mana engine on the battlefield is often more dangerous than a big creature.',
            'Hitting whoever is closest to winning (or helping the table hold that player back) is usually worth more than finishing off someone who is already weak.',
          ],
        },
      ],
      remember: [
        'Life totals, blockers, open mana and cards in hand: look at everything before acting.',
        'Add up the damage coming back before attacking with everything.',
        'In multiplayer, the threat is whoever wins first, not whoever has the least life.',
      ],
    },
    {
      id: 'atacar-ou-segurar',
      track: 'battle',
      title: 'Attack or hold back',
      summary: 'The damage race, the attack that wins now, and when a blocker is worth more.',
      minutes: 4,
      sections: [
        {
          id: 'corrida',
          heading: 'The race: who kills first',
          paragraphs: [
            'Count how many turns you need to kill your opponent and how many they need to kill you. If you win the race, attack; if you lose it, keep blockers back until the game turns.',
            'A "good" attack is one where your opponent has no good block: they either lose the creature or take the damage.',
          ],
        },
        {
          id: 'letal',
          heading: 'Look for lethal',
          paragraphs: [
            "Each blocker stops one attacking creature (without trample, its damage doesn't get through). With more attackers than blockers, add up the damage that gets through in the worst case.",
            "If that worst case is already equal to or more than your opponent's life, attack with everything: that's the win.",
          ],
          cards: ['Hill Giant'],
        },
        {
          id: 'vigilancia',
          heading: 'Attacking without dropping your guard',
          paragraphs: [
            "Vigilance lets a creature attack without tapping: it stays ready to block on your opponent's turn.",
            'In multiplayer, attacking leaves you exposed to every opponent, not just the one you attacked.',
          ],
          cards: ['Serra Angel'],
        },
      ],
      remember: [
        'Whoever wins the race attacks; whoever loses it holds blockers back.',
        'More attackers than blockers: add up the damage that gets through in the worst case.',
        'Vigilance attacks and still blocks.',
      ],
    },
    {
      id: 'truques-de-combate',
      track: 'battle',
      title: 'Combat tricks',
      summary: 'The right moment for an instant in combat, and what open mana tells you.',
      minutes: 4,
      sections: [
        {
          id: 'depois-do-bloqueio',
          heading: 'After blocks',
          paragraphs: [
            "A trick like Giant Growth does more after blockers are declared: your opponent has already committed and can't change the block.",
            'Cast earlier, the trick shows your card and your opponent simply blocks differently (or not at all).',
          ],
          cards: ['Giant Growth'],
        },
        {
          id: 'mana-aberta',
          heading: 'Open mana tells a story',
          paragraphs: [
            'An opponent who attacks a small creature into your bigger one, with untapped lands and cards in hand, may have a trick. Sometimes it is worth not blocking and taking the damage.',
            'Leaving mana open protects you too: your opponent has to guess what you have.',
          ],
        },
        {
          id: 'a-pilha-no-combate',
          heading: 'Trick against trick',
          paragraphs: [
            'Instants use the stack: if you pump your creature and your opponent responds with Lightning Bolt, the Bolt resolves first, before your pump.',
          ],
          cards: ['Lightning Bolt'],
        },
      ],
      remember: [
        'Combat tricks after blocks, once your opponent has chosen.',
        'Open mana and cards in hand: respect a possible trick.',
        'On the stack, the last one in resolves first.',
      ],
    },
    {
      id: 'remocao-e-limpa-mesa',
      track: 'battle',
      title: 'Removal and board wipes',
      summary: 'Where to point removal, when to cast a board wipe and how not to overextend.',
      minutes: 4,
      sections: [
        {
          id: 'o-alvo-certo',
          heading: 'The right target',
          paragraphs: [
            'Removal goes on the creature that matters most, not necessarily the biggest: the one that kills you, the one that makes cards or mana every turn, or the commander.',
            "Instant-speed removal, like Murder, can wait for the right moment: your opponent's attack or the end of their turn.",
          ],
          cards: ['Murder'],
        },
        {
          id: 'limpa-mesa',
          heading: 'When to cast a board wipe',
          paragraphs: [
            'Wrath of God destroys all creatures. It is worth the most when your opponent has more creatures (or better ones) than you.',
            "With a board wipe in hand, don't cast your creatures before it: they would go away too.",
          ],
          cards: ['Wrath of God'],
        },
        {
          id: 'nao-exagerar',
          heading: "Don't put everything on the battlefield",
          paragraphs: [
            'Against someone who may have a board wipe, keep one or two creatures in hand: if the board is wiped, you rebuild faster.',
          ],
        },
      ],
      remember: [
        'Remove the creature that matters most, not just the biggest.',
        'Board wipe when you are behind on board; cast your creatures afterwards.',
        'Keep a few creatures in hand against board wipes.',
      ],
    },
  ],
};
