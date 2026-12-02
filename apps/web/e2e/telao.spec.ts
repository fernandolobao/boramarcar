import { expect, test } from '@playwright/test';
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
