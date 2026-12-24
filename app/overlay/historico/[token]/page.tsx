'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
export default function Widget() {
  const { token } = useParams<{ token: string }>();
  const [d, setD] = useState<any>(null);
  useEffect(() => {
    document.body.style.background = 'transparent';
    const buscar = () => fetch(`/api/widgets?token=${token}`, { cache: 'no-store' }).then((r) => r.json()).then(setD).catch(() => {});
    buscar(); const t = setInterval(buscar, 3000); return () => clearInterval(t);
  }, [token]);
  if (!d) return <main style={{ background: 'transparent' }} />;
  const tipo: string = 'historico';
  if (tipo === 'total') return (
    <main className="flex min-h-dvh items-center justify-center" style={{ background: 'transparent' }}>
      <div className="rounded-3xl px-8 py-5 text-center text-white shadow-2xl" style={{ background: d.cor }}>
        <p className="text-5xl font-black">{d.total_hoje}</p>
        <p className="font-bold">mensagens hoje na live</p>
      </div>
    </main>);
  const lista = tipo === 'ultima' ? d.recentes.slice(0, 1) : d.recentes;
  return (
    <main className="flex min-h-dvh items-end justify-center p-4" style={{ background: 'transparent' }}>
      <div className="w-full max-w-xl space-y-2">
        {lista.length === 0 && <p className="rounded-2xl bg-black/70 p-4 font-bold text-white">Manda tua mensagem grátis pelo QR!</p>}
        {lista.map((m: any, i: number) => (
          <div key={i} className="rounded-2xl p-4 text-white shadow-xl"
            style={{ background: m.tipo === 'pix' ? d.cor : 'rgba(20,14,40,.88)' }}>
            <p className="font-black">{m.nome}{m.tipo === 'pix' && <span className="ml-2 rounded-full bg-white/25 px-2 py-0.5 text-sm">{(m.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</span>}</p>
            <p className="text-lg">{m.texto}</p>
          </div>
        ))}
      </div>
    </main>);
}
