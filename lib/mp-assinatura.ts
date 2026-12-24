/**
 * Verificação da assinatura Mercado Pago (`x-signature`) — mesmo padrão do CSMixBR.
 * Manifesto: `id:<data.id>;request-id:<x-request-id>;ts:<ts>;`
 * @see https://www.mercadopago.com.br/developers/pt/docs/your-integrations/notifications/webhooks
 */

const encoder = new TextEncoder();

export interface MercadoPagoSignatureParts {
  ts: string;
  v1: string;
}

export function parseMercadoPagoSignature(header: string | null | undefined): MercadoPagoSignatureParts | null {
  if (!header) return null;
  const parts: Record<string, string> = {};
  for (const chunk of header.split(',')) {
    const idx = chunk.indexOf('=');
    if (idx <= 0) continue;
    const key = chunk.slice(0, idx).trim();
    const value = chunk.slice(idx + 1).trim();
    if (key && value) parts[key] = value;
  }
  if (!parts.ts || !parts.v1) return null;
  return { ts: parts.ts, v1: parts.v1 };
}

export function buildMercadoPagoManifest(input: {
  dataId: string;
  requestId: string;
  ts: string;
}): string {
  return `id:${input.dataId};request-id:${input.requestId};ts:${input.ts};`;
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualHex(a: string, b: string): boolean {
  const left = a.toLowerCase();
  const right = b.toLowerCase();
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) {
    diff |= left.charCodeAt(i) ^ right.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyMercadoPagoSignature(input: {
  secret: string;
  xSignature: string | null | undefined;
  xRequestId: string | null | undefined;
  dataId: string | null | undefined;
  nowSeconds?: number;
  maxSkewSeconds?: number;
}): Promise<{ ok: true; ts: string } | { ok: false; reason: string }> {
  const secret = (input.secret || '').trim();
  if (!secret) return { ok: false, reason: 'missing_secret' };

  const parsed = parseMercadoPagoSignature(input.xSignature);
  if (!parsed) return { ok: false, reason: 'malformed_signature' };

  const requestId = (input.xRequestId || '').trim();
  const dataId = String(input.dataId || '').trim();
  if (!requestId) return { ok: false, reason: 'missing_request_id' };
  if (!dataId) return { ok: false, reason: 'missing_data_id' };

  const maxSkew = input.maxSkewSeconds ?? 300;
  const now = input.nowSeconds ?? Math.floor(Date.now() / 1000);
  const tsNum = Number(parsed.ts);
  if (!Number.isFinite(tsNum)) return { ok: false, reason: 'bad_timestamp' };
  const tsSeconds = parsed.ts.length > 12 ? Math.floor(tsNum / 1000) : tsNum;
  if (Math.abs(now - tsSeconds) > maxSkew) return { ok: false, reason: 'timestamp_skew' };

  const manifest = buildMercadoPagoManifest({
    dataId,
    requestId,
    ts: parsed.ts,
  });
  const expected = await hmacSha256Hex(secret, manifest);
  if (!timingSafeEqualHex(expected, parsed.v1)) return { ok: false, reason: 'mismatch' };
  return { ok: true, ts: parsed.ts };
}
