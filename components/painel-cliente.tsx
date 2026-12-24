'use client';
import { useCallback, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Copy, Pause, Play, Zap, Check, X, Ban, MonitorPlay, LogOut } from 'lucide-react';
import CheckoutCartao from '@/components/checkout-cartao';

const rotuloStatus: Record<string, string> = {
  na_fila: 'Na fila (grátis)', aguardando_pix: 'Pix aguardando sua confirmação', aguardando_aprovacao: 'Aguardando sua aprovação',
  pix_aprovado: 'Pix aprovado — vai destacar', na_tela: 'Na tela agora',
  exibida: 'Já apareceu', rejeitada: 'Rejeitada',
};
export default function PainelCliente() {
  const [dados, setDados] = useState<any>(null);
  const [aviso, setAviso] = useState('');
  const [metodoCompra, setMetodoCompra] = useState<'pix' | 'cartao'>('pix');
  const [pacoteCartao, setPacoteCartao] = useState<any>(null);
  const carregar = useCallback(async () => {
    const r = await fetch('/api/painel/fila', { cache: 'no-store' });
    if (r.status === 401) { window.location.href = '/entrar'; return; }
    setDados(await r.json());
  }, []);
  useEffect(() => { carregar(); const t = setInterval(carregar, 4000); return () => clearInterval(t); }, [carregar]);
  async function acao(acaoNome: string, mensagem_id?: string) {
    await fetch('/api/painel/acao', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ acao: acaoNome, mensagem_id }) });
    carregar();
  }
  async function copiar(texto: string, oque: string) {
    await navigator.clipboard.writeText(texto); setAviso(`${oque} copiado!`);
    setTimeout(() => setAviso(''), 2500);
  }
  async function salvarConfig(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    await fetch('/api/painel/config', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        pix_chave: f.get('pix_chave'), pix_nome: f.get('pix_nome'),
        pix_min_centavos: Math.round(parseFloat(String(f.get('pix_min')).replace(',', '.')) * 100),
        tempo_tela_seg: Number(f.get('tempo')), cooldown_seg: Number(f.get('cooldown')),
        cor: f.get('tema') && f.get('tema') !== 'custom' ? f.get('tema') : f.get('cor'),
        voz_ligada: f.get('voz') === 'on', transicao: f.get('transicao'),
        exigir_email: f.get('exigir_email') === 'on', gif_url: f.get('gif_url'),
        gif_ligado: f.get('gif') === 'on', voz_genero: f.get('voz_genero'),
        voz_tom: Number(f.get('voz_tom')), avatar_url: f.get('avatar_url'),
        fundo_cor: f.get('fundo_cor'), texto_publico: f.get('texto_publico'),
        palavras_bloqueadas: f.get('palavras'), modo_aprovacao: f.get('aprovacao') === 'on',
        meta_tipo: f.get('meta_tipo'), meta_valor: f.get('meta_tipo') === 'pix'
          ? Math.round(parseFloat(String(f.get('meta_valor')).replace(',', '.') || '0') * 100)
          : Math.round(Number(f.get('meta_valor')) || 0),
        ranking_ligado: f.get('ranking') === 'on', som_alerta: f.get('som') === 'on',
        posicao: f.get('posicao'), fonte_escala: Number(f.get('fonte')),
        voz_velocidade: Number(f.get('voz_vel')),
      }) });
    setAviso('Configurações salvas!'); carregar();
  }
  if (!dados) return <main className="p-8 text-center text-lg">Carregando seu painel…</main>;
  const s = dados.streamer;
  const linkPublico = `${dados.origem}/${s.slug}`;
  const linkOverlay = `${dados.origem}/overlay/${s.overlay_token}`;
  const [compra, setCompra] = useState<any>(null); const [busca, setBusca] = useState('');
  async function comprar(pacote: string, metodo: 'pix' | 'cartao' = 'pix', extra: any = {}) {
    const r = await fetch('/api/painel/pacotes', { method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ pacote, metodo, ...extra }) });
    const resultado: any = await r.json();
    setCompra(resultado.erro ? { aviso: resultado.erro } : resultado);
    carregar();
    return resultado;
  }
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pb-16">
      <header className="flex items-center justify-between py-5">
        <span className="text-2xl font-black">Fala<span className="text-brand">NaLive</span></span>
        <Button variant="ghost" onClick={async () => { await fetch('/api/auth/logout', { method: 'POST' }); window.location.href = '/'; }}>
          <LogOut /> Sair
        </Button>
      </header>
      <nav className="flex flex-wrap gap-2 py-2 text-sm font-bold">
        {[['#inicio','Início'],['#aovivo','Ao vivo'],['#widgets','Widgets overlay'],['#pagina','Página do espectador'],
          ['#bloqueados','Bloqueados'],['#denuncias','Denúncias'],['#pacotes','Pacotes'],
          ['#compras','Histórico de compras'],['#conta','Conta pessoal'],['#ajuda','Ajuda']].map(([href, rotulo]) => (
          <a key={href} href={href} className="rounded-full bg-white px-3 py-2 shadow-sm">{rotulo}</a>
        ))}
        <button type="button" className="rounded-full bg-slate-900 px-3 py-2 text-white"
          onClick={() => document.documentElement.classList.toggle('dark')}>Claro/escuro</button>
      </nav>
      <h1 id="inicio" className="text-3xl font-black">Olá, {s.nome}!</h1>
      <p className={`mt-3 rounded-xl p-4 font-semibold ${s.creditos > 0 ? 'bg-violet-50 text-violet-800' : 'bg-red-50 text-red-700'}`}>
        Saldo: <strong>{s.creditos} crédito(s)</strong> — cada mensagem grátis de seguidor consome 1.
        {s.creditos === 0 && ' Sem saldo, mensagem grátis não entra (Pix de destaque continua entrando). Compra um pacote abaixo!'}
      </p>
      {aviso && <p className="mt-3 rounded-xl bg-emerald-50 p-3 font-semibold text-emerald-800">{aviso}</p>}

      <Card className="mt-6">
        <h2 className="text-xl font-black">Começando em 4 passos</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
          <li>Conta criada ✓ (você ganhou 5 créditos de teste)</li>
          <li>Copia o <strong>overlay de alertas</strong> abaixo e cola no OBS (Fonte → Navegador)</li>
          <li>Copia o <strong>overlay de QR code</strong> e cola numa fonte menor, no canto da tela</li>
          <li>Toca em <strong>Testar overlay</strong> — a mensagem de teste não consome crédito</li>
        </ol>
      </Card>
      <Card className="mt-6">
        <h2 className="text-xl font-black">Seus números</h2>
        <div className="mt-3 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
          {[['Mensagens hoje', dados.stats.hoje], ['Na semana', dados.stats.semana],
            ['Créditos consumidos', dados.stats.creditos_consumidos],
            ['Pix aprovados', `${dados.stats.pix_qtd} · ${(dados.stats.pix_total_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}`]
          ].map(([rotulo, valor]: any) => (
            <div key={rotulo} className="rounded-2xl bg-violet-50 p-3">
              <p className="text-2xl font-black">{valor}</p><p className="text-sm text-slate-600">{rotulo}</p>
            </div>
          ))}
        </div>
        {dados.stats.top?.length > 0 && (
          <p className="mt-3 text-slate-600">Quem mais manda: {dados.stats.top.map((t: any) => `${t.nome} (${t.qtd})`).join(' · ')}</p>)}
      </Card>
      <Card className="mt-6" >
        <h2 id="widgets" className="text-xl font-black">Widgets overlay (OBS)</h2>
        <p className="text-sm text-slate-600">Tamanhos recomendados: alerta principal 1920×1080 · QR ~320×400 · última/total/histórico ~480×320. Mesma chave secreta em todos.</p>
        <Label className="mt-4 block">Página pros seguidores (divulga essa)</Label>
        <div className="flex gap-2"><Input readOnly value={linkPublico} />
          <Button type="button" onClick={() => copiar(linkPublico, 'Link da página')}><Copy /></Button></div>
        <Label className="mt-4 block">Overlay pro OBS (secreto — não mostra pra ninguém)</Label>
        <div className="flex gap-2"><Input readOnly value={linkOverlay} />
          <Button type="button" onClick={() => copiar(linkOverlay, 'Link do overlay')}><Copy /></Button></div>
        <Label className="mt-4 block">Overlay de QR code pro OBS (seguidor escaneia e manda mensagem)</Label>
        <div className="flex gap-2"><Input readOnly value={`${dados.origem}/overlay/qr/${s.overlay_token}`} />
          <Button type="button" onClick={() => copiar(`${dados.origem}/overlay/qr/${s.overlay_token}`, 'Link do QR')}><Copy /></Button></div>
        <p className="mt-2 text-sm text-slate-600">No OBS: Fontes → + → Navegador → cola o link do overlay (largura 1280, altura 720). O QR vai numa fonte separada, menor.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {[['ultima', 'Widget: última mensagem'], ['total', 'Widget: total de hoje'], ['historico', 'Widget: histórico']].map(([w, rotulo]) => (
            <Button key={w} type="button" variant="outline" onClick={() => copiar(`${dados.origem}/overlay/${w}/${s.overlay_token}`, rotulo)}>
              <Copy /> {rotulo}
            </Button>
          ))}
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={() => acao('testar')}><MonitorPlay /> Testar overlay</Button>
          <Button type="button" variant="outline" onClick={() => acao('pular')}>Pular mensagem da tela</Button>
          <Button type="button" variant="outline" onClick={() => acao('parar_audio')}>Parar áudio/voz agora</Button>
          <Button type="button" variant="outline" onClick={() => acao('repetir_ultimo')}>Repetir último alerta</Button>
          <Button type="button" variant="ghost" onClick={() => { if (confirm('Gerar chave nova? Os links antigos param de funcionar.')) acao('rotacionar_token'); }}>
            Trocar chave secreta dos widgets</Button>
          {s.fila_pausada
            ? <Button type="button" onClick={() => acao('retomar')}><Play /> Retomar fila</Button>
            : <Button type="button" variant="outline" onClick={() => acao('pausar')}><Pause /> Pausar fila</Button>}
        </div>
        {s.fila_pausada && <p className="mt-2 font-semibold text-amber-700">Fila pausada: ninguém envia — e pausado NÃO consome crédito aqui.</p>}
      </Card>

      <Card className="mt-6">
        <h2 id="pacotes" className="text-xl font-black">Pacotes de créditos</h2>
        <p className="text-sm text-slate-600">Mensagem grátis consome 1 crédito. Destaque por Pix não consome — o seguidor já pagou você.</p>
        {dados.pagamentos?.configurado ? (
          <div className="mt-4 flex gap-2">
            {([['pix', 'Pix'], ['cartao', 'Cartão']] as const).map(([m, rotulo]) => (
              <Button key={m} type="button" variant={metodoCompra === m ? 'default' : 'outline'}
                onClick={() => { setMetodoCompra(m); setPacoteCartao(null); }}>{rotulo}</Button>
            ))}
            <span className="self-center text-sm text-slate-500">Pagamento pelo Mercado Pago, sem sair daqui. Aprovou, o crédito entra sozinho.</span>
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 font-semibold text-amber-800">
            Pagamento online indisponível no momento: tocar em Comprar registra o pedido e a ativação é manual pela nossa equipe.
          </p>
        )}
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {dados.pacotes.map((p: any) => (
            <div key={p.id} className="rounded-2xl border border-violet-900/10 p-4 text-center">
              <p className="font-black">{p.nome}</p>
              <p className="mt-1 text-3xl font-black">{(p.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</p>
              <p className="text-slate-600">{p.creditos} mensagens</p>
              <Button type="button" className="mt-3 w-full" onClick={() => {
                if (dados.pagamentos?.configurado && metodoCompra === 'cartao') setPacoteCartao(p);
                else comprar(p.id, 'pix');
              }}>Comprar</Button>
            </div>
          ))}
        </div>
        {pacoteCartao && dados.pagamentos?.public_key && (
          <div className="mt-5 rounded-2xl border border-violet-900/10 p-4">
            <p className="mb-3 font-black">Cartão — pacote {pacoteCartao.nome} ({(pacoteCartao.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })})</p>
            <CheckoutCartao
              publicKey={dados.pagamentos.public_key}
              valorCentavos={pacoteCartao.valor_centavos}
              onPagar={async (dadosCartao) => { await comprar(pacoteCartao.id, 'cartao', dadosCartao); }}
            />
          </div>
        )}
        {compra && (
          <div className="mt-5 space-y-3 text-center">
            {compra.qr && <img src={compra.qr} alt="QR Code do Pix do pacote" className="mx-auto size-56 rounded-xl border" />}
            {compra.copia_cola && (<>
              <textarea readOnly value={compra.copia_cola} rows={3} className="w-full rounded-xl border p-3 text-sm" />
              <Button type="button" className="w-full" onClick={() => copiar(compra.copia_cola, 'Código Pix')}>Copiar código Pix</Button>
            </>)}
            <p className="font-semibold text-slate-700">{compra.aviso}</p>
          </div>
        )}
        {dados.pedidos?.length > 0 && (
          <div className="mt-5">
            <h3 id="compras" className="font-black">Histórico de compras</h3>
            {dados.pedidos.map((p: any) => (
              <p key={p.id} className="mt-1 text-slate-600">
                {new Date(p.criado_em).toLocaleString('pt-BR')} — pacote {p.pacote} ({p.creditos} créditos){p.metodo ? ` · ${p.metodo === 'cartao' ? 'cartão' : 'Pix'}` : ''} — <strong>{p.status === 'pendente' ? 'aguardando confirmação do pagamento' : p.status === 'ativado' ? 'ativado ✓' : p.status}</strong>
              </p>
            ))}
          </div>
        )}
      </Card>

      <Card className="mt-6">
        <h2 id="aovivo" className="text-xl font-black">Ao vivo — fila e histórico</h2>
        <p className="text-sm text-slate-600">Pix: confira no seu banco e toque em “Confirmar Pix” — a mensagem fura a fila e é lida em voz alta.</p>
        <Input className="mt-4" placeholder="Buscar no histórico por nome ou texto…" value={busca}
          onChange={(e) => setBusca(e.target.value)} />
        <div className="mt-4 space-y-3">
          {dados.mensagens.length === 0 && <p className="text-slate-500">Nenhuma mensagem ainda. Divulga seu link na live!</p>}
          {dados.mensagens.filter((m: any) => !busca || (m.nome + ' ' + m.texto).toLowerCase().includes(busca.toLowerCase())).map((m: any) => (
            <div key={m.id} className="rounded-2xl border border-violet-900/10 bg-white p-4">
              <div className="flex flex-wrap items-center gap-2">
                <strong>{m.nome}</strong>
                {m.tipo === 'pix'
                  ? <Badge><Zap className="mr-1 size-4" />{(m.valor_centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}</Badge>
                  : <Badge variant="outline">Grátis</Badge>}
                <span className="text-sm text-slate-500">{rotuloStatus[m.status] || m.status}</span>
              </div>
              <p className="mt-1">{m.texto}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {m.status === 'aguardando_aprovacao' && (
                  <Button type="button" size="sm" onClick={() => acao('aprovar_msg', m.id)}><Check /> Aprovar pra tela</Button>)}
                {['exibida', 'na_tela'].includes(m.status) && (
                  <Button type="button" size="sm" variant="outline" onClick={() => acao('repetir', m.id)}>Repetir alerta</Button>)}
                {m.status === 'aguardando_pix' && (
                  <Button type="button" size="sm" onClick={() => acao('aprovar_pix', m.id)}><Check /> Confirmar Pix recebido</Button>)}
                {['na_fila', 'aguardando_pix', 'pix_aprovado', 'aguardando_aprovacao'].includes(m.status) && (
                  <Button type="button" size="sm" variant="outline" onClick={() => acao('rejeitar', m.id)}><X /> Rejeitar</Button>)}
                <Button type="button" size="sm" variant="ghost" onClick={() => acao('bloquear', m.id)}><Ban /> Bloquear pessoa</Button>
                <Button type="button" size="sm" variant="ghost" onClick={() => acao('denunciar', m.id)}>Denunciar</Button>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card className="mt-6">
        <h2 className="text-xl font-black">Configurações</h2>
        <form onSubmit={salvarConfig} className="mt-4 space-y-4" key={JSON.stringify(s)}>
          <div><Label htmlFor="pix_chave">Sua chave Pix (o dinheiro cai direto nela)</Label>
            <Input id="pix_chave" name="pix_chave" defaultValue={s.pix_chave || ''} placeholder="CPF, e-mail, telefone ou chave aleatória" /></div>
          <div><Label htmlFor="pix_nome">Nome que aparece no Pix</Label>
            <Input id="pix_nome" name="pix_nome" defaultValue={s.pix_nome || s.nome} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="pix_min">Pix mínimo (R$)</Label>
              <Input id="pix_min" name="pix_min" inputMode="decimal" defaultValue={(s.pix_min_centavos / 100).toFixed(2).replace('.', ',')} /></div>
            <div><Label htmlFor="tempo">Segundos na tela</Label>
              <Input id="tempo" name="tempo" type="number" min={4} max={30} defaultValue={s.tempo_tela_seg} /></div>
            <div><Label htmlFor="cooldown">Espera entre grátis (seg)</Label>
              <Input id="cooldown" name="cooldown" type="number" min={10} max={600} defaultValue={s.cooldown_seg} /></div>
            <div><Label htmlFor="tema">Tema do alerta</Label>
              <select id="tema" name="tema" defaultValue="custom" className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="custom">Minha cor (ao lado)</option>
                <option value="#db2777">Neon Rosa</option><option value="#f97316">Pôr do Sol</option>
                <option value="#16a34a">Verde Tático</option><option value="#2563eb">Azul Competitivo</option>
                <option value="#ca8a04">Areia Dourada</option><option value="#111827">Preto Clássico</option>
              </select></div>
            <div><Label htmlFor="cor">Cor do destaque</Label>
              <Input id="cor" name="cor" type="color" defaultValue={s.cor} className="h-[52px] p-1" /></div>
          </div>
          <div><Label htmlFor="palavras">Palavras bloqueadas suas (uma por linha, além do filtro padrão)</Label>
            <textarea id="palavras" name="palavras" rows={3} defaultValue={s.palavras_bloqueadas || ''}
              className="w-full rounded-xl border border-violet-900/20 bg-white p-3" placeholder={'spam\ndivulgação'} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="meta_tipo">Meta da live</Label>
              <select id="meta_tipo" name="meta_tipo" defaultValue={s.meta_tipo} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="pix">Valor em Pix (R$)</option><option value="mensagens">Nº de mensagens</option>
              </select></div>
            <div><Label htmlFor="meta_valor">Valor da meta (0 = sem meta)</Label>
              <Input id="meta_valor" name="meta_valor" inputMode="decimal"
                defaultValue={s.meta_tipo === 'pix' ? (s.meta_valor / 100).toFixed(2).replace('.', ',') : s.meta_valor} /></div>
            <div><Label htmlFor="posicao">Posição do alerta</Label>
              <select id="posicao" name="posicao" defaultValue={s.posicao} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="baixo">Embaixo</option><option value="topo">No topo</option>
              </select></div>
            <div><Label htmlFor="fonte">Tamanho da fonte</Label>
              <select id="fonte" name="fonte" defaultValue={String(s.fonte_escala)} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="0.85">Menor</option><option value="1">Normal</option><option value="1.25">Maior</option><option value="1.5">Gigante</option>
              </select></div>
            <div><Label htmlFor="transicao">Transição do alerta</Label>
              <select id="transicao" name="transicao" defaultValue={s.transicao} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="pop">Pop (sobe)</option><option value="slide">Slide (lado)</option><option value="glitch">Glitch</option>
              </select></div>
            <div><Label htmlFor="voz_vel">Velocidade da voz</Label>
              <select id="voz_vel" name="voz_vel" defaultValue={String(s.voz_velocidade)} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="0.85">Calma</option><option value="1">Normal</option><option value="1.2">Rápida</option>
              </select></div>
          </div>
          {[
            ['voz', s.voz_ligada, 'Ler mensagem de Pix em voz alta'],
            ['som', s.som_alerta, 'Som de alerta quando chega mensagem'],
            ['aprovacao', s.modo_aprovacao, 'Modo aprovação: mensagem grátis só vai pra tela depois que eu aprovar'],
            ['ranking', s.ranking_ligado, 'Mostrar ranking de apoiadores na página pública'],
            ['exigir_email', s.exigir_email, 'Pedir e-mail do seguidor pra enviar (anti-spam, espera por e-mail)'],
          ].map(([nome, ligado, rotulo]: any) => (
            <label key={nome} className="flex min-h-12 items-center gap-3 font-semibold">
              <input type="checkbox" name={nome} defaultChecked={ligado} className="size-6 accent-violet-600" /> {rotulo}
            </label>
          ))}
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="voz_genero">Voz da leitura</Label>
              <select id="voz_genero" name="voz_genero" defaultValue={s.voz_genero} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="feminina">Feminina (pt-BR)</option><option value="masculina">Masculina (pt-BR)</option>
              </select></div>
            <div><Label htmlFor="voz_tom">Tom da voz</Label>
              <select id="voz_tom" name="voz_tom" defaultValue={String(s.voz_tom)} className="min-h-[52px] w-full rounded-xl border bg-white px-3">
                <option value="0.8">Grave</option><option value="1">Normal</option><option value="1.3">Agudo</option>
              </select></div>
          </div>
          <div><Label htmlFor="gif_url">GIF do alerta (URL, até 3MB recomendado)</Label>
            <Input id="gif_url" name="gif_url" defaultValue={s.gif_url || ''} placeholder="https://…/alerta.gif" /></div>
          <label className="flex min-h-12 items-center gap-3 font-semibold">
            <input type="checkbox" name="gif" defaultChecked={s.gif_ligado} className="size-6 accent-violet-600" />
            Mostrar GIF no alerta de destaque
          </label>
          <h3 id="pagina" className="pt-2 text-lg font-black">Página do espectador</h3>
          <div><Label htmlFor="avatar_url">Avatar (URL da imagem)</Label>
            <Input id="avatar_url" name="avatar_url" defaultValue={s.avatar_url || ''} placeholder="https://…/avatar.png" /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="fundo_cor">Cor de fundo da página</Label>
              <Input id="fundo_cor" name="fundo_cor" type="color" defaultValue={s.fundo_cor} className="h-[52px] p-1" /></div>
            <div><Label htmlFor="texto_publico">Texto de boas-vindas</Label>
              <Input id="texto_publico" name="texto_publico" maxLength={200} defaultValue={s.texto_publico || ''} placeholder="Manda teu salve!" /></div>
          </div>
          <div>
            <p className="mb-2 font-bold">Prévia do destaque (salva pra aplicar na live)</p>
            <div className="rounded-3xl p-5 text-white" style={{ background: s.cor, fontSize: `${s.fonte_escala}rem` }}>
              <p className="text-xl font-black">Seguidor <span className="ml-2 rounded-full bg-white/25 px-3 py-1 text-base">R$ 5,00</span></p>
              <p className="mt-1 text-2xl font-bold">É assim que o Pix aparece na sua live!</p>
            </div>
          </div>
          <Button type="submit" size="lg" className="w-full">Salvar configurações</Button>
        </form>
      </Card>
      <Card className="mt-6">
        <h2 id="bloqueados" className="text-xl font-black">Bloqueados</h2>
        {dados.bloqueados?.length === 0 && <p className="mt-2 text-slate-500">Ninguém bloqueado.</p>}
        {dados.bloqueados?.map((b: any) => (
          <div key={b.id} className="mt-2 flex items-center justify-between gap-2">
            <span>{b.alvo}</span>
            <Button type="button" size="sm" variant="outline"
              onClick={async () => { await fetch('/api/painel/acao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'desbloquear', bloqueio_id: b.id }) }); carregar(); }}>
              Desbloquear</Button>
          </div>
        ))}
      </Card>
      <Card className="mt-6">
        <h2 id="denuncias" className="text-xl font-black">Denúncias</h2>
        {dados.denuncias?.length === 0 && <p className="mt-2 text-slate-500">Nenhuma denúncia.</p>}
        {dados.denuncias?.map((d: any) => (
          <div key={d.id} className="mt-2 flex items-center justify-between gap-2">
            <span>{new Date(d.criado_em).toLocaleString('pt-BR')} — {d.motivo} — <strong>{d.resolvida ? 'resolvida' : 'aberta'}</strong></span>
            {!d.resolvida && <Button type="button" size="sm" variant="outline"
              onClick={async () => { await fetch('/api/painel/acao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ acao: 'resolver_denuncia', denuncia_id: d.id }) }); carregar(); }}>
              Resolver</Button>}
          </div>
        ))}
      </Card>
      <Card className="mt-6">
        <h2 id="conta" className="text-xl font-black">Conta pessoal</h2>
        <p className="mt-2 text-slate-600">{s.nome} · /{s.slug} · {s.email} · saldo {s.creditos} crédito(s)</p>
      </Card>
      <Card className="mt-6">
        <h2 id="ajuda" className="text-xl font-black">Ajuda rápida</h2>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
          <li>No OBS: Fontes → + → Navegador → cola o link do widget.</li>
          <li>Mensagem grátis consome 1 crédito; Pix de destaque não consome.</li>
          <li>Fila pausada não consome crédito e ninguém envia.</li>
          <li>Pix de seguidor: confere no teu banco e toca em “Confirmar Pix recebido”.</li>
        </ol>
      </Card>
    </main>
  );
}
