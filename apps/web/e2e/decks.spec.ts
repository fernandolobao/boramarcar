import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Locator } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';
import { E2E_IDS } from './support/seed';
import { pick } from './support/select';

/**
 * Escolhe uma aba da análise. As abas (React Aria) só respondem depois da hidratação: num CI lento,
 * o primeiro clique pode acontecer antes. Repete até a aba ficar selecionada.
 */
async function chooseTab(tab: Locator) {
  await expect(async () => {
    await tab.click();
    await expect(tab).toHaveAttribute('aria-selected', 'true', { timeout: 1_000 });
  }).toPass({ timeout: 15_000 });
}

test.describe('deck', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('curva de mana desenha barras com altura proporcional', async ({ page }) => {
    // A curva fica na aba "Mana" da análise.
    await page.goto(`/decks/${E2E_IDS.deck}?aba=mana`);
    const curve = page.getByRole('list', { name: 'Curva de mana' });
    await expect(curve.getByRole('listitem', { name: 'Custo 1: 1 carta' })).toBeVisible();
    await expect(curve.getByRole('listitem', { name: 'Custo 3: 1 carta' })).toBeVisible();

    const height = async (bucket: string) =>
      (await page.getByTestId(`curve-bar-${bucket}`).boundingBox())?.height ?? 0;
    // Deck semeado: Sol Ring (1) e Cultivate (3) — as duas barras cheias, as demais vazias.
    expect(await height('1')).toBeGreaterThan(100);
    expect(await height('3')).toBeCloseTo(await height('1'), 0);
    expect(await height('2')).toBe(0);
  });

  test('lista de decks em cartões com capa e um único link por deck', async ({ page }) => {
    await page.goto('/decks');
    // O primeiro item é o cartão; no fim da página, o resumo do que falta (17.5) também cita o deck.
    const deck = page.getByRole('listitem').filter({ hasText: 'Omnath Ramp' }).first();
    await expect(deck.getByRole('link')).toHaveCount(1);
    await expect(deck.getByText('Commander', { exact: true })).toBeVisible();
    await expect(deck.getByText('Omnath, Locus of Mana')).toBeVisible();
    await expect(deck.getByText('Identidade de cor: Verde')).toBeAttached();
    // Nota e bracket no lugar das proxies.
    await expect(deck.getByText(/^Nota \d+$/)).toBeVisible();
    await expect(deck.getByText(/^Bracket (1–2|3|4–5)$/)).toBeVisible();
    await expect(deck.getByText(/prox/)).toHaveCount(0);
    // O cartão inteiro é clicável (o link cobre a área com ::after).
    const box = await deck.boundingBox();
    await page.mouse.click(box!.x + box!.width / 2, box!.y + 20);
    await expect(page).toHaveURL(new RegExp(`/decks/${E2E_IDS.deck}$`));
    // Fora da navegação principal há "Voltar", que volta para a página anterior.
    await page.getByRole('link', { name: 'Voltar', exact: true }).click();
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.getByRole('link', { name: 'Voltar', exact: true })).toHaveCount(0);
    const missing = page.getByRole('region', { name: 'O que falta nos seus decks' });
    // Quem ninguém do grupo tem fica recolhido: abre a lista e vê o deck.
    await expect(missing.getByText(/^Faltam? \d+ cartas?/)).toBeVisible();
    await missing.locator('summary').click();
    await expect(missing.getByRole('link', { name: 'Omnath Ramp' }).first()).toBeVisible();
  });

  test('Voltar sem página anterior leva à página mãe', async ({ page }) => {
    await page.goto(`/decks/${E2E_IDS.deck}/imprimir`);
    await page.getByRole('link', { name: 'Voltar', exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/decks/${E2E_IDS.deck}$`));
  });

  test('cartas em modo visual e lista; ampliar abre diálogo que fecha com Esc', async ({
    page,
  }) => {
    await page.goto(`/decks/${E2E_IDS.deck}`);
    await expect(page.getByRole('img', { name: 'Omnath, Locus of Mana' })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Terrenos (36)' })).toBeVisible();

    const zoom = page.getByRole('button', { name: 'Ver e editar Cultivate' });
    await zoom.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'Cultivate' });
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(zoom).toBeFocused();

    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Lista', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    // Sol Ring é proxy: aparece também em "O que falta neste deck" (17.5), antes das cartas.
    const missing = page.getByRole('region', { name: 'O que falta neste deck' });
    await missing.locator('summary').click();
    await expect(missing.getByRole('button', { name: /^Sol Ring/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Sol Ring/ }).last()).toBeVisible();
  });

  test('rascunho aponta cartas livres na coleção; publicar pergunta carta a carta', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'chromium', 'cria dados: só no desktop');
    // Duas Sol Ring a mais na coleção (sem uso em outro deck) e um rascunho com uma Sol Ring.
    await page.request.post('/api/v1/collection', {
      data: { name: 'Sol Ring', scryfallId: 'e2e-sol', quantity: 2, foil: false },
    });
    const created = await page.request.post('/api/v1/decks', {
      data: { kind: 'text', name: 'Rascunho com coleção E2E', text: '1 Sol Ring', draft: true },
    });
    const { deck } = (await created.json()) as { deck: { id: string } };
    await page.goto(`/decks/${deck.id}`);
    await expect(page.getByText(/livres? na coleção/).first()).toBeAttached();
    await page.getByRole('button', { name: 'Publicar deck' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('radio', { name: 'Usar a da coleção' })).toBeChecked();
    // A lista de edições abre por cima do diálogo modal e dá para escolher (antes abria atrás dele).
    await dialog.getByRole('button', { name: /Edição da coleção$/ }).click();
    const option = page.getByRole('listbox').getByRole('option').first();
    await expect(option).toBeVisible();
    await option.click();
    await expect(page.getByRole('listbox')).toBeHidden();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Publicar com estas escolhas' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Deck publicado' })).toBeVisible();
  });

  test('editor: proxies parciais e lista exportada', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados compartilhados: só no desktop');
    await page.goto(`/decks/${E2E_IDS.deck}`);
    // Editar é no diálogo da carta (visualização e edição unificadas).
    await page.getByRole('button', { name: 'Ver e editar Forest' }).click();
    const dialog = page.getByRole('dialog', { name: 'Forest' });
    const proxies = dialog.getByRole('textbox', { name: 'Cópias proxy' });
    await proxies.fill('5');
    await proxies.press('Enter');
    await expect(page.getByText('Forest salva.')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(page.getByText('5 proxies', { exact: true })).toBeVisible();

    const exported = await page.request.get(`/api/v1/decks/${E2E_IDS.deck}/export?format=proxies`);
    expect(await exported.text()).toContain('31 Forest\n5 Forest #proxy');
  });

  test('análise: funções, bracket, base de mana e mão inicial', async ({ page }) => {
    await page.goto(`/decks/${E2E_IDS.deck}`);
    // Análise em abas: "Visão geral" abre por padrão; a aba fica no endereço.
    const tabs = page.getByRole('tablist', { name: 'Partes da análise' });
    await expect(tabs.getByRole('tab', { name: /Visão geral/ })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await expect(page.getByRole('heading', { name: 'Funções das cartas' })).toHaveCount(0);
    await chooseTab(tabs.getByRole('tab', { name: 'Funções' }));
    await expect(page).toHaveURL(/aba=funcoes/);
    await expect(page.getByRole('heading', { name: 'Funções das cartas' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /^Ramp/ })).toContainText('meta: 10');
    // Melhore com o que você já tem (17.2): as funções em falta, pela coleção da Ana.
    await page.getByRole('button', { name: 'Procurar na minha coleção' }).click();
    await expect(page.getByRole('heading', { level: 3, name: /^Ramp: \d+ de 10$/ })).toBeVisible();
    await chooseTab(tabs.getByRole('tab', { name: 'Bracket', exact: true }));
    await expect(page.getByRole('heading', { name: 'Bracket estimado' })).toBeVisible();
    await expect(page.getByTestId('deck-bracket')).toHaveText('1–2 · Exhibition ou Core');
    // Lista de progresso: trilha com o deck no 1–2 e um card por critério oficial.
    const trail = page.getByRole('list', { name: 'Trilha dos brackets' });
    await expect(trail.locator('[aria-current="step"]')).toHaveCount(2);
    await expect(
      page.getByRole('meter', { name: /critérios contam para o cálculo/ }),
    ).toBeVisible();
    await expect(page.getByTestId('bracket-item-game_changers')).toHaveAttribute(
      'data-status',
      'clear',
    );
    await expect(page.getByTestId('bracket-item-game_changers')).toContainText(
      'Com mais 1, o deck vai para o Bracket 3.',
    );
    await expect(page.getByTestId('bracket-item-two_card_combo')).toBeVisible();
    await chooseTab(tabs.getByRole('tab', { name: 'Mana' }));
    await expect(page.getByRole('heading', { name: 'Base de mana' })).toBeVisible();
    // Link direto para a aba (ex.: da ajuda) abre nela.
    await page.goto(`/decks/${E2E_IDS.deck}?aba=mao`);
    const drops = page.getByRole('table', { name: 'Ter terreno para jogar em todos os turnos' });
    await expect(drops.getByRole('row')).toHaveCount(5);
    await chooseTab(tabs.getByRole('tab', { name: /Visão geral/ }));
    await expect(page.getByRole('button', { name: 'Atualizar análise' })).toBeVisible();
  });

  test('importa lista colada como Modern e valida pelas regras do formato', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'cria dados: só no desktop');
    await page.goto('/decks/importar');
    await page.getByRole('button', { name: 'Colar lista' }).click();
    await page.getByLabel('Lista de cartas').fill('4 Sol Ring\n20 Forest');
    await page.getByLabel('Nome do deck').fill('Teste Modern');
    await pick(page, 'Tipo de jogo', 'Modern');
    await page.getByRole('button', { name: 'Importar deck' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Teste Modern' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Validação · Modern' })).toBeVisible();
    await expect(page.getByText('O deck tem 24 cartas (mínimo: 60).')).toBeVisible();
    // Nota própria de 60 cartas: interação e consistência no lugar das funções de Commander.
    await expect(page.getByTestId('deck-score')).toBeVisible();
    await expect(page.getByRole('button', { name: /Consistência/ })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bracket estimado' })).toHaveCount(0);
  });

  test('mão inicial: botão abre o teste numa janela; mulligan com carta para o fundo (11.3)', async ({
    page,
  }) => {
    await page.goto(`/decks/${E2E_IDS.deck}?aba=mao`);
    await page.getByRole('button', { name: 'Sortear mão inicial' }).click();
    const dialog = page.getByRole('dialog', { name: 'Testar a mão inicial' });
    await dialog.getByRole('button', { name: 'Comprar mão inicial' }).click();
    await expect(dialog.getByRole('listitem')).toHaveCount(7);
    await dialog.getByRole('button', { name: 'Mulligan' }).click();
    await dialog
      .getByRole('listitem')
      .first()
      .getByRole('button', { name: /no fundo/ })
      .click();
    await dialog.getByRole('button', { name: 'Manter com 6 cartas' }).click();
    await expect(dialog.getByRole('listitem')).toHaveCount(6);
    await expect(dialog.getByRole('status')).toContainText('depois de 1 mulligan');
    // Tocar numa carta amplia para ler; Esc fecha e volta para a mão.
    await dialog
      .getByRole('button', { name: /^Ampliar / })
      .first()
      .click();
    const zoom = page.getByRole('dialog').last();
    await expect(zoom.getByRole('button', { name: 'Fechar' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog.getByRole('listitem')).toHaveCount(6);
  });

  test('folha de proxies em PDF', async ({ page }) => {
    await page.goto(`/decks/${E2E_IDS.deck}`);
    await page.getByRole('button', { name: /Opções do deck/ }).click();
    await page.getByRole('menuitem', { name: /Imprimir proxies/ }).click();
    const link = page.getByRole('dialog').getByRole('link', { name: 'Baixar PDF pronto' });
    await expect(link).toHaveAttribute('href', /which=proxies&page=a4/);
    const response = await page.request.get((await link.getAttribute('href'))!);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toBe('application/pdf');
    expect((await response.body()).subarray(0, 5).toString()).toBe('%PDF-');
  });

  test('modo lista: colunas alinhadas entre os grupos', async ({ page }) => {
    await page.goto(`/decks/${E2E_IDS.deck}`);
    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    const lefts = await page
      .locator('section[aria-labelledby="deck-cards-title"] table tbody tr')
      .evaluateAll((rows) =>
        rows.map((r) =>
          [...r.querySelectorAll('td')].map((td) => Math.round(td.getBoundingClientRect().left)),
        ),
      );
    expect(lefts.length).toBeGreaterThan(3);
    for (const row of lefts) expect(row).toEqual(lefts[0]);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      page.viewportSize()!.width,
    );
  });

  test('folha para imprimir pelo navegador: cartas em tamanho real com imagem', async ({
    page,
  }) => {
    await page.goto(`/decks/${E2E_IDS.deck}`);
    // Imprimir fica no menu "Opções do deck" (canto do topo) e abre numa janela.
    await page.getByRole('button', { name: /Opções do deck/ }).click();
    await page.getByRole('menuitem', { name: /Imprimir proxies/ }).click();
    const dialog = page.getByRole('dialog', { name: 'Imprimir proxies' });
    // Rádio do React Aria: o input fica escondido sob o rótulo, que recebe o clique.
    await dialog.getByLabel('O deck todo').check({ force: true });
    await dialog.getByRole('link', { name: 'Abrir folha para imprimir' }).click();
    await expect(page).toHaveURL(/imprimir\?which=all&page=a4/);
    await expect(page.getByRole('heading', { level: 1, name: 'Imprimir proxies' })).toBeVisible();
    const sheet = page.getByRole('region', { name: 'Página 1 de 5' });
    await expect(sheet).toBeVisible();
    const card = sheet.getByRole('img', { name: 'Omnath, Locus of Mana' });
    await expect(card).toHaveAttribute('src', /cards\.scryfall\.io\/large\//);
    // 63 mm na tela (96 dpi): ~238 px.
    const box = (await card.locator('..').boundingBox())!;
    expect(box.width).toBeCloseTo((63 / 25.4) * 96, 0);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByRole('navigation', { name: 'Navegação principal' })).toBeHidden();
  });
});

test.describe('compartilhar deck público', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('só aparece em deck público, com link, copiar, QR Code e WhatsApp', async ({ page }) => {
    const deck = `/decks/${E2E_IDS.deck}`;
    await page.goto(deck);
    await expect(page.getByText('Compartilhar deck')).toHaveCount(0);
    const set = (visibility: string) =>
      page.request.patch(`/api/v1/decks/${E2E_IDS.deck}`, { data: { visibility } });
    expect((await set('public')).ok()).toBe(true);
    try {
      await page.reload();
      await page.getByText('Compartilhar deck').click();
      await expect(page.getByRole('textbox', { name: 'Link do deck' })).toHaveValue(
        new RegExp(`${deck}$`),
      );
      await expect(page.getByRole('button', { name: 'Copiar link' })).toBeVisible();
      await expect(page.getByRole('img', { name: /QR Code do deck/ })).toBeVisible();
      await expect(page.getByRole('link', { name: 'Baixar QR Code' })).toBeVisible();
      await expect(page.getByRole('link', { name: /WhatsApp/ })).toBeVisible();
    } finally {
      await set('group');
    }
  });

  test('deck do zero começa como rascunho; publicar põe as cartas na coleção (11.1 e 11.2)', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'chromium', 'cria dados: só no desktop');
    await page.goto('/decks');
    await page.getByRole('link', { name: 'Novo deck' }).click();
    await expect(page).toHaveURL(/\/decks\/novo$/);
    // Todos os formatos; o comandante só aparece nos que têm comandante.
    await expect(page.getByRole('combobox', { name: /Comandante/ })).toBeVisible();
    await pick(page, 'Tipo de jogo', 'Pauper');
    await expect(page.getByRole('combobox', { name: /Comandante/ })).toHaveCount(0);
    await pick(page, 'Tipo de jogo', 'Commander');
    await page.getByLabel('Nome do deck').fill('Ideia de rascunho E2E');
    await expect(page.getByRole('checkbox', { name: 'Começar como rascunho' })).toBeChecked();
    await page.getByRole('button', { name: 'Criar deck' }).click();
    await expect(
      page.getByRole('heading', { level: 1, name: 'Ideia de rascunho E2E' }),
    ).toBeVisible();
    await expect(page.getByText('Este deck é um rascunho')).toBeVisible();
    // Rascunho é privado: a visibilidade fica travada em "Editar deck".
    await page.getByRole('button', { name: /Opções do deck/ }).click();
    await page.getByRole('menuitem', { name: /Editar deck/ }).click();
    const edit = page.getByRole('dialog', { name: 'Editar deck' });
    await expect(edit.getByRole('radio', { name: /^Privado/ })).toBeChecked();
    await expect(edit.getByRole('radio', { name: /^Público/ })).toBeDisabled();
    await edit.getByRole('button', { name: 'Fechar' }).click();
    // Publicar pergunta quem vê o deck.
    await page.getByRole('button', { name: 'Publicar deck' }).click();
    const publish = page.getByRole('dialog', { name: 'Publicar deck' });
    await publish.getByRole('radio', { name: /^Público/ }).check({ force: true });
    await publish.getByRole('button', { name: 'Publicar com estas escolhas' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Deck publicado' })).toBeVisible();
    await expect(page.getByText('Público', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('Este deck é um rascunho')).toHaveCount(0);
  });
});

test.describe('histórico do deck', () => {
  test.use({ storageState: AUTH_STATE });

  test('cada mudança vira versão com o que mudou e os números; dá para voltar (só o dono)', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados: só no desktop');
    // Deck só deste teste: sem histórico no seed, a primeira edição guarda como ele estava.
    const deck = E2E_IDS.historyDeck;
    const put = await page.request.put(`/api/v1/decks/${deck}/lines`, {
      data: { name: 'Forest', board: 'mainboard', quantity: 18, proxies: 0 },
    });
    expect(put.ok()).toBe(true);

    await page.goto(`/decks/${deck}?aba=historico`);
    const history = page.getByRole('tabpanel', { name: 'Histórico' });
    const versions = history
      .getByRole('listitem')
      .filter({ has: page.getByRole('heading', { level: 3 }) });
    await expect(versions).toHaveCount(2);
    // A mais nova primeiro, marcada como atual, com a mudança e os números com a diferença.
    await expect(versions.first()).toContainText('Atual');
    await expect(versions.first()).toContainText('Forest: 20 → 18');
    await expect(versions.first()).toContainText('19 (−2)');
    await expect(versions.nth(1)).toContainText('Como estava antes do histórico');
    await expect(versions.nth(1)).toContainText('Lista inicial com 21 cartas.');

    // Volta para a anterior: confirmação em dois cliques; vira uma versão nova.
    await versions
      .nth(1)
      .getByRole('button', { name: /^Voltar para esta versão \(/ })
      .click();
    await versions.nth(1).getByRole('button', { name: 'Confirmar: voltar' }).click();
    await expect(
      page.getByRole('status').filter({ hasText: 'O deck voltou para a versão de' }),
    ).toBeVisible();
    await expect(versions).toHaveCount(3);
    await expect(versions.first()).toContainText('Versão restaurada');
    await expect(versions.first()).toContainText('Forest: 18 → 20');
  });
});

test.describe('Bracket Arcana (flag por e-mail: a Ana tem)', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('seis notas, o porquê e o motor ajustável pela dona', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda o deck: só no desktop');
    await page.goto(`/decks/${E2E_IDS.deck}`);
    await chooseTab(page.getByRole('tab', { name: 'Bracket Arcana' }));
    const panel = page.getByRole('tabpanel', { name: 'Bracket Arcana' });
    await expect(panel.getByRole('heading', { name: 'Motor do deck' })).toBeVisible({
      timeout: 30_000,
    });
    for (const axis of [
      'Velocidade',
      'Força',
      'Interação',
      'Proteção',
      'Resiliência',
      'Consistência',
    ])
      await expect(panel.getByRole('term').filter({ hasText: axis })).toBeVisible();

    // Acessibilidade com o "como chegamos aqui" aberto.
    await panel.locator('summary').first().click();
    const results = await new AxeBuilder({ page })
      .include('[role="tabpanel"]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations.map((v) => v.id)).toEqual([]);

    // A dona escolhe o motor e depois volta ao automático.
    await panel.getByRole('button', { name: 'Ajustar motor' }).click();
    for (const box of await panel.getByRole('checkbox', { checked: true }).all())
      await box.uncheck();
    await panel.getByRole('checkbox', { name: 'Cultivate' }).check();
    await panel.getByRole('button', { name: 'Salvar motor' }).click();
    await expect(panel.getByText('Escolhido por você.')).toBeVisible({ timeout: 30_000 });
    await panel.getByRole('button', { name: 'Ajustar motor' }).click();
    await panel.getByRole('button', { name: 'Voltar ao automático' }).click();
    await expect(panel.getByText('Escolhido por você.')).toBeHidden({ timeout: 30_000 });
  });
});

test.describe('desempenho do deck (17.9)', () => {
  test.use({ storageState: AUTH_STATE });
  test('a página do deck mostra as vitórias contra o esperado', async ({ page }) => {
    await page.goto(`/decks/${E2E_IDS.deck}`);
    const section = page.getByRole('region', { name: 'Desempenho nas partidas' });
    await expect(section).toBeVisible();
    await expect(section.getByText('Vitórias', { exact: true })).toBeVisible();
    await expect(section.getByText('Esperado', { exact: true })).toBeVisible();
    await expect(
      section.getByRole('list', { name: /Resultados das últimas partidas/ }),
    ).toBeVisible();
  });
});
