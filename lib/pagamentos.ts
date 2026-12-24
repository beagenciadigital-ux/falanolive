/**
 * Pagamentos de pacotes via Mercado Pago — mesma estrutura do CSMixBR:
 * Pix avulso on-site (POST /v1/payments, payment_method_id=pix), cartão
 * one-time via Card Payment Brick (token gerado no navegador), webhook com
 * x-signature HMAC-SHA256 e crédito idempotente.
 *
 * Secrets (Cloudflare, nunca no código): MP_ACCESS_TOKEN, MP_PUBLIC_KEY,
 * MP_WEBHOOK_SECRET. Sem MP_ACCESS_TOKEN a compra não inventa QR nem chave
 * pessoal: o pedido fica registrado pra ativação manual no /admin.
 */
import { db, envVar } from '@/lib/server';

const MP_API = 'https://api.mercadopago.com';

export interface MpPayment {
  id: number | string;
  status: string;
  status_detail?: string;
  payment_method_id?: string;
  transaction_amount?: number;
  date_approved?: string;
  external_reference?: string;
  point_of_interaction?: {
    transaction_data?: {
      qr_code?: string;
      qr_code_base64?: string;
      ticket_url?: string;
    };
  };
}

export class MercadoPagoApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'MercadoPagoApiError';
    this.status = status;
  }
}

export const mpAccessToken = () => (envVar('MP_ACCESS_TOKEN') || '').trim();
export const mpPublicKey = () => (envVar('MP_PUBLIC_KEY') || '').trim();
export const mpWebhookSecret = () => (envVar('MP_WEBHOOK_SECRET') || '').trim();
export const mpConfigurado = () => Boolean(mpAccessToken());

async function mpFetch<T>(
  path: string,
  init: RequestInit & { idempotencyKey?: string } = {},
): Promise<T> {
  const token = mpAccessToken();
  if (!token) throw new MercadoPagoApiError('MP_ACCESS_TOKEN ausente', 503);
  const { idempotencyKey, headers, ...rest } = init;
  const res = await fetch(`${MP_API}${path}`, {
    ...rest,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(idempotencyKey ? { 'X-Idempotency-Key': idempotencyKey } : {}),
      ...headers,
    },
  });
  const text = await res.text();
  let body: unknown = null;
  if (text) {
    try { body = JSON.parse(text); } catch { body = text; }
  }
  if (!res.ok) {
    const msg = typeof body === 'object' && body && 'message' in body
      ? String((body as { message: unknown }).message)
      : `Mercado Pago HTTP ${res.status}`;
    throw new MercadoPagoApiError(msg, res.status);
  }
  return body as T;
}

/** external_reference que amarra o pagamento MP ao pedido local. */
export const referenciaPedido = (pedidoId: string) => `fnl:${pedidoId}`;
export function pedidoDaReferencia(ref: string | undefined | null): string | null {
  const m = /^fnl:([A-Za-z0-9]+)$/.exec(String(ref || '').trim());
  return m ? m[1] : null;
}

export async function criarPagamentoPix(input: {
  pedidoId: string;
  valorCentavos: number;
  descricao: string;
  emailPagador: string;
}): Promise<MpPayment> {
  return mpFetch<MpPayment>('/v1/payments', {
    method: 'POST',
    idempotencyKey: `fnl-pix-${input.pedidoId}`,
    body: JSON.stringify({
      transaction_amount: input.valorCentavos / 100,
      description: input.descricao,
      payment_method_id: 'pix',
      payer: { email: input.emailPagador },
      date_of_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      external_reference: referenciaPedido(input.pedidoId),
    }),
  });
}

