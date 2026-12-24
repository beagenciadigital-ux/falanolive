import { NextResponse } from 'next/server';
import { db, streamerLogado, idAleatorio } from '@/lib/server';
export async function POST(req: Request) {
  const s = await streamerLogado();
  if (!s) return NextResponse.json({ erro: 'Não autenticado.' }, { status: 401 });
  const { acao, mensagem_id, bloqueio_id, denuncia_id } = (await req.json().catch(() => ({}))) as any;
  const d = db();
  if (acao === 'desbloquear') {
    await d.prepare('DELETE FROM bloqueios WHERE id = ? AND streamer_id = ?').bind(String(bloqueio_id || ''), s.id).run();
    return NextResponse.json({ ok: true });
  }
  if (acao === 'resolver_denuncia') {
    await d.prepare('UPDATE denuncias SET resolvida = 1 WHERE id = ? AND streamer_id = ?').bind(String(denuncia_id || ''), s.id).run();
    return NextResponse.json({ ok: true });
  }
  if (acao === 'rotacionar_token') {
    const novo = idAleatorio(24);
    await d.prepare('UPDATE streamers SET overlay_token = ? WHERE id = ?').bind(novo, s.id).run();
    return NextResponse.json({ ok: true, overlay_token: novo });
  }
  if (acao === 'repetir_ultimo') {
    const ultima = await d.prepare(`SELECT * FROM mensagens WHERE streamer_id = ? AND status IN ('exibida','na_tela')
      ORDER BY exibida_em DESC LIMIT 1`).bind(s.id).first<any>();
    if (!ultima) return NextResponse.json({ erro: 'Nenhuma mensagem exibida ainda.' }, { status: 404 });
    await d.prepare('UPDATE mensagens SET status = ?, exibida_em = NULL WHERE id = ?')
      .bind(ultima.tipo === 'pix' ? 'pix_aprovado' : 'na_fila', ultima.id).run();
    return NextResponse.json({ ok: true });
  }
  if (acao === 'parar_audio') {
    await d.prepare('UPDATE streamers SET parar_audio_em = ? WHERE id = ?').bind(Date.now(), s.id).run();
    return NextResponse.json({ ok: true });
  }
  if (acao === 'pausar' || acao === 'retomar') {
    await d.prepare('UPDATE streamers SET fila_pausada = ? WHERE id = ?').bind(acao === 'pausar' ? 1 : 0, s.id).run();
    return NextResponse.json({ ok: true });
  }
  if (acao === 'testar') {
    await d.prepare(`INSERT INTO mensagens(id,streamer_id,nome,texto,tipo,valor_centavos,status,ip,criado_em)
      VALUES(?,?,?,?,?,?,?,?,?)`).bind(idAleatorio(8), s.id, 'Teste do FalaNaLive',
      'Funcionou! É assim que a mensagem aparece na sua live.', 'pix', 500, 'pix_aprovado', 'teste', Date.now()).run();
    return NextResponse.json({ ok: true });
  }
  const msg = await d.prepare('SELECT * FROM mensagens WHERE id = ? AND streamer_id = ?')
    .bind(String(mensagem_id || ''), s.id).first<any>();
  if (!msg) return NextResponse.json({ erro: 'Mensagem não encontrada.' }, { status: 404 });
  if (acao === 'pular') {
    await d.prepare(`UPDATE mensagens SET status = 'exibida' WHERE streamer_id = ? AND status = 'na_tela'`).bind(s.id).run();
    return NextResponse.json({ ok: true });
  }
  if (acao === 'aprovar_msg')
    await d.prepare(`UPDATE mensagens SET status = 'na_fila' WHERE id = ?`).bind(msg.id).run();
  else if (acao === 'repetir')
    await d.prepare(`UPDATE mensagens SET status = ?, exibida_em = NULL WHERE id = ?`)
      .bind(msg.tipo === 'pix' ? 'pix_aprovado' : 'na_fila', msg.id).run();
  else if (acao === 'aprovar_pix')
    await d.prepare(`UPDATE mensagens SET status = 'pix_aprovado' WHERE id = ?`).bind(msg.id).run();
  else if (acao === 'rejeitar')
    await d.prepare(`UPDATE mensagens SET status = 'rejeitada' WHERE id = ?`).bind(msg.id).run();
  else if (acao === 'denunciar') {
    await d.batch([
      d.prepare('INSERT INTO denuncias(id,streamer_id,mensagem_id,motivo,criado_em) VALUES(?,?,?,?,?)')
        .bind(idAleatorio(8), s.id, msg.id, 'Denunciado pelo streamer no painel', Date.now()),
      d.prepare(`UPDATE mensagens SET status = 'rejeitada' WHERE id = ?`).bind(msg.id),
    ]);
  }
  else if (acao === 'bloquear') {
    await d.batch([
      d.prepare('INSERT INTO bloqueios(id,streamer_id,alvo,criado_em) VALUES(?,?,?,?)')
        .bind(idAleatorio(8), s.id, msg.ip || msg.nome.toLowerCase(), Date.now()),
      d.prepare(`UPDATE mensagens SET status = 'rejeitada' WHERE id = ?`).bind(msg.id),
    ]);
  } else return NextResponse.json({ erro: 'Ação desconhecida.' }, { status: 400 });
  return NextResponse.json({ ok: true });
}
