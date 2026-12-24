import { getCloudflareContext } from '@opennextjs/cloudflare';
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const env = getCloudflareContext().env as unknown as { AUDIO_R2?: R2Bucket };
  if (!env.AUDIO_R2) return new Response('Áudio não ativado.', { status: 501 });
  const obj = await env.AUDIO_R2.get((await params).id);
  if (!obj) return new Response('Áudio não encontrado.', { status: 404 });
  return new Response(obj.body, { headers: { 'content-type': obj.httpMetadata?.contentType || 'audio/webm', 'cache-control': 'private, max-age=3600' } });
}
