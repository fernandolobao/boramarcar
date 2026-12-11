/**
 * Novidades para quem usa o ArcanaKin (item 14 do roadmap): uma ou duas frases por mudança
 * visível, em linguagem de usuário, em pt-BR e en. Toda segunda o cron junta as da semana num
 * rascunho "Novidades da semana" no `/admin`; um admin revisa e publica (vira notificação).
 *
 * Mudou algo que as pessoas vão notar? Acrescente uma entrada (data do merge, sem termos
 * técnicos: o que a pessoa ganha, não como foi feito) **na ordem alfabética do texto em
 * português**, não no fim. Assim, PRs abertos ao mesmo tempo inserem em pontos diferentes do
 * arquivo e o Git junta sozinho (antes todos acrescentavam no fim e conflitavam entre si). Um
 * teste confere a ordem; o rascunho da semana ordena por data.
 */
export interface ChangelogEntry {
  /** Dia (AAAA-MM-DD) em que a mudança entrou. */
  date: string;
  pt: string;
  en: string;
}

/** Ordem do arquivo: alfabética pelo texto em português (sem diferenciar acentos e maiúsculas). */
export const changelogOrder = (a: ChangelogEntry, b: ChangelogEntry) =>
  a.pt.localeCompare(b.pt, 'pt-BR', { sensitivity: 'base' });

