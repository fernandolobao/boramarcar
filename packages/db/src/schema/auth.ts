import { municipalities } from './municipalities';
import { boolean, index, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

/**
 * Tabelas exigidas pelo Better Auth (https://www.better-auth.com/docs/concepts/database).
 * Mantenha os nomes das colunas compatíveis ao atualizar a biblioteca.
 */
export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  /** Fuso IANA preferido (ex.: America/Sao_Paulo). Nulo = padrão do app. Não é usado pelo Better Auth. */
  timeZone: text('time_zone'),
  /** Idioma preferido para e-mails (pt-BR | en). Nulo = padrão do app. */
  locale: text('locale'),
  /** Cidade do perfil (10.3, descoberta de lojas e eventos); município do IBGE, opcional. */
  municipalityCode: text('municipality_code').references(() => municipalities.code, {
    onDelete: 'set null',
  }),
  /** Aceita receber notificações por e-mail. */
  emailNotifications: boolean('email_notifications').notNull().default(true),
  /**
   * Procuro / Tenho (17.5): participar com o grupo, mostrando o que falta nos decks dela e, do que
   * o grupo procura, quantas cópias livres tem (nunca a coleção inteira nem os decks). Desligado
   * por padrão: coleção e rascunhos são privados.
   */
  shareWantedCards: boolean('share_wanted_cards').notNull().default(false),
  /** Conta excluída pelo titular (LGPD): dados pessoais apagados, partidas mantidas anônimas. */
  deletedAt: timestamp('deleted_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (t) => [index('session_user_idx').on(t.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('account_user_idx').on(t.userId)],
);

export const verification = pgTable(
  'verification',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    value: text('value').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);
