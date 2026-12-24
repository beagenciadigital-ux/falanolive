// OpenNext -> Pages advanced mode: assets estáticos + _worker.js único (bundle do wrangler)
import { cpSync, rmSync, mkdirSync, writeFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
execSync('npx wrangler deploy --config wrangler.worker.toml --dry-run --outdir /tmp/fnl-bundle', { stdio: 'inherit' });
rmSync('.pages-out', { recursive: true, force: true });
mkdirSync('.pages-out', { recursive: true });
cpSync('.open-next/assets', '.pages-out', { recursive: true });
cpSync('/tmp/fnl-bundle/worker.js', '.pages-out/_worker.js');
// Sem _routes.json o _worker.js intercepta TUDO (inclusive /_next/static/*)
// e o CSS/JS do Next retorna 404 — site abre sem Tailwind. Excluir os
// estáticos faz o Pages servir direto do CDN; o worker cuida do resto.
writeFileSync(
  '.pages-out/_routes.json',
  JSON.stringify(
    {
      version: 1,
      include: ['/*'],
      exclude: ['/_next/static/*', '/logo.svg', '/favicon.ico', '/llms.txt'],
    },
    null,
    2,
  ) + '\n',
);
console.log('Pages output pronto em .pages-out (com _routes.json)');
