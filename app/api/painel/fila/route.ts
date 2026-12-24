import { NextResponse } from 'next/server';
import { db, streamerLogado, planoAtivo, PACOTES } from '@/lib/server';
import { mpConfigurado, mpPublicKey } from '@/lib/pagamentos';
export async function GET(req: Request) {
  const s = await streamerLogado();
  if (!s) return NextResponse.json({ erro: 'Não autenticado.' }, { status: 401 });
  const mensagens = await db().prepare(
    `SELECT id,nome,texto,tipo,valor_centavos,status,criado_em,exibida_em FROM mensagens
     WHERE streamer_id = ? ORDER BY criado_em DESC LIMIT 100`).bind(s.id).all();
  return NextResponse.json({
    streamer: {
      nome: s.nome, slug: s.slug, email: s.email, overlay_token: s.overlay_token,
      pix_chave: s.pix_chave, pix_nome: s.pix_nome, pix_min_centavos: s.pix_min_centavos,
      fila_pausada: !!s.fila_pausada, voz_ligada: !!s.voz_ligada,
      tempo_tela_seg: s.tempo_tela_seg, cor: s.cor, cooldown_seg: s.cooldown_seg,
      plano: s.plano, trial_ate: s.trial_ate, plano_ativo: planoAtivo(s), creditos: s.creditos, palavras_bloqueadas: s.palavras_bloqueadas,
      modo_aprovacao: !!s.modo_aprovacao, meta_tipo: s.meta_tipo, meta_valor: s.meta_valor,
      ranking_ligado: !!s.ranking_ligado, som_alerta: !!s.som_alerta, posicao: s.posicao,
      fonte_escala: s.fonte_escala, voz_velocidade: s.voz_velocidade, transicao: s.transicao, exigir_email: !!s.exigir_email, gif_url: s.gif_url,
      gif_ligado: !!s.gif_ligado, voz_genero: s.voz_genero, voz_tom: s.voz_tom,
      avatar_url: s.avatar_url, fundo_cor: s.fundo_cor, texto_publico: s.texto_publico,
    },
    origem: new URL(req.url).origin,
    stats: await (async () => {
      const dia = Date.now() - 86400000, semana = Date.now() - 7 * 86400000;
      const q = async (sql: string, ...binds: any[]) =>
        (await db().prepare(sql).bind(s.id, ...binds).first<any>()) || {};
      return {
        hoje: (await q('SELECT COUNT(*) n FROM mensagens WHERE streamer_id=? AND criado_em>?', dia)).n,
        semana: (await q('SELECT COUNT(*) n FROM mensagens WHERE streamer_id=? AND criado_em>?', semana)).n,
        creditos_consumidos: (await q("SELECT COUNT(*) n FROM mensagens WHERE streamer_id=? AND tipo='gratis'")).n,
        pix_qtd: (await q("SELECT COUNT(*) n, COALESCE(SUM(valor_centavos),0) total FROM mensagens WHERE streamer_id=? AND tipo='pix' AND status IN ('pix_aprovado','na_tela','exibida')")).n,
        pix_total_centavos: (await q("SELECT COALESCE(SUM(valor_centavos),0) total FROM mensagens WHERE streamer_id=? AND tipo='pix' AND status IN ('pix_aprovado','na_tela','exibida')")).total,
        top: (await db().prepare(`SELECT nome, COUNT(*) qtd FROM mensagens WHERE streamer_id=? GROUP BY nome ORDER BY qtd DESC LIMIT 5`).bind(s.id).all()).results,
      };
    })(),
    mensagens: mensagens.results, pacotes: PACOTES,
    pagamentos: { configurado: mpConfigurado(), public_key: mpPublicKey() || null },
    bloqueados: (await db().prepare('SELECT * FROM bloqueios WHERE streamer_id = ? ORDER BY criado_em DESC').bind(s.id).all()).results,
    denuncias: (await db().prepare('SELECT * FROM denuncias WHERE streamer_id = ? ORDER BY criado_em DESC LIMIT 50').bind(s.id).all()).results,
    pedidos: (await db().prepare('SELECT * FROM pedidos WHERE streamer_id = ? ORDER BY criado_em DESC LIMIT 20').bind(s.id).all()).results,
  });
}
