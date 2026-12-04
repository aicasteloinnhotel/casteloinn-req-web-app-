import { supabase } from "@/lib/supabase";
import { camposDoEstado } from "@/lib/estadoReposicao";
import type { EdicaoDeLinha, Fornecedor, PrecoCotado } from "@/lib/cotacao";

// ---------------------------------------------------------------------------
//  COTAÇÃO NO APP (AJUSTE_08): fornecedores, preços e o pedido que sai dela.
//  Erro vira erro de verdade, com a mensagem do que fazer.
// ---------------------------------------------------------------------------

export const SEM_AJUSTE_08 = "Falta rodar o AJUSTE_08 no Supabase para usar a cotação no app.";

const tratar = (error: { code?: string; message: string } | null) => {
  if (!error) return;
  // Tabela ou coluna que a API não conhece: o app subiu antes do SQL.
  if (["42P01", "PGRST205", "PGRST204", "42703"].includes(error.code || "")) throw new Error(SEM_AJUSTE_08);
  throw new Error(error.message);
};

/** Todos, inclusive os excluídos (ativo = falso): a cotação antiga ainda mostra o nome. */
export async function getFornecedores(): Promise<Fornecedor[]> {
  // "*": funciona antes e depois do AJUSTE_09 (WhatsApp e mínimo).
  const { data, error } = await supabase.from("fornecedores").select("*").order("nome");
  tratar(error);
  return ((data || []) as Fornecedor[]).map((f) => ({
    ...f,
    pedido_minimo: f.pedido_minimo == null ? null : Number(f.pedido_minimo),
  }));
}

const nomeLimpo = (nome: string) => nome.trim().replace(/\s+/g, " ").toUpperCase();

/**
 * Cadastra; se o nome já existe (mesmo com outra caixa/espaço), devolve o que
 * existe — e, se tinha sido excluído, volta a valer.
 */
export async function criarFornecedor(nome: string): Promise<Fornecedor> {
  const limpo = nomeLimpo(nome);
  if (!limpo) throw new Error("Digite o nome do fornecedor.");
  const { data, error } = await supabase.from("fornecedores").insert([{ nome: limpo }]).select("*").single();
  if (error?.code === "23505") {
    const todos = await getFornecedores();
    const existente = todos.find((f) => f.nome.trim().toUpperCase() === limpo);
    if (existente) {
      if (existente.ativo === false) {
        const volta = await supabase.from("fornecedores").update({ ativo: true }).eq("id", existente.id);
        tratar(volta.error);
      }
      return { ...existente, ativo: true };
    }
  }
  tratar(error);
  return data as Fornecedor;
}

export const SEM_AJUSTE_09 = "Falta rodar o AJUSTE_09 no Supabase para guardar WhatsApp e pedido mínimo.";

/** Nome, WhatsApp, pedido mínimo e prazo do boleto. */
export async function atualizarFornecedor(
  id: string,
  campos: { nome: string; whatsapp: string | null; pedido_minimo: number | null; prazo_boleto?: string | null },
) {
  const nome = nomeLimpo(campos.nome);
  if (!nome) throw new Error("Digite o nome do fornecedor.");
  const { error } = await supabase
    .from("fornecedores")
    .update({
      nome, whatsapp: campos.whatsapp, pedido_minimo: campos.pedido_minimo,
      // Só manda o prazo quando a tela tem o campo: antes do AJUSTE_12 a coluna não existe.
      ...(campos.prazo_boleto !== undefined ? { prazo_boleto: campos.prazo_boleto?.trim() || null } : {}),
    })
    .eq("id", id);
  if (error?.code === "23505") throw new Error(`Já existe um fornecedor chamado ${nome}.`);
  if (error && ["PGRST204", "42703"].includes(error.code || "")) {
    throw new Error(campos.prazo_boleto !== undefined ? SEM_AJUSTE_12 : SEM_AJUSTE_09);
  }
  tratar(error);
}

/**
 * Excluir = esconder (ativo = falso). Some das listas para incluir, mas o
 * histórico de preços e os pedidos antigos continuam com o nome dele.
 */
export async function excluirFornecedor(id: string) {
  const { error } = await supabase.from("fornecedores").update({ ativo: false }).eq("id", id);
  tratar(error);
}

export interface DadosDaCotacao {
  /** Fornecedores da cotação, na ordem em que entraram. */
  fornecedorIds: string[];
  precos: PrecoCotado[];
  /** Pedido feito gravado (AJUSTE_13): true fechado, false reaberto, ausente = o app reconhece. */
  fechados: Record<string, boolean | null>;
}

