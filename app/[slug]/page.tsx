'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Zap, MessageSquare } from 'lucide-react';

export default function PaginaPublica() {
  const { slug } = useParams<{ slug: string }>();
  const [info, setInfo] = useState<any>(null);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState('');
  const [pix, setPix] = useState<any>(null);
  const [enviando, setEnviando] = useState(false);
  const [modo, setModo] = useState<'gratis' | 'pix'>('gratis');
  const [valor, setValor] = useState('5,00');
  const [audioId, setAudioId] = useState(''); const [textoLen, setTextoLen] = useState(0);
  const [gravando, setGravando] = useState(false);
  async function gravarAudio() {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream); const partes: Blob[] = [];
      rec.ondataavailable = (e) => partes.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop()); setGravando(false);
        const fd = new FormData();
        fd.append('audio', new Blob(partes, { type: rec.mimeType || 'audio/webm' }), 'audio.webm');
        const r = await fetch(`/api/publico/${slug}/audio`, { method: 'POST', body: fd });
        const j: any = await r.json();
        if (!r.ok) setErro(j.erro || 'Não deu pra enviar o áudio.');
        else { setAudioId(j.audio_id); setSucesso('Áudio gravado! Ele toca na live no lugar da voz.'); }
      };
      rec.start(); setGravando(true);
      setTimeout(() => rec.state !== 'inactive' && rec.stop(), 20000);
      (window as any).__fnlRec = rec;
    } catch { setErro('Sem acesso ao microfone. Libera o microfone ou manda em texto.'); }
  }
  useEffect(() => {
    fetch(`/api/publico/${slug}`).then(async (r) => {
      const j: any = await r.json();
      if (!r.ok) setErro(j.erro || 'Streamer não encontrado.'); else setInfo(j);
    });
  }, [slug]);
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErro(''); setSucesso(''); setPix(null); setEnviando(true);
    const dados = Object.fromEntries(new FormData(e.currentTarget).entries());
    const corpo: any = { nome: dados.nome, texto: dados.texto, tipo: modo };
    if (modo === 'pix' && audioId) corpo.audio_id = audioId;
    if (modo === 'pix') corpo.valor_centavos = Math.round(parseFloat(valor.replace(/\./g, '').replace(',', '.')) * 100);
    const r = await fetch(`/api/publico/${slug}`, {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo),
    });
    const j: any = await r.json().catch(() => ({}));
    setEnviando(false);
    if (!r.ok) { setErro(j.erro || 'Não foi possível enviar.'); return; }
    if (j.tipo === 'pix') setPix(j);
    else setSucesso(`Mensagem enviada! Você é o nº ${j.posicao} da fila. Fica de olho na live.`);
    (e.target as HTMLFormElement).reset();
  }
  if (!info && !erro) return <main className="p-8 text-center text-lg">Carregando…</main>;
  if (!info) return <main className="mx-auto max-w-md p-8 text-center"><h1 className="text-2xl font-black">Ops!</h1><p className="mt-2 text-slate-600">{erro}</p></main>;
  return (
    <main className="min-h-dvh px-4 py-8" style={{ background: info.fundo_cor || undefined }}><div className="mx-auto w-full max-w-xl">
      <p className="text-center text-sm font-bold uppercase tracking-wide text-brand">FalaNaLive</p>
      {info.avatar_url && <img src={info.avatar_url} alt="" className="mx-auto mt-2 size-24 rounded-full object-cover" />}
      <h1 className="mt-1 text-center text-3xl font-black">Manda um salve pra {info.nome}</h1>
      {info.texto_publico && <p className="mt-1 text-center font-semibold text-slate-700">{info.texto_publico}</p>}
      <p className="mt-2 text-center text-slate-600">Grátis entra na fila. Com Pix, fura a fila, aparece grande e é lido em voz alta.</p>
      {info.fila_pausada && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-center font-semibold text-amber-800">A fila está pausada agora. Volta daqui a pouco.</p>}
      {!info.tem_creditos && <p className="mt-4 rounded-xl bg-amber-50 p-3 text-center font-semibold text-amber-800">As mensagens grátis acabaram por agora — mas o Pix de destaque continua entrando!</p>}
      <div className="mt-6 grid grid-cols-2 gap-2" role="tablist">
        <Button type="button" variant={modo === 'gratis' ? 'default' : 'outline'} onClick={() => setModo('gratis')}>
          <MessageSquare /> Grátis
        </Button>
        <Button type="button" variant={modo === 'pix' ? 'default' : 'outline'} onClick={() => setModo('pix')}>
          <Zap /> Pix destaque
        </Button>
      </div>
      <Card className="mt-4">
        <form onSubmit={enviar} className="space-y-4">
          <div><Label htmlFor="nome">Seu nome ou apelido</Label>
            <Input id="nome" name="nome" required maxLength={30} placeholder="Como vão te chamar na live" /></div>
          {info.exigir_email && (
            <div><Label htmlFor="email">Seu e-mail (anti-spam)</Label>
              <Input id="email" name="email" type="email" required inputMode="email" placeholder="voce@email.com" /></div>
          )}
          <div><Label htmlFor="texto">Mensagem</Label>
            <Input id="texto" name="texto" required maxLength={200} placeholder="Escreve aí"
              onChange={(e) => setTextoLen(e.target.value.length)} />
            <p className="mt-1 text-right text-sm text-slate-500">{textoLen}/200</p></div>
          {modo === 'pix' && (
            <div><Label htmlFor="valor">Valor do Pix (mínimo {(info.pix_min_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})</Label>
              <div className="flex items-center gap-2"><span className="font-bold">R$</span>
                <Input id="valor" value={valor} inputMode="decimal" required
                  onChange={(e) => setValor(e.target.value.replace(/[^0-9,]/g, ''))} /></div>
              {!info.tem_pix && <p className="mt-1 text-sm font-semibold text-red-600">Este streamer ainda não cadastrou a chave Pix.</p>}
              <Button type="button" variant="outline" className="mt-2 w-full"
                onClick={() => gravando ? (window as any).__fnlRec?.stop() : gravarAudio()}>
                {gravando ? '⏹ Parar gravação' : audioId ? '🎙 Áudio gravado — gravar de novo' : '🎙 Gravar minha voz (até 20s, opcional)'}
              </Button>
            </div>
          )}
          {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 font-semibold text-red-700">{erro}</p>}
          {sucesso && <p className="rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">{sucesso}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={enviando || info.fila_pausada || (modo === 'gratis' && !info.tem_creditos)}>
            {enviando ? 'Enviando…' : modo === 'pix' ? 'Gerar Pix e destacar' : 'Enviar grátis pra fila'}
          </Button>
          <p className="text-center text-sm text-slate-500">
            {modo === 'gratis' ? `Limite: 1 mensagem grátis a cada ${info.cooldown_seg} segundos.` : 'O Pix vai direto pra chave do streamer.'}
          </p>
        </form>
        {pix && (
          <div className="mt-6 space-y-3 text-center">
            <p className="font-bold">Paga o Pix de {(pix.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} pra destacar:</p>
            <img src={pix.qr} alt="QR Code do Pix" className="mx-auto size-56 rounded-xl border" />
            <textarea readOnly value={pix.copia_cola} rows={3} className="w-full rounded-xl border p-3 text-sm" />
            <Button type="button" className="w-full" onClick={() => navigator.clipboard.writeText(pix.copia_cola)}>
              Copiar código Pix
            </Button>
            <p className="text-sm text-slate-600">{pix.aviso}</p>
          </div>
        )}
      </Card>
      {info.ranking?.length > 0 && (
        <Card className="mt-4">
          <h2 className="text-lg font-black">🏆 Maiores apoiadores</h2>
          <ol className="mt-2 space-y-1">
            {info.ranking.map((r: any, i: number) => (
              <li key={r.nome} className="flex justify-between"><span>{i + 1}. {r.nome}</span>
                <strong>{(r.total / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</strong></li>
            ))}
          </ol>
        </Card>
      )}
      <p className="mt-6 text-center">
        <button type="button" className="text-sm font-semibold text-slate-500 underline"
          onClick={async () => { await fetch(`/api/publico/${slug}/denunciar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ motivo: 'Denúncia da página pública' }) }); setSucesso('Denúncia enviada. Obrigado!'); }}>
          Denunciar esta página</button>
      </p>
      </div>
    </main>
  );
}
