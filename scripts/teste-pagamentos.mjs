/**
 * Teste local da estrutura de pagamentos (sem rede, sem secrets reais):
 *  1. Assinatura HMAC do webhook MP: válida passa, adulterada/expirada cai.
 *  2. aplicarPagamento é idempotente: approved 2x credita 1x só; valor
 *     divergente não credita; rejected marca recusado sem creditar.
 * Roda com: node scripts/teste-pagamentos.mjs
 */
import { register } from 'node:module';

// Stub de @/lib/server (next/headers + OpenNext não rodam fora do app).
register('./teste-pagamentos-loader.mjs', import.meta.url);

const { verifyMercadoPagoSignature, hmacSha256Hex, buildMercadoPagoManifest } =
  await import('../lib/mp-assinatura.ts');
const { aplicarPagamento } = await import('../lib/pagamentos.ts');

let falhas = 0;
const ok = (nome, cond) => { console.log(`${cond ? 'OK  ' : 'FALHA'} ${nome}`); if (!cond) falhas++; };

// --- HMAC ---
const secret = 'segredo-de-teste';
const ts = String(Math.floor(Date.now() / 1000));
const manifest = buildMercadoPagoManifest({ dataId: '12345', requestId: 'req-1', ts });
const v1 = await hmacSha256Hex(secret, manifest);
const base = { secret, xRequestId: 'req-1', dataId: '12345' };
ok('assinatura válida passa', (await verifyMercadoPagoSignature({ ...base, xSignature: `ts=${ts},v1=${v1}` })).ok);
ok('assinatura adulterada cai', !(await verifyMercadoPagoSignature({ ...base, xSignature: `ts=${ts},v1=${'0'.repeat(64)}` })).ok);
ok('data.id trocado cai', !(await verifyMercadoPagoSignature({ ...base, dataId: '999', xSignature: `ts=${ts},v1=${v1}` })).ok);
const tsVelho = String(Math.floor(Date.now() / 1000) - 3600);
const v1Velho = await hmacSha256Hex(secret, buildMercadoPagoManifest({ dataId: '12345', requestId: 'req-1', ts: tsVelho }));
ok('timestamp velho cai (skew)', !(await verifyMercadoPagoSignature({ ...base, xSignature: `ts=${tsVelho},v1=${v1Velho}` })).ok);
ok('sem secret cai', !(await verifyMercadoPagoSignature({ ...base, secret: '', xSignature: `ts=${ts},v1=${v1}` })).ok);

// --- Idempotência com D1 falso (só os SQLs que aplicarPagamento usa) ---
function bancoFalso() {
  const pedidos = [{
    id: 'ped1', streamer_id: 'str1', pacote: 'starter', valor_centavos: 1990,
    creditos: 100, status: 'pendente', metodo: 'pix', mp_payment_id: null, mp_status: null,
  }];
  const streamers = [{ id: 'str1', creditos: 5 }];
  const stmt = (sql, binds = []) => ({
    bind: (...b) => stmt(sql, b),
    first: async () => {
      if (sql.includes('FROM pedidos WHERE mp_payment_id')) return pedidos.find((p) => p.mp_payment_id === binds[0]) ?? null;
      if (sql.includes('FROM pedidos WHERE id')) return pedidos.find((p) => p.id === binds[0]) ?? null;
      throw new Error('SQL inesperado: ' + sql);
    },
    run: async () => {
      let changes = 0;
      if (sql.includes("status = 'ativado'")) {
        const p = pedidos.find((x) => x.id === binds[2] && x.status === 'pendente');
        if (p) { p.status = 'ativado'; p.mp_payment_id = binds[1]; p.mp_status = 'approved'; changes = 1; }
      } else if (sql.includes("status = 'recusado'")) {
        const p = pedidos.find((x) => x.id === binds[2] && x.status === 'pendente');
        if (p) { p.status = 'recusado'; p.mp_payment_id = binds[0]; p.mp_status = binds[1]; changes = 1; }
      } else if (sql.includes('UPDATE streamers SET creditos')) {
        const s = streamers.find((x) => x.id === binds[1]);
        if (s) { s.creditos += binds[0]; changes = 1; }
      } else if (sql.includes('UPDATE pedidos SET mp_payment_id')) {
        const p = pedidos.find((x) => x.id === binds[2]);
        if (p) { p.mp_payment_id = binds[0]; p.mp_status = binds[1]; changes = 1; }
      } else throw new Error('SQL inesperado: ' + sql);
      return { meta: { changes } };
    },
  });
  return { prepare: (sql) => stmt(sql), pedidos, streamers };
}

const aprovado = { id: 777, status: 'approved', transaction_amount: 19.9, external_reference: 'fnl:ped1' };
const banco = bancoFalso();
const r1 = await aplicarPagamento(aprovado, banco);
ok('approved credita', r1.resultado === 'creditado' && banco.streamers[0].creditos === 105);
const r2 = await aplicarPagamento(aprovado, banco);
ok('approved repetido NÃO credita de novo', r2.resultado === 'ja_processado' && banco.streamers[0].creditos === 105);
const r3 = await aplicarPagamento({ ...aprovado, id: 778 }, banco);
ok('outro pagamento pro mesmo pedido não credita', r3.resultado === 'ja_processado' && banco.streamers[0].creditos === 105);

const banco2 = bancoFalso();
const r4 = await aplicarPagamento({ ...aprovado, transaction_amount: 1.0 }, banco2);
ok('valor divergente não credita', r4.resultado === 'valor_divergente' && banco2.streamers[0].creditos === 5 && banco2.pedidos[0].status === 'pendente');

const banco3 = bancoFalso();
const r5 = await aplicarPagamento({ ...aprovado, status: 'rejected' }, banco3);
ok('rejected marca recusado sem creditar', r5.resultado === 'recusado' && banco3.pedidos[0].status === 'recusado' && banco3.streamers[0].creditos === 5);

const banco4 = bancoFalso();
const r6 = await aplicarPagamento({ id: 999, status: 'approved', transaction_amount: 19.9, external_reference: 'outro:xyz' }, banco4);
ok('pagamento de outra origem é ignorado', r6.resultado === 'pedido_nao_encontrado' && banco4.streamers[0].creditos === 5);

console.log(falhas ? `\n${falhas} FALHA(S)` : '\nTodos os testes passaram.');
process.exit(falhas ? 1 : 0);
