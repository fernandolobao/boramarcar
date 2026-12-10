import type { ChallengeText } from './challenges';
import type { LessonId } from './index';

/** Situação de mesa que só entra no desafio do dia (não conta no progresso da trilha). */
export interface DailyChallenge {
  id: string;
  /** Lição da trilha que explica o assunto. */
  lesson: LessonId;
  'pt-BR': ChallengeText;
  en: ChallengeText;
}

/**
 * Situações de mesa do desafio do dia (17.6): mesmo formato dos desafios da trilha (texto nosso,
 * cartas reais como exemplo, uma resposta certa comentada), cada uma sobre uma regra que a trilha
 * não cobra num desafio. Ficam fora da trilha para não mudar o progresso nem as conquistas.
 */
export const DAILY_CHALLENGES: readonly DailyChallenge[] = [
  {
    id: 'diario-vigilancia',
    lesson: 'habilidades',
    'pt-BR': {
      title: 'Atacar e continuar de guarda',
      situation:
        'É o seu turno. Você tem Serra Angel (4/4, voar, vigilância) desvirada. O oponente está com 10 de vida e tem Air Elemental (4/4, voar), que vai atacar você no turno dele.',
      question:
        'Se você atacar com a Serra Angel agora, ela pode bloquear o Air Elemental no turno do oponente?',
      you: { life: 8, cards: [{ name: 'Serra Angel', note: 'desvirada' }] },
      opponent: { life: 10, cards: [{ name: 'Air Elemental', note: 'desvirado' }] },
      options: [
        {
          text: 'Sim: com vigilância, ela ataca sem virar e continua pronta para bloquear.',
          correct: true,
          why: 'Isso. Vigilância faz a criatura atacar sem virar. Ela causa 4 de dano agora e fica desvirada para bloquear o Air Elemental no turno do oponente.',
        },
        {
          text: 'Não: quem ataca fica virado até o seu próximo turno.',
          correct: false,
          why: 'Isso vale para criaturas sem vigilância. A Serra Angel tem vigilância: atacar não a vira.',
        },
        {
          text: 'Só se ela não causar dano no ataque.',
          correct: false,
          why: 'Causar dano não tem nada a ver com virar. Com vigilância ela ataca, causa o dano e continua desvirada.',
        },
      ],
    },
    en: {
      title: 'Attack and stay on guard',
      situation:
        "It's your turn. You have an untapped Serra Angel (4/4, flying, vigilance). Your opponent is at 10 life and has an Air Elemental (4/4, flying) that will attack you on their turn.",
      question:
        "If you attack with Serra Angel now, can it block the Air Elemental on your opponent's turn?",
      you: { life: 8, cards: [{ name: 'Serra Angel', note: 'untapped' }] },
      opponent: { life: 10, cards: [{ name: 'Air Elemental', note: 'untapped' }] },
      options: [
        {
          text: 'Yes: with vigilance it attacks without tapping and stays ready to block.',
          correct: true,
          why: "Right. Vigilance means attacking doesn't tap the creature. It deals 4 damage now and stays untapped to block the Air Elemental on your opponent's turn.",
        },
        {
          text: 'No: attackers stay tapped until your next turn.',
          correct: false,
          why: "That's true for creatures without vigilance. Serra Angel has vigilance: attacking doesn't tap it.",
        },
        {
          text: "Only if it doesn't deal damage when attacking.",
          correct: false,
          why: 'Dealing damage has nothing to do with tapping. With vigilance it attacks, deals damage and stays untapped.',
        },
      ],
    },
  },
  {
    id: 'diario-vinculo-com-a-vida',
    lesson: 'combate',
    'pt-BR': {
      title: 'Bloquear e se curar',
      situation:
        'O oponente ataca você com Grizzly Bears (2/2). Você está com 2 de vida e tem Vampire Nighthawk (2/3, voar, toque mortífero, vínculo com a vida) desvirado.',
      question: 'O que acontece se você bloquear com o Vampire Nighthawk?',
      you: {
        life: 2,
        cards: [{ name: 'Vampire Nighthawk', note: 'desvirado' }],
      },
      opponent: { life: 15, cards: [{ name: 'Grizzly Bears', note: 'atacando' }] },
      options: [
        {
          text: 'Os Ursos morrem, o Nighthawk sobrevive e você vai para 4 de vida.',
          correct: true,
          why: 'Isso. O Nighthawk recebe 2 de dano e tem resistência 3: sobrevive. Ele causa 2 aos Ursos, que morrem, e com vínculo com a vida esse dano vira 2 de vida para você.',
        },
        {
          text: 'Os dois morrem e você continua com 2 de vida.',
          correct: false,
          why: '2 de dano não destrói uma criatura de resistência 3. E vínculo com a vida faz você ganhar a vida do dano que o Nighthawk causa, mesmo em criaturas.',
        },
        {
          text: 'Você ganha vida só se o Nighthawk causar dano a um jogador.',
          correct: false,
          why: 'Vínculo com a vida vale para qualquer dano que a criatura cause: em jogadores, criaturas ou planeswalkers.',
        },
      ],
    },
    en: {
      title: 'Block and heal',
      situation:
        'Your opponent attacks you with Grizzly Bears (2/2). You are at 2 life and have an untapped Vampire Nighthawk (2/3, flying, deathtouch, lifelink).',
      question: 'What happens if you block with Vampire Nighthawk?',
      you: { life: 2, cards: [{ name: 'Vampire Nighthawk', note: 'untapped' }] },
      opponent: { life: 15, cards: [{ name: 'Grizzly Bears', note: 'attacking' }] },
      options: [
        {
          text: 'The Bears die, the Nighthawk survives and you go up to 4 life.',
          correct: true,
          why: 'Right. The Nighthawk takes 2 damage with toughness 3: it survives. It deals 2 to the Bears, which die, and with lifelink that damage becomes 2 life for you.',
        },
        {
          text: 'Both die and you stay at 2 life.',
          correct: false,
          why: "2 damage doesn't destroy a creature with toughness 3. And lifelink gains you life for any damage the Nighthawk deals, creatures included.",
        },
        {
          text: 'You only gain life if the Nighthawk damages a player.',
          correct: false,
          why: 'Lifelink works for any damage the creature deals: to players, creatures or planeswalkers.',
        },
      ],
    },
  },
  {
    id: 'diario-impeto',
    lesson: 'habilidades',
    'pt-BR': {
      title: 'Recém-chegado com pressa',
      situation:
        'Na sua primeira fase principal, você lança Raging Goblin (1/1, ímpeto). O oponente está com 1 de vida e não tem criaturas.',
      question: 'O Raging Goblin pode atacar neste turno?',
      you: { life: 12, cards: [{ name: 'Raging Goblin', note: 'entrou neste turno' }] },
      opponent: { life: 1, cards: [] },
      options: [
        {
          text: 'Sim: ímpeto deixa atacar no turno em que entrou.',
          correct: true,
          why: 'Isso. Sem ímpeto, a criatura precisaria esperar um turno sob o seu controle (o enjoo de invocação). Com ímpeto, ela ataca já e causa o 1 de dano que falta.',
        },
        {
          text: 'Não: toda criatura nova tem enjoo de invocação.',
          correct: false,
          why: 'Ímpeto é justamente a exceção ao enjoo de invocação.',
        },
        {
          text: 'Só se você o tivesse lançado no turno anterior.',
          correct: false,
          why: 'Sem ímpeto, seria isso. Com ímpeto, não precisa esperar.',
        },
      ],
    },
    en: {
      title: 'A newcomer in a hurry',
      situation:
        'In your first main phase, you cast Raging Goblin (1/1, haste). Your opponent is at 1 life and has no creatures.',
      question: 'Can Raging Goblin attack this turn?',
      you: { life: 12, cards: [{ name: 'Raging Goblin', note: 'entered this turn' }] },
      opponent: { life: 1, cards: [] },
      options: [
        {
          text: 'Yes: haste lets it attack the turn it enters.',
          correct: true,
          why: 'Right. Without haste, the creature would have to wait a turn under your control (summoning sickness). With haste it attacks now and deals the 1 damage you need.',
        },
        {
          text: 'No: every new creature has summoning sickness.',
          correct: false,
          why: 'Haste is exactly the exception to summoning sickness.',
        },
        {
          text: 'Only if you had cast it last turn.',
          correct: false,
          why: "Without haste, yes. With haste it doesn't have to wait.",
        },
      ],
    },
  },
  {
    id: 'diario-resistencia-a-magia',
    lesson: 'remocao-e-limpa-mesa',
    'pt-BR': {
      title: 'Um alvo que não dá para mirar',
      situation:
        'A única criatura do oponente é Slippery Bogle (1/1, resistência a magia), que está ficando grande com Auras. Você tem na mão Murder ("destrua a criatura alvo") e Diabolic Edict ("o jogador alvo sacrifica uma criatura"), e mana para qualquer uma.',
      question: 'Qual delas resolve o Bogle?',
      you: {
        life: 14,
        cards: [],
        extra: 'Na mão: Murder e Diabolic Edict. Mana para qualquer uma.',
      },
      opponent: { life: 18, cards: [{ name: 'Slippery Bogle' }] },
      options: [
        {
          text: 'Diabolic Edict, mirando o oponente.',
          correct: true,
          why: 'Isso. Resistência a magia impede que os oponentes escolham a criatura como alvo, mas o Edict mira o jogador. Como o Bogle é a única criatura dele, é ela que vai.',
        },
        {
          text: 'Murder, mirando o Bogle.',
          correct: false,
          why: 'Você não pode escolher o Bogle como alvo: ele tem resistência a magia contra os oponentes.',
        },
        {
          text: 'Nenhuma: resistência a magia protege de tudo.',
          correct: false,
          why: 'Só de ser alvo. Efeitos que não miram a criatura (sacrifício, "destrua todas") pegam ela normalmente.',
        },
      ],
    },
    en: {
      title: "A target you can't aim at",
      situation:
        'Your opponent\'s only creature is Slippery Bogle (1/1, hexproof), getting bigger with Auras. You have Murder ("destroy target creature") and Diabolic Edict ("target player sacrifices a creature") in hand, and mana for either.',
      question: 'Which one deals with the Bogle?',
      you: { life: 14, cards: [], extra: 'In hand: Murder and Diabolic Edict. Mana for either.' },
      opponent: { life: 18, cards: [{ name: 'Slippery Bogle' }] },
      options: [
        {
          text: 'Diabolic Edict, targeting your opponent.',
          correct: true,
          why: "Right. Hexproof stops opponents from targeting the creature, but the Edict targets the player. Since the Bogle is their only creature, that's what goes.",
        },
        {
          text: 'Murder, targeting the Bogle.',
          correct: false,
          why: "You can't target the Bogle: it has hexproof against its opponents.",
        },
        {
          text: 'Neither: hexproof protects from everything.',
          correct: false,
          why: 'Only from being targeted. Effects that don\'t target it (sacrifice, "destroy all") still get it.',
        },
      ],
    },
  },
  {
    id: 'diario-indestrutivel',
    lesson: 'remocao-e-limpa-mesa',
    'pt-BR': {
      title: 'O que não quebra',
      situation:
        'O oponente tem Darksteel Myr (0/1, indestrutível), que segura os seus ataques. Na sua mão: Murder ("destrua a criatura alvo"), Shock (2 de dano em qualquer alvo) e Swords to Plowshares ("exile a criatura alvo; o controlador dela ganha vida igual ao poder dela").',
      question: 'Qual delas tira o Darksteel Myr do jogo?',
      you: { life: 15, cards: [], extra: 'Na mão: Murder, Shock e Swords to Plowshares.' },
      opponent: { life: 12, cards: [{ name: 'Darksteel Myr', note: 'desvirado' }] },
      options: [
        {
          text: 'Swords to Plowshares.',
          correct: true,
          why: 'Isso. Indestrutível impede que a criatura seja destruída (por efeito ou por dano), mas exilar não é destruir. E o oponente ganha 0 de vida, porque o poder do Myr é 0.',
        },
        {
          text: 'Murder.',
          correct: false,
          why: 'Murder destrói, e uma criatura indestrutível não pode ser destruída.',
        },
        {
          text: 'Shock.',
          correct: false,
          why: 'O Myr recebe 2 de dano, mais que a resistência dele, mas dano letal só destrói a criatura, e ela é indestrutível.',
        },
      ],
    },
    en: {
      title: "What doesn't break",
      situation:
        'Your opponent has Darksteel Myr (0/1, indestructible), holding off your attacks. In your hand: Murder ("destroy target creature"), Shock (2 damage to any target) and Swords to Plowshares ("exile target creature; its controller gains life equal to its power").',
      question: 'Which one gets rid of Darksteel Myr?',
      you: { life: 15, cards: [], extra: 'In hand: Murder, Shock and Swords to Plowshares.' },
      opponent: { life: 12, cards: [{ name: 'Darksteel Myr', note: 'untapped' }] },
      options: [
        {
          text: 'Swords to Plowshares.',
          correct: true,
          why: "Right. Indestructible stops the creature from being destroyed (by effects or by damage), but exile isn't destroy. And your opponent gains 0 life, since the Myr's power is 0.",
        },
        {
          text: 'Murder.',
          correct: false,
          why: "Murder destroys, and an indestructible creature can't be destroyed.",
        },
        {
          text: 'Shock.',
          correct: false,
          why: 'The Myr takes 2 damage, more than its toughness, but lethal damage only destroys the creature, and it is indestructible.',
        },
      ],
    },
  },
  {
    id: 'diario-ameacar',
    lesson: 'combate-avancado',
    'pt-BR': {
      title: 'Um bloqueador só não basta',
      situation:
        'O oponente ataca você com Boggart Brute (3/2, ameaçar). Você está com 5 de vida e tem só uma criatura desvirada: Grizzly Bears (2/2).',
      question: 'Você pode bloquear o Boggart Brute com os Ursos?',
      you: { life: 5, cards: [{ name: 'Grizzly Bears', note: 'desvirado' }] },
      opponent: { life: 9, cards: [{ name: 'Boggart Brute', note: 'atacando' }] },
      options: [
        {
          text: 'Não: com ameaçar, ele só pode ser bloqueado por duas ou mais criaturas.',
          correct: true,
          why: 'Isso. Com uma criatura só, não dá para bloquear. Você recebe 3 de dano e fica com 2.',
        },
        {
          text: 'Sim, e os Ursos matam o Brute.',
          correct: false,
          why: 'Os Ursos até matariam o Brute (2 de dano numa resistência 2), mas ameaçar exige dois bloqueadores ou mais.',
        },
        {
          text: 'Sim, mas só se os Ursos tiverem voar.',
          correct: false,
          why: 'Isso seria para uma criatura com voar. Ameaçar pede quantidade de bloqueadores, não tipo.',
        },
      ],
    },
    en: {
      title: "One blocker isn't enough",
      situation:
        'Your opponent attacks you with Boggart Brute (3/2, menace). You are at 5 life and have only one untapped creature: Grizzly Bears (2/2).',
      question: 'Can you block the Boggart Brute with the Bears?',
      you: { life: 5, cards: [{ name: 'Grizzly Bears', note: 'untapped' }] },
      opponent: { life: 9, cards: [{ name: 'Boggart Brute', note: 'attacking' }] },
      options: [
        {
          text: "No: with menace, it can't be blocked except by two or more creatures.",
          correct: true,
          why: "Right. With just one creature you can't block. You take 3 damage and drop to 2.",
        },
        {
          text: 'Yes, and the Bears kill the Brute.',
          correct: false,
          why: 'The Bears would kill the Brute (2 damage to toughness 2), but menace needs two or more blockers.',
        },
        {
          text: 'Yes, but only if the Bears had flying.',
          correct: false,
          why: "That's for a creature with flying. Menace asks for a number of blockers, not a kind.",
        },
      ],
    },
  },
  {
    id: 'diario-anular',
    lesson: 'a-pilha',
    'pt-BR': {
      title: 'A hora de anular',
      situation:
        'O oponente lança Shivan Dragon (5/5, voar). Você tem Counterspell ("anule a mágica alvo") na mão e UU desvirados.',
      question: 'Quando você usa o Counterspell para não deixar o Dragão chegar?',
      you: { life: 13, cards: [], extra: 'Na mão: Counterspell. Mana: UU desvirados.' },
      opponent: { life: 16, cards: [], extra: 'Lançando Shivan Dragon (está na pilha).' },
      options: [
        {
          text: 'Agora, enquanto o Dragão ainda está na pilha.',
          correct: true,
          why: 'Isso. Anular só funciona em mágicas na pilha. Você lança o Counterspell em resposta, ele resolve primeiro e o Dragão vai para o cemitério sem entrar no campo de batalha.',
        },
        {
          text: 'Depois que o Dragão entrar no campo de batalha.',
          correct: false,
          why: 'Aí ele já é uma permanente, não uma mágica: o Counterspell não tem o que anular.',
        },
        {
          text: 'No seu turno, antes de comprar.',
          correct: false,
          why: 'No seu turno o Dragão já resolveu e está no campo. A janela para anular é enquanto ele está na pilha.',
        },
      ],
    },
    en: {
      title: 'When to counter',
      situation:
        'Your opponent casts Shivan Dragon (5/5, flying). You have Counterspell ("counter target spell") in hand and UU untapped.',
      question: 'When do you use Counterspell to stop the Dragon?',
      you: { life: 13, cards: [], extra: 'In hand: Counterspell. Mana: UU untapped.' },
      opponent: { life: 16, cards: [], extra: 'Casting Shivan Dragon (on the stack).' },
      options: [
        {
          text: 'Now, while the Dragon is still on the stack.',
          correct: true,
          why: 'Right. Countering only works on spells on the stack. You cast Counterspell in response, it resolves first and the Dragon goes to the graveyard without ever entering the battlefield.',
        },
        {
          text: 'After the Dragon enters the battlefield.',
          correct: false,
          why: "By then it's a permanent, not a spell: Counterspell has nothing to counter.",
        },
        {
          text: 'On your turn, before you draw.',
          correct: false,
          why: "By your turn the Dragon has resolved and is on the battlefield. The window to counter is while it's on the stack.",
        },
      ],
    },
  },
  {
    id: 'diario-lendario',
    lesson: 'acoes-de-estado',
    'pt-BR': {
      title: 'Dois iguais, só um fica',
      situation:
        'Você controla Isamaru, Hound of Konda (2/2, criatura lendária). Você compra outro Isamaru e o lança.',
      question: 'O que acontece quando o segundo Isamaru entra?',
      you: {
        life: 16,
        cards: [
          { name: 'Isamaru, Hound of Konda' },
          { name: 'Isamaru, Hound of Konda', note: 'entrando' },
        ],
      },
      opponent: { life: 16, cards: [] },
      options: [
        {
          text: 'Você escolhe um dos dois para ficar; o outro vai para o cemitério.',
          correct: true,
          why: 'Isso. É a regra das lendas: ninguém controla duas permanentes lendárias com o mesmo nome. A checagem é uma ação baseada em estado, e o outro vai para o cemitério (não é "destruir": indestrutível não salva).',
        },
        {
          text: 'O segundo nem pode ser lançado.',
          correct: false,
          why: 'Pode lançar, sim. A regra só age quando os dois estão no campo de batalha.',
        },
        {
          text: 'Os dois ficam, porque são seus.',
          correct: false,
          why: 'A regra das lendas vale justamente para o mesmo controlador. Lendas de jogadores diferentes podem ficar juntas.',
        },
      ],
    },
    en: {
      title: 'Two of a kind, only one stays',
      situation:
        'You control Isamaru, Hound of Konda (2/2, legendary creature). You draw another Isamaru and cast it.',
      question: 'What happens when the second Isamaru enters?',
      you: {
        life: 16,
        cards: [
          { name: 'Isamaru, Hound of Konda' },
          { name: 'Isamaru, Hound of Konda', note: 'entering' },
        ],
      },
      opponent: { life: 16, cards: [] },
      options: [
        {
          text: 'You choose one to keep; the other goes to the graveyard.',
          correct: true,
          why: "Right. That's the legend rule: no one controls two legendary permanents with the same name. It's a state-based action, and the other one is put into the graveyard (not \"destroyed\": indestructible doesn't save it).",
        },
        {
          text: "You can't even cast the second one.",
          correct: false,
          why: 'You can cast it. The rule only applies once both are on the battlefield.',
        },
        {
          text: "Both stay, because they're yours.",
          correct: false,
          why: 'The legend rule is precisely about the same controller. Legends controlled by different players can coexist.',
        },
      ],
    },
  },
  {
    id: 'diario-ficha-na-mao',
    lesson: 'acoes-de-estado',
    'pt-BR': {
      title: 'Devolver uma ficha',
      situation:
        'O oponente tem uma ficha de Soldado 1/1 e Grizzly Bears (2/2). Você lança Unsummon ("devolva a criatura alvo para a mão do dono") e quer que o oponente perca o máximo possível.',
      question: 'O que acontece se você devolver a ficha de Soldado?',
      you: { life: 14, cards: [], extra: 'Lançando Unsummon.' },
      opponent: {
        life: 14,
        cards: [{ name: 'Grizzly Bears' }],
        extra: 'Uma ficha de criatura Soldado 1/1.',
      },
      options: [
        {
          text: 'A ficha some de vez: fora do campo de batalha, ficha deixa de existir.',
          correct: true,
          why: 'Isso. Ficha que sai do campo de batalha deixa de existir logo depois (ação baseada em estado). Já os Ursos voltariam para a mão e poderiam ser lançados de novo.',
        },
        {
          text: 'A ficha volta para a mão e o oponente pode lançá-la de novo.',
          correct: false,
          why: 'Ficha não é carta: não dá para lançar. Ela some assim que sai do campo de batalha.',
        },
        {
          text: 'Unsummon não pode mirar fichas.',
          correct: false,
          why: 'Ficha de criatura é uma criatura: pode ser alvo como qualquer outra.',
        },
      ],
    },
    en: {
      title: 'Bouncing a token',
      situation:
        'Your opponent has a 1/1 Soldier token and Grizzly Bears (2/2). You cast Unsummon ("return target creature to its owner\'s hand") and want your opponent to lose as much as possible.',
      question: 'What happens if you bounce the Soldier token?',
      you: { life: 14, cards: [], extra: 'Casting Unsummon.' },
      opponent: {
        life: 14,
        cards: [{ name: 'Grizzly Bears' }],
        extra: 'A 1/1 Soldier creature token.',
      },
      options: [
        {
          text: 'The token is gone for good: off the battlefield, a token ceases to exist.',
          correct: true,
          why: 'Right. A token that leaves the battlefield ceases to exist right after (a state-based action). The Bears would go back to hand and could be cast again.',
        },
        {
          text: 'The token goes back to hand and your opponent can cast it again.',
          correct: false,
          why: "A token isn't a card: it can't be cast. It disappears as soon as it leaves the battlefield.",
        },
        {
          text: "Unsummon can't target tokens.",
          correct: false,
          why: 'A creature token is a creature: it can be targeted like any other.',
        },
      ],
    },
  },
  {
    id: 'diario-dano-acumulado',
    lesson: 'o-turno',
    'pt-BR': {
      title: 'Aproveitar o dano do combate',
      situation:
        'Neste turno, os seus Grizzly Bears (2/2) atacaram e o Hill Giant (3/3) do oponente bloqueou: os Ursos morreram e o Gigante ficou com 2 de dano. Você está na sua segunda fase principal com Shock (2 de dano em qualquer alvo) e R desvirado.',
      question: 'Dá para matar o Hill Giant com o Shock?',
      you: { life: 11, cards: [], extra: 'Na mão: Shock. Mana: R desvirado.' },
      opponent: { life: 12, cards: [{ name: 'Hill Giant', note: 'com 2 de dano' }] },
      options: [
        {
          text: 'Sim, agora: 2 de dano do combate mais 2 do Shock passam da resistência 3.',
          correct: true,
          why: 'Isso. O dano fica marcado na criatura até o fim do turno. Agora o Gigante tem 4 de dano somado, e morre.',
        },
        {
          text: 'Sim, mas só no próximo turno.',
          correct: false,
          why: 'No fim do turno, o dano marcado é removido. No próximo turno o Gigante estaria inteiro de novo.',
        },
        {
          text: 'Não: o Shock sozinho causa só 2.',
          correct: false,
          why: 'O dano se soma ao que a criatura já recebeu neste turno: 2 + 2 = 4.',
        },
      ],
    },
    en: {
      title: 'Using combat damage',
      situation:
        "This turn your Grizzly Bears (2/2) attacked and your opponent's Hill Giant (3/3) blocked: the Bears died and the Giant has 2 damage marked. You are in your second main phase with Shock (2 damage to any target) and R untapped.",
      question: 'Can you kill the Hill Giant with Shock?',
      you: { life: 11, cards: [], extra: 'In hand: Shock. Mana: R untapped.' },
      opponent: { life: 12, cards: [{ name: 'Hill Giant', note: '2 damage marked' }] },
      options: [
        {
          text: "Yes, now: 2 combat damage plus Shock's 2 beat toughness 3.",
          correct: true,
          why: 'Right. Damage stays marked on a creature until end of turn. The Giant now has 4 damage in total, and dies.',
        },
        {
          text: 'Yes, but only next turn.',
          correct: false,
          why: 'At end of turn, marked damage is removed. Next turn the Giant would be whole again.',
        },
        {
          text: 'No: Shock alone only deals 2.',
          correct: false,
          why: 'Damage adds up with what the creature already took this turn: 2 + 2 = 4.',
        },
      ],
    },
  },
  {
    id: 'diario-lampejo',
    lesson: 'truques-de-combate',
    'pt-BR': {
      title: 'Emboscada',
      situation:
        'É o turno do oponente. Ele tem Craw Wurm (6/4) e deve atacar. Você tem na mão Ambush Viper (2/1, lampejo, toque mortífero) e 1G desvirados, e nenhuma criatura no campo.',
      question: 'Qual o melhor momento para lançar a Ambush Viper?',
      you: { life: 9, cards: [], extra: 'Na mão: Ambush Viper. Mana: 1G desvirados.' },
      opponent: { life: 15, cards: [{ name: 'Craw Wurm', note: 'desvirado' }] },
      options: [
        {
          text: 'Depois que o Wurm for declarado atacante, para bloquear com a Viper.',
          correct: true,
          why: 'Isso. Com lampejo, você lança no turno do oponente. Depois do ataque declarado, a Viper entra e bloqueia; com toque mortífero, 2 de dano matam o Wurm.',
        },
        {
          text: 'No seu turno anterior, como uma criatura comum.',
          correct: false,
          why: 'Funciona, mas avisa o oponente: ele pode não atacar ou remover a Viper antes. Lampejo existe para a surpresa.',
        },
        {
          text: 'Depois do dano de combate, para atacar no seu turno.',
          correct: false,
          why: 'Aí você já levou 6 de dano. A graça é bloquear o Wurm e matá-lo com toque mortífero.',
        },
      ],
    },
    en: {
      title: 'Ambush',
      situation:
        "It's your opponent's turn. They have Craw Wurm (6/4) and are about to attack. You have Ambush Viper (2/1, flash, deathtouch) in hand and 1G untapped, with no creatures on the battlefield.",
      question: "What's the best time to cast Ambush Viper?",
      you: { life: 9, cards: [], extra: 'In hand: Ambush Viper. Mana: 1G untapped.' },
      opponent: { life: 15, cards: [{ name: 'Craw Wurm', note: 'untapped' }] },
      options: [
        {
          text: 'After the Wurm is declared as an attacker, then block with the Viper.',
          correct: true,
          why: "Right. Flash lets you cast it on your opponent's turn. Once the attack is declared, the Viper enters and blocks; with deathtouch, 2 damage kills the Wurm.",
        },
        {
          text: 'On your previous turn, like a normal creature.',
          correct: false,
          why: 'It works, but warns your opponent: they might not attack, or remove the Viper first. Flash is there for the surprise.',
        },
        {
          text: 'After combat damage, so it can attack on your turn.',
          correct: false,
          why: "By then you've taken 6 damage. The point is to block the Wurm and kill it with deathtouch.",
        },
      ],
    },
  },
  {
    id: 'diario-veneno',
    lesson: 'como-se-vence',
    'pt-BR': {
      title: 'Um marcador de distância',
      situation:
        'Você está com 20 de vida e 9 marcadores de veneno. O oponente ataca com Glistener Elf (1/1, infectar). Você tem Grizzly Bears (2/2) desvirado.',
      question: 'Bloquear ou deixar passar?',
      you: {
        life: 20,
        cards: [{ name: 'Grizzly Bears', note: 'desvirado' }],
        extra: '9 marcadores de veneno.',
      },
      opponent: { life: 12, cards: [{ name: 'Glistener Elf', note: 'atacando' }] },
      options: [
        {
          text: 'Bloquear com os Ursos.',
          correct: true,
          why: 'Isso. Dano de infectar em jogador vira marcador de veneno, e com 10 você perde, não importa a vida. No bloqueio, os Ursos ganham um marcador -1/-1 (ficam 1/1) e o Elf morre com 2 de dano.',
        },
        {
          text: 'Deixar passar: é só 1 de dano e você tem 20 de vida.',
          correct: false,
          why: 'Esse 1 vira o décimo marcador de veneno: você perde o jogo, mesmo com 20 de vida.',
        },
        {
          text: 'Tanto faz: veneno só conta em Commander.',
          correct: false,
          why: 'Veneno vale em todos os formatos: 10 marcadores e o jogador perde.',
        },
      ],
    },
    en: {
      title: 'One counter away',
      situation:
        'You are at 20 life with 9 poison counters. Your opponent attacks with Glistener Elf (1/1, infect). You have an untapped Grizzly Bears (2/2).',
      question: 'Block or let it through?',
      you: {
        life: 20,
        cards: [{ name: 'Grizzly Bears', note: 'untapped' }],
        extra: '9 poison counters.',
      },
      opponent: { life: 12, cards: [{ name: 'Glistener Elf', note: 'attacking' }] },
      options: [
        {
          text: 'Block with the Bears.',
          correct: true,
          why: 'Right. Infect damage to a player becomes poison counters, and at 10 you lose, whatever your life. Blocking, the Bears get a -1/-1 counter (becoming 1/1) and the Elf dies to 2 damage.',
        },
        {
          text: "Let it through: it's just 1 damage and you're at 20.",
          correct: false,
          why: 'That 1 becomes your tenth poison counter: you lose the game, even at 20 life.',
        },
        {
          text: "It doesn't matter: poison only counts in Commander.",
          correct: false,
          why: 'Poison works in every format: 10 counters and that player loses.',
        },
      ],
    },
  },
  {
    id: 'diario-imposto-do-comandante',
    lesson: 'commander-o-formato',
    'pt-BR': {
      title: 'Quanto custa voltar',
      situation:
        'O seu comandante é Krenko, Mob Boss (custa 2RR, valor de mana 4). Você já o lançou duas vezes da zona de comando neste jogo; ele morreu nas duas e voltou para a zona de comando.',
      question: 'Quanto mana você precisa para lançá-lo de novo?',
      you: {
        life: 28,
        cards: [],
        extra: 'Krenko, Mob Boss na zona de comando (já lançado 2 vezes).',
      },
      opponent: { life: 31, cards: [] },
      options: [
        {
          text: '8: o custo dele mais {2} para cada vez que já foi lançado da zona de comando.',
          correct: true,
          why: 'Isso. É o imposto do comandante: 4 + 2 + 2 = 8 (ainda com RR entre eles).',
        },
        {
          text: '6: o imposto é {2} a mais, uma vez só.',
          correct: false,
          why: 'O imposto cresce: {2} a cada lançamento anterior da zona de comando. Duas vezes antes, {4} a mais.',
        },
        {
          text: '4: o imposto só vale se ele foi exilado.',
          correct: false,
          why: 'O imposto conta as vezes que você o lançou da zona de comando, não como ele saiu do campo.',
        },
      ],
    },
    en: {
      title: 'The price of coming back',
      situation:
        "Your commander is Krenko, Mob Boss (costs 2RR, mana value 4). You've already cast it twice from the command zone this game; it died both times and went back to the command zone.",
      question: 'How much mana do you need to cast it again?',
      you: {
        life: 28,
        cards: [],
        extra: 'Krenko, Mob Boss in the command zone (cast twice already).',
      },
      opponent: { life: 31, cards: [] },
      options: [
        {
          text: '8: its cost plus {2} for each time it was cast from the command zone before.',
          correct: true,
          why: "Right. That's the commander tax: 4 + 2 + 2 = 8 (still including RR).",
        },
        {
          text: '6: the tax is {2} more, just once.',
          correct: false,
          why: 'The tax grows: {2} for each previous cast from the command zone. Twice before means {4} more.',
        },
        {
          text: '4: the tax only applies if it was exiled.',
          correct: false,
          why: 'The tax counts the times you cast it from the command zone, not how it left the battlefield.',
        },
      ],
    },
  },
  {
    id: 'diario-atacar-planeswalker',
    lesson: 'tipos-de-carta',
    'pt-BR': {
      title: 'Atacar o planeswalker',
      situation:
        'O oponente tem Garruk Wildspeaker com 3 de lealdade e nenhuma criatura. Você tem Hill Giant (3/3) desvirado, sem enjoo de invocação. O oponente está com 20 de vida.',
      question: 'Como você tira o Garruk do jogo?',
      you: { life: 14, cards: [{ name: 'Hill Giant', note: 'desvirado' }] },
      opponent: { life: 20, cards: [{ name: 'Garruk Wildspeaker', note: '3 de lealdade' }] },
      options: [
        {
          text: 'Ataco o Garruk com o Hill Giant.',
          correct: true,
          why: 'Isso. Na declaração de ataque, você escolhe se cada criatura ataca o jogador ou um planeswalker dele. Dano em planeswalker tira lealdade: 3 de dano, lealdade 0, e ele vai para o cemitério.',
        },
        {
          text: 'Ataco o jogador: o dano passa para o Garruk.',
          correct: false,
          why: 'O dano vai para quem foi atacado. Atacando o jogador, o Garruk fica intacto.',
        },
        {
          text: 'Não dá: planeswalker só sai com mágica.',
          correct: false,
          why: 'Criaturas podem atacar planeswalkers diretamente, e o dano tira lealdade.',
        },
      ],
    },
    en: {
      title: 'Attacking the planeswalker',
      situation:
        'Your opponent has Garruk Wildspeaker at 3 loyalty and no creatures. You have an untapped Hill Giant (3/3), without summoning sickness. Your opponent is at 20 life.',
      question: 'How do you get rid of Garruk?',
      you: { life: 14, cards: [{ name: 'Hill Giant', note: 'untapped' }] },
      opponent: { life: 20, cards: [{ name: 'Garruk Wildspeaker', note: '3 loyalty' }] },
      options: [
        {
          text: 'I attack Garruk with the Hill Giant.',
          correct: true,
          why: 'Right. When declaring attackers, you choose whether each creature attacks the player or one of their planeswalkers. Damage to a planeswalker removes loyalty: 3 damage, loyalty 0, and it goes to the graveyard.',
        },
        {
          text: 'I attack the player: the damage carries over to Garruk.',
          correct: false,
          why: 'Damage goes to whatever was attacked. Attacking the player leaves Garruk untouched.',
        },
        {
          text: "You can't: only spells remove planeswalkers.",
          correct: false,
          why: 'Creatures can attack planeswalkers directly, and the damage removes loyalty.',
        },
      ],
    },
  },
  {
    id: 'diario-sacrificar-em-resposta',
    lesson: 'prioridade-e-respostas',
    'pt-BR': {
      title: 'Sair antes do golpe',
      situation:
        'O oponente lança Murder mirando o seu Sakura-Tribe Elder (1/1, "sacrifique o Sakura-Tribe Elder: procure um terreno básico no seu grimório e coloque-o no campo de batalha virado").',
      question: 'O que você faz?',
      you: {
        life: 15,
        cards: [{ name: 'Sakura-Tribe Elder', note: 'alvo do Murder' }],
      },
      opponent: { life: 15, cards: [], extra: 'Lançando Murder (está na pilha).' },
      options: [
        {
          text: 'Em resposta, sacrifico o Elder e pego um terreno.',
          correct: true,
          why: 'Isso. A habilidade vai para a pilha por cima do Murder e resolve primeiro: você ganha o terreno. Quando o Murder for resolver, o alvo sumiu e ele não faz nada.',
        },
        {
          text: 'Deixo o Murder resolver; depois sacrifico.',
          correct: false,
          why: 'Depois do Murder o Elder já está no cemitério: não dá para sacrificar o que não está no campo.',
        },
        {
          text: 'Não dá para sacrificar uma criatura que é alvo.',
          correct: false,
          why: 'Ser alvo não impede nada. Sacrificar é um custo que você paga quando quiser, com prioridade.',
        },
      ],
    },
    en: {
      title: 'Leaving before the hit',
      situation:
        'Your opponent casts Murder targeting your Sakura-Tribe Elder (1/1, "sacrifice Sakura-Tribe Elder: search your library for a basic land card, put that card onto the battlefield tapped").',
      question: 'What do you do?',
      you: { life: 15, cards: [{ name: 'Sakura-Tribe Elder', note: 'targeted by Murder' }] },
      opponent: { life: 15, cards: [], extra: 'Casting Murder (on the stack).' },
      options: [
        {
          text: 'In response, I sacrifice the Elder and get a land.',
          correct: true,
          why: "Right. The ability goes on the stack above Murder and resolves first: you get the land. When Murder tries to resolve, its target is gone and it doesn't do anything.",
        },
        {
          text: 'I let Murder resolve, then sacrifice.',
          correct: false,
          why: "After Murder the Elder is already in the graveyard: you can't sacrifice what isn't on the battlefield.",
        },
        {
          text: "You can't sacrifice a creature that's being targeted.",
          correct: false,
          why: "Being targeted doesn't stop anything. Sacrificing is a cost you can pay whenever you have priority.",
        },
      ],
    },
  },
  {
    id: 'diario-equipar',
    lesson: 'habilidades',
    'pt-BR': {
      title: 'Equipamento na hora certa',
      situation:
        'É o turno do oponente, e ele ataca com Hill Giant (3/3). Você vai bloquear com Grizzly Bears (2/2) e tem Bonesplitter (equipamento: +2/+0; equipar {1}) no campo, solto, e 1 mana desvirado.',
      question: 'Dá para equipar o Bonesplitter nos Ursos agora, para eles matarem o Gigante?',
      you: {
        life: 10,
        cards: [
          { name: 'Grizzly Bears', note: 'desvirado' },
          { name: 'Bonesplitter', note: 'sem estar equipado' },
        ],
        extra: '1 mana desvirado.',
      },
      opponent: { life: 13, cards: [{ name: 'Hill Giant', note: 'atacando' }] },
      options: [
        {
          text: 'Não: equipar só se faz no seu turno, na fase principal, com a pilha vazia.',
          correct: true,
          why: 'Isso. Equipar é uma habilidade ativada que só pode ser usada como um feitiço. Para usar no bloqueio, equipe no seu turno antes.',
        },
        {
          text: 'Sim, a qualquer momento: é só pagar {1}.',
          correct: false,
          why: 'Equipar tem a restrição de velocidade de feitiço: só no seu turno, na fase principal, com a pilha vazia.',
        },
        {
          text: 'Sim, mas só depois de declarar o bloqueio.',
          correct: false,
          why: 'No turno do oponente não dá para equipar em momento nenhum.',
        },
      ],
    },
    en: {
      title: 'Equipment at the right time',
      situation:
        "It's your opponent's turn, and they attack with Hill Giant (3/3). You're going to block with Grizzly Bears (2/2), and you have an unattached Bonesplitter (Equipment: +2/+0; equip {1}) and 1 untapped mana.",
      question: 'Can you equip Bonesplitter to the Bears now so they kill the Giant?',
      you: {
        life: 10,
        cards: [
          { name: 'Grizzly Bears', note: 'untapped' },
          { name: 'Bonesplitter', note: 'unattached' },
        ],
        extra: '1 untapped mana.',
      },
      opponent: { life: 13, cards: [{ name: 'Hill Giant', note: 'attacking' }] },
      options: [
        {
          text: 'No: you can only equip on your turn, in a main phase, with the stack empty.',
          correct: true,
          why: 'Right. Equip is an activated ability you can only activate as a sorcery. To have it for the block, equip it on your turn first.',
        },
        {
          text: 'Yes, anytime: just pay {1}.',
          correct: false,
          why: 'Equip has the sorcery-speed restriction: only on your turn, in a main phase, with the stack empty.',
        },
        {
          text: 'Yes, but only after blockers are declared.',
          correct: false,
          why: "You can't equip at any point during your opponent's turn.",
        },
      ],
    },
  },
  {
    id: 'diario-limite-de-mao',
    lesson: 'o-turno',
    'pt-BR': {
      title: 'Mão cheia demais',
      situation:
        'Você comprou muitas cartas e chega ao fim do seu turno com 9 cartas na mão. Nenhuma carta sua muda o tamanho máximo da mão.',
      question: 'O que acontece?',
      you: { life: 18, cards: [], extra: '9 cartas na mão no fim do turno.' },
      opponent: { life: 18, cards: [] },
      options: [
        {
          text: 'Na limpeza, você descarta até ficar com 7.',
          correct: true,
          why: 'Isso. O tamanho máximo da mão é 7. Na etapa de limpeza do seu turno, você escolhe e descarta 2.',
        },
        {
          text: 'Nada: não existe limite de cartas na mão.',
          correct: false,
          why: 'Existe: 7 cartas. Durante o turno pode ter mais; o limite é conferido na limpeza.',
        },
        {
          text: 'Você perde o jogo.',
          correct: false,
          why: 'Mão cheia não faz perder: você só descarta o excesso. Perde quem precisa comprar de um grimório vazio.',
        },
      ],
    },
    en: {
      title: 'Hand too full',
      situation:
        'You drew lots of cards and reach the end of your turn with 9 cards in hand. None of your cards changes your maximum hand size.',
      question: 'What happens?',
      you: { life: 18, cards: [], extra: '9 cards in hand at end of turn.' },
      opponent: { life: 18, cards: [] },
      options: [
        {
          text: 'In the cleanup step, you discard down to 7.',
          correct: true,
          why: 'Right. Maximum hand size is 7. In your cleanup step, you choose and discard 2.',
        },
        {
          text: "Nothing: there's no hand size limit.",
          correct: false,
          why: "There is: 7 cards. You can have more during the turn; it's checked in the cleanup step.",
        },
        {
          text: 'You lose the game.',
          correct: false,
          why: "A full hand doesn't make you lose: you just discard the excess. You lose by having to draw from an empty library.",
        },
      ],
    },
  },
  {
    id: 'diario-golpe-duplo',
    lesson: 'truques-de-combate',
    'pt-BR': {
      title: 'Dobrando o truque',
      situation:
        'Você ataca com Fencing Ace (1/1, golpe duplo) e o oponente, com 8 de vida, não bloqueia. Você tem Giant Growth (+3/+3 até o fim do turno) na mão e G desvirado.',
      question: 'Quando lançar o Giant Growth para vencer agora?',
      you: {
        life: 9,
        cards: [{ name: 'Fencing Ace', note: 'atacando, sem bloqueio' }],
        extra: 'Na mão: Giant Growth. Mana: G desvirado.',
      },
      opponent: { life: 8, cards: [] },
      options: [
        {
          text: 'Depois dos bloqueios, antes de qualquer dano: 4 + 4 = 8.',
          correct: true,
          why: 'Isso. Com golpe duplo, a criatura causa dano duas vezes: na etapa de dano de iniciativa e na normal. Como 4/4, são 4 + 4 = 8, a vida do oponente.',
        },
        {
          text: 'Entre o primeiro e o segundo dano: 1 + 4 = 5.',
          correct: false,
          why: 'Funciona, mas o primeiro golpe sai com 1 só. Lançando antes de qualquer dano, os dois golpes saem com 4.',
        },
        {
          text: 'Na fase principal antes do combate.',
          correct: false,
          why: 'Dá os mesmos 8, mas avisa o oponente antes dos bloqueios (e antes de ele decidir se responde). Depois dos bloqueios é mais seguro.',
        },
      ],
    },
    en: {
      title: 'Doubling the trick',
      situation:
        "You attack with Fencing Ace (1/1, double strike) and your opponent, at 8 life, doesn't block. You have Giant Growth (+3/+3 until end of turn) in hand and G untapped.",
      question: 'When do you cast Giant Growth to win now?',
      you: {
        life: 9,
        cards: [{ name: 'Fencing Ace', note: 'attacking, unblocked' }],
        extra: 'In hand: Giant Growth. Mana: G untapped.',
      },
      opponent: { life: 8, cards: [] },
      options: [
        {
          text: 'After blockers, before any damage: 4 + 4 = 8.',
          correct: true,
          why: "Right. With double strike, the creature deals damage twice: in the first-strike damage step and in the regular one. As a 4/4 that's 4 + 4 = 8, your opponent's life.",
        },
        {
          text: 'Between the first and the second damage: 1 + 4 = 5.',
          correct: false,
          why: 'It works, but the first hit is only 1. Cast before any damage, both hits are 4.',
        },
        {
          text: 'In the main phase before combat.',
          correct: false,
          why: 'It adds up to the same 8, but warns your opponent before blocks (and before they decide whether to respond). After blockers is safer.',
        },
      ],
    },
  },
  {
    id: 'diario-protecao',
    lesson: 'habilidades',
    'pt-BR': {
      title: 'O cavaleiro protegido',
      situation:
        'O oponente tem White Knight (2/2, iniciativa, proteção contra preto). Você tem Murder (preto: "destrua a criatura alvo") e Shock (vermelho: 2 de dano em qualquer alvo), e mana para qualquer uma.',
      question: 'Qual delas tira o White Knight?',
      you: { life: 13, cards: [], extra: 'Na mão: Murder e Shock. Mana para qualquer uma.' },
      opponent: { life: 14, cards: [{ name: 'White Knight' }] },
      options: [
        {
          text: 'Shock.',
          correct: true,
          why: 'Isso. Proteção contra preto impede ser alvo de mágicas pretas (e bloqueios, dano e Auras pretos). O Shock é vermelho: 2 de dano matam o 2/2.',
        },
        {
          text: 'Murder.',
          correct: false,
          why: 'O Murder é preto, e o cavaleiro tem proteção contra preto: não pode ser alvo dele.',
        },
        {
          text: 'As duas.',
          correct: false,
          why: 'Só o Shock. O Murder nem pode escolher o cavaleiro como alvo.',
        },
      ],
    },
    en: {
      title: 'The protected knight',
      situation:
        'Your opponent has White Knight (2/2, first strike, protection from black). You have Murder (black: "destroy target creature") and Shock (red: 2 damage to any target), and mana for either.',
      question: 'Which one gets rid of the White Knight?',
      you: { life: 13, cards: [], extra: 'In hand: Murder and Shock. Mana for either.' },
      opponent: { life: 14, cards: [{ name: 'White Knight' }] },
      options: [
        {
          text: 'Shock.',
          correct: true,
          why: "Right. Protection from black means it can't be targeted by black spells (nor blocked, damaged or enchanted by black). Shock is red: 2 damage kills the 2/2.",
        },
        {
          text: 'Murder.',
          correct: false,
          why: "Murder is black, and the knight has protection from black: it can't be targeted by it.",
        },
        {
          text: 'Both.',
          correct: false,
          why: "Only Shock. Murder can't even choose the knight as a target.",
        },
      ],
    },
  },
  {
    id: 'diario-mana-some',
    lesson: 'mana-e-terrenos',
    'pt-BR': {
      title: 'Mana guardado não fica',
      situation:
        'Na sua primeira fase principal, você vira três terrenos para gerar mana "para depois", sem lançar nada. Você quer usar esse mana num truque durante o combate.',
      question: 'Esse mana ainda está lá no combate?',
      you: { life: 16, cards: [], extra: '3 terrenos virados na primeira fase principal.' },
      opponent: { life: 16, cards: [] },
      options: [
        {
          text: 'Não: o mana que sobra some no fim de cada etapa e fase.',
          correct: true,
          why: 'Isso. A reserva de mana se esvazia ao fim de cada etapa e fase. Vire os terrenos na hora de pagar (e hoje sobrar mana não causa dano).',
        },
        {
          text: 'Sim: fica até o fim do turno.',
          correct: false,
          why: 'Não fica: esvazia ao fim de cada etapa e fase. Na passagem para o combate, ele some.',
        },
        {
          text: 'Sim, mas você perde 1 de vida por mana guardado.',
          correct: false,
          why: 'Essa era a antiga "queimadura de mana", que não existe mais. Hoje o mana simplesmente some.',
        },
      ],
    },
    en: {
      title: "Saved mana doesn't stay",
      situation:
        'In your first main phase, you tap three lands for mana "for later", without casting anything. You want to use that mana for a trick during combat.',
      question: 'Is that mana still there in combat?',
      you: { life: 16, cards: [], extra: '3 lands tapped in the first main phase.' },
      opponent: { life: 16, cards: [] },
      options: [
        {
          text: 'No: unused mana empties at the end of each step and phase.',
          correct: true,
          why: "Right. Your mana pool empties at the end of every step and phase. Tap lands when you pay (and these days leftover mana doesn't hurt you).",
        },
        {
          text: 'Yes: it lasts until end of turn.',
          correct: false,
          why: "It doesn't: it empties at the end of each step and phase. Moving to combat, it's gone.",
        },
        {
          text: 'Yes, but you lose 1 life per saved mana.',
          correct: false,
          why: 'That was the old "mana burn", which no longer exists. Now the mana just disappears.',
        },
      ],
    },
  },
];
