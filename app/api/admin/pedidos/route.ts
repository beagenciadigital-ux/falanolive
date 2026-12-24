import { NextResponse } from 'next/server';
import { db, garantirSchema, streamerLogado, envVar } from '@/lib/server';
async function admin() {
  const s = await streamerLogado();
  const emailAdmin = (envVar('ADMIN_EMAIL') || '').toLowerCase();
  return s && emailAdmin && s.email === emailAdmin ? s : null;
}
export async function GET() {
  await garantirSchema();
  if (!(await admin())) return NextResponse.json({ erro: 'Acesso restrito.' }, { status: 403 });
  const pedidos = await db().prepare(
    `SELECT p.*, s.nome AS streamer_nome, s.slug, s.email FROM pedidos p
     JOIN streamers s ON s.id = p.streamer_id ORDER BY p.criado_em DESC LIMIT 100`).all();
  return NextResponse.json({ pedidos: pedidos.results });
}
export async function POST(req: Request) {
  if (!(await admin())) return NextResponse.json({ erro: 'Acesso restrito.' }, { status: 403 });
  const { pedido_id, acao } = (await req.json().catch(() => ({}))) as any;
  const pedido = await db().prepare('SELECT * FROM pedidos WHERE id = ?').bind(String(pedido_id || '')).first<any>();
  if (!pedido) return NextResponse.json({ erro: 'Pedido não encontrado.' }, { status: 404 });
  if (pedido.status !== 'pendente') return NextResponse.json({ erro: 'Pedido já processado.' }, { status: 409 });
  if (acao === 'ativar') {
    await db().batch([
      db().prepare(`UPDATE pedidos SET status = 'ativado', ativado_em = ? WHERE id = ?`).bind(Date.now(), pedido.id),
      db().prepare('UPDATE streamers SET creditos = creditos + ? WHERE id = ?').bind(pedido.creditos, pedido.streamer_id),
    ]);
  } else if (acao === 'recusar') {
    await db().prepare(`UPDATE pedidos SET status = 'recusado' WHERE id = ?`).bind(pedido.id).run();
  } else return NextResponse.json({ erro: 'Ação desconhecida.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
