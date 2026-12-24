-- Pagamentos de pacotes via Mercado Pago (mesma estrutura do CSMixBR).
-- O app também aplica isso sozinho em garantirSchema(); este arquivo é a
-- referência pra aplicar com wrangler d1 migrations, se quiser.
ALTER TABLE pedidos ADD COLUMN metodo TEXT;
ALTER TABLE pedidos ADD COLUMN mp_payment_id TEXT;
ALTER TABLE pedidos ADD COLUMN mp_status TEXT;
CREATE TABLE IF NOT EXISTS pagamento_webhook_eventos(
  topico TEXT NOT NULL, data_id TEXT NOT NULL, criado_em INTEGER NOT NULL,
  PRIMARY KEY (topico, data_id));