export const CHANGELOG: ChangelogEntry[] = [
  {
    date: '2026-11-27',
    pt: '"Aprender a jogar" chegou ao app (aba Conta): as mesmas lições e desafios do site, com o progresso compartilhado.',
    en: '"Learn to play" is now in the app (Account tab): the same lessons and challenges as the site, with shared progress.',
  },
  {
    date: '2026-11-18',
    pt: '12 conquistas novas, e uma janela mostra as que você ganhou desde a última visita.',
    en: '12 new achievements, and a window shows the ones you earned since your last visit.',
  },
  {
    date: '2026-11-18',
    pt: 'A análise de deck dá nota também para Modern, Pauper, Standard, Draft e outros formatos, e ficou mais enxuta.',
    en: 'Deck analysis now scores Modern, Pauper, Standard, Draft and other formats too, and is more compact.',
  },
  {
    date: '2026-11-25',
    pt: 'A análise do deck agora fica num card só, com abas: visão geral, mana, mão inicial, funções e bracket. Nada fica escondido em "mais detalhes".',
    en: 'The deck analysis now lives in a single card with tabs: overview, mana, opening hand, roles and bracket. Nothing is hidden under "more details".',
  },
  {
    date: '2026-12-09',
    pt: 'A aura do fundo chegou ao app: o mesmo véu de luz do site, desenhado pela placa de vídeo do celular e do tablet. No site ela ficou mais leve para carregar.',
    en: "The background aura is now in the app: the same veil of light as the website, drawn by the phone's and tablet's graphics chip. On the website it is now lighter to load.",
  },
  {
    date: '2026-12-02',
    pt: 'A base de mana de um deck sem terrenos agora mostra a falta de fontes, em vez de "Suficiente".',
    en: 'The mana base of a deck with no lands now shows the missing sources instead of "Enough".',
  },
  {
    date: '2026-11-18',
    pt: 'A busca de cartas em português agora encontra cartas de duas faces, como "Ídolo do Rei das Profundezas".',
    en: 'Searching cards in Portuguese now finds double-faced cards too.',
  },
  {
    date: '2026-12-09',
    pt: 'A janela de conquistas novas fica em duas colunas quando chegam muitas de uma vez.',
    en: 'The new achievements window uses two columns when many arrive at once.',
  },
  {
    date: '2026-12-10',
    pt: 'A orbe ao lado do logotipo agora tem as cores da aura da tela e muda de cor com suavidade junto com ela, no site e no app.',
    en: 'The orb next to the logo now takes on the colors of the aura on screen and smoothly changes color along with it, on the website and in the app.',
  },
  {
    date: '2026-11-19',
    pt: 'A página do deck ficou mais limpa: nome, tipo de jogo, visibilidade e remover agora ficam em "Editar deck", no topo.',
    en: 'The deck page is cleaner: name, game type, visibility and delete now live under "Edit deck", at the top.',
  },
  {
    date: '2026-11-19',
    pt: 'A página do grupo ficou mais do grupo: recordes e a cara do grupo logo no começo, fotos de quem participa, e convite, configurações e novo local em janelas que abrem por botões.',
    en: 'The group page is more about the group now: records and the group’s identity right at the top, members’ photos, and invite, settings and new place in windows opened by buttons.',
  },
  {
    date: '2026-11-18',
    pt: 'A página inicial abre em português para quem está no Brasil, e ganhou um seletor de idioma (PT | EN) no topo.',
    en: 'The home page opens in Portuguese for people in Brazil, and has a language switch (PT | EN) at the top.',
  },
  {
    date: '2026-11-19',
    pt: 'Agora dá para escolher a sua foto do perfil, no site (Configurações) e no app (Conta). A foto é guardada sem a localização. Lojas também ganham logo, trocado em "Gerenciar a loja".',
    en: 'You can now choose your profile photo, on the website (Settings) and in the app (Account). The photo is stored without its location. Stores get a logo too, changed under "Manage the store".',
  },
  {
    date: '2026-11-25',
    pt: 'Agora dá para montar um deck do zero, sem importar nada, e deixá-lo como rascunho: as cartas de um rascunho não entram na sua coleção até você publicar o deck.',
    en: 'You can now build a deck from scratch, without importing anything, and keep it as a draft: a draft’s cards don’t go into your collection until you publish the deck.',
  },
  {
    date: '2026-11-18',
    pt: 'Ao adicionar à coleção uma carta que só tem uma edição, ela já vem escolhida.',
    en: 'When you add a card with a single edition to your collection, it comes already picked.',
  },
  {
    date: '2026-12-09',
    pt: 'Ao criar um torneio, o encontro já vem como o próximo marcado; sem nenhum, dá para marcar o encontro ali mesmo, e os que já aconteceram aparecem identificados.',
    en: 'When creating a tournament, the meetup defaults to the next scheduled one; with none, you can schedule it right there, and past meetups are labeled.',
  },
  {
    date: '2026-12-03',
    pt: 'Ao publicar um rascunho, a lista "Edição da coleção" abre e dá para escolher a edição; antes ela abria escondida atrás da janela.',
    en: 'When publishing a draft, the "Collection printing" list opens and lets you choose the printing; before, it opened hidden behind the window.',
  },
  {
    date: '2026-12-03',
    pt: 'Ao publicar um rascunho, as edições da coleção aparecem em ordem alfabética, e já começa escolhida a mesma do deck quando você a tem livre.',
    en: 'When publishing a draft, the collection printings are listed alphabetically, and the deck’s own printing is preselected when you have it free.',
  },
  {
    date: '2026-12-03',
    pt: 'Ao trocar a edição de só algumas cópias de uma carta, o aviso das cópias que ficam não aperta mais o campo de busca.',
    en: 'When changing the printing of only some copies of a card, the note about the remaining copies no longer squeezes the search field.',
  },
  {
    date: '2026-12-03',
    pt: 'Ao trocar a edição de uma carta foil, a lista de edições mostra o preço da versão foil.',
    en: 'When you change the printing of a foil card, the list of printings shows the foil price.',
  },
  {
    date: '2026-12-09',
    pt: 'Aprender a jogar ganhou abas: lições numa, desafios na outra, cada uma dizendo quantos ainda faltam (no site e no app).',
    en: 'Learn to play now has tabs: lessons in one, challenges in the other, each saying how many are left (on the site and in the app).',
  },
  {
    date: '2026-11-18',
    pt: 'As conquistas no perfil ganharam abas: "Em aberto", com as mais perto de sair primeiro, e "Finalizadas".',
    en: 'Achievements on the profile now have tabs: "Open", closest first, and "Completed".',
  },
  {
    date: '2026-12-02',
    pt: 'As dicas (ⓘ ao lado dos títulos e "?" da mesa de testes) agora abrem num bloco flutuante, sem empurrar a tela.',
    en: 'Tips (the ⓘ next to titles and the "?" on the playtest table) now open in a floating box, without pushing the page around.',
  },
  {
    date: '2026-12-10',
    pt: 'As esperas ganharam o orbe de mana: uma bola de cristal que gira enquanto o ArcanaKin trabalha, acende quando dá certo e vira brasa quando dá erro. No site e no app.',
    en: 'Waiting now shows the mana orb: a crystal ball that swirls while ArcanaKin works, flares when it succeeds and turns to embers on errors. On the website and in the app.',
  },
  {
    date: '2026-11-19',
    pt: 'As listas de escolha (tipo de jogo, filtros, local, deck…) ganharam a cara do ArcanaKin: iguais em qualquer navegador, celular ou tablet, nos temas claro e escuro.',
    en: 'Pick lists (game type, filters, place, deck…) now look like ArcanaKin: the same in any browser, phone or tablet, in light and dark themes.',
  },
  {
    date: '2026-11-25',
    pt: 'As páginas de lojas, eventos de loja, torneio, resumo e retrospectiva ganharam "Voltar ao painel" no topo, para quem usa o ArcanaKin instalado no celular.',
    en: 'Store, store event, tournament, recap and monthly recap pages now have "Back to dashboard" at the top, for people using ArcanaKin installed on their phone.',
  },
  {
    date: '2026-12-10',
    pt: 'As seções empilhadas (Painel, Ranking) agora somem com um esmaecer suave ao rolar, sem a linha reta cortando o cartão de trás.',
    en: 'Stacked sections (Dashboard, Ranking) now fade out smoothly as you scroll, without a straight line cutting the card behind.',
  },
  {
    date: '2026-11-19',
    pt: 'Atualizamos a política de privacidade: a equipe do ArcanaKin pode ver decks privados só para suporte e moderação, e cada acesso fica registrado nos seus dados.',
    en: 'We updated the privacy policy: the ArcanaKin team can view private decks only for support and moderation, and each access is logged in your data.',
  },
  {
    date: '2026-12-09',
    pt: 'Avisos de rodada de torneio sempre mostram o nome do torneio, e apagar um torneio tira os avisos dele do sino.',
    en: 'Tournament round notifications always show the tournament name, and deleting a tournament removes its notifications.',
  },
  {
    date: '2026-12-09',
    pt: 'Avisos do ArcanaKin agora chegam com formatação: negrito, itálico, sublinhado, subtítulos, listas, alinhamento, links e imagens (no app, o texto aparece sem a formatação).',
    en: 'ArcanaKin announcements now arrive formatted: bold, italic, underline, subheadings, lists, alignment, links and images (in the app, the text shows without formatting).',
  },
  {
    date: '2026-11-19',
    pt: 'Boas-vindas para quem chega: o resumo da noite celebra a primeira partida com o grupo, e o painel acolhe quem entrou há pouco.',
    en: 'Welcoming newcomers: the night recap celebrates a first game with the group, and the dashboard greets people who just joined.',
  },
  {
    date: '2026-12-03',
    pt: 'Bracket Arcana: no site, nos decks de Commander, uma aba nova dá seis notas de 1 a 10 (velocidade, força, interação, proteção, resiliência e consistência), explica cada uma e mostra o motor do deck.',
    en: 'Arcana Bracket: on the website, in Commander decks, a new tab gives six scores from 1 to 10 (speed, power, interaction, protection, resilience and consistency), explains each one and shows the deck engine.',
  },
  {
    date: '2026-11-19',
    pt: 'Caixas de marcar e interruptores com a cara do ArcanaKin, com um ✓ visível no app; a lista de escolha alinha com os campos e botões ao lado, e o selo Foil da coleção fica sobre a imagem da carta.',
    en: 'Checkboxes and switches now look like ArcanaKin, with a visible ✓ in the app; pick lists line up with the fields and buttons next to them, and the collection’s Foil tag sits on the card image.',
  },
  {
    date: '2026-12-02',
    pt: 'Câmera: trocar a edição de uma carta lida não fecha mais a leitura nem perde a lista, e marcar foil no celular não escurece a tela.',
    en: 'Camera: changing a scanned card’s printing no longer closes the scanner or loses the list, and marking foil on a phone no longer blacks out the screen.',
  },
  {
    date: '2026-12-09',
    pt: 'Cartas com nome em português (listas da LigaMagic, câmera, coleção) agora são reconhecidas, com ou sem acento.',
    en: 'Cards with Portuguese names (LigaMagic lists, camera, collection) are now recognized, with or without accents.',
  },
  {
    date: '2026-12-09',
    pt: 'Cartas de duas faces, aventuras e cartas divididas (ex.: Monster Manual // Zoological Study) agora são encontradas ao adicionar e importar.',
    en: 'Double-faced, adventure and split cards (e.g. Monster Manual // Zoological Study) are now found when adding and importing.',
  },
  {
    date: '2026-12-10',
    pt: 'Cartas do deck mais arrumadas: "Adicionar carta" abre numa janela e a ordem e o modo de ver ficam numa barra, como na Coleção.',
    en: 'A tidier deck card list: "Add card" opens in a window, and sort and view sit in one bar, like in Collection.',
  },
  {
    date: '2026-12-10',
    pt: 'Cartas em português com imagem em português: a edição em português aparece para escolher, e quem importa ou adiciona pelo nome em português já recebe essa edição.',
    en: 'Portuguese cards with Portuguese images: Portuguese printings can be chosen, and cards imported or added by their Portuguese name already come in that printing.',
  },
  {
    date: '2026-12-09',
    pt: 'Cartas em português: na janela da carta, quem usa o ArcanaKin em português vê o nome, o tipo e o texto da carta impressa em português (quando existe), com "Ver em inglês" para o texto oficial atual.',
    en: 'Cards in Portuguese: in the card window, people using ArcanaKin in Portuguese see the name, type and text of the card printed in Portuguese (when it exists), with "Show in English" for the current official text.',
  },
  {
    date: '2026-12-02',
    pt: 'Cartas foil agora contam pelo preço foil no valor do deck, na carta ampliada do deck e na coleção do app.',
    en: 'Foil cards now count at their foil price in the deck value, the enlarged deck card and the app collection.',
  },
  {
    date: '2026-11-19',
    pt: 'Chegaram os perfis de loja: endereço com mapa, horários, contatos e formatos, com o selo de loja verificada. A loja entra por convite da equipe do ArcanaKin.',
    en: 'Store profiles are here: address with a map, hours, contacts and formats, with a verified-store badge. Stores join by invite from the ArcanaKin team.',
  },
  {
    date: '2026-11-19',
    pt: 'Chegaram os torneios do grupo, em qualquer formato: pods no Commander, partidas um contra um em melhor de 3 e duplas no 2HG, com rodadas, mesas, classificação com desempates oficiais e linha do tempo.',
    en: 'Group tournaments are here, in any format: Commander pods, best-of-3 one-on-one matches and Two-Headed Giant duos, with rounds, tables, standings with official tiebreakers and a timeline.',
  },
  {
    date: '2026-12-10',
    pt: 'Chegou a retrospectiva do ano do grupo: o ano mês a mês, os destaques, o duelo e uma imagem para compartilhar. Fica no painel e no grupo até janeiro.',
    en: 'The group’s year in review is here: the year month by month, the highlights, the duel and an image to share. It is on the dashboard and the group screen until January.',
  },
  {
    date: '2026-11-18',
    pt: 'Chegou o sino de notificações: partidas suas e do grupo, conquistas, mudanças no pódio e avisos do ArcanaKin.',
    en: 'Meet the notifications bell: your games and your group’s, achievements, podium changes and ArcanaKin announcements.',
  },
  {
    date: '2026-12-09',
    pt: 'Clicar no aviso de conquista nova abre o perfil já na aba "Finalizadas", no site e no app.',
    en: 'Tapping a new-achievement notification opens your profile on the "Completed" tab, on the site and in the app.',
  },
  {
    date: '2026-12-10',
    pt: 'Coleção mais arrumada: o resumo fica ao lado do Procuro / Tenho, os filtros abrem numa janela e a busca, a ordem e o modo de ver ficam numa linha só.',
    en: 'A tidier Collection: the summary sits next to Wanted / Have, filters open in a window, and search, sort and view share a single row.',
  },
  {
    date: '2026-11-19',
    pt: 'Conquista nova, "Enturmado": jogue ao menos uma partida com cada pessoa do seu grupo.',
    en: 'New achievement, "One of the gang": play at least one game with each person in your group.',
  },
  {
    date: '2026-12-10',
    pt: 'Conquistas agora têm raridade, como as cartas: incomuns com aro prateado, raras com foil dourado e míticas com foil laranja e vermelho que reflete a luz. O comandante do deck brilha em dourado.',
    en: 'Achievements now have a rarity, like the cards: uncommon ones get a silver rim, rare ones gold foil and mythic ones orange and red foil that catches the light. The deck commander shines in gold too.',
  },
  {
    date: '2026-11-19',
    pt: 'Conquistas de torneio: estreia em torneio, chegar ao top cut e campeão de torneio (com quantas vezes), de grupo ou de loja.',
    en: 'Tournament achievements: tournament debut, making the top cut and tournament champion (with how many times), in groups or at stores.',
  },
  {
    date: '2026-11-18',
    pt: 'Convidar para o grupo ficou mais simples: "Copiar link" ao lado do link e "Baixar QR Code" logo abaixo do QR Code.',
    en: 'Inviting people is simpler: "Copy link" next to the link and "Download QR code" right below the QR code.',
  },
  {
    date: '2026-12-09',
    pt: 'Dá para tirar uma carta da zona de comando sem tirá-la do deck: na janela do comandante, "Tirar do comando" a leva para o deck principal.',
    en: 'You can take a card out of the command zone without removing it from the deck: in the commander window, "Remove from command zone" moves it to the main deck.',
  },
  {
    date: '2026-11-25',
    pt: 'Deck em rascunho agora é sempre privado. Ao publicar, você escolhe quem vê: só você, o grupo ou qualquer pessoa com o link.',
    en: 'Draft decks are now always private. When you publish, you choose who sees it: only you, the group or anyone with the link.',
  },
  {
    date: '2026-12-04',
    pt: 'Deck em rascunho agora pode ser escolhido em partidas de Draft e de Selado: monte o deck da mesa sem colocar as cartas na coleção.',
    en: 'Draft decks can now be picked in Draft and Sealed games: build the deck for the table without adding the cards to your collection.',
  },
  {
    date: '2026-12-03',
    pt: 'Deck importado do Moxfield ou do Archidekt agora avisa antes de você mudar a lista aqui: a mudança desvincula o deck do link, para a sincronização não desfazer o que você alterou.',
    en: 'A deck imported from Moxfield or Archidekt now warns you before you change its list here: the change unlinks the deck from its link, so syncing does not undo what you changed.',
  },
  {
    date: '2026-12-04',
    pt: 'Decks de Duel Commander e de Historic Brawl importados do Archidekt já chegam com o tipo de jogo certo.',
    en: 'Duel Commander and Historic Brawl decks imported from Archidekt now arrive with the right game type.',
  },
  {
    date: '2026-11-18',
    pt: 'Decks públicos podem ser compartilhados por link, QR Code ou WhatsApp.',
    en: 'Public decks can be shared by link, QR code or WhatsApp.',
  },
  {
    date: '2026-12-10',
    pt: 'Desafio do dia: uma pergunta de Magic por dia, a mesma para todo mundo, com sequência e ranking do mês entre as pessoas dos seus grupos. No Painel e em Aprender.',
    en: 'Daily challenge: one Magic question a day, the same for everyone, with a streak and a monthly ranking among the people in your groups. On the Dashboard and in Learn.',
  },
  {
    date: '2026-11-27',
    pt: 'Desafios de "Aprender a jogar": a resposta certa não fica mais sempre na mesma posição.',
    en: '"Learn to play" challenges: the right answer no longer always sits in the same position.',
  },
  {
    date: '2026-11-25',
    pt: 'Desafios em "Aprender a jogar": situações de mesa com uma pergunta e a resposta comentada, com uma conquista para quem acertar todos.',
    en: 'Challenges in "Learn to play": table situations with a question and an explained answer, plus an achievement for getting them all right.',
  },
  {
    date: '2026-12-10',
    pt: 'Desempenho do deck: na página do deck, as vitórias comparadas com o esperado pelo tamanho das mesas, o turno das vitórias e os comandantes contra quem ele vai melhor ou pior.',
    en: 'Deck performance: on the deck page, wins compared with what table sizes predict, the winning turn and the commanders it does better or worse against.',
  },
  {
    date: '2026-11-27',
    pt: 'Encontro que já começou continua em "Próximos" e no painel (como "Acontecendo agora") até terminar, e não vai mais para o histórico logo depois do horário de início.',
    en: 'A game night that has started stays in "Upcoming" and on the dashboard (as "Happening now") until it ends, instead of moving to history right after its start time.',
  },
  {
    date: '2026-12-02',
    pt: 'Encontro sem horário de término que ninguém finalizou agora é finalizado sozinho 24 horas depois do início, com o resumo da noite para quem jogou.',
    en: "A meetup with no end time that nobody finished is now finished automatically 24 hours after it starts, with the night's recap for whoever played.",
  },
  {
    date: '2026-12-02',
    pt: 'Encontros que já acabaram não aparecem mais como "Acontecendo agora" na lista de anteriores.',
    en: 'Game nights that are over no longer show "Happening now" in the past list.',
  },
  {
    date: '2026-11-19',
    pt: 'Eventos de loja também no app: em Conta → Eventos de loja, os seus próximos eventos e o código do balcão; dá para ver a loja, se inscrever, desistir e acompanhar o torneio ao vivo.',
    en: 'Store events in the app too: under Account → Store events, your upcoming events and the counter code; see the store, sign up, drop out and follow the tournament live.',
  },
  {
    date: '2026-11-19',
    pt: 'Eventos de loja: a loja publica torneios e noites livres com vagas, premiação e regras; você se inscreve pelo site ou pelo código do balcão, e a lista de espera anda sozinha.',
    en: 'Store events: stores post tournaments and open-play nights with spots, prizes and rules; sign up on the site or with the counter code, and the waitlist moves on its own.',
  },
  {
    date: '2026-11-25',
    pt: 'Glossário de palavras-chave em "Aprender a jogar", com busca em português ou inglês. No modo mesa, ele abre pelo botão do centro, sem sair da partida.',
    en: 'Keyword glossary in "Learn to play", searchable in English or Portuguese. In table mode it opens from the centre button, without leaving the game.',
  },
  {
    date: '2026-12-10',
    pt: 'Guias para melhorar decks pré-montados de Commander: o que falta em cada um e as trocas mais baratas, com o preço em reais. Abertos para todos, no rodapé.',
    en: 'Guides to upgrade Commander precon decks: what each one lacks and the cheapest swaps, priced in reais. Open to everyone, in the footer.',
  },
  {
    date: '2026-12-03',
    pt: 'Histórico do deck: na aba "Histórico", cada versão mostra o que mudou nas cartas e a nota, o bracket e a curva daquele momento, e dá para voltar a uma versão anterior.',
    en: 'Deck history: in the "History" tab, each version shows what changed in the cards plus the score, bracket and curve at that moment, and you can go back to an earlier version.',
  },
  {
    date: '2026-12-10',
    pt: 'Importar a coleção de uma vez: na Coleção, escolha uma planilha (CSV) ou cole a lista, e as cartas entram somando com as que você já tem.',
    en: 'Import your collection at once: in Collection, pick a spreadsheet (CSV) or paste the list, and the cards are added to the ones you already have.',
  },
  {
    date: '2026-12-09',
    pt: 'Importar decks e buscar cartas falha menos nos horários de movimento: quando o banco de cartas pede uma pausa, o ArcanaKin espera um instante e tenta de novo.',
    en: 'Importing decks and searching cards fails less at busy times: when the card database asks for a pause, ArcanaKin waits a moment and tries again.',
  },
  {
    date: '2026-11-25',
    pt: 'Imprimir proxies agora está liberado para todo mundo: na página do deck, abra a folha para imprimir (cartas em tamanho real) ou baixe o PDF.',
    en: 'Printing proxies is now open to everyone: on the deck page, open the print sheet (real-size cards) or download the PDF.',
  },
  {
    date: '2026-11-26',
    pt: 'Inscrições de torneio: a pessoa escolhida para inscrever não some mais se você escolher logo depois de "Me inscrever".',
    en: 'Tournament sign-ups: the person you pick no longer disappears if you pick right after "Enter myself".',
  },
  {
    date: '2026-11-19',
    pt: 'Lojas agora dizem o que oferecem (cartas avulsas, selados, mesas para jogar, torneios), e a cidade da loja vem da lista oficial de municípios.',
    en: 'Stores now show what they offer (singles, sealed, tables to play, tournaments), and the store’s city comes from the official list of municipalities.',
  },
  {
    date: '2026-11-26',
    pt: 'Mão inicial mais legível: as cartas ficaram bem maiores e tocar numa carta mostra ela grande para ler o texto.',
    en: 'A more readable opening hand: cards are much bigger, and tapping a card shows it large so you can read the text.',
  },
  {
    date: '2026-12-02',
    pt: 'Mesa de testes: a "Carta em destaque" é sempre a carta sob o mouse (também depois de um mulligan), e só há um "Voltar".',
    en: 'Playtest table: "Featured card" is always the card under the mouse (also after a mulligan), and there is a single "Back".',
  },
  {
    date: '2026-12-02',
    pt: 'Mesa de testes: as explicações de termos mostram os símbolos (como o de virar) em vez de códigos como {T}.',
    en: 'Playtest table: term explanations now show symbols (like tap) instead of codes like {T}.',
  },
  {
    date: '2026-11-26',
    pt: 'Mesa de testes: jogue turnos de mentira com o seu deck (mão inicial, terrenos, mana disponível, fichas e desfazer) para ver se ele gira bem. Fica em "Opções do deck" → "Testar o deck".',
    en: 'Playtest table: play fake turns with your deck (opening hand, lands, available mana, tokens and undo) to see if it runs well. It’s in "Deck options" → "Playtest the deck".',
  },
  {
    date: '2026-12-09',
    pt: 'Modo mesa no site: o menu do centro ganhou a "Disposição da mesa", como no app, para escolher rápido onde cada um está sentado.',
    en: 'Table mode on the site: the centre menu now has the "Table layout", like the app, to quickly choose where everyone is sitting.',
  },
  {
    date: '2026-11-26',
    pt: 'Modo mesa: "Saiu do jogo" nas opções de cada jogador, para quem morreu por outro motivo (deck vazio, efeito de carta) ou concedeu.',
    en: 'Table mode: "Out of the game" in each player’s options, for a player who died another way (empty library, a card effect) or conceded.',
  },
  {
    date: '2026-11-26',
    pt: 'Modo mesa: ao sortear quem começa, o menu fecha e a área do sorteado brilha como carta foil. O dano de comandante e os marcadores ficaram maiores e mostram só o nome do comandante.',
    en: 'Table mode: when you draw who goes first, the menu closes and that player’s area glows like a foil card. Commander damage and counters are bigger and show just the commander’s name.',
  },
  {
    date: '2026-12-10',
    pt: 'Na análise do deck, "Melhore com o que você já tem" mostra, para cada função em falta, as cartas da sua coleção que cabem no deck e, se quiser, as mais baratas para comprar, em reais.',
    en: 'In the deck analysis, "Improve with what you already have" shows, for each missing role, the cards in your collection that fit the deck and, if you like, the cheapest ones to buy, priced in reais.',
  },
  {
    date: '2026-11-25',
    pt: 'Na análise do deck, em "Mão inicial", o botão "Sortear mão inicial" abre o teste da mão: compre 7, faça mulligan escolhendo as cartas do fundo e veja as próximas compras.',
    en: 'In the deck analysis, under "Opening hand", the "Draw a sample hand" button opens the hand test: draw 7, mulligan by choosing the bottom cards and see the next draws.',
  },
  {
    date: '2026-11-25',
    pt: 'Na busca de lojas e eventos, "Usar minha localização" agora funciona no site: os eventos aparecem pela distância de onde você está (a posição não é guardada).',
    en: 'In the store and event search, "Use my location" now works on the website: events are sorted by distance from where you are (your position is not stored).',
  },
  {
    date: '2026-12-09',
    pt: 'Na coleção, a janela da carta também passa para a anterior e a próxima (setas, teclado ou deslizando), na ordem e nos filtros da página.',
    en: 'In the collection, the card window also moves to the previous and next card (arrows, keyboard or swiping), in the page order and filters.',
  },
  {
    date: '2026-12-03',
    pt: 'Na coleção, alterar uma carta que está em decks (edição, foil, quantidade ou remover) pede confirmação, dizendo quais decks e o que acontece com eles.',
    en: 'In your collection, changing a card that is in decks (printing, foil, quantity or removing) asks for confirmation, saying which decks and what happens to them.',
  },
  {
    date: '2026-11-26',
    pt: 'Na coleção, as cartas aparecem já na primeira tela. No celular, as abas do topo mostram quando há mais para o lado.',
    en: 'In your collection, the cards show up on the first screen. On phones, the top tabs show when there are more to the side.',
  },
  {
    date: '2026-12-09',
    pt: 'Na coleção, vários toques seguidos no + ou − da quantidade agora contam todos, e o número da janela da carta fica igual ao da coleção.',
    en: 'In the collection, several quick taps on the quantity + or − now all count, and the number in the card window matches the collection.',
  },
  {
    date: '2026-12-03',
    pt: 'Na grade de disponibilidade, a célula muda na hora em que você toca, sem esperar a página atualizar (no celular, parecia que o toque não tinha funcionado).',
    en: 'In the availability grid, a cell changes as soon as you tap it, without waiting for the page to refresh (on phones it looked like the tap had not worked).',
  },
  {
    date: '2026-12-09',
    pt: 'Na grade de disponibilidade, tocar em várias células seguidas marca todas, mesmo com a internet lenta (antes, alguns toques se perdiam).',
    en: 'In the availability grid, tapping several cells in a row marks all of them, even on a slow connection (some taps used to get lost).',
  },
  {
    date: '2026-12-09',
    pt: 'Na janela da carta, palavras-chave e termos do texto (voar, atropelar, grimório…) mostram a definição ao passar o mouse ou tocar.',
    en: 'In the card window, keywords and terms in the text (flying, trample, library…) show their definition on hover or tap.',
  },
  {
    date: '2026-12-09',
    pt: 'Na janela de uma carta (deck, coleção e nomes de carta), o texto dela aparece escrito ao lado da imagem, com poder/resistência e a face à mostra nas cartas de duas faces.',
    en: 'In a card window (deck, collection and card names), its rules text appears written next to the image, with power/toughness and the visible face on double-faced cards.',
  },
  {
    date: '2026-12-09',
    pt: 'Na janela de uma carta do deck, passe para a anterior e a próxima (setas, teclado ou deslizando no celular), na ordem escolhida: número de coleção, nome ou valor de mana.',
    en: 'In a deck card window, move to the previous and next card (arrows, keyboard or swiping on a phone), in the chosen order: collector number, name or mana value.',
  },
  {
    date: '2026-11-26',
    pt: 'Na mesa de testes, "Ver carta" explica as palavras-chave da carta e leva ao glossário e à lição; a trilha "Aprender a jogar" termina com um convite para praticar sozinho.',
    en: 'On the playtest table, "View card" explains the card’s keywords and links to the glossary and the lesson; the "Learn to play" path ends with an invitation to practice on your own.',
  },
  {
    date: '2026-11-25',
    pt: 'Na página do deck, editar, copiar e baixar a lista, imprimir proxies e atualizar o deck ficam juntos no menu "Opções do deck", no canto do topo.',
    en: 'On the deck page, editing, copying and downloading the list, printing proxies and updating the deck are now together in the "Deck options" menu, at the top corner.',
  },
  {
    date: '2026-11-18',
    pt: 'Na página do deck, tocar no nome de uma carta mostra a edição que você usa no deck.',
    en: 'On a deck page, tapping a card name shows the edition you use in that deck.',
  },
  {
    date: '2026-11-19',
    pt: 'Nas mesas de torneio (pods e melhor de 1), "Abrir no modo mesa" já traz os jogadores e o formato; ao registrar, o resultado vai direto para a mesa do torneio.',
    en: 'On tournament tables (pods and best of 1), "Open in table mode" brings the players and format; when you save, the result goes straight to the tournament table.',
  },
  {
    date: '2026-12-09',
    pt: 'No app, a carta aberta da coleção também passa para a anterior e a próxima deslizando para o lado.',
    en: 'In the app, an open collection card also moves to the previous and next one by swiping sideways.',
  },
  {
    date: '2026-12-09',
    pt: 'No app, a carta aberta do deck passa para a anterior e a próxima deslizando para o lado, e as cartas do deck podem ser ordenadas por número de coleção, nome ou mana.',
    en: 'In the app, an open deck card moves to the previous and next one by swiping sideways, and deck cards can be sorted by collector number, name or mana.',
  },
  {
    date: '2026-12-10',
    pt: 'No app, a Disponibilidade ganhou a grade da semana: toque numa hora para marcar ou desmarcar e veja quantas pessoas podem jogar em cada uma.',
    en: 'In the app, Availability now has the week grid: tap an hour to mark or unmark it and see how many people can play at each one.',
  },
  {
    date: '2026-11-20',
    pt: 'No app, Conta → "Lojas e eventos": a sua cidade (salva no perfil) ou a localização mostram torneios e lojas por perto, com "Adicionar à agenda". No site, a cidade também fica em Configurações.',
    en: 'In the app, Account → "Stores and events": your city (saved to your profile) or your location shows tournaments and stores nearby, with "Add to calendar". On the website, the city also lives in Settings.',
  },
  {
    date: '2026-12-10',
    pt: 'No app, dá para criar um deck do zero (nome, tipo de jogo e comandante) e publicar um rascunho, escolhendo quem vê e quais cartas da coleção ele usa.',
    en: 'In the app, you can create a deck from scratch (name, game type and commander) and publish a draft, choosing who sees it and which collection cards it uses.',
  },
  {
    date: '2026-12-10',
    pt: 'No app, o convite para o grupo oferece a trilha "Aprender a jogar" para quem nunca jogou, e a lista do grupo mostra quem está pronto para a primeira mesa.',
    en: 'In the app, the group invite offers the "Learn to play" path to anyone who has never played, and the group list shows who is ready for their first table.',
  },
  {
    date: '2026-11-27',
    pt: 'No app, o deck mostra a base de mana e as chances da mão inicial, como no site, e as conquistas novas da trilha aparecem no perfil.',
    en: 'In the app, decks show the mana base and opening hand odds, like on the site, and the new learning path achievements show on profiles.',
  },
  {
    date: '2026-11-27',
    pt: 'No app, o deck mostra a comparação com outros decks do mesmo comandante e, em cada função, as alternativas para trocar, como no site.',
    en: 'In the app, decks show the comparison with other decks of the same commander and, for each role, alternatives to swap in, like on the site.',
  },
  {
    date: '2026-12-10',
    pt: 'No app, o deck também mostra "Melhore com o que você já tem": as cartas da sua coleção para cada função em falta e as mais baratas para comprar, em reais.',
    en: 'In the app, the deck also shows "Improve with what you already have": the cards in your collection for each missing role and the cheapest ones to buy, priced in reais.',
  },
  {
    date: '2026-12-10',
    pt: 'No app, o painel mostra a atividade do grupo, o encontro tem os botões para abrir o local nos apps de mapa e o torneio tem o link público para compartilhar.',
    en: 'In the app, the dashboard shows the group activity, meetups have buttons to open the place in map apps and tournaments have the public link to share.',
  },
  {
    date: '2026-11-27',
    pt: 'No app, o ranking ganhou as estatísticas do site: destaques, sequências de vitórias, confronto direto, decks e comandantes mais jogados, com os mesmos filtros.',
    en: 'In the app, the ranking now has the site’s stats: highlights, win streaks, head to head, most played decks and commanders, with the same filters.',
  },
  {
    date: '2026-11-26',
    pt: 'No app, o visual acompanha o site novo: no encontro, quem vai aparece com foto; no ranking, os três primeiros ganham medalha.',
    en: 'The app now matches the new site: on a game night, who is coming shows with photos; in the ranking, the top three get medals.',
  },
  {
    date: '2026-11-26',
    pt: 'No app, quem está na lateral do modo mesa pode deslizar no próprio cartão sem fechar a mesa sem querer. Para sair, use "Sair" no botão do centro.',
    en: 'In the app, players on the sides of table mode can swipe on their own area without closing the table by accident. To leave, use "Leave" in the center button.',
  },
  {
    date: '2026-11-20',
    pt: 'No celular, as listas de membros e de locais do grupo ficaram mais compactas: "Gerenciar" fica ao lado do nome, e as rotas de cada local abrem em "Como chegar".',
    en: 'On phones, the group’s member and place lists are more compact: "Manage" sits next to the name, and each place’s routes open under "Directions".',
  },
  {
    date: '2026-11-25',
    pt: 'No Commander, a busca de "Adicionar carta" mostra só cartas da identidade do comandante, e o ArcanaKin avisa antes de pôr uma carta fora dela, com as cores que quebram a regra.',
    en: 'In Commander, "Add card" search shows only cards in the commander’s identity, and ArcanaKin warns before adding a card outside it, with the colors that break the rule.',
  },
  {
    date: '2026-12-10',
    pt: 'No editor de deck do app, a busca mostra só cartas da identidade de cor do comandante, avisa quando uma carta fica fora dela e ajuda a mover ou remover essas cartas.',
    en: 'In the app’s deck editor, the search shows only cards in the commander’s color identity, warns when a card falls outside it and helps move or remove those cards.',
  },
  {
    date: '2026-11-18',
    pt: 'No editor de deck, vários toques no − ou + agora viram uma gravação só, sem travar o campo.',
    en: 'In the deck editor, several taps on − or + now save once, without locking the field.',
  },
  {
    date: '2026-11-26',
    pt: 'No encontro, quem vai aparece com foto, ao lado das partidas. No ranking, os três primeiros ganham medalha.',
    en: 'On a game night, who is coming shows with photos, next to the games. In the ranking, the top three get medals.',
  },
  {
    date: '2026-11-26',
    pt: 'No iPhone, tocar num campo não dá mais zoom na página: o site deixava de caber na tela e ficava cortado à direita.',
    en: 'On iPhone, tapping a field no longer zooms the page in: the site used to stop fitting the screen and got cut off on the right.',
  },
  {
    date: '2026-11-18',
    pt: 'No modo mesa do app, apagar o número de um marcador para digitar outro não zera mais o marcador.',
    en: 'In the app’s table mode, clearing a counter to type another number no longer resets it.',
  },
  {
    date: '2026-11-25',
    pt: 'No modo mesa, decks com dois comandantes (parceiros) têm o dano de cada comandante contado à parte, com o nome dele, no site e no app.',
    en: 'In table mode, decks with two commanders (partners) now track each commander’s damage separately, by name, on the website and in the app.',
  },
  {
    date: '2026-12-10',
    pt: 'No modo mesa, o aviso de mesa desequilibrada aparece quando um deck está bem acima dos outros (pelo bracket), com a sugestão de outro deck; no fim, dá para dizer se a partida foi equilibrada.',
    en: 'In table mode, an unbalanced-table warning shows when one deck is well above the others (by bracket), with a suggested alternative deck; at the end, you can say whether the game was balanced.',
  },
  {
    date: '2026-12-10',
    pt: 'No tablet, os horários em que a mesa fecha (no painel e em Disponibilidade) mostram o botão "Marcar encontro" sempre ao lado, alinhado.',
    en: 'On tablets, the times when the table fills up (on the dashboard and in Availability) always show the "Schedule game night" button alongside, aligned.',
  },
  {
    date: '2026-12-09',
    pt: 'Nomes de pessoas com link têm o mesmo visual em todo o site, e as caixas de edição da janela da carta ficaram iguais entre si.',
    en: 'Linked names of people look the same across the site, and the edit boxes in the card window now match each other.',
  },
  {
    date: '2026-12-10',
    pt: 'Nos guias de decks, nas sugestões para melhorar o deck e nas retrospectivas, tocar no nome de uma carta abre a carta, no site e no app.',
    en: 'In the deck guides, the deck upgrade suggestions and the year in review, tapping a card name opens the card, on the website and in the app.',
  },
  {
    date: '2026-11-25',
    pt: 'Nos rascunhos de deck, as cartas que você já tem livres na coleção ganham um selo. Ao publicar, você escolhe carta a carta se usa a que já tem ou se adiciona uma nova à coleção.',
    en: 'In draft decks, cards you already have free in your collection get a badge. When publishing, you choose card by card whether to use the one you have or add a new one to your collection.',
  },
  {
    date: '2026-11-18',
    pt: 'Notificações agora podem ser marcadas como lidas uma a uma, ou todas de uma vez.',
    en: 'Notifications can now be marked as read one by one, or all at once.',
  },
  {
    date: '2026-12-02',
    pt: 'Notificações: "Marcar como lida" fica dentro do bloco de cada notificação, alinhado com "Marcar todas como lidas".',
    en: 'Notifications: "Mark as read" now sits inside each notification, lined up with "Mark all as read".',
  },
  {
    date: '2026-12-09',
    pt: 'Notificações: "Marcar como lida" fica no topo do aviso, perto do título, mesmo nos avisos longos.',
    en: 'Notifications: "Mark as read" sits at the top of the notice, next to the title, even on long notices.',
  },
  {
    date: '2026-11-20',
    pt: 'Nova página "Lojas e eventos": escolha a sua cidade (ou use a localização) e veja torneios, noites de jogo e lojas a até 50 km, com "Adicionar à agenda". Funciona sem conta.',
    en: 'New "Stores and events" page: pick your city (or use your location) and see tournaments, game nights and stores within 50 km, with "Add to calendar". Works without an account.',
  },
  {
    date: '2026-11-27',
    pt: 'Nova trilha "Além do básico" em Aprender a jogar, para quem já joga: prioridade, combate avançado, habilidades, ações baseadas em estado, vantagem de cartas e Commander a fundo.',
    en: 'New "Beyond the basics" path in Learn to play, for players who already play: priority, advanced combat, abilities, state-based actions, card advantage and Commander in depth.',
  },
  {
    date: '2026-11-25',
    pt: 'Nova trilha "Aprender a jogar" (no rodapé): sete lições curtas para quem nunca jogou Magic, com o progresso salvo na conta e três conquistas para quem fizer a trilha.',
    en: 'New "Learn to play" path (in the footer): seven short lessons for anyone new to Magic, with progress saved to your account and three achievements for completing it.',
  },
  {
    date: '2026-12-09',
    pt: 'Nova trilha "Cenários de batalha" em Aprender a jogar: ler a mesa, atacar ou segurar, truques de combate, remoção e limpa-mesa, com cinco desafios de situações de mesa.',
    en: 'New "Battle scenarios" path in Learn to play: reading the board, attacking or holding back, combat tricks, removal and board wipes, with five table-situation challenges.',
  },
  {
    date: '2026-11-25',
    pt: 'Novo bloco "Commander para iniciantes" em "Aprender a jogar": comandante, identidade de cor, a mesa com várias pessoas, Rule 0 e brackets, com uma conquista para quem concluir.',
    en: 'New "Commander for beginners" part in "Learn to play": the commander, color identity, the multiplayer table, Rule 0 and brackets, with an achievement for completing it.',
  },
  {
    date: '2026-12-03',
    pt: 'Novo tipo de jogo: Duel Commander (1×1), também para o DC500. A análise usa as regras e a lista de banidas dele, e a página do deck mostra se ele cabe no teto de R$ 500.',
    en: 'New game type: Duel Commander (1v1), also for DC500. The analysis uses its rules and banned list, and the deck page shows whether it fits the R$ 500 cap.',
  },
  {
    date: '2026-11-20',
    pt: 'O aviso do resumo da noite no celular agora dá as boas-vindas a quem jogou a primeira partida com o grupo, e o perfil de outra pessoa no app mostra o placar entre vocês.',
    en: 'The night recap notification on your phone now welcomes whoever played their first game with the group, and someone else’s profile in the app shows the score between you two.',
  },
  {
    date: '2026-11-25',
    pt: 'O convite do grupo agora oferece "Aprender a jogar", e quem conclui o básico e ainda não jogou aparece no grupo como pronto para a primeira mesa.',
    en: 'Group invites now offer "Learn to play", and whoever completes the basics and hasn’t played yet shows up in the group as ready for the first table.',
  },
  {
    date: '2026-12-09',
    pt: 'O fundo com a faixa de luz ficou mais bonito: agora ele é desenhado pela placa de vídeo, com brilho de verdade no tema escuro.',
    en: 'The background light ribbon looks better: it is now drawn by the graphics card, with a real glow in the dark theme.',
  },
  {
    date: '2026-11-27',
    pt: 'O glossário de palavras-chave chegou ao app: em "Aprender a jogar" e no botão do centro do modo mesa, sem sair da partida.',
    en: 'The keyword glossary is now in the app: in "Learn to play" and in table mode’s center button, without leaving the game.',
  },
  {
    date: '2026-12-09',
    pt: 'O glossário ganhou 24 mecânicas que aparecem muito nos decks: proeza, reforço, reciclar, convocar, tempestade, infectar, veneno, tesouro, monarca, descobrir, explorar, parceiro e outras.',
    en: 'The glossary has 24 new mechanics common in decks: prowess, kicker, cycling, convoke, storm, infect, poison, treasure, monarch, discover, explore, partner and more.',
  },
  {
    date: '2026-11-20',
    pt: 'O link da retrospectiva do mês agora abre só aquele mês: quem recebe o de outubro não vê os outros meses do grupo. Na loja, quem não é da equipe vê só o primeiro nome de quem joga o torneio.',
    en: 'The monthly recap link now opens only that month: whoever gets October’s can’t see the group’s other months. In stores, people outside the staff see only the first name of tournament players.',
  },
  {
    date: '2026-12-02',
    pt: 'O modo mesa ganhou destaque no topo do encontro, com as partidas que estão acontecendo e quem está em cada uma; quem joga pode retomar a partida em qualquer aparelho.',
    en: 'Table mode now has a highlight at the top of the meetup, with the games in progress and who is in each one; players can resume their game on any device.',
  },
  {
    date: '2026-12-10',
    pt: 'O modo mesa ganhou o portal: ao começar a partida, a mesa escurece e um túnel de cartas se abre nas cores dos jogadores; quando sobra um só, ele explode da área do vencedor.',
    en: "Table mode got the portal: when the game starts, the table dims and a tunnel of cards opens in the players' colors; when one player is left, it bursts from the winner's area.",
  },
  {
    date: '2026-12-10',
    pt: 'O orbe agora acompanha a rolagem: quando o menu do topo sai da tela, ele aparece no canto e abre o menu e os links do rodapé.',
    en: 'The orb now follows you as you scroll: when the top menu leaves the screen, it shows up in the corner and opens the menu and the footer links.',
  },
  {
    date: '2026-12-10',
    pt: 'O orbe de mana agora mora ao lado do logotipo, no site e no app: fica calmo e se agita enquanto algo carrega.',
    en: 'The mana orb now lives next to the logo, on the website and in the app: it stays calm and swirls while something loads.',
  },
  {
    date: '2026-11-19',
    pt: 'O painel e a página do encontro abrem mais rápido no celular: a arte do destaque passou a carregar primeiro.',
    en: 'The dashboard and meetup pages open faster on phones: the highlight art now loads first.',
  },
  {
    date: '2026-12-02',
    pt: 'O rodapé agora é o mesmo em todo o site, com todos os links (inclusive na Ajuda, que também mostra o contato).',
    en: 'The footer is now the same across the site, with every link (including on Help, which also shows the contact).',
  },
  {
    date: '2026-11-27',
    pt: 'O site não "treme" mais ao trocar de seção pelo menu: os itens e o conteúdo ficam no lugar.',
    en: 'The site no longer "shakes" when you switch sections from the menu: items and content stay in place.',
  },
  {
    date: '2026-12-09',
    pt: 'Oito conquistas novas de coleção: 100 e 500 cópias, cartas de 10 e 25 edições, 10 foils, as cinco cores, a mesma carta em 3 edições e 20 lendárias.',
    en: 'Eight new collection achievements: 100 and 500 copies, cards from 10 and 25 sets, 10 foils, all five colors, the same card in 3 sets and 20 legendaries.',
  },
  {
    date: '2026-11-27',
    pt: 'Página do grupo em abas: "Grupo" e "Locais". Criar um grupo novo ou entrar em outro agora fica em Configurações → Grupos.',
    en: 'The group page now has tabs: "Group" and "Places". Creating a new group or joining another one is now under Settings → Groups.',
  },
  {
    date: '2026-11-26',
    pt: 'Página inicial nova: mostra o app de verdade e responde às dúvidas mais comuns. A metodologia da análise ganhou página própria.',
    en: 'A new home page: it shows the real app and answers common questions. The analysis methodology has its own page.',
  },
  {
    date: '2026-12-10',
    pt: 'Painel mais compacto no computador: o pódio fica ao lado do desafio do dia e as outras seções, em pares. Menos rolagem para ver tudo.',
    en: 'A more compact Dashboard on computers: the podium sits next to the daily challenge and the other sections come in pairs. Less scrolling to see everything.',
  },
  {
    date: '2026-12-10',
    pt: 'Procuro / Tenho: cada deck mostra as cartas que faltam (proxies e, nos rascunhos, o que você não tem) e quem do grupo tem uma cópia livre. Participar é opcional. No site e no app.',
    en: 'Wanted / Have: each deck shows the cards it’s missing (proxies and, in drafts, what you don’t own) and who in your group has a free copy. Taking part is optional. On the website and in the app.',
  },
  {
    date: '2026-11-18',
    pt: 'Quando alguém chama você para o próximo encontro, o convite também aparece no sino de notificações.',
    en: 'When someone invites you to the next meetup, the invite also shows up in the notifications bell.',
  },
  {
    date: '2026-11-26',
    pt: 'Ranking explicado: o botão ⓘ ao lado do título mostra como os pontos são contados e como funciona o desempate (site e app).',
    en: 'The ranking explained: the ⓘ button next to the title shows how points are counted and how ties are broken (site and app).',
  },
  {
    date: '2026-12-10',
    pt: 'Rating (ELO) no Ranking: um número para cada pessoa e cada deck que mostra como vêm jogando contra quem estava na mesa, com a explicação na tela. A ordem do ranking continua pelos pontos.',
    en: 'Rating (ELO) in the Ranking: a number for each person and deck showing how they’ve been doing against whoever was at the table, explained on screen. The ranking is still ordered by points.',
  },
  {
    date: '2026-11-19',
    pt: 'Recordes do grupo: vitória mais rápida, partida mais longa, maior sequência e mais, além da cara do grupo (cores e comandantes).',
    en: 'Group records: fastest win, longest game, longest streak and more, plus the group’s identity (colors and commanders).',
  },
  {
    date: '2026-12-10',
    pt: 'Regras de uma carta no modo mesa: o texto em português, cada habilidade separada em condição e efeito, as palavras-chave explicadas e as decisões oficiais.',
    en: 'Card rules in table mode: the text, each ability split into condition and effect, the keywords explained and the official rulings.',
  },
  {
    date: '2026-12-10',
    pt: 'Retrospectiva de cada pessoa ("O seu ano"): as suas partidas, o deck e as cores do ano e o seu rival em todos os grupos, com uma imagem para compartilhar.',
    en: 'Each person’s year in review ("Your year"): your games, the deck and colors of the year and your rival across all groups, with an image to share.',
  },
  {
    date: '2026-11-19',
    pt: 'Retrospectiva do mês: todo dia 1, o seu grupo recebe o resumo do mês que passou, com o destaque, as estreias, os recordes que caíram e o duelo do mês, pronto para compartilhar.',
    en: 'Monthly recap: on the 1st of each month, your group gets a recap of the month before, with the player of the month, first-timers, records that fell and the duel of the month, ready to share.',
  },
  {
    date: '2026-11-19',
    pt: 'Rivalidades no painel: seu maior rival e o seu freguês no grupo, e o placar entre vocês no perfil de cada pessoa.',
    en: 'Rivalries on the dashboard: your biggest rival and your favorite target in the group, plus your head-to-head score on each person’s profile.',
  },
  {
    date: '2026-11-19',
    pt: 'Saiu da lista de espera de um evento de loja? O aviso chega no sino, com o link para o evento.',
    en: 'Moved off a store event’s waitlist? The notice arrives in the bell, with a link to the event.',
  },
  {
    date: '2026-11-27',
    pt: 'Sete desafios novos para quem já joga e três conquistas: "Além do básico", "Desafios de quem já joga" e "Mestre da trilha".',
    en: 'Seven new challenges for players who already play and three achievements: "Beyond the basics", "Challenges for players" and "Path master".',
  },
  {
    date: '2026-11-20',
    pt: 'Siga as suas lojas: em "Seguir loja", os eventos novos e os avisos delas chegam no sino e no celular. A equipe da loja manda avisos curtos para quem segue.',
    en: 'Follow your stores: with "Follow store", their new events and notices arrive in your bell and on your phone. The store team sends short notices to followers.',
  },
  {
    date: '2026-12-09',
    pt: 'Símbolos de mana no meio do texto (texto da carta, lições) ficam alinhados com as letras.',
    en: 'Mana symbols inside text (card text, lessons) now line up with the letters.',
  },
  {
    date: '2026-12-02',
    pt: 'Telão ao vivo: o modo mesa de cada mesa do torneio manda a vida, o veneno e o dano de comandante, e o telão mostra os números mudando.',
    en: 'Live big screen: table mode on each tournament table sends life, poison and commander damage, and the big screen shows the numbers as they change.',
  },
  {
    date: '2026-12-02',
    pt: 'Telão do torneio: em "Abrir telão", uma tela para projetar no evento, com o caminho do torneio, a classificação e uma mesa por vez em destaque.',
    en: 'Tournament big screen: "Open big screen" gives a page to project at the event, with the tournament path, the standings and one featured table at a time.',
  },
  {
    date: '2026-12-10',
    pt: 'Telas vazias ganharam gravuras arcanas: desenhos de linha fina do assunto (decks, encontros, ranking, torneios, coleção) que se desenham ao aparecer, no site e no app.',
    en: 'Empty screens got arcane engravings: fine-line drawings of the topic (decks, meetups, ranking, tournaments, collection) that draw themselves in, on the website and in the app.',
  },
  {
    date: '2026-11-25',
    pt: 'Tokens e emblemas ganharam categoria própria na lista do deck: não ficam mais em "Talvez" e não contam no total de cartas nem na sua coleção.',
    en: 'Tokens and emblems now have their own section in the deck list: they no longer sit in "Maybe" and don’t count in the card total or your collection.',
  },
  {
    date: '2026-12-03',
    pt: 'Torneio de loja: quem está na mesa abre o modo mesa no próprio celular, pela página do evento, e a vida aparece no telão (convidados sem conta já entram na mesa).',
    en: 'Store tournaments: anyone at the table can open table mode on their own phone from the event page, and life shows on the big screen (guests without an account are already at the table).',
  },
  {
    date: '2026-11-19',
    pt: 'Torneio do grupo com link público: quem não é do grupo acompanha rodadas, mesas e classificação ao vivo, sem entrar e vendo só o primeiro nome de cada pessoa.',
    en: 'Group tournaments get a public link: people outside the group follow rounds, tables and standings live, without signing in and seeing only first names.',
  },
  {
    date: '2026-11-19',
    pt: 'Torneios com top cut: depois do suíço, os melhores seguem em eliminação (top 4 ou 8 no um contra um; top 4, 10 ou 16 em pods) até a final, e o campeão aparece no topo da página.',
    en: 'Tournaments with a top cut: after the Swiss rounds, the best go on to elimination (top 4 or 8 in one-on-one; top 4, 10 or 16 in pods) up to the final, and the champion shows at the top of the page.',
  },
  {
    date: '2026-11-20',
    pt: 'Torneios de um contra um ganham eliminação dupla: quem perde a primeira vez vai para a chave dos perdedores e ainda pode chegar à grande final.',
    en: 'One-on-one tournaments get double elimination: lose once and you go to the losers bracket, with a path back to the grand final.',
  },
  {
    date: '2026-11-19',
    pt: 'Torneios de um contra um ganham eliminação simples (chave sorteada, quem perde sai) e todos contra todos (cada um enfrenta todos), além do suíço.',
    en: 'One-on-one tournaments get single elimination (random bracket, lose and you’re out) and round robin (everyone plays everyone), besides Swiss.',
  },
  {
    date: '2026-11-19',
    pt: 'Torneios nos eventos de loja: a loja começa com quem fez check-in (convidados também) e todo mundo acompanha mesas e classificação ao vivo na página do evento.',
    en: 'Tournaments at store events: the store starts with everyone who checked in (guests too), and anyone can follow tables and standings live on the event page.',
  },
  {
    date: '2026-11-19',
    pt: 'Torneios também no app, e um aviso no sino a cada rodada com a sua mesa (ou o bye) e quando o torneio termina.',
    en: 'Tournaments in the app too, plus a bell notice every round with your table (or bye) and when the tournament ends.',
  },
  {
    date: '2026-12-09',
    pt: 'Trocar de comandante: na janela de uma carta que pode comandar o deck, "Tornar comandante" troca o atual (que volta ao deck) ou, com Partner e afins, junta os dois.',
    en: 'Change commanders: in the window of a card that can lead the deck, "Make commander" swaps the current one (who goes back to the deck) or, with Partner and the like, pairs them.',
  },
  {
    date: '2026-11-19',
    pt: 'Trocar de página ficou mais responsivo: o item do menu reage na hora do toque e a página nova mostra onde o conteúdo vai aparecer enquanto carrega.',
    en: 'Switching pages feels faster: the menu item reacts right when you tap it, and the new page shows where content will appear while it loads.',
  },
];

/** Entradas depois do dia `after` (exclusive) até `until` (inclusive), em AAAA-MM-DD. */
export function changelogSince(
  entries: readonly ChangelogEntry[],
  after: string,
  until: string,
): ChangelogEntry[] {
  // O arquivo fica em ordem alfabética (ver acima); o rascunho sai em ordem de data.
  return entries
    .filter((e) => e.date > after && e.date <= until)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/** Título e texto do rascunho (texto simples, uma novidade por linha). */
export function changelogDraft(
  entries: readonly ChangelogEntry[],
  locale: 'pt-BR' | 'en' = 'pt-BR',
) {
  return {
    title: locale === 'en' ? 'This week’s news' : 'Novidades da semana',
    body: entries.map((e) => `• ${locale === 'en' ? e.en : e.pt}`).join('\n'),
  };
}
