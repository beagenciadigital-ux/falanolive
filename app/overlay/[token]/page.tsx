'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';

// Overlay de alertas pro OBS: fundo transparente, polling de 2s.
// Pix aprovado = cartão grande + voz (TTS pt-BR) ou áudio do seguidor + som.
// Grátis = cartão simples. Meta de live em barra quando configurada.
export default function Overlay() {
  const { token } = useParams<{ token: string }>();
  const [msg, setMsg] = useState<any>(null);
  const [cfg, setCfg] = useState<any>(null);
  const tocada = useRef<string>(''); const ultimoParar = useRef<number>(0); const audioAtual = useRef<HTMLAudioElement | null>(null);
  useEffect(() => {
    document.body.style.background = 'transparent';
    let vivo = true;
    async function buscar() {
      try {
        const r = await fetch(`/api/overlay?token=${token}`, { cache: 'no-store' });
        const j: any = await r.json();
        if (!vivo) return;
        setCfg(j.config || null); setMsg(j.mensagem || null);
        if (j.config?.parar_audio_em && j.config.parar_audio_em > ultimoParar.current) {
          ultimoParar.current = j.config.parar_audio_em;
          speechSynthesis.cancel(); audioAtual.current?.pause();
        }
        const m = j.mensagem;
        if (m && tocada.current !== m.id) {
          tocada.current = m.id;
          if (j.config?.som_alerta) {
            try {
              const ctx = new AudioContext();
              const osc = ctx.createOscillator(); const ganho = ctx.createGain();
              osc.frequency.value = m.tipo === 'pix' ? 880 : 520;
              ganho.gain.setValueAtTime(0.12, ctx.currentTime);
              ganho.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
              osc.connect(ganho).connect(ctx.destination); osc.start(); osc.stop(ctx.currentTime + 0.5);
            } catch { /* OBS sem áudio liberado */ }
          }
          if (m.tipo === 'pix' && m.audio_id) {
            audioAtual.current = new Audio(`/api/audio/${m.audio_id}`); audioAtual.current.play().catch(() => {});
          } else if (m.tipo === 'pix' && j.config?.voz_ligada) {
            const fala = new SpeechSynthesisUtterance(
              `${m.nome} mandou ${(m.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}: ${m.texto}`);
            fala.lang = 'pt-BR'; fala.rate = j.config.voz_velocidade || 1; fala.pitch = j.config.voz_tom || 1;
            const vozesPt = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('pt'));
            const voz = vozesPt.find((v) => j.config.voz_genero === 'masculina'
              ? /male|masculin|daniel|felipe|ricardo/i.test(v.name)
              : /female|feminin|maria|francisca|luciana/i.test(v.name)) || vozesPt[0];
            if (voz) fala.voice = voz;
            speechSynthesis.speak(fala);
          }
        }
      } catch { /* tenta no próximo ciclo */ }
    }
    buscar();
    const t = setInterval(buscar, 2000);
    return () => { vivo = false; clearInterval(t); };
  }, [token]);
  const escala = cfg?.fonte_escala || 1;
  const metaPct = cfg?.meta_valor > 0 ? Math.min(100, Math.round((cfg.meta_atual / cfg.meta_valor) * 100)) : null;
  const destaque = msg?.tipo === 'pix';
  return (
    <main className={`flex min-h-dvh flex-col ${cfg?.posicao === 'topo' ? 'justify-start' : 'justify-end'} items-center gap-3 p-6`}
      style={{ background: 'transparent' }}>
      {msg && (
        <div key={msg.id} className={`${cfg?.transicao === 'slide' ? 'fnl-slide' : cfg?.transicao === 'glitch' ? 'fnl-glitch' : 'fnl-entra'} w-full max-w-3xl rounded-3xl p-6 text-white shadow-2xl`}
          style={{ background: destaque ? (cfg?.cor || '#7c3aed') : 'rgba(20,14,40,.88)', fontSize: `${escala}rem` }}>
          <p className={destaque ? 'text-2xl font-black' : 'text-lg font-bold'}>
            {msg.nome}
            {destaque && <span className="ml-3 rounded-full bg-white/25 px-3 py-1 text-lg">
              {(msg.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </span>}
          </p>
          <p className={destaque ? 'mt-2 text-3xl font-bold leading-snug' : 'mt-1 text-xl leading-snug'}>{msg.texto}</p>
          {destaque && cfg?.gif_url && <img src={cfg.gif_url} alt="" className="mt-3 max-h-48 rounded-2xl" />}
        </div>
      )}
      {metaPct !== null && (
        <div className="w-full max-w-3xl rounded-2xl bg-black/70 p-3 text-white">
          <p className="text-sm font-bold">
            Meta da live: {cfg.meta_tipo === 'pix'
              ? `${(cfg.meta_atual / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} de ${(cfg.meta_valor / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`
              : `${cfg.meta_atual} de ${cfg.meta_valor} mensagens`} ({metaPct}%)
          </p>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-white/25">
            <div className="h-full rounded-full transition-all" style={{ width: `${metaPct}%`, background: cfg?.cor || '#7c3aed' }} />
          </div>
        </div>
      )}
    </main>
  );
}
