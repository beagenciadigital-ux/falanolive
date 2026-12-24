import { getCloudflareContext } from '@opennextjs/cloudflare';
import { cookies, headers } from 'next/headers';

export type Streamer = {
  id: string; nome: string; slug: string; email: string;
  overlay_token: string; pix_chave: string | null; pix_nome: string | null;
  pix_min_centavos: number; fila_pausada: number; voz_ligada: number;
  tempo_tela_seg: number; cor: string; cooldown_seg: number;
  plano: string; trial_ate: number; criado_em: number; creditos: number;
  palavras_bloqueadas: string | null; modo_aprovacao: number; meta_tipo: string;
  meta_valor: number; ranking_ligado: number; som_alerta: number;
  posicao: string; fonte_escala: number; voz_velocidade: number;
  transicao: string; exigir_email: number; parar_audio_em: number;
  gif_url: string | null; gif_ligado: number; voz_genero: string; voz_tom: number;
  avatar_url: string | null; fundo_cor: string; texto_publico: string | null;
};

export function db(): D1Database {
  const env = getCloudflareContext().env as unknown as { DB?: D1Database };
  if (!env.DB) throw new Error('Banco D1 (binding DB) não configurado.');
  return env.DB;
}

let schemaPronto: Promise<void> | null = null;
export function garantirSchema(): Promise<void> {
  if (!schemaPronto) {
    schemaPronto = (async () => {
      const d = db();
      await d.batch([
        d.prepare(`CREATE TABLE IF NOT EXISTS streamers(
          id TEXT PRIMARY KEY, nome TEXT NOT NULL, slug TEXT UNIQUE NOT NULL,
          email TEXT UNIQUE NOT NULL, senha_hash TEXT NOT NULL, senha_salt TEXT NOT NULL,
          overlay_token TEXT UNIQUE NOT NULL, pix_chave TEXT, pix_nome TEXT,
          pix_min_centavos INTEGER NOT NULL DEFAULT 200, fila_pausada INTEGER NOT NULL DEFAULT 0,
          voz_ligada INTEGER NOT NULL DEFAULT 1, tempo_tela_seg INTEGER NOT NULL DEFAULT 8,
          cor TEXT NOT NULL DEFAULT '#7c3aed', cooldown_seg INTEGER NOT NULL DEFAULT 60,
          plano TEXT NOT NULL DEFAULT 'trial', trial_ate INTEGER NOT NULL, criado_em INTEGER NOT NULL, creditos INTEGER NOT NULL DEFAULT 5, palavras_bloqueadas TEXT,
          modo_aprovacao INTEGER NOT NULL DEFAULT 0, meta_tipo TEXT NOT NULL DEFAULT 'pix',
          meta_valor INTEGER NOT NULL DEFAULT 0, ranking_ligado INTEGER NOT NULL DEFAULT 1,
          som_alerta INTEGER NOT NULL DEFAULT 1, posicao TEXT NOT NULL DEFAULT 'baixo',
          fonte_escala REAL NOT NULL DEFAULT 1, voz_velocidade REAL NOT NULL DEFAULT 1)`),
        d.prepare(`CREATE TABLE IF NOT EXISTS sessoes(
          token_hash TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, expira_em INTEGER NOT NULL)`),
        d.prepare(`CREATE TABLE IF NOT EXISTS mensagens(
          id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, nome TEXT NOT NULL, texto TEXT NOT NULL,
          tipo TEXT NOT NULL, valor_centavos INTEGER, status TEXT NOT NULL,
          ip TEXT, criado_em INTEGER NOT NULL, exibida_em INTEGER, audio_id TEXT)`),
        d.prepare(`CREATE TABLE IF NOT EXISTS bloqueios(
          id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, alvo TEXT NOT NULL, criado_em INTEGER NOT NULL)`),
        d.prepare(`CREATE TABLE IF NOT EXISTS pedidos(
          id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, pacote TEXT NOT NULL,
          valor_centavos INTEGER NOT NULL, creditos INTEGER NOT NULL,
          status TEXT NOT NULL, criado_em INTEGER NOT NULL, ativado_em INTEGER)`),
        d.prepare(`CREATE TABLE IF NOT EXISTS denuncias(
          id TEXT PRIMARY KEY, streamer_id TEXT NOT NULL, mensagem_id TEXT,
          motivo TEXT, criado_em INTEGER NOT NULL, resolvida INTEGER NOT NULL DEFAULT 0)`),
        d.prepare(`CREATE INDEX IF NOT EXISTS idx_msg_fila ON mensagens(streamer_id, status, criado_em)`),
        d.prepare(`CREATE TABLE IF NOT EXISTS pagamento_webhook_eventos(
          topico TEXT NOT NULL, data_id TEXT NOT NULL, criado_em INTEGER NOT NULL,
          PRIMARY KEY (topico, data_id))`),
      ]);
      const extras = [
        "ALTER TABLE streamers ADD COLUMN creditos INTEGER NOT NULL DEFAULT 5",
        "ALTER TABLE streamers ADD COLUMN palavras_bloqueadas TEXT",
        "ALTER TABLE streamers ADD COLUMN modo_aprovacao INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE streamers ADD COLUMN meta_tipo TEXT NOT NULL DEFAULT 'pix'",
        "ALTER TABLE streamers ADD COLUMN meta_valor INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE streamers ADD COLUMN ranking_ligado INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE streamers ADD COLUMN som_alerta INTEGER NOT NULL DEFAULT 1",
        "ALTER TABLE streamers ADD COLUMN posicao TEXT NOT NULL DEFAULT 'baixo'",
        "ALTER TABLE streamers ADD COLUMN fonte_escala REAL NOT NULL DEFAULT 1",
        "ALTER TABLE streamers ADD COLUMN voz_velocidade REAL NOT NULL DEFAULT 1",
        "ALTER TABLE streamers ADD COLUMN transicao TEXT NOT NULL DEFAULT 'pop'",
        "ALTER TABLE streamers ADD COLUMN exigir_email INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE streamers ADD COLUMN parar_audio_em INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE streamers ADD COLUMN gif_url TEXT",
        "ALTER TABLE streamers ADD COLUMN gif_ligado INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE streamers ADD COLUMN voz_genero TEXT NOT NULL DEFAULT 'feminina'",
        "ALTER TABLE streamers ADD COLUMN voz_tom REAL NOT NULL DEFAULT 1",
        "ALTER TABLE streamers ADD COLUMN avatar_url TEXT",
        "ALTER TABLE streamers ADD COLUMN fundo_cor TEXT NOT NULL DEFAULT '#f7f5fc'",
        "ALTER TABLE streamers ADD COLUMN texto_publico TEXT",
        "ALTER TABLE mensagens ADD COLUMN audio_id TEXT",
        "ALTER TABLE pedidos ADD COLUMN metodo TEXT",
        "ALTER TABLE pedidos ADD COLUMN mp_payment_id TEXT",
        "ALTER TABLE pedidos ADD COLUMN mp_status TEXT",
      ];
      for (const sql of extras) { try { await d.prepare(sql).run(); } catch { /* já existe */ } }
    })();
  }
  return schemaPronto;
}

