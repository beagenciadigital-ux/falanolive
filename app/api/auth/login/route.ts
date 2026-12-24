import { NextResponse } from 'next/server';
import { db, garantirSchema, hashSenha, criarSessao } from '@/lib/server';
export async function POST(req: Request) {
  await garantirSchema();
  const { email, senha } = (await req.json().catch(() => ({}))) as any;
  const row = await db().prepare('SELECT id, senha_hash, senha_salt FROM streamers WHERE email = ?')
    .bind(String(email || '').toLowerCase().trim()).first<{ id: string; senha_hash: string; senha_salt: string }>();
  if (!row || (await hashSenha(String(senha || ''), row.senha_salt)) !== row.senha_hash)
    return NextResponse.json({ erro: 'E-mail ou senha incorretos.' }, { status: 401 });
  await criarSessao(row.id);
  return NextResponse.json({ ok: true });
}
