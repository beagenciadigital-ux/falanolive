import { redirect } from 'next/navigation';
import { streamerLogado } from '@/lib/server';
import PainelCliente from '@/components/painel-cliente';
export const dynamic = 'force-dynamic';
export default async function Painel() {
  const s = await streamerLogado();
  if (!s) redirect('/entrar');
  return <PainelCliente />;
}
