import { expect, test } from '@playwright/test';
import { AUTH_STATE } from './support/global-setup';

test.use({ storageState: AUTH_STATE });

test('Ranking mostra o rating (ELO), só para análise, com a explicação', async ({ page }) => {
  await page.goto('/ranking');
  const section = page.getByRole('region', { name: 'Rating (ELO)' });
  await expect(section).toBeVisible();
  await expect(section.getByText(/a ordem do ranking acima continua pelos pontos/)).toBeVisible();
  // A explicação abre em "Como funciona".
  await section.getByText('Como funciona', { exact: true }).click();
  await expect(section.getByText(/Todo mundo começa com 1500/)).toBeVisible();
  // A tabela de pessoas (o encontro semeado tem 3+ pessoas) ou o aviso de que nada conta ainda.
  await expect(
    section
      .getByRole('table', { name: 'Rating (ELO) de cada pessoa do grupo' })
      .or(section.getByText(/Ainda não há partidas que contem/)),
  ).toBeVisible();
});
