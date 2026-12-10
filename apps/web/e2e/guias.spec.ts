import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';

test.describe('guias de decks pré-montados (17.3)', () => {
  test('sem conta, Voltar leva à página inicial', async ({ page }) => {
    await page.goto('/guias');
    await expect(page.getByRole('link', { name: 'Voltar', exact: true })).toHaveAttribute(
      'href',
      '/',
    );
  });

  test.describe('com conta', () => {
    test.use({ storageState: AUTH_STATE });
    test('Voltar leva ao Painel, não à última página aberta', async ({ page }) => {
      await page.goto('/aprender');
      await page.goto('/guias');
      await page.getByRole('link', { name: 'Voltar', exact: true }).click();
      await expect(page).toHaveURL(/\/painel$/);
    });
  });
});
