import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { db, streamerLogado, idAleatorio, PACOTES, pixCopiaCola, envVar } from '@/lib/server';
// Compra de pacote: gera pedido pendente + Pix pra chave da plataforma
// (vars PLATAFORMA_PIX_CHAVE / PLATAFORMA_PIX_NOME). Ativação manual no
// /admin até ligar um PSP/webhook (Mercado Pago) — sem fingir automático.
export async function POST(req: Request) {
  const s = await streamerLogado();
  if (!s) return NextResponse.json({ erro: 'Não autenticado.' }, { status: 401 });
  const { pacote } = (await req.json().catch(() => ({}))) as any;
  const p = PACOTES.find((x) => x.id === pacote);
  if (!p) return NextResponse.json({ erro: 'Pacote inválido.' }, { status: 400 });
  const id = idAleatorio(8);
  await db().prepare(`INSERT INTO pedidos(id,streamer_id,pacote,valor_centavos,creditos,status,criado_em)
    VALUES(?,?,?,?,?,?,?)`).bind(id, s.id, p.id, p.valor_centavos, p.creditos, 'pendente', Date.now()).run();
  const chave = envVar('PLATAFORMA_PIX_CHAVE');
  if (!chave) return NextResponse.json({ ok: true, pedido_id: id, pendente: true,
    aviso: 'Pedido registrado! A chave Pix da plataforma ainda não foi configurada — a ativação é manual pela nossa equipe.' });
  const copiaCola = pixCopiaCola(chave, envVar('PLATAFORMA_PIX_NOME') || 'FALANALIVE', p.valor_centavos, 'FNL' + id.toUpperCase());
  return NextResponse.json({ ok: true, pedido_id: id, pendente: true, copia_cola: copiaCola,
    qr: await QRCode.toDataURL(copiaCola, { width: 320, margin: 1 }),
    aviso: 'Pague o Pix: assim que confirmarmos o recebimento, os créditos entram no seu saldo.' });
}
