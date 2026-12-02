import { defineConfig, devices } from '@playwright/test';

const PORT = Number(process.env.PORT ?? 3000);
const baseURL = process.env.E2E_BASE_URL ?? `http://localhost:${PORT}`;

/**
 * Testes ponta a ponta (smoke). Rodam contra o build de produção (`next start`).
 * Fluxos autenticados exigem um usuário de teste — ver docs/ROADMAP.md.
 */
export default defineConfig({
  testDir: './e2e',
  globalSetup: './e2e/support/global-setup.ts',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  // Testes escritos em pt-BR, no fuso padrão do app.
  use: { baseURL, trace: 'retain-on-failure', locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: `pnpm start --port ${PORT}`,
        url: baseURL,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        // A Ana do seed é admin nos testes (/admin, beta).
        env: {
          ...process.env,
          ADMIN_EMAILS: process.env.ADMIN_EMAILS ?? 'ana@e2e.test',
          // Leitura pela câmera (flag `card-scanner`): fora da Vercel, a lista de grupos vem
          // daqui; o grupo do seed está liberado.
          FLAG_CARD_SCANNER_GROUPS: process.env.FLAG_CARD_SCANNER_GROUPS ?? 'Mesa de Quinta',
          FLAG_TABLE_COLORS_GROUPS: process.env.FLAG_TABLE_COLORS_GROUPS ?? 'Mesa de Quinta',
          // Bracket Arcana: a Ana do seed vê a aba (fase 5).
          FLAG_ARCANA_EMAILS: process.env.FLAG_ARCANA_EMAILS ?? 'ana@e2e.test',
        } as Record<string, string>,
      },
});
