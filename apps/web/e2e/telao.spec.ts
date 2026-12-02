import { expect, test } from '@playwright/test';
import { createDb } from '@boramarcar/db';
import { AUTH_STATE } from './support/global-setup';
import { E2E_IDS } from './support/seed';

/** Telão do torneio (9.6): público, para projetar no evento. */
test.describe('telão do torneio', () => {
  test('caminho, classificação e mesa em destaque, com pausa; link na página pública', async ({
    page,
  }) => {
    await page.goto(`/torneio/${E2E_IDS.tournament}`);
    await expect(page.getByRole('link', { name: /Abrir telão/ })).toHaveAttribute(
      'href',
      `/torneio/${E2E_IDS.tournament}/telao`,
    );

    await page.goto(`/torneio/${E2E_IDS.tournament}/telao`);
    await expect(page.getByRole('heading', { level: 1, name: 'Copa de Modern' })).toBeVisible();
    await expect(page.getByText('Rodada 1 de 3')).toBeVisible();

    // Caminho: rodada 1 com as duas mesas; na mesa 2, Caio venceu (2 x 1); as próximas, vazias.
    const path = page.getByRole('region', { name: 'Caminho do torneio' });
    await expect(path.getByRole('heading', { name: 'Rodada 1' })).toBeVisible();
    await expect(path.getByRole('heading', { name: 'Rodada 3' })).toBeVisible();
    await expect(path.getByRole('listitem').filter({ hasText: /^Caio/ })).toContainText('Venceu');

    // Classificação: todos os inscritos (outros testes podem ter registrado resultados antes).
    const standings = page.getByRole('region', { name: 'Classificação' });
    await expect(standings.getByRole('row')).toHaveCount(5);

    // Destaque: primeiro a mesa em jogo (mesa 1); a pausa segura a troca.
    const pause = page.getByRole('button', { name: 'Pausar a troca de mesas' });
    await pause.click();
    await expect(page.getByRole('button', { name: 'Retomar a troca de mesas' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    const featured = page.getByRole('region', { name: /^Mesa \d$/ });
    const name = await featured.getAttribute('aria-labelledby');
    await expect(featured).toContainText(/(Em jogo|Terminou) · 1 de 2/);
    const shown = await page.locator(`[id="${name}"]`).textContent();
    // Pausado: a mesa não troca.
    await page.waitForTimeout(9000);
    await expect(page.getByRole('region', { name: shown! })).toBeVisible();
  });
});

test.describe('telão ao vivo (etapa 2)', () => {
  test.use({ storageState: AUTH_STATE });

  test('a mesa manda a vida pelo modo mesa e o telão mostra', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados: só no desktop');
    const res = await page.request.put(
      `/api/v1/tournaments/${E2E_IDS.tournament}/tables/e2e-table-1/live`,
      {
        data: {
          seats: [
            {
              entrantId: 'e2e-entrant-1',
              life: 17,
              poison: 3,
              commanderDamage: 0,
              commanders: [],
              out: null,
            },
            {
              entrantId: 'e2e-entrant-2',
              life: 9,
              poison: 0,
              commanderDamage: 0,
              commanders: [],
              out: 'conceded',
            },
          ],
        },
      },
    );
    expect(res.ok()).toBe(true);
    const { saved } = (await res.json()) as { saved: boolean };
    test.skip(!saved, 'outro teste já registrou o resultado da mesa 1');

    await page.goto(`/torneio/${E2E_IDS.tournament}/telao`);
    await page.getByRole('button', { name: 'Pausar a troca de mesas' }).click();
    const featured = page.getByRole('region', { name: 'Mesa 1' });
    await expect(featured).toContainText('Vida: 17');
    await expect(featured).toContainText('Veneno: 3');
    await expect(featured).toContainText('Concedeu');
  });
});

test.describe('torneio de loja: modo mesa no celular de quem joga', () => {
  test.use({ storageState: AUTH_STATE });

  test('sem encontro de grupo: abre pela página do evento, com o convidado na mesa, e manda a vida ao telão', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados: só no desktop');
    // O modo mesa vale para pods ou melhor de 1; o torneio do seed é melhor de 3.
    const { pool } = createDb(process.env.E2E_DATABASE_URL!, { max: 1 });
    await pool.query(`update tournaments set best_of = 1 where id = 'e2e-store-tournament'`);
    try {
      await page.goto(`/lojas/${E2E_IDS.store}/eventos/${E2E_IDS.storeTournamentEvent}`);
      await page.getByRole('link', { name: /Abrir no modo mesa/ }).click();
      await expect(page).toHaveURL(/\/torneio\/e2e-store-tournament\/mesa\/e2e-store-table-1$/);
      // Jogadores da mesa já definidos, inclusive o convidado sem conta.
      await expect(page.getByText('Zé da Loja').first()).toBeVisible();
      const live = page.waitForResponse(
        (r) => r.url().endsWith('/tables/e2e-store-table-1/live') && r.request().method() === 'PUT',
      );
      await page.getByRole('button', { name: 'Começar' }).click();
      const res = await live;
      expect(res.ok()).toBe(true);
      expect(await res.json()).toEqual({ saved: true });
    } finally {
      await pool.query(`update tournaments set best_of = 3 where id = 'e2e-store-tournament'`);
      await pool.end();
    }
  });
});