const enc = new TextEncoder();
export function idAleatorio(bytes = 16): string {
  const b = new Uint8Array(bytes); crypto.getRandomValues(b);
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
}
async function sha256(s: string): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', enc.encode(s));
  return [...new Uint8Array(h)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
export async function hashSenha(senha: string, salt: string): Promise<string> {
  const chave = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', salt: enc.encode(salt), iterations: 100_000, hash: 'SHA-256' }, chave, 256);
  return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function criarSessao(streamerId: string): Promise<void> {
  const token = idAleatorio(32);
  const expira = Date.now() + 30 * 24 * 3600 * 1000;
  await db().prepare('INSERT INTO sessoes(token_hash, streamer_id, expira_em) VALUES(?,?,?)')
    .bind(await sha256(token), streamerId, expira).run();
  const host = (await headers()).get('host') || '';
  (await cookies()).set('fnl_sessao', token, {
    httpOnly: true, secure: !host.startsWith('localhost'), sameSite: 'lax', path: '/', maxAge: 30 * 24 * 3600,
  });
}
export async function streamerLogado(): Promise<Streamer | null> {
  await garantirSchema();
  const token = (await cookies()).get('fnl_sessao')?.value;
  if (!token) return null;
  const row = await db().prepare(
    `SELECT s.* FROM sessoes se JOIN streamers s ON s.id = se.streamer_id
     WHERE se.token_hash = ? AND se.expira_em > ?`)
    .bind(await sha256(token), Date.now()).first<Streamer>();
  return row ?? null;
}
export function planoAtivo(s: Streamer): boolean {
  // Modelo de pacotes: o que libera mensagem grátis é saldo de créditos.
  // Destaque por Pix não consome crédito e funciona mesmo sem saldo.
  return s.creditos > 0;
}

const PALAVROES = ['porra','caralho','puta','merda','foda','cuzao','buceta','viado','desgraca','fdp','cacete','piroca','xota','arrombado','corno','vagabunda','piranha'];
export function temPalavrao(texto: string, extras?: string | null): boolean {
  const limpo = texto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z ]/g, ' ');
  const lista = [...PALAVROES, ...(extras || '').toLowerCase().split(/[\n,;]/).map((p) => p.trim()).filter(Boolean)];
  return limpo.split(/\s+/).some((p) => lista.includes(p));
}
export function slugValido(slug: string): boolean {
  return /^[a-z0-9][a-z0-9-]{2,29}$/.test(slug) &&
    !['entrar','cadastro','painel','overlay','api','admin'].includes(slug);
}

// BR Code (Pix copia-e-cola) estático com valor — padrão EMV/Banco Central.
function campo(id: string, valor: string): string {
  return id + String(valor.length).padStart(2, '0') + valor;
}
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1;
    crc &= 0xffff;
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}
export function pixCopiaCola(chave: string, nome: string, valorCentavos: number, txid: string): string {
  const nomeLimpo = nome.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z ]/g, '').slice(0, 25).trim() || 'STREAMER';
  const mai = campo('00', 'br.gov.bcb.pix') + campo('01', chave.trim());
  const valor = (valorCentavos / 100).toFixed(2);
  const parcial =
    campo('00', '01') + campo('26', mai) + campo('52', '0000') + campo('53', '986') +
    campo('54', valor) + campo('58', 'BR') + campo('59', nomeLimpo) + campo('60', 'BRASIL') +
    campo('62', campo('05', txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || 'FALANALIVE')) + '6304';
  return parcial + crc16(parcial);
}
export const reais = (centavos: number) =>
  (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export const PACOTES = [
  { id: 'starter', nome: 'Starter', valor_centavos: 1990, creditos: 100 },
  { id: 'pro', nome: 'Pro', valor_centavos: 7990, creditos: 500 },
  { id: 'scale', nome: 'Scale', valor_centavos: 24990, creditos: 2000 },
] as const;
export function envVar(nome: string): string | undefined {
  const env = getCloudflareContext().env as unknown as Record<string, string | undefined>;
  return env[nome];
}
