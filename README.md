# FalaNaLive

Concorrente brasileiro do LivePix, 100% Cloudflare (Pages + D1).
Streamer paga R$ 20/mês (7 dias grátis); seguidor manda mensagem **grátis com
limite** (fila, espera entre mensagens, filtro de palavrão) ou **Pix pra
destacar** (fura a fila, overlay grande no OBS + voz pt-BR). O Pix vai direto
pra chave do streamer (BR Code gerado no servidor); a confirmação é de 1 toque
no painel (sem PSP/webhook neste MVP).

## Rodar local
npm install && npm run pages:dev   # build OpenNext + wrangler pages dev (D1 local)

## Deploy (GitHub -> Cloudflare Pages)
1. Criar D1 `falanolive-db` no painel Cloudflare.
2. Criar projeto Pages `falanolive` conectado a este repo: build
   `npm run pages:build`, saída `.pages-out`, branch `main`.
3. Binding D1 `DB` -> `falanolive-db` nas Settings do projeto (ou colar o
   database_id no wrangler.toml). O app cria as tabelas no primeiro acesso
   (migrations/0001_inicial.sql é a referência).
