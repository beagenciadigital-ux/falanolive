import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { db, garantirSchema, idAleatorio, planoAtivo, temPalavrao, pixCopiaCola, reais, type Streamer } from '@/lib/server';

async function streamer(slug: string): Promise<Streamer | null> {
  await garantirSchema();
  return (await db().prepare('SELECT * FROM streamers WHERE slug = ?').bind(slug).first<Streamer>()) ?? null;
}
export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const s = await streamer((await params).slug);
  if (!s) return NextResponse.json({ erro: 'Streamer não encontrado.' }, { status: 404 });
  const ranking = s.ranking_ligado ? (await db().prepare(
    `SELECT nome, SUM(valor_centavos) AS total, COUNT(*) AS qtd FROM mensagens
     WHERE streamer_id = ? AND tipo = 'pix' AND status IN ('pix_aprovado','na_tela','exibida')
     GROUP BY nome ORDER BY total DESC LIMIT 5`).bind(s.id).all()).results : [];
  return NextResponse.json({
    nome: s.nome, slug: s.slug, fila_pausada: !!s.fila_pausada, ranking,
    pix_min_centavos: s.pix_min_centavos, tem_pix: !!s.pix_chave, ativo: true, tem_creditos: s.creditos > 0, exigir_email: !!s.exigir_email, avatar_url: s.avatar_url, fundo_cor: s.fundo_cor, texto_publico: s.texto_publico, cor: s.cor,
    cooldown_seg: s.cooldown_seg,
  });
}
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const s = await streamer((await params).slug);
  if (!s) return NextResponse.json({ erro: 'Streamer não encontrado.' }, { status: 404 });
  if (s.fila_pausada) return NextResponse.json({ erro: 'A fila está pausada pelo streamer. Tenta de novo daqui a pouco.' }, { status: 403 });
  const { nome, texto, tipo, valor_centavos, audio_id, email } = (await req.json().catch(() => ({}))) as any;
  const nomeLimpo = String(nome || '').trim().slice(0, 30);
  const textoLimpo = String(texto || '').trim().slice(0, 200);
  if (nomeLimpo.length < 2) return NextResponse.json({ erro: 'Informe seu nome ou apelido.' }, { status: 400 });
  const emailLimpo = String(email || '').toLowerCase().trim();
  if (s.exigir_email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailLimpo))
    return NextResponse.json({ erro: 'Este canal pede seu e-mail pra enviar (anti-spam).' }, { status: 400 });
  if (textoLimpo.length < 2) return NextResponse.json({ erro: 'Escreva a mensagem.' }, { status: 400 });
  if (temPalavrao(nomeLimpo + ' ' + textoLimpo, s.palavras_bloqueadas))
    return NextResponse.json({ erro: 'Mensagem barrada pelo filtro de palavrões. Reescreve sem xingar.' }, { status: 400 });
  if (tipo !== 'pix' && /(https?:\/\/|www\.|\.com|\.br\b)/i.test(textoLimpo))
    return NextResponse.json({ erro: 'Mensagem grátis não pode ter link. Tira o link ou manda Pix pra destacar.' }, { status: 400 });
  const ipBruto = req.headers.get('cf-connecting-ip') || req.headers.get('x-forwarded-for') || 'local';
  // IPv6 rotaciona o final do endereço: cooldown/bloqueio usam o prefixo /64.
  const ipRede = ipBruto.includes(':') ? ipBruto.split(':').slice(0, 4).join(':') + '::/64' : ipBruto;
  const ip = (s.exigir_email && emailLimpo) ? 'email:' + emailLimpo : ipRede;
  const bloqueio = await db().prepare('SELECT id FROM bloqueios WHERE streamer_id = ? AND (alvo = ? OR alvo = ?)')
    .bind(s.id, ip, nomeLimpo.toLowerCase()).first();
  if (bloqueio) return NextResponse.json({ erro: 'Você foi bloqueado neste canal.' }, { status: 403 });

  if (tipo === 'pix') {
    const valor = Math.round(Number(valor_centavos) || 0);
    if (!s.pix_chave) return NextResponse.json({ erro: 'Este streamer ainda não cadastrou a chave Pix.' }, { status: 400 });
    if (valor < s.pix_min_centavos)
      return NextResponse.json({ erro: `O Pix mínimo pra destacar é ${reais(s.pix_min_centavos)}.` }, { status: 400 });
    const id = idAleatorio(8);
    await db().prepare(`INSERT INTO mensagens(id,streamer_id,nome,texto,tipo,valor_centavos,status,ip,criado_em,audio_id)
      VALUES(?,?,?,?,?,?,?,?,?,?)`).bind(id, s.id, nomeLimpo, textoLimpo, 'pix', valor, 'aguardando_pix', ip, Date.now(),
      audio_id ? String(audio_id).slice(0, 64) : null).run();
    const copiaCola = pixCopiaCola(s.pix_chave, s.pix_nome || s.nome, valor, 'FNL' + id.toUpperCase());
    const qr = await QRCode.toDataURL(copiaCola, { width: 320, margin: 1 });
    return NextResponse.json({ ok: true, tipo: 'pix', copia_cola: copiaCola, qr, valor_centavos: valor,
      aviso: 'Pague o Pix e avise no chat: o streamer confirma com 1 toque e sua mensagem fura a fila.' });
  }

  // Grátis: cooldown por IP neste canal.
  const ultima = await db().prepare(
    `SELECT criado_em FROM mensagens WHERE streamer_id = ? AND ip = ? AND tipo = 'gratis' ORDER BY criado_em DESC LIMIT 1`)
    .bind(s.id, ip).first<{ criado_em: number }>();
  const espera = ultima ? s.cooldown_seg - Math.floor((Date.now() - ultima.criado_em) / 1000) : 0;
  if (espera > 0)
    return NextResponse.json({ erro: `Calma aí: mensagem grátis é 1 a cada ${s.cooldown_seg} segundos. Faltam ${espera}s — ou manda um Pix pra destacar na hora.`, espera_seg: espera }, { status: 429 });
  // Consome 1 crédito do streamer (atômico: sem saldo, não entra).
  const debito = await db().prepare('UPDATE streamers SET creditos = creditos - 1 WHERE id = ? AND creditos > 0').bind(s.id).run();
  if (!debito.meta.changes)
    return NextResponse.json({ erro: 'As mensagens grátis deste canal acabaram por agora. Manda um Pix pra destacar — esse sempre entra!' }, { status: 403 });
  const naFila = await db().prepare(
    `SELECT COUNT(*) AS n FROM mensagens WHERE streamer_id = ? AND status = 'na_fila'`).bind(s.id).first<{ n: number }>();
  await db().prepare(`INSERT INTO mensagens(id,streamer_id,nome,texto,tipo,valor_centavos,status,ip,criado_em)
    VALUES(?,?,?,?,?,?,?,?,?)`).bind(idAleatorio(8), s.id, nomeLimpo, textoLimpo, 'gratis', null, s.modo_aprovacao ? 'aguardando_aprovacao' : 'na_fila', ip, Date.now()).run();
  return NextResponse.json({ ok: true, tipo: 'gratis', posicao: (naFila?.n ?? 0) + 1 });
}
