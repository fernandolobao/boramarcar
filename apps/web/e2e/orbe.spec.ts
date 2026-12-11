import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';

test.use({ storageState: AUTH_STATE });

test.describe('orbe flutuante', () => {
  test('aparece quando o cabeçalho sai da tela e abre a navegação e o rodapé', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/painel');
    await expect(page.getByRole('heading', { name: 'Pódio' })).toBeVisible();
    const orb = page.getByRole('button', { name: 'Abrir o menu' });
    // No topo, o cabeçalho está à vista: sem orbe.
    await expect(orb).toHaveCount(0);

    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(orb).toBeVisible();
    await orb.click();
    const nav = page.getByRole('navigation', { name: 'Navegação principal' }).last();
    // Abrir leva o foco ao primeiro link.
    await expect(nav.getByRole('link', { name: 'Painel' })).toBeFocused();
    await expect(nav.getByRole('link', { name: 'Painel' })).toHaveAttribute('aria-current', 'page');
    const more = page.getByRole('navigation', { name: 'Mais' });
    await expect(more.getByRole('link', { name: 'Ajuda' })).toBeVisible();

    // Esc fecha e o foco volta para o orbe.
    await page.keyboard.press('Escape');
    await expect(more).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Abrir o menu' })).toBeFocused();

    // Navegar pelo painel do orbe.
    await page.getByRole('button', { name: 'Abrir o menu' }).click();
    await page
      .getByRole('navigation', { name: 'Navegação principal' })
      .last()
      .getByRole('link', { name: 'Ranking' })
      .click();
    await expect(page).toHaveURL(/\/ranking$/);
  });

  test('continua no fim da página sem cobrir os links do rodapé', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.goto('/painel');
    // O Painel chega em etapas (esqueleto, depois o conteúdo): rolar antes do conteúdo deixava a
    // página curta e o cabeçalho à vista. Espera o conteúdo e rola até o fim de verdade.
    await expect(page.getByRole('heading', { name: 'Pódio' })).toBeVisible();
    const orb = page.getByRole('button', { name: 'Abrir o menu' });
    await expect(async () => {
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      await expect(orb).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 10_000 });
    const orbBox = (await orb.boundingBox())!;
    for (const link of await page.getByRole('contentinfo').getByRole('link').all()) {
      const box = (await link.boundingBox())!;
      const overlaps =
        box.x < orbBox.x + orbBox.width &&
        box.x + box.width > orbBox.x &&
        box.y < orbBox.y + orbBox.height &&
        box.y + box.height > orbBox.y;
      expect(overlaps, (await link.textContent()) ?? '').toBe(false);
    }
  });
});
