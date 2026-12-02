import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';
import { E2E_IDS } from './support/seed';

test.describe('mesa de testes solo (11.4)', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('do deck à mesa: manter, jogar, virar, próximo turno, desfazer, ficha e procurar', async ({
    page,
  }) => {
    await page.goto(`/decks/${E2E_IDS.deck}?aba=mao`);
    await page.getByRole('link', { name: 'Testar o deck' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Mesa de testes' })).toBeVisible();
    const hand = page.getByRole('region', { name: /^Mão/ });
    await expect(hand.getByRole('button', { name: /^Ações:/ })).toHaveCount(7);

    // Tamanho das cartas: médio por padrão; dá para trocar.
    await expect(page.getByRole('button', { name: 'Médio' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Grande' }).click();
    await expect(page.getByRole('button', { name: 'Grande' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByRole('button', { name: 'Manter' }).click();
    await expect(page.getByText('Turno 1', { exact: true })).toBeVisible();

    // Jogar a primeira carta da mão.
    await hand
      .getByRole('button', { name: /^Ações:/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'Jogar' }).click();
    await expect(hand.getByRole('button', { name: /^Ações:/ })).toHaveCount(6);
    const field = page.getByRole('region', { name: /^(Terrenos|Outras permanentes) \(1\)/ });
    await field.getByRole('button', { name: /^Ações:/ }).click();
    await page.getByRole('menuitem', { name: 'Virar' }).click();
    await expect(field.getByRole('button', { name: /virada/ })).toBeVisible();

    await page.getByRole('button', { name: 'Próximo turno' }).click();
    await expect(page.getByText('Turno 2', { exact: true })).toBeVisible();
    await expect(field.getByRole('button', { name: /virada/ })).toHaveCount(0);
    await expect(hand.getByRole('button', { name: /^Ações:/ })).toHaveCount(7);

    await page.getByRole('button', { name: 'Desfazer' }).click();
    await expect(page.getByText('Turno 1', { exact: true })).toBeVisible();

    // Fichas no campo.
    await page.getByRole('button', { name: 'Criar ficha' }).click();
    await page.getByLabel('Nome da ficha').fill('Elf Warrior');
    await page.getByLabel('Quantidade').fill('2');
    await page.getByRole('button', { name: 'Criar', exact: true }).click();
    await expect(page.getByRole('button', { name: /Elf Warrior, ficha/ })).toHaveCount(2);

    // Em tela larga, a carta com o mouse aparece grande no painel "Carta em destaque".
    if (test.info().project.name === 'chromium') {
      await hand
        .getByRole('button', { name: /^Ações:/ })
        .first()
        .hover();
      const featured = page.getByRole('complementary', { name: 'Carta em destaque' });
      await expect(featured.getByText(/Passe o mouse/)).toHaveCount(0);
      // O destaque é a carta sob o mouse, e acompanha quando o mouse muda de carta.
      for (const i of [0, 3]) {
        const card = hand.getByRole('button', { name: /^Ações:/ }).nth(i);
        const name = (await card.getAttribute('aria-label'))!
          .replace(/^Ações: /, '')
          .split(',')[0]!;
        await card.hover();
        await expect(featured.getByRole('heading', { level: 3 })).toHaveText(name);
      }
    }

    // "?" do cemitério: a definição do glossário, com o link.
    // Abre num bloco flutuante: a mesa não se mexe (antes empurrava as zonas para baixo).
    const below = page.getByRole('region', { name: /^Mão/ });
    const top = () => below.evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
    const before = await top();
    await page.getByRole('button', { name: 'O que é Cemitério?' }).click();
    await expect(page.getByRole('dialog', { name: 'Cemitério' })).toBeVisible();
    expect(await top()).toBe(before);
    await expect(page.getByRole('link', { name: 'Ver no glossário' }).first()).toHaveAttribute(
      'href',
      '/aprender/glossario#cemiterio',
    );
    // Esc fecha e o foco volta ao "?".
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Cemitério' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'O que é Cemitério?' })).toBeFocused();
    // Símbolos do glossário viram ícone: "Virar ({T})" mostra o símbolo de virar, não "{T}".
    await page.getByRole('button', { name: 'O que é Virar e desvirar?' }).click();
    const tap = page.getByRole('dialog', { name: 'Virar e desvirar' });
    await expect(tap).toContainText('Virar');
    await expect(tap).not.toContainText('{T}');
    await page.keyboard.press('Escape');

    // "Ver carta": a carta aberta numa janela.
    await hand
      .getByRole('button', { name: /^Ações:/ })
      .first()
      .click();
    await page.getByRole('menuitem', { name: 'Ver carta…' }).click();
    const card = page.getByRole('dialog');
    await expect(card).toBeVisible();
    await card.getByRole('button', { name: /Fechar/ }).click();
    await expect(card).toBeHidden();

    // Procurar no grimório: a carta vai para a mão.
    await page.getByRole('button', { name: 'Procurar no grimório' }).click();
    const dialog = page.getByRole('dialog', { name: 'Procurar no grimório' });
    await dialog
      .getByRole('button', { name: /para a mão$/ })
      .first()
      .click();
    await expect(dialog).toBeHidden();
    await expect(hand.getByRole('button', { name: /^Ações:/ })).toHaveCount(7);
  });

  test('depois do mulligan, o destaque é a carta da mão nova sob o mouse; um "Voltar" só', async ({
    page,
  }) => {
    test.skip(test.info().project.name !== 'chromium', 'mouse: só no desktop');
    await page.goto(`/decks/${E2E_IDS.deck}/testar`);
    await expect(page.getByRole('link', { name: /Voltar/ })).toHaveCount(1);
    await page.getByRole('button', { name: 'Mulligan', exact: true }).first().click();
    const hand = page.getByRole('region', { name: /^Mão/ });
    const card = hand.getByRole('button', { name: /^Pôr .* no fundo do grimório$/ }).nth(2);
    const name = (await card.getAttribute('aria-label'))!
      .replace(/^Pôr /, '')
      .replace(/ no fundo do grimório$/, '');
    await card.hover();
    await expect(
      page
        .getByRole('complementary', { name: 'Carta em destaque' })
        .getByRole('heading', { level: 3 }),
    ).toHaveText(name);
  });
});
