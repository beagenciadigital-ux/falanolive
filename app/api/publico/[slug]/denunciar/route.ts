import { NextResponse } from 'next/server';
import { db, garantirSchema, idAleatorio } from '@/lib/server';
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  await garantirSchema();
  const s = await db().prepare('SELECT id FROM streamers WHERE slug = ?').bind((await params).slug).first<any>();
  if (!s) return NextResponse.json({ erro: 'Streamer não encontrado.' }, { status: 404 });
  const { motivo } = (await req.json().catch(() => ({}))) as any;
  await db().prepare('INSERT INTO denuncias(id,streamer_id,mensagem_id,motivo,criado_em) VALUES(?,?,?,?,?)')
    .bind(idAleatorio(8), s.id, null, String(motivo || 'Denúncia da página pública').slice(0, 300), Date.now()).run();
  return NextResponse.json({ ok: true });
}
