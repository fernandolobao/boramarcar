import type { Challenge } from './challenges';

/**
 * Desafios do bloco "Cenários de batalha": decisões de mesa (atacar, segurar, a hora do truque,
 * o alvo da remoção, o limpa-mesa). Mesmo formato dos outros desafios: texto nosso, cartas reais
 * como exemplo e uma resposta certa comentada. As contas de dano estão no texto de cada resposta.
 */
export const BATTLE_CHALLENGES: readonly Challenge[] = [
  {
    id: 'desafio-hora-do-letal',
    lesson: 'atacar-ou-segurar',
    level: 'battle',
    'pt-BR': {
      title: 'Hora do letal',
      situation:
        'É o seu turno. O oponente está com 6 de vida, sem cartas na mão e sem mana aberta, e tem Grizzly Bears (2/2) desvirado. Você tem três Hill Giant (3/3) desvirados.',
      question: 'Como você ataca?',
      you: {
        life: 9,
        cards: [
          { name: 'Hill Giant', note: 'desvirado' },
          { name: 'Hill Giant', note: 'desvirado' },
          { name: 'Hill Giant', note: 'desvirado' },
        ],
      },
      opponent: {
        life: 6,
        cards: [{ name: 'Grizzly Bears', note: 'desvirado' }],
        extra: 'Sem cartas na mão e sem mana aberta.',
      },
      options: [
        {
          text: 'Ataco com os três Gigantes.',
          correct: true,
          why: 'Isso. Os Ursos bloqueiam no máximo um Gigante; os outros dois causam 6 de dano, exatamente a vida do oponente.',
        },
        {
          text: 'Ataco com dois e seguro um para bloquear.',
          correct: false,
          why: 'Os Ursos bloqueiam um dos dois e só 3 de dano passa. Sem mão e sem mana, o oponente não tem como reagir: atacar com os três vence agora.',
        },
        {
          text: 'Não ataco: os Ursos trocariam com um Gigante.',
          correct: false,
          why: 'Um 2/2 bloqueando um 3/3 morre sem matar o Gigante (2 de dano num 3/3). E o ataque com os três já é letal.',
        },
      ],
    },
    en: {
      title: 'Time for lethal',
      situation:
        "It's your turn. Your opponent is at 6 life, with no cards in hand and no open mana, and has an untapped Grizzly Bears (2/2). You have three untapped Hill Giants (3/3).",
      question: 'How do you attack?',
      you: {
        life: 9,
        cards: [
          { name: 'Hill Giant', note: 'untapped' },
          { name: 'Hill Giant', note: 'untapped' },
          { name: 'Hill Giant', note: 'untapped' },
        ],
      },
      opponent: {
        life: 6,
        cards: [{ name: 'Grizzly Bears', note: 'untapped' }],
        extra: 'No cards in hand and no open mana.',
      },
      options: [
        {
          text: 'I attack with all three Giants.',
          correct: true,
          why: "Right. The Bears can block at most one Giant; the other two deal 6 damage, exactly your opponent's life.",
        },
        {
          text: 'I attack with two and keep one back to block.',
          correct: false,
          why: 'The Bears block one of the two and only 3 damage gets through. With no hand and no mana, your opponent can’t react: attacking with all three wins now.',
        },
        {
          text: "I don't attack: the Bears would trade with a Giant.",
          correct: false,
          why: 'A 2/2 blocking a 3/3 dies without killing the Giant (2 damage to a 3/3). And attacking with all three is already lethal.',
        },
      ],
    },
  },
  {
    id: 'desafio-guardar-bloqueador',
    lesson: 'ler-a-mesa',
    level: 'battle',
    'pt-BR': {
      title: 'O dano que vem na volta',
      situation:
        'É o seu turno. Você está com 5 de vida e tem Hill Giant (3/3). O oponente está com 12 de vida e tem Serra Angel (4/4, voar, vigilância) e Grizzly Bears (2/2).',
      question: 'Você ataca com o Hill Giant?',
      you: { life: 5, cards: [{ name: 'Hill Giant', note: 'desvirado' }] },
      opponent: {
        life: 12,
        cards: [{ name: 'Serra Angel' }, { name: 'Grizzly Bears' }],
      },
      options: [
        {
          text: 'Sim: 3 de dano ajuda na corrida.',
          correct: false,
          why: 'O oponente está com 12; 3 de dano não muda a corrida. Com o Gigante virado, Anjo e Ursos causam 6 na volta, mais que os seus 5 de vida.',
        },
        {
          text: 'Não: seguro o Gigante para bloquear os Ursos.',
          correct: true,
          why: 'Isso. Na volta, o Anjo passa por cima (voar) e causa 4; o Gigante segura os Ursos e você fica com 1 de vida. Atacando, você tomaria 6 e perderia.',
        },
        {
          text: 'Sim, e na volta bloqueio o Anjo com o Gigante.',
          correct: false,
          why: 'O Gigante não tem voar nem alcance, então não bloqueia o Anjo. E, se atacar, ele continua virado durante o turno do oponente.',
        },
      ],
    },
    en: {
      title: 'The damage coming back',
      situation:
        "It's your turn. You are at 5 life and have a Hill Giant (3/3). Your opponent is at 12 life and has Serra Angel (4/4, flying, vigilance) and Grizzly Bears (2/2).",
      question: 'Do you attack with the Hill Giant?',
      you: { life: 5, cards: [{ name: 'Hill Giant', note: 'untapped' }] },
      opponent: {
        life: 12,
        cards: [{ name: 'Serra Angel' }, { name: 'Grizzly Bears' }],
      },
      options: [
        {
          text: 'Yes: 3 damage helps the race.',
          correct: false,
          why: "Your opponent is at 12; 3 damage doesn't change the race. With the Giant tapped, the Angel and the Bears deal 6 on the swing back, more than your 5 life.",
        },
        {
          text: 'No: I keep the Giant back to block the Bears.',
          correct: true,
          why: 'Right. On the swing back, the Angel flies over and deals 4; the Giant holds off the Bears and you stay at 1 life. Attacking, you would take 6 and lose.',
        },
        {
          text: 'Yes, and on their turn I block the Angel with the Giant.',
          correct: false,
          why: "The Giant has neither flying nor reach, so it can't block the Angel. And if it attacks, it stays tapped during your opponent's turn.",
        },
      ],
    },
  },
  {
    id: 'desafio-hora-do-truque',
    lesson: 'truques-de-combate',
    level: 'battle',
    'pt-BR': {
      title: 'A hora do truque',
      situation:
        'É o seu turno. Você tem Grizzly Bears (2/2), uma Forest desvirada e Giant Growth na mão (+3/+3 até o fim do turno). O oponente tem Hill Giant (3/3) desvirado.',
      question: 'Você ataca com os Ursos. Quando lança o Giant Growth para ganhar a luta?',
      you: {
        life: 20,
        cards: [
          { name: 'Grizzly Bears', note: 'atacando' },
          { name: 'Forest', note: 'desvirada' },
        ],
        extra: 'Na mão: Giant Growth.',
      },
      opponent: { life: 20, cards: [{ name: 'Hill Giant', note: 'desvirado' }] },
      options: [
        {
          text: 'Antes de atacar, para atacar com um 5/5.',
          correct: false,
          why: 'O oponente vê o 5/5 e simplesmente não bloqueia: você causa 5 de dano, mas não leva o Gigante dele.',
        },
        {
          text: 'Depois do dano de combate.',
          correct: false,
          why: 'Tarde demais: no dano de combate, os Ursos (2/2) já recebem 3 do Gigante e morrem.',
        },
        {
          text: 'Depois que o oponente bloquear com o Gigante.',
          correct: true,
          why: 'Isso. O bloqueio já foi escolhido; os Ursos viram 5/5, causam 5 de dano no Gigante (3/3) e sobrevivem aos 3 que recebem.',
        },
      ],
    },
    en: {
      title: 'Timing the trick',
      situation:
        "It's your turn. You have Grizzly Bears (2/2), an untapped Forest and Giant Growth in hand (+3/+3 until end of turn). Your opponent has an untapped Hill Giant (3/3).",
      question: 'You attack with the Bears. When do you cast Giant Growth to win the fight?',
      you: {
        life: 20,
        cards: [
          { name: 'Grizzly Bears', note: 'attacking' },
          { name: 'Forest', note: 'untapped' },
        ],
        extra: 'In hand: Giant Growth.',
      },
      opponent: { life: 20, cards: [{ name: 'Hill Giant', note: 'untapped' }] },
      options: [
        {
          text: 'Before attacking, so I attack with a 5/5.',
          correct: false,
          why: "Your opponent sees the 5/5 and simply doesn't block: you deal 5 damage, but you don't take their Giant.",
        },
        {
          text: 'After combat damage.',
          correct: false,
          why: 'Too late: in combat damage, the Bears (2/2) already take 3 from the Giant and die.',
        },
        {
          text: 'After my opponent blocks with the Giant.',
          correct: true,
          why: 'Right. The block is already chosen; the Bears become 5/5, deal 5 damage to the Giant (3/3) and survive the 3 they take.',
        },
      ],
    },
  },
  {
    id: 'desafio-qual-remover',
    lesson: 'remocao-e-limpa-mesa',
    level: 'battle',
    'pt-BR': {
      title: 'Uma remoção, duas ameaças',
      situation:
        'É o turno do oponente e ele vai atacar com tudo. Você está com 4 de vida, tem Hill Giant (3/3) desvirado e Murder na mão, com mana para lançar. O oponente tem Serra Angel (4/4, voar) e Craw Wurm (6/4).',
      question: 'Em qual criatura você usa o Murder?',
      you: {
        life: 4,
        cards: [{ name: 'Hill Giant', note: 'desvirado' }],
        extra: 'Na mão: Murder, com mana para lançar.',
      },
      opponent: {
        life: 20,
        cards: [
          { name: 'Serra Angel', note: 'atacando' },
          { name: 'Craw Wurm', note: 'atacando' },
        ],
      },
      options: [
        {
          text: 'No Craw Wurm, a maior criatura.',
          correct: false,
          why: 'O Anjo voa: o Gigante não pode bloqueá-lo, e os 4 de dano acabam com a sua vida.',
        },
        {
          text: 'No Serra Angel.',
          correct: true,
          why: 'Isso. Sem o Anjo, o Gigante bloqueia o Craw Wurm, nenhum dano passa e você continua com 4 de vida.',
        },
        {
          text: 'Guardo o Murder e bloqueio o Anjo com o Gigante.',
          correct: false,
          why: 'O Gigante não tem voar nem alcance, então não bloqueia o Anjo. Guardar a remoção aqui custa o jogo.',
        },
      ],
    },
    en: {
      title: 'One removal, two threats',
      situation:
        "It's your opponent's turn and they will attack with everything. You are at 4 life, have an untapped Hill Giant (3/3) and Murder in hand, with mana to cast it. Your opponent has Serra Angel (4/4, flying) and Craw Wurm (6/4).",
      question: 'Which creature do you Murder?',
      you: {
        life: 4,
        cards: [{ name: 'Hill Giant', note: 'untapped' }],
        extra: 'In hand: Murder, with mana to cast it.',
      },
      opponent: {
        life: 20,
        cards: [
          { name: 'Serra Angel', note: 'attacking' },
          { name: 'Craw Wurm', note: 'attacking' },
        ],
      },
      options: [
        {
          text: 'Craw Wurm, the biggest creature.',
          correct: false,
          why: "The Angel flies: the Giant can't block it, and the 4 damage ends your life.",
        },
        {
          text: 'Serra Angel.',
          correct: true,
          why: 'Right. Without the Angel, the Giant blocks the Craw Wurm, no damage gets through and you stay at 4 life.',
        },
        {
          text: 'I keep Murder and block the Angel with the Giant.',
          correct: false,
          why: "The Giant has neither flying nor reach, so it can't block the Angel. Holding the removal here costs you the game.",
        },
      ],
    },
  },
  {
    id: 'desafio-limpa-mesa',
    lesson: 'remocao-e-limpa-mesa',
    level: 'battle',
    'pt-BR': {
      title: 'Mesa contra você',
      situation:
        'É o seu turno, fase principal. Você está com 5 de vida, tem Hill Giant (3/3) e 6 terrenos desvirados, e na mão Wrath of God (4 de mana) e Craw Wurm (6 de mana). O oponente tem Serra Angel (4/4, voar), Craw Wurm (6/4), Hill Giant (3/3) e Grizzly Bears (2/2).',
      question: 'O que você faz neste turno?',
      you: {
        life: 5,
        cards: [{ name: 'Hill Giant' }],
        extra: 'Na mão: Wrath of God e Craw Wurm. 6 terrenos desvirados.',
      },
      opponent: {
        life: 20,
        cards: [
          { name: 'Serra Angel' },
          { name: 'Craw Wurm' },
          { name: 'Hill Giant' },
          { name: 'Grizzly Bears' },
        ],
      },
      options: [
        {
          text: 'Lanço o Craw Wurm para ter mais um bloqueador.',
          correct: false,
          why: 'Na volta, mesmo bloqueando o Wurm e o Gigante deles, passam o Anjo (4) e os Ursos (2): 6 de dano, mais que os seus 5.',
        },
        {
          text: 'Seguro o Wrath para quando o oponente tiver ainda mais criaturas.',
          correct: false,
          why: 'Não há próximo turno para esperar: com um só bloqueador, as criaturas do oponente causam muito mais que 5 de dano na volta.',
        },
        {
          text: 'Lanço o Wrath of God agora.',
          correct: true,
          why: 'Isso. Você perde uma criatura e o oponente perde quatro. No próximo turno, o seu Craw Wurm entra numa mesa vazia.',
        },
      ],
    },
    en: {
      title: 'The board against you',
      situation:
        "It's your turn, main phase. You are at 5 life, have a Hill Giant (3/3) and 6 untapped lands, and in hand Wrath of God (4 mana) and Craw Wurm (6 mana). Your opponent has Serra Angel (4/4, flying), Craw Wurm (6/4), Hill Giant (3/3) and Grizzly Bears (2/2).",
      question: 'What do you do this turn?',
      you: {
        life: 5,
        cards: [{ name: 'Hill Giant' }],
        extra: 'In hand: Wrath of God and Craw Wurm. 6 untapped lands.',
      },
      opponent: {
        life: 20,
        cards: [
          { name: 'Serra Angel' },
          { name: 'Craw Wurm' },
          { name: 'Hill Giant' },
          { name: 'Grizzly Bears' },
        ],
      },
      options: [
        {
          text: 'I cast Craw Wurm to have one more blocker.',
          correct: false,
          why: 'On the swing back, even blocking their Wurm and Giant, the Angel (4) and the Bears (2) get through: 6 damage, more than your 5.',
        },
        {
          text: 'I hold Wrath until my opponent has even more creatures.',
          correct: false,
          why: "There is no next turn to wait for: with a single blocker, your opponent's creatures deal far more than 5 damage on the swing back.",
        },
        {
          text: 'I cast Wrath of God now.',
          correct: true,
          why: 'Right. You lose one creature and your opponent loses four. Next turn, your Craw Wurm comes down onto an empty board.',
        },
      ],
    },
  },
];
