import { NextResponse } from 'next/server';
import QRCode from 'qrcode';
import { db, streamerLogado, idAleatorio, PACOTES, reais } from '@/lib/server';
import {
  mpConfigurado, mpPublicKey, criarPagamentoPix, criarPagamentoCartao,
  aplicarPagamento, MercadoPagoApiError,
} from '@/lib/pagamentos';

// Compra de pacote via Mercado Pago (estrutura do CSMixBR): Pix on-site com
// QR/copia-e-cola da API MP ou cartão one-time com Card Payment Brick, sem
// sair do site. O webhook credita quando aprova; cartão aprovado na hora já
// credita aqui (mesma função idempotente). Sem secrets MP: nada de QR nem
// chave pessoal — o pedido fica registrado pra ativação manual no /admin.
export async function GET() {
  const s = await streamerLogado();
  if (!s) return NextResponse.json({ erro: 'Não autenticado.' }, { status: 401 });
  return NextResponse.json({
    configurado: mpConfigurado(),
    public_key: mpPublicKey() || null,
    pacotes: PACOTES,
  });
}

export async function POST(req: Request) {
  const s = await streamerLogado();
  if (!s) return NextResponse.json({ erro: 'Não autenticado.' }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as any;
  const p = PACOTES.find((x) => x.id === b.pacote);
  if (!p) return NextResponse.json({ erro: 'Pacote inválido.' }, { status: 400 });
  const metodo = b.metodo === 'cartao' ? 'cartao' : 'pix';
  if (metodo === 'cartao' && mpConfigurado() && !String(b.token || '').trim()) {
    return NextResponse.json({ erro: 'Dados do cartão incompletos. Confere e tenta de novo.' }, { status: 400 });
  }

  const id = idAleatorio(8);
  await db().prepare(
    `INSERT INTO pedidos(id,streamer_id,pacote,valor_centavos,creditos,status,criado_em,metodo)
     VALUES(?,?,?,?,?,?,?,?)`,
  ).bind(id, s.id, p.id, p.valor_centavos, p.creditos, 'pendente', Date.now(), metodo).run();

  if (!mpConfigurado()) {
    return NextResponse.json({
      ok: true, pedido_id: id, pendente: true, indisponivel: true,
      aviso: 'Pagamento online indisponível no momento. Seu pedido ficou registrado e a ativação é manual pela nossa equipe — assim que confirmarmos, os créditos entram no seu saldo.',
    });
  }

  const descricao = `FalaNaLive — pacote ${p.nome} (${p.creditos} créditos)`;
  try {
    if (metodo === 'pix') {
      const pagamento = await criarPagamentoPix({
        pedidoId: id, valorCentavos: p.valor_centavos, descricao, emailPagador: s.email,
      });
      await aplicarPagamento(pagamento);
      const dados = pagamento.point_of_interaction?.transaction_data;
      const copiaCola = dados?.qr_code || '';
      return NextResponse.json({
        ok: true, pedido_id: id, pendente: pagamento.status !== 'approved',
        mp_payment_id: String(pagamento.id), mp_status: pagamento.status,
        copia_cola: copiaCola || undefined,
        qr: dados?.qr_code_base64
          ? `data:image/png;base64,${dados.qr_code_base64}`
          : copiaCola ? await QRCode.toDataURL(copiaCola, { width: 320, margin: 1 }) : undefined,
        aviso: pagamento.status === 'approved'
          ? `Pagamento aprovado! ${p.creditos} créditos já entraram no seu saldo.`
          : `Pague o Pix de ${reais(p.valor_centavos)}: assim que o Mercado Pago confirmar, os ${p.creditos} créditos entram sozinhos no seu saldo.`,
      });
    }

    const pagamento = await criarPagamentoCartao({
      pedidoId: id, valorCentavos: p.valor_centavos, descricao, emailPagador: s.email,
      token: String(b.token),
      paymentMethodId: b.payment_method_id ? String(b.payment_method_id) : undefined,
      installments: Number(b.installments) || 1,
      issuerId: b.issuer_id ?? undefined,
      identificacao: b.identificacao?.number
        ? { type: String(b.identificacao.type || 'CPF'), number: String(b.identificacao.number) }
        : undefined,
    });
    const aplicado = await aplicarPagamento(pagamento);
    return NextResponse.json({
      ok: true, pedido_id: id, mp_payment_id: String(pagamento.id), mp_status: pagamento.status,
      pendente: aplicado.resultado === 'pendente',
      ativado: aplicado.resultado === 'creditado',
      aviso: aplicado.resultado === 'creditado'
        ? `Pagamento aprovado! ${p.creditos} créditos já entraram no seu saldo.`
        : aplicado.resultado === 'recusado'
          ? 'O cartão foi recusado pelo Mercado Pago. Confere os dados ou tenta o Pix.'
          : 'Pagamento em análise pelo Mercado Pago: assim que aprovar, os créditos entram sozinhos no seu saldo.',
    });
  } catch (e) {
    const msg = e instanceof MercadoPagoApiError ? e.message : 'Falha ao falar com o Mercado Pago.';
    return NextResponse.json({
      ok: false, pedido_id: id, pendente: true,
      erro: `Não consegui gerar o pagamento agora (${msg}). Seu pedido ficou registrado — tenta de novo em instantes.`,
    }, { status: 502 });
  }
}