/** Fornecedores e preços de várias cotações de uma vez (a lista mostra o melhor preço). */
export async function getDadosDasCotacoes(lotes: string[]): Promise<Record<string, DadosDaCotacao>> {
  const r: Record<string, DadosDaCotacao> = {};
  if (lotes.length === 0) return r;
  for (const l of lotes) r[l] = { fornecedorIds: [], precos: [], fechados: {} };
  const [part, precos] = await Promise.all([
    // "*": o "pedido feito" (AJUSTE_13) vem quando existe.
    supabase.from("cotacao_fornecedores").select("*").in("cotacao_lote", lotes).order("created_at"),
    // "*": a quantidade e a unidade do fornecedor (AJUSTE_12) vêm quando existem.
    supabase.from("cotacao_precos").select("*").in("cotacao_lote", lotes),
  ]);
  tratar(part.error);
  tratar(precos.error);
  for (const p of part.data || []) {
    const d = r[p.cotacao_lote];
    if (!d) continue;
    d.fornecedorIds.push(p.fornecedor_id);
    if (p.fechado === true || p.fechado === false) d.fechados[p.fornecedor_id] = p.fechado;
  }
  for (const p of precos.data || []) {
    r[p.cotacao_lote]?.precos.push({
      item_id: p.item_id,
      unidade: p.unidade,
      fornecedor_id: p.fornecedor_id,
      preco: p.preco == null ? null : Number(p.preco),
      escolhido: !!p.escolhido,
      quantidade: p.quantidade == null ? null : Number(p.quantidade),
      unidade_compra: p.unidade_compra ?? null,
      embalagem: p.embalagem ?? null,
    });
  }
  return r;
}

export async function adicionarFornecedorNaCotacao(lote: string, fornecedorId: string) {
  const { error } = await supabase
    .from("cotacao_fornecedores")
    .upsert([{ cotacao_lote: lote, fornecedor_id: fornecedorId }], { onConflict: "cotacao_lote,fornecedor_id", ignoreDuplicates: true });
  tratar(error);
}

export const SEM_AJUSTE_13 = "Falta rodar o AJUSTE_13 no Supabase para reabrir o fornecedor na cotação.";

/**
 * Pedido feito (fechado = true): o fornecedor sai das colunas desta cotação.
 * false = reaberto à mão. Antes do AJUSTE_13 a coluna não existe: fechar é
 * ignorado (o app reconhece o pedido sozinho); reabrir avisa que falta o ajuste.
 */
export async function marcarPedidoNaCotacao(lote: string, fornecedorId: string, fechado: boolean) {
  const { error } = await supabase
    .from("cotacao_fornecedores")
    .upsert(
      [{ cotacao_lote: lote, fornecedor_id: fornecedorId, fechado, pedido_em: fechado ? new Date().toISOString() : null }],
      { onConflict: "cotacao_lote,fornecedor_id" },
    );
  if (error && ["PGRST204", "42703"].includes(error.code || "")) {
    if (fechado) return;
    throw new Error(SEM_AJUSTE_13);
  }
  tratar(error);
}

/** Tira o fornecedor da cotação, com os preços dele nela. */
export async function tirarFornecedorDaCotacao(lote: string, fornecedorId: string) {
  const precos = await supabase.from("cotacao_precos").delete().eq("cotacao_lote", lote).eq("fornecedor_id", fornecedorId);
  tratar(precos.error);
  const part = await supabase.from("cotacao_fornecedores").delete().eq("cotacao_lote", lote).eq("fornecedor_id", fornecedorId);
  tratar(part.error);
}

/** Grava (ou apaga, com null) o preço de um item num fornecedor. */
export async function salvarPreco(lote: string, itemId: string, unidade: string, fornecedorId: string, preco: number | null) {
  const { error } = await supabase.from("cotacao_precos").upsert(
    [{ cotacao_lote: lote, item_id: itemId, unidade, fornecedor_id: fornecedorId, preco, updated_at: new Date().toISOString() }],
    { onConflict: "cotacao_lote,item_id,unidade,fornecedor_id" },
  );
  tratar(error);
}

export const SEM_AJUSTE_12 = "Falta rodar o AJUSTE_12 no Supabase para a quantidade por fornecedor e o prazo do boleto.";

/**
 * Quantidade e unidade em que este fornecedor cotou a linha (ele mandou o
 * preço da caixa, não da unidade). null nos dois = volta às da linha.
 */
