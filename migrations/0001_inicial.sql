-- FalaNaLive — schema inicial (o app também cria as tabelas sozinho no 1º acesso).
CREATE TABLE IF NOT EXISTS streamers(
  id TEXT PRIMARY KEY, nome TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL, senha_hash TEXT NOT NULL, senha_salt TEXT NOT NULL,
  overlay_token TEXT UNIQUE NOT NULL, pix_chave TEXT, pix_nome TEXT,
  pix_min_centavos INTEGER NOT NULL DEFAULT 200, fila_pausada INTEGER NOT NULL DEFAULT 0,
  voz_ligada INTEGER NOT NULL DEFAULT 1, tempo_tela_seg INTEGER NOT NULL DEFAULT 8,
  cor TEXT NOT NULL DEFAULT '#7c3aed', cooldown_seg INTEGER NOT NULL DEFAULT 60,
  plano TEXT NOT NULL DEFAULT 'trial', trial_ate INTEGER NOT NULL, criado_em INTEGER NOT NULL, creditos INTEGER NOT NULL DEFAULT 5);
CREATE TABLE IF NOT EXISTS sessoes(
  token_hash TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, expira_em INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS mensagens(
  id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, nome TEXT NOT NULL, texto TEXT NOT NULL,
  tipo TEXT NOT NULL, valor_centavos INTEGER, status TEXT NOT NULL,
  ip TEXT, criado_em INTEGER NOT NULL, exibida_em INTEGER);
CREATE TABLE IF NOT EXISTS bloqueios(
  id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, alvo TEXT NOT NULL, criado_em INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS idx_msg_fila ON mensagens(streamer_id, status, criado_em);
CREATE TABLE IF NOT EXISTS pedidos(
  id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, pacote TEXT NOT NULL,
  valor_centavos INTEGER NOT NULL, creditos INTEGER NOT NULL,
  status TEXT NOT NULL, criado_em INTEGER NOT NULL, ativado_em INTEGER);
