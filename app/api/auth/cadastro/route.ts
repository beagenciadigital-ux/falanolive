import { NextResponse } from 'next/server';
import { db, garantirSchema, hashSenha, idAleatorio, criarSessao, slugValido } from '@/lib/server';
export async function POST(req: Request) {
  await garantirSchema();
  const { nome, slug, email, senha } = (await req.json().catch(() => ({}))) as any;
  const slugLimpo = String(slug || '').toLowerCase().trim();
  const emailLimpo = String(email || '').toLowerCase().trim();
  if (!nome || String(nome).trim().length < 2) return NextResponse.json({ erro: 'Informe seu nome ou nome do canal.' }, { status: 400 });
  if (!slugValido(slugLimpo)) return NextResponse.json({ erro: 'Endereço inválido: use 3 a 30 letras minúsculas, números ou hífen.' }, { status: 400 });
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailLimpo)) return NextResponse.json({ erro: 'E-mail inválido.' }, { status: 400 });
  if (!senha || String(senha).length < 8) return NextResponse.json({ erro: 'A senha precisa ter pelo menos 8 caracteres.' }, { status: 400 });
  const existe = await db().prepare('SELECT id FROM streamers WHERE slug = ? OR email = ?').bind(slugLimpo, emailLimpo).first();
  if (existe) return NextResponse.json({ erro: 'Esse endereço ou e-mail já está em uso. Tente outro.' }, { status: 409 });
  const id = idAleatorio(); const salt = idAleatorio();
  const agora = Date.now();
  await db().prepare(`INSERT INTO streamers(id,nome,slug,email,senha_hash,senha_salt,overlay_token,plano,trial_ate,criado_em)
    VALUES(?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, String(nome).trim(), slugLimpo, emailLimpo, await hashSenha(String(senha), salt), salt,
      idAleatorio(24), 'trial', agora + 7 * 24 * 3600 * 1000, agora).run();
  await criarSessao(id);
  return NextResponse.json({ ok: true, slug: slugLimpo });
}