export async function salvarCompraDoFornecedor(
  lote: string,
  itemId: string,
  unidade: string,
  fornecedorId: string,
  compra: { quantidade: number; unidade_compra: string; embalagem?: string | null } | null,
) {
  const { error } = await supabase.from("cotacao_precos").upsert(
    [{
      cotacao_lote: lote, item_id: itemId, unidade, fornecedor_id: fornecedorId,
      quantidade: compra?.quantidade ?? null,
      unidade_compra: compra?.unidade_compra?.trim().toUpperCase() || null,
      embalagem: compra?.embalagem?.trim() || null,
      updated_at: new Date().toISOString(),
    }],
    { onConflict: "cotacao_lote,item_id,unidade,fornecedor_id" },
  );
  if (error && ["PGRST204", "42703"].includes(error.code || "")) throw new Error(SEM_AJUSTE_12);
  tratar(error);
}

/** Escolhe à mão quem leva a linha; null volta a valer o menor preço. */
export async function escolherFornecedor(lote: string, itemId: string, unidade: string, fornecedorId: string | null) {
  const limpar = await supabase
    .from("cotacao_precos")
    .update({ escolhido: false })
    .eq("cotacao_lote", lote)
    .eq("item_id", itemId)
    .eq("unidade", unidade);
  tratar(limpar.error);
  if (!fornecedorId) return;
  const marcar = await supabase
    .from("cotacao_precos")
    .update({ escolhido: true })
    .eq("cotacao_lote", lote)
    .eq("item_id", itemId)
    .eq("unidade", unidade)
    .eq("fornecedor_id", fornecedorId);
  tratar(marcar.error);
}

/**
 * Pedido feito a um fornecedor: as linhas vão para Aguardando com a previsão,
 * saem da cotação e guardam fornecedor e preço (o histórico de preços).
 */
export async function fazerPedido(
  itens: {
    ids: string[];
    preco: number;
    /** Linha editada (outra unidade/quantidade): quanto de cada linha da reposição vai na compra. */
    compra?: { unidade: string; partes: { id: string; quantidade: number }[] };
  }[],
  fornecedorId: string,
  prazo: string,
) {
  const estado = camposDoEstado("AGUARDANDO", prazo);
  const base = { ...estado, cotacao_lote: null, cotacao_em: null, fornecedor_id: fornecedorId };
  for (const { ids, preco, compra } of itens) {
    if (!compra) {
      const { error } = await supabase
        .from("reposicao_itens")
        .update({ ...base, preco_unitario: preco })
        .in("id", ids)
        .eq("resolvido", false);
      tratar(error);
      continue;
    }
    // Comprado em outra unidade: cada linha guarda a unidade e a sua parte da compra.
    for (const p of compra.partes) {
      const { error } = await supabase
        .from("reposicao_itens")
        .update({ ...base, preco_unitario: preco, unidade_compra: compra.unidade, quantidade_compra: p.quantidade })
        .eq("id", p.id)
        .eq("resolvido", false);
      if (error && ["PGRST204", "42703"].includes(error.code || "")) throw new Error(SEM_AJUSTE_10);
      tratar(error);
    }
  }
}

export const SEM_AJUSTE_10 = "Falta rodar o AJUSTE_10 no Supabase para editar a linha da cotação.";

/** As linhas editadas da cotação. Antes do AJUSTE_10, nenhuma. */
export async function getLinhasEditadas(lote: string): Promise<EdicaoDeLinha[]> {
  const { data, error } = await supabase
    .from("cotacao_linhas")
    .select("item_id, unidade, nome, marca, unidade_compra, quantidade")
    .eq("cotacao_lote", lote);
  if (error && ["42P01", "PGRST205"].includes(error.code || "")) return [];
  tratar(error);
  return (data || []).map((l) => ({ ...l, quantidade: l.quantidade == null ? null : Number(l.quantidade) })) as EdicaoDeLinha[];
}

/** Grava como a linha vai na cotação; null = volta ao original. */
export async function salvarLinha(
  lote: string,
  itemId: string,
  unidade: string,
  campos: { nome: string | null; marca: string | null; unidade_compra: string | null; quantidade: number | null } | null,
) {
  const r = campos
    ? await supabase.from("cotacao_linhas").upsert(
        [{ cotacao_lote: lote, item_id: itemId, unidade, ...campos, updated_at: new Date().toISOString() }],
        { onConflict: "cotacao_lote,item_id,unidade" },
      )
    : await supabase.from("cotacao_linhas").delete().eq("cotacao_lote", lote).eq("item_id", itemId).eq("unidade", unidade);
  if (r.error && ["42P01", "PGRST205", "PGRST204", "42703"].includes(r.error.code || "")) throw new Error(SEM_AJUSTE_10);
  tratar(r.error);
}

/**
 * Leva itens de uma cotação para outra (ou para uma nova, sem `destino`).
 * O que já foi feito vai junto: os preços (com a embalagem de cada fornecedor),
 * os fornecedores que cotaram esses itens e a linha editada. Nada é apagado da
 * cotação de origem: se o item voltar, está tudo lá. Os itens só mudam de
 * cotação no fim, depois de tudo copiado — se falhar no meio, nada saiu do lugar.
 * Devolve o lote de destino.
 */
