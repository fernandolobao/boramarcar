import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';
import { E2E_IDS } from './support/seed';

test.describe('partidas', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('mostra tipo de jogo, times, vencedores, detalhes e a arte do comandante', async ({
    page,
  }) => {
    await page.goto(`/eventos/${E2E_IDS.pastEvent}`);
    const game3 = page.getByRole('listitem').filter({
      has: page.getByRole('heading', { name: /Partida 3/ }),
    });
    await expect(
      game3.getByRole('heading', { name: 'Partida 3 Two-Headed Giant (2×2)' }),
    ).toBeVisible();
    await expect(game3.getByText('Vencedores: Ana Teste, Caio')).toBeVisible();
    await expect(game3.getByText('Ana Teste começou · Acabou no turno 8 · 75 min')).toBeVisible();
    await expect(game3.getByText('Time 1', { exact: true })).toBeVisible();
    await expect(game3.getByText('Omnath Ramp — Omnath, Locus of Mana')).toBeVisible();
    // Arte decorativa: não aparece para leitores de tela.
    await expect(game3.locator('img[alt=""]')).toHaveCount(1);
  });

  test('edita uma partida pelo teclado e o resultado muda', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados compartilhados: só no desktop');
    await page.goto(`/eventos/${E2E_IDS.pastEvent}`);
    const toggle = page.getByRole('button', { name: 'Editar partida 2' });
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');

    const form = page.locator(
      `#${await toggle.getAttribute('aria-controls')}`.replace(/:/g, '\\:'),
    );
    // Caixa do React Aria: o input fica escondido sob a caixa desenhada, que recebe o clique.
    await form.getByLabel('A partida terminou empatada').uncheck({ force: true });
    await form.getByRole('radio', { name: 'Venceu: Bia' }).check();
    await form.getByText('Mais detalhes (opcional)').click();
    // Pelo papel: os botões −/+ também têm o rótulo no nome. O valor é confirmado ao sair do campo.
    const turn = form.getByRole('textbox', { name: 'Turno em que acabou' });
    await turn.fill('11');
    await turn.blur();
    await form.getByRole('button', { name: 'Salvar partida' }).click();

    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toBeFocused();
    const game2 = page.getByRole('listitem').filter({
      has: page.getByRole('heading', { name: /Partida 2/ }),
    });
    await expect(game2.getByText('Vencedor: Bia')).toBeVisible();
    await expect(game2.getByText('Acabou no turno 11')).toBeVisible();
  });
});

test.describe('modo mesa', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('contador em tela cheia e registro da partida no encontro', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'muda dados compartilhados: só no desktop');
    await page.goto(`/eventos/${E2E_IDS.upcomingEvent}`);
    // Com partidas em andamento, o modo mesa abre pelo destaque no topo do encontro.
    await page.getByRole('link', { name: 'Começar uma partida' }).click();
    await expect(page.getByRole('heading', { level: 1, name: 'Modo mesa' })).toBeVisible();
    // Confirmados (Ana, Bia, Caio) já marcados; Duda respondeu "talvez".
    await expect(page.getByRole('checkbox', { name: /Duda/ })).not.toBeChecked();
    await page.getByRole('button', { name: 'Começar' }).click();

    await page
      .getByRole('button', { name: 'Dano de comandante, marcadores e opções de Bia' })
      .click();
    const bia = page.getByRole('dialog', { name: 'Bia', exact: true });
    await bia.getByRole('button', { name: 'Concedeu' }).click();
    await bia.getByRole('button', { name: 'Fechar' }).click();
    // Caio cai por vida: segurar o "−" tira 10 de cada vez.
    const minus = page.getByRole('button', { name: /^Tirar 1 de vida de Caio/ });
    await minus.dispatchEvent('pointerdown');
    await expect(page.getByText('Ana Teste é o último na mesa!')).toBeVisible({ timeout: 6000 });
    await minus.dispatchEvent('pointerup');
    await expect(page.getByText('Ana Teste é o último na mesa!')).toBeVisible();
    await page
      .getByRole('dialog', { name: 'Menu da mesa' })
      .getByRole('button', { name: 'Fechar' })
      .click();
    // A partida fica salva no aparelho ao recarregar.
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'Partida em andamento neste aparelho' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Continuar partida' }).click();
    await page.getByRole('button', { name: 'Menu da mesa' }).click();
    await page.getByRole('button', { name: 'Encerrar e registrar' }).click();
    await expect(page.getByRole('radio', { name: /Ana Teste/ })).toBeChecked();
    await page.getByRole('button', { name: 'Salvar partida' }).click();
    await expect(page).toHaveURL(new RegExp(`/eventos/${E2E_IDS.upcomingEvent}$`));
    await expect(page.getByText(/Vencedor: Ana Teste/).first()).toBeVisible();
  });
});

test.describe('regras da carta no modo mesa (17.10)', () => {
  test.use({ storageState: AUTH_STATE });
  test('pelo menu da mesa: texto, como ler e as decisões oficiais recolhidas', async ({ page }) => {
    test.skip(test.info().project.name !== 'chromium', 'abre o modo mesa: só no desktop');
    await page.goto(`/eventos/${E2E_IDS.upcomingEvent}`);
    await page.getByRole('link', { name: 'Começar uma partida' }).click();
    await page.getByRole('button', { name: 'Começar' }).click();
    await page.getByRole('button', { name: 'Menu da mesa' }).click();
    await page.getByRole('button', { name: 'Regras de uma carta' }).click();
    const rules = page.getByRole('dialog', { name: 'Regras de uma carta' });
    // Sol Ring está no cache do E2E (decks semeados).
    await rules.getByRole('combobox', { name: /^Carta/ }).fill('Sol Ring');
    await rules.getByRole('button', { name: 'Ver as regras' }).click();
    await expect(rules.getByRole('heading', { name: /Sol Ring/ })).toBeVisible();
    await expect(rules.getByRole('heading', { name: 'Como ler' })).toBeVisible();
    await expect(rules.getByText(/Decisões oficiais/)).toBeVisible();
  });
});

test.describe('destaque do modo mesa no encontro', () => {
  test.skip(!process.env.E2E_DATABASE_URL, 'requer banco (E2E_DATABASE_URL)');
  test.use({ storageState: AUTH_STATE });

  test('partidas em andamento: só quem joga retoma, em qualquer aparelho', async ({ page }) => {
    await page.goto(`/eventos/${E2E_IDS.upcomingEvent}`);
    const cta = page.getByRole('region', { name: /partidas acontecendo/ });
    await expect(cta).toBeVisible();
    await expect(cta.getByRole('link', { name: 'Começar uma partida' })).toBeVisible();
    await expect(cta.getByText('Caio, Duda')).toBeVisible();
    // A Ana não está na partida de Caio e Duda: não retoma (só a dela).
    await expect(cta.getByRole('link', { name: /Retomar/ })).toHaveCount(1);
    await expect(cta.getByText('Só quem está na partida pode retomá-la.')).toBeVisible();

    await cta.getByRole('link', { name: 'Retomar a partida de Ana Teste, Bia' }).click();
    await expect(page).toHaveURL(new RegExp(`partida=${E2E_IDS.liveTableMine}`));
    await expect(
      page.getByRole('heading', { name: 'Partida em andamento neste aparelho' }),
    ).toBeVisible();
    await expect(page.getByText(/Ana Teste, Bia/)).toBeVisible();

    // A partida de outros não abre nem pelo endereço.
    const res = await page.goto(
      `/mesa/${E2E_IDS.upcomingEvent}?partida=${E2E_IDS.liveTableOthers}`,
    );
    expect(res?.status()).toBe(404);
  });
});
