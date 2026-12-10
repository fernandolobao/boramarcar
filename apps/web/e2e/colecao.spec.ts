import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';
import { E2E_IDS } from './support/seed';

test.describe('coleção', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('nasce dos decks, filtra, mostra os decks e o valor', async ({ page }) => {
    await page.goto('/painel');
    await page
      .getByRole('navigation', { name: 'Navegação principal' })
      .getByRole('link', { name: 'Coleção' })
      .click();
    await expect(page).toHaveURL(/\/colecao$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Coleção' })).toBeVisible();

    // Veio do deck semeado. (Proxies fora da coleção: coberto nos testes do serviço, porque
    // outros testes E2E criam decks para a mesma pessoa e a coleção cresce junto.)
    await expect(page.getByRole('button', { name: /^Ver e editar Cultivate/ })).toBeVisible();
    // O valor exato depende de outros testes (que somam cartas à coleção da mesma pessoa).
    await expect(page.getByTestId('collection-value')).toContainText(/US\$\s*\d+[.,]\d{2}/);

    await page.getByLabel('Nome ou tipo').fill('sorcery');
    await expect(page.getByText(/^1 linha de \d+/)).toBeVisible();
    await page.getByRole('button', { name: 'Lista', exact: true }).click();
    const row = page.getByRole('row').filter({ hasText: 'Cultivate' });
    await expect(row).toContainText('M21 #178');
    await expect(row).toContainText('Anthony Palumbo');
    await expect(row).toContainText('2020');

    await row.getByRole('button', { name: 'Cultivate' }).click();
    const dialog = page.getByRole('dialog', { name: 'Cultivate' });
    await expect(dialog.getByRole('link', { name: /Omnath Ramp: 1 cópia/ })).toHaveAttribute(
      'href',
      `/decks/${E2E_IDS.deck}`,
    );
    // Separar cópias (outra edição/acabamento) fica no próprio diálogo.
    await expect(dialog.getByRole('form', { name: 'Separar ou mudar cópias' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Adicionar: a edição é escolhida antes (o botão de adicionar espera por ela).
    const add = page.getByRole('form', { name: 'Adicionar cartas' });
    await page.getByText('Adicionar cartas', { exact: true }).click();
    await add.getByRole('combobox', { name: 'Carta' }).fill('Mountain');
    await expect(add.getByRole('button', { name: 'Adicionar' })).toBeDisabled();
    await expect(add.getByRole('button', { name: /Escolher edição/ })).toBeVisible();
  });

  test('carta em deck: toda alteração pede confirmação numa janela, com os decks; cancelar não muda nada', async ({
    page,
  }) => {
    await page.goto('/colecao');
    await page.getByRole('button', { name: /^Ver e editar Cultivate/ }).click();
    const card = page.getByRole('dialog', { name: 'Cultivate' });
    const confirm = page.getByRole('alertdialog', { name: 'Esta carta está em decks' });

    // Remover: a janela diz em que deck está; cancelar mantém a carta.
    await card.getByRole('button', { name: /^Remover/ }).click();
    await expect(confirm).toContainText('Omnath Ramp');
    await expect(confirm.getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await confirm.getByRole('button', { name: 'Cancelar' }).click();
    await expect(confirm).toBeHidden();
    await expect(card).toBeVisible();

    // Quantidade: não salva a cada toque; "Salvar quantidade" pede confirmação. Esc desiste
    // (e fecha só a confirmação, não a janela da carta).
    await card.getByLabel('Cópias', { exact: true }).fill('3');
    await page.keyboard.press('Tab');
    await card.getByRole('button', { name: 'Salvar quantidade' }).click();
    await expect(confirm).toContainText('não muda os decks');
    await page.keyboard.press('Escape');
    await expect(confirm).toBeHidden();
    await expect(card).toBeVisible();
    await expect(card.getByRole('button', { name: 'Salvar quantidade' })).toHaveCount(0);
  });
});

test.describe('importar lista para a coleção', () => {
  test.use({ storageState: AUTH_STATE });
  test('cola uma lista em texto e as cópias entram somando', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'cria dados: só no desktop');
    await page.goto('/colecao');
    await page.getByRole('button', { name: 'Importar lista' }).click();
    const form = page.getByRole('form', { name: 'Importar lista' });
    // Forest e Sol Ring já estão no cache do E2E (decks semeados): sem ir ao Scryfall.
    await form.getByLabel('Lista').fill('2 Forest\n1 Sol Ring *F*');
    await form.getByRole('button', { name: 'Importar para a coleção' }).click();
    await expect(form.getByRole('status')).toContainText('3 cópias entraram na coleção');
  });
});
