'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function AuthForm({ modo }: { modo: 'cadastro' | 'entrar' }) {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [slug, setSlug] = useState('');
  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); setErro(''); setEnviando(true);
    const dados = Object.fromEntries(new FormData(e.currentTarget).entries());
    const r = await fetch(modo === 'cadastro' ? '/api/auth/cadastro' : '/api/auth/login', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(dados),
    });
    const j: any = await r.json().catch(() => ({}));
    if (!r.ok) { setErro(j.erro || 'Algo deu errado. Tenta de novo.'); setEnviando(false); return; }
    window.location.href = '/painel';
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
      <Link href="/" className="mb-6 text-center text-3xl font-black">Fala<span className="text-brand">NaLive</span></Link>
      <Card>
        <h1 className="text-2xl font-black">{modo === 'cadastro' ? 'Criar conta de streamer' : 'Entrar no painel'}</h1>
        <p className="mt-1 text-slate-600">{modo === 'cadastro'
          ? 'Você ganha 5 créditos de teste, sem cartão. Pacotes a partir de R$ 19,90.'
          : 'Use o e-mail e a senha do cadastro.'}</p>
        <form onSubmit={enviar} className="mt-6 space-y-4">
          {modo === 'cadastro' && (<>
            <div><Label htmlFor="nome">Nome do canal</Label>
              <Input id="nome" name="nome" required autoComplete="name" placeholder="Ex.: Zé Gameplay" /></div>
            <div><Label htmlFor="slug">Endereço da sua página</Label>
              <div className="flex items-center gap-1">
                <span className="text-sm text-slate-500">falanolive/</span>
                <Input id="slug" name="slug" required value={slug} inputMode="text" autoCapitalize="none"
                  onChange={(e) => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
                  placeholder="zegameplay" />
              </div>
              <p className="mt-1 text-sm text-slate-500">É esse link que você divulga pros seguidores.</p></div>
          </>)}
          <div><Label htmlFor="email">E-mail</Label>
            <Input id="email" name="email" type="email" required autoComplete="email" inputMode="email" placeholder="voce@email.com" /></div>
          <div><Label htmlFor="senha">Senha</Label>
            <Input id="senha" name="senha" type="password" required minLength={8}
              autoComplete={modo === 'cadastro' ? 'new-password' : 'current-password'} placeholder="Pelo menos 8 caracteres" /></div>
          {erro && <p role="alert" className="rounded-xl bg-red-50 p-3 font-semibold text-red-700">{erro}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={enviando}>
            {enviando ? 'Aguarde…' : modo === 'cadastro' ? 'Criar conta e entrar' : 'Entrar'}
          </Button>
        </form>
        <p className="mt-5 text-center text-slate-600">
          {modo === 'cadastro'
            ? <>Já tem conta? <Link className="font-bold text-brand" href="/entrar">Entrar</Link></>
            : <>Ainda não tem conta? <Link className="font-bold text-brand" href="/cadastro">Criar grátis</Link></>}
        </p>
      </Card>
    </main>
  );
}