export async function moverItensDeCotacao(origem: string, itemIds: string[], destino?: string): Promise<string> {
  const alvo = destino || crypto.randomUUID();
  if (itemIds.length === 0 || alvo === origem) return alvo;

  // "*": as colunas do AJUSTE_12 (quantidade, unidade e embalagem) vêm quando existem.
  const precos = await supabase.from("cotacao_precos").select("*").eq("cotacao_lote", origem).in("item_id", itemIds);
  tratar(precos.error);
  const copias = (precos.data || []).map(({ id: _id, cotacao_lote: _lote, ...resto }) => ({
    ...resto,
    cotacao_lote: alvo,
    updated_at: new Date().toISOString(),
  }));
  const cotaram = [...new Set(copias.filter((p) => p.preco != null).map((p) => p.fornecedor_id as string))];
  if (cotaram.length > 0) {
    const r = await supabase
      .from("cotacao_fornecedores")
      .upsert(cotaram.map((f) => ({ cotacao_lote: alvo, fornecedor_id: f })), { onConflict: "cotacao_lote,fornecedor_id", ignoreDuplicates: true });
    tratar(r.error);
  }
  if (copias.length > 0) {
    // Na outra cotação o fornecedor pode já ter escolha à mão: a escolha não vai junto.
    const r = await supabase
      .from("cotacao_precos")
      .upsert(copias.map((p) => ({ ...p, escolhido: false })), { onConflict: "cotacao_lote,item_id,unidade,fornecedor_id" });
    tratar(r.error);
  }

  const linhas = await supabase.from("cotacao_linhas").select("*").eq("cotacao_lote", origem).in("item_id", itemIds);
  if (!linhas.error && (linhas.data || []).length > 0) {
    const r = await supabase.from("cotacao_linhas").upsert(
      (linhas.data || []).map((l) => ({ ...l, cotacao_lote: alvo, updated_at: new Date().toISOString() })),
      { onConflict: "cotacao_lote,item_id,unidade" },
    );
    tratar(r.error);
  }

  // Entrando numa cotação que já existe, fica com a data dela: o número e a
  // ordem das cotações não mudam. Numa nova, a data é agora.
  let em = new Date().toISOString();
  if (destino) {
    const r = await supabase
      .from("reposicao_itens")
      .select("cotacao_em")
      .eq("cotacao_lote", destino)
      .eq("resolvido", false)
      .order("cotacao_em", { ascending: true })
      .limit(1);
    tratar(r.error);
    if (r.data?.[0]?.cotacao_em) em = r.data[0].cotacao_em;
  }

  for (let i = 0; i < itemIds.length; i += 100) {
    const r = await supabase
      .from("reposicao_itens")
      .update({ cotacao_lote: alvo, cotacao_em: em })
      .in("item_id", itemIds.slice(i, i + 100))
      .eq("cotacao_lote", origem)
      .eq("resolvido", false);
    tratar(r.error);
  }
  return alvo;
}

/**
 * Voltou de Aguardando para A comprar: o pedido foi desfeito, então tira o
 * fornecedor e o preço das linhas abertas. Antes do AJUSTE_08 não há o que tirar.
 */
export async function limparPedido(itemIds: string[]) {
  if (itemIds.length === 0) return;
  const { error } = await supabase
    .from("reposicao_itens")
    .update({ fornecedor_id: null, preco_unitario: null })
    .in("item_id", itemIds)
    .eq("resolvido", false);
  if (error && ["PGRST204", "42703"].includes(error.code || "")) return;
  tratar(error);
}

export interface UltimoPreco {
  preco: number;
  fornecedor_id: string | null;
  unidade: string | null;
  em: string;
}

/** O último preço pago de cada material (o mais recente com preço). */
export async function getUltimosPrecos(itemIds: string[]): Promise<Record<string, UltimoPreco>> {
  const r: Record<string, UltimoPreco> = {};
  if (itemIds.length === 0) return r;
  const { data, error } = await supabase
    .from("reposicao_itens")
    // "*": antes do AJUSTE_10 não existe unidade_compra.
    .select("*")
    .in("item_id", itemIds)
    .not("preco_unitario", "is", null)
    .order("created_at", { ascending: false })
    .limit(500);
  tratar(error);
  for (const l of (data || []) as any[]) {
    if (!r[l.item_id]) {
      // O preço é da unidade em que foi comprado (2 CX), não da necessidade (24 UN).
      r[l.item_id] = { preco: Number(l.preco_unitario), fornecedor_id: l.fornecedor_id, unidade: l.unidade_compra || l.unidade, em: l.created_at };
    }
  }
  return r;
}
