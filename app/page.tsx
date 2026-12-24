import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { MessageSquare, Zap, MonitorPlay, Volume2, ShieldCheck, Wallet } from 'lucide-react';
export default function Home() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16">
      <header className="flex items-center justify-between py-5">
        <span className="text-2xl font-black tracking-tight">Fala<span className="text-brand">NaLive</span></span>
        <div className="flex gap-2">
          <Button asChild variant="ghost"><Link href="/entrar">Entrar</Link></Button>
          <Button asChild><Link href="/cadastro">Criar conta grátis</Link></Button>
        </div>
      </header>
      <section className="py-10 text-center sm:py-16">
        <h1 className="mx-auto max-w-3xl text-4xl font-black leading-tight sm:text-6xl">
          Mensagem grátis pra audiência. <span className="text-brand">Pix pra destacar, sem consumir crédito.</span>
        </h1>
        <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
          Mensagem grátis entra na fila com limite, sem bagunça. Quem paga Pix fura a fila,
          aparece grande na tela e é lido em voz alta. Você só cola um link no OBS.
        </p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Button asChild size="lg"><Link href="/cadastro">Começar com 5 mensagens grátis</Link></Button>
          <Button asChild size="lg" variant="outline"><Link href="#preco">Ver preço</Link></Button>
        </div>
        <p className="mt-3 text-sm text-slate-500">Conta nova ganha 5 créditos de teste, sem cartão. O Pix do seguidor vai direto pra sua chave.</p>
      </section>
      <section className="mx-auto mb-10 grid max-w-4xl gap-3 text-center sm:grid-cols-4">
        {[['1', 'Cria tua conta', '5 créditos grátis pra testar'], ['2', 'Cola no OBS', 'Overlay de alerta + QR em 1 minuto'],
          ['3', 'Divulga teu link', 'Seguidor manda grátis ou Pix'], ['4', 'Vê a live falar', 'Pix fura a fila e é lido em voz alta']].map(([n, t, d]) => (
          <div key={n} className="rounded-2xl bg-white p-4 shadow-sm">
            <p className="text-3xl font-black text-brand">{n}</p><p className="font-bold">{t}</p><p className="text-sm text-slate-600">{d}</p>
          </div>
        ))}
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          [MessageSquare, 'Grátis com limite', 'Todo mundo participa: 1 mensagem por minuto por pessoa, filtro de palavrão e fila organizada.'],
          [Zap, 'Pix fura a fila', 'Destaque grande na tela com voz lendo a mensagem. Você confirma o Pix com 1 toque no painel.'],
          [MonitorPlay, 'Link pro OBS', 'Um link secreto que você cola como fonte de navegador. Funciona em OBS, Streamlabs e afins.'],
          [Volume2, 'Voz em português', 'A mensagem de destaque é lida em voz alta automaticamente. Dá pra desligar quando quiser.'],
          [ShieldCheck, 'Você no controle', 'Pause a fila (pausado NÃO consome crédito), aprove antes de ir pra tela, bloqueie quem abusar — do celular.'],
          [Wallet, 'Pix é 100% seu', 'O dinheiro cai na sua chave Pix, sem a plataforma ficar com uma parte.'],
        ].map(([Icone, titulo, texto]: any) => (
          <Card key={titulo}>
            <Icone className="mb-3 size-8 text-brand" />
            <h2 className="text-lg font-bold">{titulo}</h2>
            <p className="mt-1 text-slate-600">{texto}</p>
          </Card>
        ))}
      </section>
      <section id="preco" className="mt-12">
        <h2 className="text-center text-3xl font-black">Pacotes de mensagens</h2>
        <p className="mx-auto mt-2 max-w-2xl text-center text-slate-600">
          Cada mensagem grátis de seguidor consome 1 crédito seu. Destaque por Pix não consome nada —
          quem paga é o seguidor, direto na sua chave. Conta nova ganha 5 créditos de teste.</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[['Starter', 'R$ 19,90', '100 mensagens'], ['Pro', 'R$ 79,90', '500 mensagens'], ['Scale', 'R$ 249,90', '2.000 mensagens']].map(([nome, preco, qtd]) => (
            <Card key={nome} className="text-center">
              <p className="font-bold uppercase tracking-wide text-brand">{nome}</p>
              <p className="mt-2 text-4xl font-black">{preco}</p>
              <p className="mt-1 text-slate-600">{qtd}</p>
              <Button asChild size="lg" className="mt-5 w-full"><Link href="/cadastro">Começar grátis</Link></Button>
            </Card>
          ))}
        </div>
      </section>
      <footer className="mt-14 text-center text-sm text-slate-500">
        FalaNaLive — feito pra streamer brasileiro. Dúvidas? Fale com a gente pelo painel após o cadastro.
      </footer>
    </main>
  );
}
