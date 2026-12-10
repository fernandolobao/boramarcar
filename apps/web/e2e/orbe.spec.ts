import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';

test.use({ storageState: AUTH_STATE });

test.describe('orbe flutuante', () => {
  test('aparece quando o cabeçalho sai da tela e abre a navegação e o rodapé', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/painel');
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

  test('some no fim da página, onde o rodapé já está à vista', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 600 });
    await page.goto('/painel');
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.getByRole('contentinfo')).toBeInViewport();
    await expect(page.getByRole('button', { name: 'Abrir o menu' })).toHaveCount(0);
  });
});
