import { NextResponse } from 'next/server';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { db, garantirSchema, idAleatorio } from '@/lib/server';
// Áudio curto do seguidor (destaque Pix) -> R2. Sem binding, avisa claro.
export async function POST(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  await garantirSchema();
  const { slug } = await params;
  const s = await db().prepare('SELECT id FROM streamers WHERE slug = ?').bind(slug).first();
  if (!s) return NextResponse.json({ erro: 'Streamer não encontrado.' }, { status: 404 });
  const env = getCloudflareContext().env as unknown as { AUDIO_R2?: R2Bucket };
  if (!env.AUDIO_R2) return NextResponse.json({ erro: 'Áudio ainda não ativado neste canal. Manda em texto que a voz lê.' }, { status: 501 });
  const form = await req.formData().catch(() => null);
  const arquivo = form?.get('audio') as File | null;
  if (!arquivo || arquivo.size === 0) return NextResponse.json({ erro: 'Nenhum áudio recebido.' }, { status: 400 });
  if (arquivo.size > 2_000_000) return NextResponse.json({ erro: 'Áudio muito longo: grava até uns 20 segundos.' }, { status: 400 });
  const id = idAleatorio(12);
  await env.AUDIO_R2.put(id, await arquivo.arrayBuffer(), { httpMetadata: { contentType: arquivo.type || 'audio/webm' } });
  return NextResponse.json({ ok: true, audio_id: id });
}
