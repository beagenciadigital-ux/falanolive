import { NextResponse } from 'next/server';
import { db, streamerLogado } from '@/lib/server';
export async function POST(req: Request) {
  const s = await streamerLogado();
  if (!s) return NextResponse.json({ erro: 'Não autenticado.' }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as any;
  const pixMin = Math.max(100, Math.round(Number(b.pix_min_centavos) || 200));
  const tempo = Math.min(30, Math.max(4, Math.round(Number(b.tempo_tela_seg) || 8)));
  const cooldown = Math.min(600, Math.max(10, Math.round(Number(b.cooldown_seg) || 60)));
  const cor = /^#[0-9a-fA-F]{6}$/.test(String(b.cor || '')) ? String(b.cor) : s.cor;
  await db().prepare(`UPDATE streamers SET pix_chave = ?, pix_nome = ?, pix_min_centavos = ?,
    voz_ligada = ?, tempo_tela_seg = ?, cor = ?, cooldown_seg = ?, palavras_bloqueadas = ?,
    modo_aprovacao = ?, meta_tipo = ?, meta_valor = ?, ranking_ligado = ?, som_alerta = ?,
    posicao = ?, fonte_escala = ?, voz_velocidade = ?, transicao = ?, exigir_email = ?, gif_url = ?, gif_ligado = ?, voz_genero = ?, voz_tom = ?, avatar_url = ?, fundo_cor = ?, texto_publico = ? WHERE id = ?`)
    .bind(String(b.pix_chave || '').trim() || null, String(b.pix_nome || '').trim() || null,
      pixMin, b.voz_ligada ? 1 : 0, tempo, cor, cooldown,
      String(b.palavras_bloqueadas || '').slice(0, 2000) || null,
      b.modo_aprovacao ? 1 : 0, b.meta_tipo === 'mensagens' ? 'mensagens' : 'pix',
      Math.max(0, Math.round(Number(b.meta_valor) || 0)), b.ranking_ligado ? 1 : 0,
      b.som_alerta ? 1 : 0, b.posicao === 'topo' ? 'topo' : 'baixo',
      Math.min(1.8, Math.max(0.7, Number(b.fonte_escala) || 1)),
      Math.min(1.6, Math.max(0.7, Number(b.voz_velocidade) || 1)),
      ['pop','slide','glitch'].includes(b.transicao) ? b.transicao : 'pop',
      b.exigir_email ? 1 : 0, String(b.gif_url || '').trim().slice(0, 500) || null,
      b.gif_ligado ? 1 : 0, b.voz_genero === 'masculina' ? 'masculina' : 'feminina',
      Math.min(1.6, Math.max(0.6, Number(b.voz_tom) || 1)),
      String(b.avatar_url || '').trim().slice(0, 500) || null,
      /^#[0-9a-fA-F]{6}$/.test(String(b.fundo_cor || '')) ? b.fundo_cor : s.fundo_cor,
      String(b.texto_publico || '').trim().slice(0, 200) || null, s.id).run();
  return NextResponse.json({ ok: true });
}