export async function criarPagamentoCartao(input: {
  pedidoId: string;
  valorCentavos: number;
  descricao: string;
  emailPagador: string;
  token: string;
  paymentMethodId?: string;
  installments?: number;
  issuerId?: string | number;
  identificacao?: { type: string; number: string };
}): Promise<MpPayment> {
  return mpFetch<MpPayment>('/v1/payments', {
    method: 'POST',
    idempotencyKey: `fnl-cartao-${input.pedidoId}`,
    body: JSON.stringify({
      transaction_amount: input.valorCentavos / 100,
      token: input.token,
      description: input.descricao,
      installments: input.installments || 1,
      ...(input.paymentMethodId ? { payment_method_id: input.paymentMethodId } : {}),
      ...(input.issuerId != null && input.issuerId !== '' ? { issuer_id: input.issuerId } : {}),
      payer: {
        email: input.emailPagador,
        ...(input.identificacao ? { identification: input.identificacao } : {}),
      },
      external_reference: referenciaPedido(input.pedidoId),
    }),
  });
}

export async function buscarPagamento(id: string): Promise<MpPayment> {
  return mpFetch<MpPayment>(`/v1/payments/${encodeURIComponent(id)}`);
}

type Pedido = {
  id: string; streamer_id: string; pacote: string;
  valor_centavos: number; creditos: number; status: string;
  metodo: string | null; mp_payment_id: string | null; mp_status: string | null;
};

/**
 * Aplica um pagamento MP ao pedido local. Idempotente: o crédito só entra na
 * transição pendente → ativado (UPDATE condicional), então webhook repetido,
 * retry do MP ou aprovação síncrona do cartão nunca creditam 2x.
 * `banco` é injetável pra teste; no app usa o D1.
 */
export async function aplicarPagamento(
  pagamento: MpPayment,
  banco: D1Database = db(),
): Promise<{ resultado: string; pedido_id?: string }> {
  const mpId = String(pagamento.id);
  let pedido = await banco.prepare('SELECT * FROM pedidos WHERE mp_payment_id = ?')
    .bind(mpId).first<Pedido>();
  if (!pedido) {
    const refId = pedidoDaReferencia(pagamento.external_reference);
    if (refId) {
      pedido = await banco.prepare('SELECT * FROM pedidos WHERE id = ?')
        .bind(refId).first<Pedido>();
    }
  }
  if (!pedido) return { resultado: 'pedido_nao_encontrado' };

  // Confere o valor: pagamento aprovado de outro valor não credita.
  const valorPagoCentavos = Math.round(Number(pagamento.transaction_amount || 0) * 100);
  if (pagamento.status === 'approved' && valorPagoCentavos !== pedido.valor_centavos) {
    await banco.prepare('UPDATE pedidos SET mp_payment_id = ?, mp_status = ? WHERE id = ?')
      .bind(mpId, 'valor_divergente', pedido.id).run();
    return { resultado: 'valor_divergente', pedido_id: pedido.id };
  }

  if (pagamento.status === 'approved') {
    const transicao = await banco.prepare(
      `UPDATE pedidos SET status = 'ativado', ativado_em = ?, mp_payment_id = ?, mp_status = 'approved'
       WHERE id = ? AND status = 'pendente'`,
    ).bind(Date.now(), mpId, pedido.id).run();
    if (!transicao.meta.changes) {
      return { resultado: 'ja_processado', pedido_id: pedido.id };
    }
    await banco.prepare('UPDATE streamers SET creditos = creditos + ? WHERE id = ?')
      .bind(pedido.creditos, pedido.streamer_id).run();
    return { resultado: 'creditado', pedido_id: pedido.id };
  }

  if (['rejected', 'cancelled', 'refunded', 'charged_back'].includes(pagamento.status)) {
    await banco.prepare(
      `UPDATE pedidos SET status = 'recusado', mp_payment_id = ?, mp_status = ?
       WHERE id = ? AND status = 'pendente'`,
    ).bind(mpId, pagamento.status, pedido.id).run();
    return { resultado: 'recusado', pedido_id: pedido.id };
  }

  await banco.prepare('UPDATE pedidos SET mp_payment_id = ?, mp_status = ? WHERE id = ?')
    .bind(mpId, pagamento.status, pedido.id).run();
  return { resultado: 'pendente', pedido_id: pedido.id };
}
