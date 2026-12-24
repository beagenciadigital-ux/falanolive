import { NextResponse } from 'next/server';
import { db, garantirSchema } from '@/lib/server';
import { verifyMercadoPagoSignature } from '@/lib/mp-assinatura';
import { mpConfigurado, mpWebhookSecret, buscarPagamento, aplicarPagamento } from '@/lib/pagamentos';

// Webhook Mercado Pago — mesmo padrão do CSMixBR: valida x-signature
// (HMAC-SHA256 do manifesto id/request-id/ts), busca o pagamento na API MP
// (nunca confia no corpo) e credita de forma idempotente. URL pra cadastrar
// no painel MP: https://falanolive.pages.dev/api/payments/mercadopago/webhook
// (evento: Pagamentos / payment).
export async function POST(req: Request) {
  await garantirSchema();
  const raw = await req.text();
  let payload: Record<string, unknown> = {};
  if (raw) {
    try { payload = JSON.parse(raw) as Record<string, unknown>; }
    catch { return NextResponse.json({ error: 'BAD_JSON' }, { status: 400 }); }
  }

  const url = new URL(req.url);
  const dataId =
    url.searchParams.get('data.id') ||
    (payload.data && typeof payload.data === 'object'
      ? String((payload.data as { id?: unknown }).id || '')
      : '') ||
    (typeof payload.id === 'string' || typeof payload.id === 'number' ? String(payload.id) : '');
  const topic =
    url.searchParams.get('type') || url.searchParams.get('topic') ||
    String(payload.type || payload.topic || 'payment');

  const secret = mpWebhookSecret();
  if (!secret) {
    // Sem secret configurado não dá pra confiar em ninguém: rejeita sem 5xx.
    return NextResponse.json({ error: 'WEBHOOK_SECRET_MISSING' }, { status: 401 });
  }
  const verified = await verifyMercadoPagoSignature({
    secret,
    xSignature: req.headers.get('x-signature'),
    xRequestId: req.headers.get('x-request-id'),
    dataId,
  });
  if (!verified.ok) {
    return NextResponse.json({ error: 'INVALID_SIGNATURE', reason: verified.reason }, { status: 401 });
  }

  if (!dataId || !topic.toLowerCase().includes('payment')) {
    return NextResponse.json({ received: true, ignorado: topic });
  }

  // Como no CSMix: aplica sempre (aplicarPagamento é idempotente na transição
  // pendente → ativado) e só depois registra o evento. Registrar antes
  // barraria o payment.updated que traz a aprovação do Pix.
  if (!mpConfigurado()) {
    return NextResponse.json({ error: 'MP_NOT_CONFIGURED' }, { status: 503 });
  }

  let pagamento;
  try {
    pagamento = await buscarPagamento(dataId);
  } catch {
    // 503 faz o Mercado Pago tentar de novo; o evento ainda não foi gravado.
    return NextResponse.json({ error: 'MP_FETCH_FAILED' }, { status: 503 });
  }

  const aplicado = await aplicarPagamento(pagamento);
  await db().prepare(
    'INSERT OR IGNORE INTO pagamento_webhook_eventos(topico, data_id, criado_em) VALUES(?,?,?)',
  ).bind(topic, dataId, Date.now()).run();

  return NextResponse.json({ received: true, ...aplicado });
}
