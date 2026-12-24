import QRCode from 'qrcode';
import { headers } from 'next/headers';
import { db, garantirSchema, type Streamer } from '@/lib/server';
export const dynamic = 'force-dynamic';
// Overlay de QR code pro OBS: seguidor escaneia e cai na página pública.
export default async function OverlayQr({ params }: { params: Promise<{ token: string }> }) {
  await garantirSchema();
  const { token } = await params;
  const s = await db().prepare('SELECT * FROM streamers WHERE overlay_token = ?').bind(token).first<Streamer>();
  if (!s) return <main className="p-6 font-bold">Link inválido.</main>;
  const h = await headers();
  const origem = `${h.get('x-forwarded-proto') || 'https'}://${h.get('host')}`;
  const qr = await QRCode.toDataURL(`${origem}/${s.slug}`, { width: 420, margin: 1 });
  return (
    <main className="flex min-h-dvh items-center justify-center" style={{ background: 'transparent' }}>
      <div className="animate-pulse rounded-3xl bg-white/95 p-5 text-center shadow-2xl ring-8 ring-violet-500/60">
        <img src={qr} alt={`QR code da página de ${s.nome}`} className="size-64" />
        <p className="mt-2 text-2xl font-black text-slate-900">📣 Manda tua mensagem GRÁTIS!</p>
        <p className="font-semibold text-slate-600">Escaneia o QR — grátis na fila, Pix pra destacar e ser lido em voz alta</p>
      </div>
    </main>
  );
}
