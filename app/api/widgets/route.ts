import { NextResponse } from 'next/server';
import { db, garantirSchema, type Streamer } from '@/lib/server';
// Widgets OBS extras (mesma chave secreta do overlay principal).
export async function GET(req: Request) {
  await garantirSchema();
  const token = new URL(req.url).searchParams.get('token') || '';
  const s = await db().prepare('SELECT * FROM streamers WHERE overlay_token = ?').bind(token).first<Streamer>();
  if (!s) return NextResponse.json({ erro: 'Link inválido.' }, { status: 404 });
  const recentes = (await db().prepare(
    `SELECT nome,texto,tipo,valor_centavos,status,criado_em FROM mensagens
     WHERE streamer_id = ? AND status IN ('na_tela','exibida') ORDER BY exibida_em DESC LIMIT 8`)
    .bind(s.id).all()).results;
  const total = await db().prepare(
    `SELECT COUNT(*) n FROM mensagens WHERE streamer_id = ? AND criado_em > ?`)
    .bind(s.id, Date.now() - 86400000).first<any>();
  return NextResponse.json({ nome: s.nome, cor: s.cor, recentes, total_hoje: total?.n ?? 0, creditos: s.creditos });
}
