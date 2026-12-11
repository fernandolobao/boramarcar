import { fillDate } from './support/fill-date';
import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';
import { monthlyKey, personalKey } from './support/monthly-key';
import { E2E_IDS } from './support/seed';
import { pick } from './support/select';

test.describe('ranking e estatísticas', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('filtra por tipo de jogo pelo formulário e mostra as estatísticas', async ({ page }) => {
    await page.goto('/ranking');
    await pick(page, 'Tipo de jogo', 'Two-Headed Giant (2×2)');
    await page.getByRole('button', { name: 'Filtrar' }).click();

    await expect(page).toHaveURL(/tipo=two_headed_giant/);
    await expect(
      page.getByText('Mostrando: Todas as partidas · Two-Headed Giant (2×2)'),
    ).toBeVisible();
    const standings = page.getByRole('table', { name: 'Classificação do grupo Mesa de Quinta' });
    await expect(standings.getByRole('row')).toHaveCount(5);
    await expect(standings.getByRole('row', { name: /Ana Teste/ })).toContainText('1');

    // Destaques com os detalhes registrados (turno 8, 75 min, quem começou venceu).
    await expect(page.getByText('Turno médio em que acaba')).toBeVisible();
    await expect(page.getByText('75 min')).toBeVisible();
    await expect(page.getByText('100% (1 partida)')).toBeVisible();

    // Confronto direto: Ana e Caio eram do mesmo time, então não se enfrentaram.
    const h2h = page.getByRole('table', { name: /Confronto direto/ });
    const anaRow = h2h.getByRole('row', { name: /^Ana Teste/ });
    await expect(anaRow.getByTitle(/Ana Teste contra Bia: 1 vitórias/)).toBeVisible();

    // Tabelas largas rolam e recebem foco pelo teclado.
    const region = page.getByRole('region', { name: 'Confronto direto' });
    await region.focus();
    await expect(region).toBeFocused();
  });

  test('o ⓘ do título explica os pontos e o desempate', async ({ page }) => {
    await page.goto('/ranking');
    const toggle = page.getByRole('button', { name: 'Dica sobre esta tela' });
    // Na primeira visita a dica já vem aberta; fecha e abre pelo botão.
    if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
    const tip = page.getByRole('region', { name: 'Dica' });
    await expect(tip).toContainText('mais vitórias');
    await expect(tip).toContainText('menos partidas');
    await toggle.click();
    await expect(tip).toBeHidden();
  });

  test('admin cria uma temporada e ela aparece no filtro', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados compartilhados: só no desktop');
    await page.goto('/ranking');
    // Pelo teclado: a seção é uma carta da pilha, que se move enquanto a página rola até ela; um
    // clique no meio do movimento só dá foco no resumo, sem abrir.
    const summary = page.getByText('Nova temporada');
    await summary.scrollIntoViewIfNeeded();
    await summary.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByLabel('Nome')).toBeVisible();
    await page.getByLabel('Nome').fill('Temporada E2E');
    await fillDate(page, 'Primeiro dia', '2026-01-01');
    await fillDate(page, 'Último dia', '2026-12-31');
    await page.getByRole('button', { name: 'Criar temporada' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Temporada criada.' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Temporada E2E' })).toBeVisible();
    // A temporada nova aparece como opção do filtro de período.
    await page.getByRole('button', { name: /(^|\s)Período$/ }).click();
    await expect(
      page.getByRole('listbox').getByRole('option', { name: 'Temporada: Temporada E2E' }),
    ).toHaveCount(1);
    await page.keyboard.press('Escape');
  });

  test('recordes do grupo: na própria tela do grupo; o endereço antigo leva até eles', async ({
    page,
  }) => {
    await page.goto('/grupo');
    await expect(page.getByRole('heading', { level: 2, name: 'Recordes' })).toBeVisible();
    await expect(page.getByText('Noite com mais partidas')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'A cara do grupo' })).toBeVisible();
    await page.goto('/grupo/recordes');
    await expect(page).toHaveURL(/\/grupo#recordes$/);
  });

  test('retrospectiva do mês: pelo link com o código, só primeiros nomes e com compartilhar', async ({
    browser,
  }) => {
    const month = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
      month: '2-digit',
    })
      .format(new Date(Date.now() - 7 * 86_400_000))
      .slice(0, 7);
    // Sem login: abre só com o código daquele mês no link.
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    const semCodigo = await page.goto(`/retrospectiva/${E2E_IDS.group}/${month}`);
    expect(semCodigo?.status()).toBe(404);
    await page.goto(
      `/retrospectiva/${E2E_IDS.group}/${month}?k=${monthlyKey(E2E_IDS.group, month)}`,
    );
    await expect(page.getByText('Retrospectiva do mês')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Compartilhar' })).toBeVisible();
    // Nada de e-mail nem nome do grupo no conteúdo da página.
    const main = page.locator('main');
    await expect(main).not.toContainText('@e2e.test');
    await expect(main).not.toContainText('Mesa de Quinta');
    await expect(page.getByRole('link', { name: 'Conhecer o ArcanaKin' })).toBeVisible();
    // Mês inválido: página não encontrada.
    const missing = await page.goto(`/retrospectiva/${E2E_IDS.group}/2026-13`);
    expect(missing?.status()).toBe(404);
    await context.close();
  });

  test('retrospectiva do ano: pelo link com o código, mês a mês e a imagem para compartilhar', async ({
    browser,
  }) => {
    const year = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
    }).format(new Date(Date.now() - 7 * 86_400_000));
    const key = monthlyKey(E2E_IDS.group, year);
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const page = await context.newPage();
    // O código do mês não abre o ano.
    const month = `${year}-01`;
    const wrong = await page.goto(
      `/retrospectiva/${E2E_IDS.group}/${year}?k=${monthlyKey(E2E_IDS.group, month)}`,
    );
    expect(wrong?.status()).toBe(404);
    await page.goto(`/retrospectiva/${E2E_IDS.group}/${year}?k=${key}`);
    await expect(page.getByText('Retrospectiva do ano')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Mês a mês' })).toBeVisible();
    await expect(page.locator('main')).not.toContainText('@e2e.test');
    const image = await page.request.get(`/retrospectiva/${E2E_IDS.group}/${year}/imagem?k=${key}`);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/png');
    const noKey = await page.request.get(`/retrospectiva/${E2E_IDS.group}/${year}/imagem`);
    expect(noKey.status()).toBe(404);
    await context.close();
  });

  test('retrospectiva de cada pessoa: a própria pessoa vê e compartilha; outros só com o código', async ({
    page,
    browser,
  }) => {
    const year = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric',
    }).format(new Date(Date.now() - 7 * 86_400_000));
    // Logada (Ana): vê o próprio ano, com compartilhar e a imagem.
    await page.goto(`/retrospectiva/pessoa/e2e-ana/${year}`);
    await expect(page.getByRole('heading', { level: 1, name: `Ana em ${year}` })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Compartilhar' })).toBeVisible();
    const image = await page.request.get(`/retrospectiva/pessoa/e2e-ana/${year}/imagem`);
    expect(image.status()).toBe(200);
    expect(image.headers()['content-type']).toContain('image/png');
    // A Ana não abre o ano da Bia sem o código.
    const other = await page.goto(`/retrospectiva/pessoa/e2e-bia/${year}`);
    expect(other?.status()).toBe(404);
    // Sem login: só com o código.
    const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
    const anon = await context.newPage();
    const noKey = await anon.goto(`/retrospectiva/pessoa/e2e-ana/${year}`);
    expect(noKey?.status()).toBe(404);
    await anon.goto(`/retrospectiva/pessoa/e2e-ana/${year}?k=${personalKey('e2e-ana', year)}`);
    await expect(anon.getByRole('heading', { level: 1, name: `Ana em ${year}` })).toBeVisible();
    await expect(anon.locator('main')).not.toContainText('@e2e.test');
    await expect(anon.locator('main')).not.toContainText('Mesa de Quinta');
    await context.close();
  });
});
