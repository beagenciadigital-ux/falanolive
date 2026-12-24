'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
export default function Admin() {
  const [pedidos, setPedidos] = useState<any[] | null>(null);
  const [erro, setErro] = useState('');
  const carregar = useCallback(async () => {
    const r = await fetch('/api/admin/pedidos', { cache: 'no-store' });
    const j: any = await r.json();
    if (!r.ok) { setErro(j.erro || 'Acesso restrito.'); return; }
    setPedidos(j.pedidos);
  }, []);
  useEffect(() => { carregar(); }, [carregar]);
  async function agir(id: string, acao: string) {
    await fetch('/api/admin/pedidos', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pedido_id: id, acao }) });
    carregar();
  }
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-10">
      <h1 className="text-3xl font-black">Admin — pedidos de pacotes</h1>
      <p className="mt-1 text-slate-600">Confira o Pix recebido e ative: os créditos entram na hora no saldo do streamer.</p>
      {erro && <p className="mt-4 rounded-xl bg-red-50 p-4 font-semibold text-red-700">{erro} Entre com a conta do e-mail admin (var ADMIN_EMAIL).</p>}
      <div className="mt-6 space-y-3">
        {pedidos?.length === 0 && <p className="text-slate-500">Nenhum pedido ainda.</p>}
        {pedidos?.map((p) => (
          <Card key={p.id}>
            <p><strong>{p.streamer_nome}</strong> (/{p.slug} · {p.email})</p>
            <p className="mt-1">Pacote <strong>{p.pacote}</strong> — {p.creditos} créditos — {(p.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} — status: <strong>{p.status}</strong></p>
            {p.status === 'pendente' && (
              <div className="mt-3 flex gap-2">
                <Button type="button" onClick={() => agir(p.id, 'ativar')}>Pix recebido — ativar créditos</Button>
                <Button type="button" variant="outline" onClick={() => agir(p.id, 'recusar')}>Recusar</Button>
              </div>)}
          </Card>
        ))}
      </div>
    </main>
  );
}
