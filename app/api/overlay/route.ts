import { NextResponse } from 'next/server';
import { db, garantirSchema, type Streamer } from '@/lib/server';
// Overlay do OBS: polling curto. Pix aprovado fura a fila; depois grátis FIFO.
// Uma mensagem por vez: enquanto a atual está na tela (tempo_tela_seg), repete ela.
export async function GET(req: Request) {
  await garantirSchema();
  const token = new URL(req.url).searchParams.get('token') || '';
  const s = await db().prepare('SELECT * FROM streamers WHERE overlay_token = ?').bind(token).first<Streamer>();
  if (!s) return NextResponse.json({ erro: 'Link de overlay inválido.' }, { status: 404 });
  const agora = Date.now();
  const atual = await db().prepare(
    `SELECT * FROM mensagens WHERE streamer_id = ? AND status = 'na_tela' ORDER BY exibida_em DESC LIMIT 1`)
    .bind(s.id).first<any>();
  if (atual && agora - atual.exibida_em < s.tempo_tela_seg * 1000)
    return NextResponse.json({ mensagem: atual, config: await cfg(s) });
  if (atual) await db().prepare(`UPDATE mensagens SET status = 'exibida' WHERE id = ?`).bind(atual.id).run();
  const proxima = await db().prepare(
    `SELECT * FROM mensagens WHERE streamer_id = ? AND status IN ('pix_aprovado','na_fila')
     ORDER BY CASE WHEN status = 'pix_aprovado' THEN 0 ELSE 1 END, criado_em ASC LIMIT 1`)
    .bind(s.id).first<any>();
  if (!proxima) return NextResponse.json({ mensagem: null, config: await cfg(s) });
  await db().prepare(`UPDATE mensagens SET status = 'na_tela', exibida_em = ? WHERE id = ?`).bind(agora, proxima.id).run();
  return NextResponse.json({ mensagem: { ...proxima, status: 'na_tela', exibida_em: agora }, config: await cfg(s) });
}
async function cfg(s: Streamer) {
  let meta_atual = 0;
  if (s.meta_valor > 0) {
    const inicioDia = Date.now() - 86400000;
    const row = s.meta_tipo === 'mensagens'
      ? await db().prepare('SELECT COUNT(*) n FROM mensagens WHERE streamer_id=? AND criado_em>?').bind(s.id, inicioDia).first<any>()
      : await db().prepare(`SELECT COALESCE(SUM(valor_centavos),0) n FROM mensagens WHERE streamer_id=? AND tipo='pix'
          AND status IN ('pix_aprovado','na_tela','exibida') AND criado_em>?`).bind(s.id, inicioDia).first<any>();
    meta_atual = row?.n ?? 0;
  }
  return { cor: s.cor, voz_ligada: !!s.voz_ligada, tempo_tela_seg: s.tempo_tela_seg, nome: s.nome,
    som_alerta: !!s.som_alerta, posicao: s.posicao, fonte_escala: s.fonte_escala,
    voz_velocidade: s.voz_velocidade, transicao: s.transicao, gif_url: s.gif_ligado ? s.gif_url : null, voz_genero: s.voz_genero, voz_tom: s.voz_tom, parar_audio_em: s.parar_audio_em, meta_tipo: s.meta_tipo, meta_valor: s.meta_valor, meta_atual };
}
