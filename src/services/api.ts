import { supabase, hasSupabaseKeys } from "@/lib/supabase";
import { formatItemName } from "@/lib/utils";
import { lerPadrao, type ItemDoPadrao } from "@/lib/churrasco";
import { Item, Usuario, Requisicao, RequisicaoItem, Historico, BloqueioRequisicoes, Devolucao, Churrasco, Evento } from "@/types";
import { lerCarnes, lerParametros, observacaoDoEvento, PARAMETROS_PADRAO, type ParametrosCarne } from "@/lib/eventos";

// ====================================== //
// ============ ITENS SERVICE =========== //
// ====================================== //
export const getItens = async (): Promise<Item[]> => {
  if (!hasSupabaseKeys) return [];
  const { data, error } = await supabase
    .from("itens")
    .select("*")
    .order("nome");
  if (error) {

    throw error;
  }
  return data;
};

export const createItem = async (item: Omit<Item, "id" | "created_at">) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("itens").insert([item]);
  if (error) throw error;
};

/** Insere vários itens numa única chamada (usado na importação de CSV). */
export const createItens = async (
  novos: Omit<Item, "id" | "created_at">[],
) => {
  if (!hasSupabaseKeys || novos.length === 0) return;
  const { error } = await supabase.from("itens").insert(novos);
  if (error) throw error;
};

export const updateItem = async (id: string, item: Partial<Item>) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("itens").update(item).eq("id", id);
  if (error) throw error;
};

/** O item já apareceu em alguma requisição? Se sim, não pode ser excluído de vez. */
export const checkItemUsage = async (id: string): Promise<boolean> => {
  if (!hasSupabaseKeys) return false;
  const { count, error } = await supabase
    .from("requisicao_itens")
    .select("*", { count: 'exact', head: true })
    .eq("item_id", id);
  if (error) throw error;
  return (count || 0) > 0;
};

export const deleteItem = async (id: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("itens").delete().eq("id", id);
  if (error) throw error;
};

// ====================================== //
// ========== USUARIOS SERVICE ========== //
// ====================================== //
const COLUNAS_USUARIO = "id, nome, departamento, perfil, ativo, created_at";

export const getUsuarios = async (): Promise<Usuario[]> => {
  if (!hasSupabaseKeys) return [];
  // Com os dias de pedido (AJUSTE_14). Sem o ajuste, a coluna não existe e a
  // lista vem como antes (sem a chave dias_pedido).
  const comDias = await supabase
    .from("usuarios")
    .select(`${COLUNAS_USUARIO}, dias_pedido, limite_pedidos_dia`)
    .order("nome");
  if (!comDias.error) return comDias.data as Usuario[];
  const { data, error } = await supabase.from("usuarios").select(COLUNAS_USUARIO).order("nome");
  if (error) throw error;
  return data;
};

export type RegraPedido = {
  dias: number[] | null;
  limite: number | null;
  /** Requisições feitas hoje pela pessoa (sem as canceladas e as complementares). */
  feitasHoje: number;
};

/**
 * Cronograma do usuário, lido na hora (o login guardado no aparelho pode estar
 * velho). undefined = sem ajuste no banco ou sem rede: não trava ninguém.
 */
export const getRegraPedido = async (usuarioId: string): Promise<RegraPedido | undefined> => {
  if (!hasSupabaseKeys) return undefined;
  const { data, error } = await supabase
    .from("usuarios")
    .select("dias_pedido, limite_pedidos_dia")
    .eq("id", usuarioId)
    .maybeSingle();
  if (error || !data) return undefined;
  const u = data as { dias_pedido: number[] | null; limite_pedidos_dia: number | null };
  let feitasHoje = 0;
  if (u.limite_pedidos_dia) {
    const inicioDoDia = new Date();
    inicioDoDia.setHours(0, 0, 0, 0);
    // Complementar (ruptura) é criada sozinha no nome da pessoa: não conta.
    const { count, error: e2 } = await supabase
      .from("requisicoes")
      .select("id", { count: "exact", head: true })
      .eq("usuario_id", usuarioId)
      .gte("created_at", inicioDoDia.toISOString())
      .is("requisicao_origem_id", null)
      .neq("status", "CANCELADA");
    if (!e2) feitasHoje = count ?? 0;
  }
  return { dias: u.dias_pedido, limite: u.limite_pedidos_dia, feitasHoje };
};

export const createUsuario = async (
  user: Omit<Usuario, "id" | "created_at">,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("usuarios").insert([user]);
  if (error) throw error;
};

export const updateUsuario = async (id: string, user: Partial<Usuario>) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("usuarios").update(user).eq("id", id);
  if (error) throw error;
};

export const deleteUsuario = async (id: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("usuarios").delete().eq("id", id);
  if (error) throw error;
};

// ====================================== //
// ======== REQUISIÇÕES SERVICE ========= //
// ====================================== //
export const getRequisicoes = async (
  userId?: string,
): Promise<Requisicao[]> => {
  if (!hasSupabaseKeys) return [];

  // Linhas com "*": a coluna da devolução (AJUSTE_06) vem quando existe, e a
  // lista não quebra num banco em que o ajuste ainda não rodou.
  let query = supabase
    .from("requisicoes")
    .select(
      `
    *,
    usuario:usuarios!requisicoes_usuario_id_fkey(nome),
    itens:requisicao_itens!requisicao_itens_requisicao_id_fkey(
      *,
      item:itens(*)
    )
  `,
    )
    .order("created_at", { ascending: false });

  if (userId) {
    query = query.eq("usuario_id", userId);
  }

  const { data, error } = await query;
  if (error) {
    throw error;
  }

  return (data || []) as Requisicao[];
};

export const getRequisicao = async (id: string): Promise<Requisicao | null> => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase
    .from("requisicoes")
    .select(
      `
      *,
      usuario:usuarios!requisicoes_usuario_id_fkey(nome),
      itens:requisicao_itens!requisicao_itens_requisicao_id_fkey(
        *,
        item:itens(*)
      )
    `,
    )
    .eq("id", id)
    .single();
  if (error) {
    throw error;
  }
  return data as Requisicao;
};

export const getRequisicaoComplementar = async (origemId: string): Promise<{ id: string; codigo_requisicao?: number } | null> => {
  if (!hasSupabaseKeys) return null;
  // Uma origem pode gerar mais de um complemento ao longo do tempo (ruptura em
  // cima de ruptura). `.single()` explodia nesse caso; pegamos o mais recente.
  const { data, error } = await supabase
    .from("requisicoes")
    .select("id, codigo_requisicao")
    .eq("requisicao_origem_id", origemId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) return null;
  return data;
};

export const getRequisicaoOriginal = async (origemId: string): Promise<{ id: string; codigo_requisicao?: number } | null> => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase
    .from("requisicoes")
    .select("id, codigo_requisicao")
    .eq("id", origemId)
    .maybeSingle();

  if (error || !data) return null;
  return data;
};

/**
 * Nome de um usuário pelo id. Nunca lança: é usado só para exibição
 * (ex.: nome do conferente), então uma falha vira "sem nome" e não quebra a tela.
 */
export const getUsuarioNome = async (id?: string | null): Promise<string | null> => {
  if (!hasSupabaseKeys || !id) return null;
  const { data, error } = await supabase
    .from("usuarios")
    .select("nome")
    .eq("id", id)
    .maybeSingle();
  if (error || !data) return null;
  return data.nome as string;
};

/** Uma linha enviada pela tela de pedido. `nome` só serve para o histórico. */
export type LinhaRequisicao = {
  item_id: string;
  quantidade: number;
  unidade?: string | null;
  nome?: string;
};

export const createRequisicao = async (
  req: Omit<Requisicao, "id" | "created_at" | "codigo_requisicao" | "itens">,
  itens: LinhaRequisicao[],
): Promise<{ id: string; codigo_requisicao?: number } | undefined> => {
  if (!hasSupabaseKeys) return;

  // 1. Criar a requisição
  const { data, error } = await supabase
    .from("requisicoes")
    .insert([req])
    .select("id, codigo_requisicao")
    .single();

  if (error) throw error;
  const requisicaoId = data.id;
  const codigoRequisicao = data.codigo_requisicao;

  try {
    // 2. Inserir os Itens
    if (itens && itens.length > 0) {
      const reqItens = itens.map((i) => ({
        requisicao_id: requisicaoId,
        item_id: i.item_id,
        quantidade: i.quantidade,
        unidade: i.unidade || null,
      }));

      const { error: errorItens } = await supabase
        .from("requisicao_itens")
        .insert(reqItens);

      if (errorItens) throw errorItens;
    }

    // 3. Adicionar Historico
    await addHistorico(
      requisicaoId,
      "CRIADA",
      req.usuario_id,
      "Requisição criada pelo usuário.",
    );

    return { id: requisicaoId, codigo_requisicao: codigoRequisicao };
  } catch (rollbackError) {
    // Reverter operação em caso de falha (blindagem transacional simulada)
    await supabase.from("requisicoes").delete().eq("id", requisicaoId);
    throw rollbackError;
  }
};

// ====================================== //
// ============= CHURRASCO ============== //
// ====================================== //
// Tabela churrascos (AJUSTE_11). Sem o ajuste, as leituras devolvem vazio e o
// app segue funcionando; criar avisa que falta rodar o script.

/** O banco já tem o churrasco? (consulta vazia, só para saber se a tabela existe) */
export const churrascoDisponivel = async (): Promise<boolean> => {
  if (!hasSupabaseKeys) return false;
  const { error } = await supabase.from("churrascos").select("requisicao_id").limit(1);
  return !error;
};

/**
 * O padrão da ficha gravado pelo app (AJUSTE_13). null = ainda não gravado (ou
 * o ajuste não foi rodado): a tela usa o padrão de antes, que vem no app.
 */
export const getPadraoChurrasco = async (): Promise<ItemDoPadrao[] | null> => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase.from("churrasco_padrao").select("itens").eq("id", "PADRAO").maybeSingle();
  if (error || !data) return null;
  const itens = lerPadrao(data.itens);
  return itens.length > 0 ? itens : null;
};

/** Grava o padrão da ficha (uma linha só, sempre a mesma). */
export const salvarPadraoChurrasco = async (itens: ItemDoPadrao[], usuarioId: string) => {
  if (itens.length === 0) throw new Error("O padrão precisa ter pelo menos um item.");
  const { error } = await supabase
    .from("churrasco_padrao")
    .upsert([{ id: "PADRAO", itens, atualizado_em: new Date().toISOString(), atualizado_por: usuarioId }], { onConflict: "id" });
  if (error) {
    if (["42P01", "PGRST205", "PGRST204", "42703"].includes(error.code || "")) {
      throw new Error("Falta rodar o AJUSTE_13 no Supabase para salvar o padrão do churrasco.");
    }
    throw new Error(error.message);
  }
};

export const getChurrasco = async (requisicaoId: string): Promise<Churrasco | null> => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase
    .from("churrascos")
    .select("*")
    .eq("requisicao_id", requisicaoId)
    .maybeSingle();
  if (error) {
    console.warn("Churrasco indisponível (AJUSTE_11 rodado?):", error.message);
    return null;
  }
  return (data as Churrasco) || null;
};

export const getChurrascos = async (): Promise<Churrasco[]> => {
  if (!hasSupabaseKeys) return [];
  const { data, error } = await supabase
    .from("churrascos")
    .select(
      `*,
      requisicao:requisicoes!churrascos_requisicao_id_fkey(
        id, codigo_requisicao, status, lancado, departamento, created_at,
        itens:requisicao_itens!requisicao_itens_requisicao_id_fkey(*, item:itens(nome, unidade))
      )`,
    )
    .order("data_evento", { ascending: false, nullsFirst: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.warn("Churrascos indisponíveis (AJUSTE_11 rodado?):", error.message);
    return [];
  }
  return (data || []) as Churrasco[];
};

/** Todas as fichas de churrasco e de evento, sem as linhas da requisição (a lista já as tem). */
export const getFichasEspeciais = async (): Promise<{ churrascos: Churrasco[]; eventos: Evento[] }> => {
  if (!hasSupabaseKeys) return { churrascos: [], eventos: [] };
  const [c, e] = await Promise.all([
    supabase.from("churrascos").select("*"),
    supabase.from("eventos").select("*"),
  ]);
  // Sem o AJUSTE_11/15 a tabela não existe: segue sem ela.
  if (c.error) console.warn("Churrascos indisponíveis:", c.error.message);
  if (e.error) console.warn("Eventos indisponíveis:", e.error.message);
  return {
    churrascos: (c.data || []) as Churrasco[],
    eventos: ((e.data || []) as Evento[]).map((x) => ({ ...x, carnes: lerCarnes(x.carnes) })),
  };
};

/**
 * Só o que a TV mostra: o que está em aberto, a complementar que alguém está
 * separando agora, e o que foi pedido ou entregue desde `desde`. A TV fica
 * ligada o dia todo; baixar o histórico inteiro a cada mudança gastaria a cota
 * do banco à toa.
 */
export const getRequisicoesDaTv = async (desde: Date): Promise<Requisicao[]> => {
  if (!hasSupabaseKeys) return [];
  const dia = desde.toISOString();
  const { data, error } = await supabase
    .from("requisicoes")
    .select(
      `id, codigo_requisicao, departamento, status, observacao, created_at, termo_aceito_em, requisicao_origem_id, locked_by, locked_at,
      itens:requisicao_itens!requisicao_itens_requisicao_id_fkey(id, item_id, quantidade, unidade, quantidade_separada, unidade_separada, item:itens(nome, unidade))`,
    )
    .or(`status.in.(PENDENTE,SEPARANDO),and(status.eq.AGUARDANDO,locked_by.not.is.null),created_at.gte.${dia},termo_aceito_em.gte.${dia}`)
    .order("created_at", { ascending: true });
  if (error) throw error;
  return (data || []) as unknown as Requisicao[];
};

/**
 * Cria o churrasco: a requisição (PENDENTE, setor de quem recebe) e, junto, os
 * dados do evento. Confere antes se o banco tem a tabela: sem isso a
 * requisição seria criada sozinha, sem a ficha.
 */
export const criarChurrasco = async (
  dados: Pick<Churrasco, "empresa" | "data_evento" | "horario" | "pax" | "tipo" | "grupos" | "tarefas" | "kg_por_pax">,
  dono: { id: string; departamento: string },
  linhas: LinhaRequisicao[],
  criadoPor: string,
): Promise<{ id: string; codigo_requisicao?: number }> => {
  if (!(await churrascoDisponivel())) {
    throw new Error("O churrasco ainda não existe no banco. Rode o script AJUSTE_11 no Supabase.");
  }
  const criada = await createRequisicao(
    {
      usuario_id: dono.id,
      departamento: dono.departamento,
      status: "PENDENTE",
      observacao: `Churrasco: ${dados.empresa.trim()}${dados.pax ? ` · ${dados.pax} PAX` : ""}`,
    },
    linhas,
  );
  if (!criada) throw new Error("Não foi possível criar a requisição.");
  const linha: Record<string, unknown> = {
    requisicao_id: criada.id,
    empresa: dados.empresa.trim(),
    data_evento: dados.data_evento || null,
    horario: dados.horario?.trim() || null,
    pax: dados.pax ?? null,
    tipo: dados.tipo,
    grupos: dados.grupos,
    tarefas: dados.tarefas,
    criado_por: criadoPor,
  };
  if (dados.kg_por_pax) linha.kg_por_pax = dados.kg_por_pax;
  let { error } = await supabase.from("churrascos").insert(linha);
  // Sem o AJUSTE_15 a coluna kg_por_pax não existe: grava sem ela.
  if (error && "kg_por_pax" in linha && ["PGRST204", "42703"].includes(error.code || "")) {
    delete linha.kg_por_pax;
    ({ error } = await supabase.from("churrascos").insert(linha));
  }
  if (error) {
    // A requisição já existe: não apaga (consome número de REQ). Fica como
    // requisição comum e o erro diz o que houve.
    throw new Error(
      `A REQ #${criada.codigo_requisicao ?? ""} foi criada, mas os dados do churrasco não foram gravados: ${error.message}`,
    );
  }
  return criada;
};

// ====================================== //
// ======= EVENTOS E GRAMAS POR PAX ===== //
// ====================================== //
// Tabelas eventos e parametros_carne (AJUSTE_15). Sem o ajuste, as leituras
// devolvem vazio/padrão e criar avisa que falta rodar o script.

const SEM_TABELA = ["42P01", "PGRST205", "PGRST204", "42703"];

/** Gramas por PAX gravadas; sem o ajuste (ou com erro), as da planilha. */
export const getParametrosCarne = async (): Promise<ParametrosCarne> => {
  if (!hasSupabaseKeys) return { ...PARAMETROS_PADRAO };
  const { data, error } = await supabase.from("parametros_carne").select("valores").eq("id", "PADRAO").maybeSingle();
  if (error || !data) return { ...PARAMETROS_PADRAO };
  return lerParametros(data.valores);
};

/** Grava só o que mudou por cima do que está no banco e devolve o resultado. */
export const salvarParametrosCarne = async (mudancas: Partial<ParametrosCarne>, usuarioId: string): Promise<ParametrosCarne> => {
  const atual = await supabase.from("parametros_carne").select("valores").eq("id", "PADRAO").maybeSingle();
  if (atual.error && !SEM_TABELA.includes(atual.error.code || "")) throw new Error(atual.error.message);
  const valores: ParametrosCarne = { ...lerParametros(atual.data?.valores), ...mudancas };
  const { error } = await supabase
    .from("parametros_carne")
    .upsert([{ id: "PADRAO", valores, atualizado_em: new Date().toISOString(), atualizado_por: usuarioId }], { onConflict: "id" });
  if (error) {
    if (SEM_TABELA.includes(error.code || "")) throw new Error("Falta rodar o AJUSTE_15 no Supabase para salvar as gramas.");
    throw new Error(error.message);
  }
  return valores;
};

export const eventoDisponivel = async (): Promise<boolean> => {
  if (!hasSupabaseKeys) return false;
  const { error } = await supabase.from("eventos").select("requisicao_id").limit(1);
  return !error;
};

export const getEvento = async (requisicaoId: string): Promise<Evento | null> => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase.from("eventos").select("*").eq("requisicao_id", requisicaoId).maybeSingle();
  if (error) return null; // sem o AJUSTE_15: requisição comum
  return data ? ({ ...(data as Evento), carnes: lerCarnes((data as Evento).carnes) } as Evento) : null;
};

export const getEventos = async (): Promise<Evento[]> => {
  if (!hasSupabaseKeys) return [];
  const { data, error } = await supabase
    .from("eventos")
    .select(
      `*,
      requisicao:requisicoes!eventos_requisicao_id_fkey(
        id, codigo_requisicao, status, lancado, departamento, created_at,
        itens:requisicao_itens!requisicao_itens_requisicao_id_fkey(*, item:itens(nome, unidade))
      )`,
    )
    .order("data_evento", { ascending: false, nullsFirst: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.warn("Eventos indisponíveis (AJUSTE_15 rodado?):", error.message);
    return [];
  }
  return ((data || []) as Evento[]).map((e) => ({ ...e, carnes: lerCarnes(e.carnes) }));
};

/**
 * Cria o evento: a requisição (PENDENTE, setor de quem recebe) e, junto, os
 * dados do jantar/buffet. Confere antes se o banco tem a tabela.
 */
export const criarEvento = async (
  dados: Pick<Evento, "tipo" | "nome" | "data_evento" | "horario" | "pax" | "carnes">,
  dono: { id: string; departamento: string },
  linhas: LinhaRequisicao[],
  criadoPor: string,
): Promise<{ id: string; codigo_requisicao?: number }> => {
  if (!(await eventoDisponivel())) {
    throw new Error("O evento ainda não existe no banco. Rode o script AJUSTE_15 no Supabase.");
  }
  const criada = await createRequisicao(
    {
      usuario_id: dono.id,
      departamento: dono.departamento,
      status: "PENDENTE",
      observacao: observacaoDoEvento({ tipo: dados.tipo, nome: dados.nome, pax: dados.pax, data: dados.data_evento, horario: dados.horario }),
    },
    linhas,
  );
  if (!criada) throw new Error("Não foi possível criar a requisição.");
  const { error } = await supabase.from("eventos").insert({
    requisicao_id: criada.id,
    tipo: dados.tipo,
    nome: dados.nome.trim(),
    data_evento: dados.data_evento || null,
    horario: dados.horario?.trim() || null,
    pax: dados.pax ?? null,
    carnes: dados.carnes,
    criado_por: criadoPor,
  });
  if (error) {
    // A requisição já existe: não apaga (consome número de REQ).
    throw new Error(`A REQ #${criada.codigo_requisicao ?? ""} foi criada, mas os dados do evento não foram gravados: ${error.message}`);
  }
  return criada;
};

export const salvarTarefasChurrasco = async (requisicaoId: string, tarefas: Churrasco["tarefas"]) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.from("churrascos").update({ tarefas }).eq("requisicao_id", requisicaoId);
  if (error) throw error;
};

/** Volta do evento (carnes e bebidas) contada, ou reaberta antes de lançar. Libera o lançamento. */
export const marcarVoltaChurrasco = async (requisicaoId: string, usuarioId: string, conferida: boolean) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("churrascos")
    .update(
      conferida
        ? { volta_conferida_em: new Date().toISOString(), volta_conferida_por: usuarioId }
        : { volta_conferida_em: null, volta_conferida_por: null },
    )
    .eq("requisicao_id", requisicaoId);
  if (error) throw error;
  await addHistorico(
    requisicaoId,
    conferida ? "CHURRASCO_VOLTA_CONTADA" : "CHURRASCO_VOLTA_REABERTA",
    usuarioId,
    conferida ? "Volta do evento contada. Lançamento no TOTVS liberado." : "Contagem da volta reaberta.",
  );
};

export const updateRequisicaoStatus = async (
  id: string,
  status: string,
  usuarioId: string,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicoes")
    .update({ status })
    .eq("id", id);
  if (error) throw error;

  await addHistorico(
    id,
    `STATUS_ALTERADO_${status}`,
    usuarioId,
    `Status alterado para ${status}`,
  );
  if (status === "FINALIZADA" || status === "CANCELADA") {
    // resolvido_por é uma FK para usuarios(id): precisa ser um UUID válido ou null.
    // Gravar um texto aqui derrubava toda a finalização das requisições complementares.
    const { error: repoError } = await supabase
      .from("reposicao_itens")
      .update({
        resolvido: true,
        resolvido_por: usuarioId || null,
        resolvido_em: new Date().toISOString(),
      })
      .eq("requisicao_id", id)
      .eq("resolvido", false);

    // O status principal já foi gravado. Uma falha na limpeza da lista de
    // reposição é registrada, mas não invalida a finalização.
    if (repoError) {
      console.error(
        "Falha ao baixar itens de reposição da requisição",
        id,
        repoError,
      );
    }
  }
};

export const updateRequisicaoInfo = async (
  id: string,
  updates: Partial<Requisicao>,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicoes")
    .update(updates)
    .eq("id", id);
  if (error) throw error;
};

export const addHistorico = async (
  requisicao_id: string,
  acao: string,
  usuario_id: string,
  observacao?: string,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("historico")
    .insert([{ requisicao_id, acao, usuario_id, observacao }]);

  if (!error) return;

  // 23503 = chave estrangeira violada. Acontece quando o usuário da sessão foi
  // apagado do cadastro enquanto o app continuava aberto no aparelho dele.
  // Perder a entrega inteira por causa da linha do histórico é pior do que
  // gravá-la sem autor — a coluna aceita nulo e a tela mostra "Sistema".
  if (error.code === "23503") {
    const { error: semAutor } = await supabase
      .from("historico")
      .insert([{ requisicao_id, acao, usuario_id: null, observacao }]);
    if (!semAutor) {
      console.warn(
        "Histórico gravado sem autor: o usuário da sessão não existe mais no cadastro.",
      );
      return;
    }
    throw semAutor;
  }

  throw error;
};

export const getHistorico = async (
  requisicao_id: string,
): Promise<Historico[]> => {
  if (!hasSupabaseKeys) return [];
  const { data, error } = await supabase
    .from("historico")
    .select(`
      *,
      usuario:usuarios!historico_usuario_id_fkey(nome)
    `)
    .eq("requisicao_id", requisicao_id)
    .order("created_at", { ascending: true });
  if (error) {

    throw error;
  }
  return data;
};

/**
 * Grava o que foi separado numa linha: quantidade e a unidade em que foi
 * entregue (pedido 5 UN, entregue 6,2 KG). Desmarcar a linha (null) limpa os dois.
 */
export const updateRequisicaoItem = async (
  id: string,
  quantidade_separada: number | null,
  unidade_separada?: string | null,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicao_itens")
    .update({
      quantidade_separada,
      unidade_separada: quantidade_separada === null ? null : (unidade_separada || null),
    })
    .eq("id", id);
  if (error) throw error;
};

export const addRequisicaoItem = async (item: Omit<RequisicaoItem, "id">) => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase
    .from("requisicao_itens")
    .insert([item])
    .select()
    .single();
  if (error) throw error;
  return data as RequisicaoItem;
};

export const deleteRequisicaoItem = async (id: string) => {
  if (!hasSupabaseKeys) return;
  const { data, error } = await supabase
    .from("requisicao_itens")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  // Sem permissão o banco não dá erro, só não apaga nada.
  if (!data || data.length === 0) throw new Error("o banco não removeu o item");
};


export const processarRuptura = async (
  requisicaoOrigemId: string,
  novoStatus: string,
  itensFaltantes: { item_id: string; quantidade: number; unidade?: string }[]
) => {
  if (!hasSupabaseKeys) return null;
  const { data, error } = await supabase.rpc('processar_ruptura', {
    p_requisicao_origem_id: requisicaoOrigemId,
    p_novo_status: novoStatus,
    p_itens: itensFaltantes
  });
  if (error) throw error;
  return data;
};


// ====================================== //
// ============ ASSINATURAS  ============ //
// ====================================== //

export const uploadAssinatura = async (base64: string, path: string): Promise<string> => {
  if (!hasSupabaseKeys) {
    throw new Error("Supabase não configurado. Falha ao enviar assinatura.");
  }

  try {
    const arr = base64.split(',');
    const mime = arr[0].match(/:(.*?);/)?.[1] || 'image/png';
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while(n--){
        u8arr[n] = bstr.charCodeAt(n);
    }
    const blob = new Blob([u8arr], {type: mime});

    let { error } = await supabase.storage
      .from('assinaturas')
      .upload(path, blob, { contentType: mime, upsert: false });
      
    if (error) {
      console.error("Storage upload failed:", error);
      throw new Error("Falha ao enviar assinatura. Verifique a configuração do servidor.");
    }

    const { data: publicUrlData } = supabase.storage
      .from('assinaturas')
      .getPublicUrl(path);
      
    return publicUrlData.publicUrl;
  } catch (err: any) {
    console.error("Exception in uploadAssinatura:", err);
    throw new Error(err.message || "Falha ao enviar assinatura. Verifique a configuração do servidor.");
  }
};


/**
 * Tempo de vida da trava de separação. Se o conferente fecha o navegador ou
 * o celular dorme, a requisição não pode ficar presa para sempre.
 */
export const LOCK_TTL_MS = 30 * 60 * 1000; // 30 minutos

/** A trava só vale se foi renovada dentro da janela do TTL. */
export const isLockAtivo = (lockedAt?: string | null): boolean => {
  if (!lockedAt) return false;
  const ts = new Date(lockedAt).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts < LOCK_TTL_MS;
};

/**
 * Tenta tomar a trava de separação de forma atômica: a condição roda no
 * Postgres, então dois conferentes clicando ao mesmo tempo não passam os dois.
 * Retorna `{ ok: false, lockedBy }` quando outro operador já está com ela.
 */
export const lockRequisicao = async (
  id: string,
  userId: string,
): Promise<{ ok: boolean; lockedBy?: string | null }> => {
  if (!hasSupabaseKeys) return { ok: true };

  const limite = new Date(Date.now() - LOCK_TTL_MS).toISOString();

  const { data, error } = await supabase
    .from("requisicoes")
    .update({ locked_by: userId, locked_at: new Date().toISOString() })
    .eq("id", id)
    .or(
      `locked_by.is.null,locked_by.eq.${userId},locked_at.is.null,locked_at.lt."${limite}"`,
    )
    .select("id");

  if (error) {
    console.warn("Falha ao aplicar trava de separação:", error);
    // Sem a coluna/permissão a trava é apenas informativa: não bloqueia o trabalho.
    return { ok: true };
  }

  if (data && data.length > 0) return { ok: true };

  // Não conseguiu travar: descobre quem está com ela para avisar na tela.
  const { data: atual } = await supabase
    .from("requisicoes")
    .select("locked_by")
    .eq("id", id)
    .maybeSingle();

  return { ok: false, lockedBy: atual?.locked_by ?? null };
};

/** Renova a trava enquanto a tela de separação estiver aberta. */
export const renovarLockRequisicao = async (id: string, userId: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicoes")
    .update({ locked_at: new Date().toISOString() })
    .eq("id", id)
    .eq("locked_by", userId);
  if (error) console.warn("Falha ao renovar trava de separação:", error);
};

export const unlockRequisicao = async (id: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicoes")
    .update({ locked_by: null, locked_at: null })
    .eq("id", id);
  if (error) {
    console.warn("Ignoring unlockRequisicao error (likely missing columns):", error);
  }
};

/**
 * Grava as assinaturas da entrega. Tenta incluir o conferente; se a coluna
 * `conferente_id` ainda não existir no banco, regrava só as assinaturas em vez
 * de perder tudo silenciosamente (era o que acontecia antes).
 * Retorna true se as assinaturas foram persistidas.
 */
export const salvarAssinaturas = async (
  id: string,
  assinaturas: {
    assinatura_solicitante?: string;
    assinatura_almoxarifado?: string;
    termo_aceito_em?: string;
    termo_versao?: string;
  },
  conferenteId?: string,
): Promise<boolean> => {
  if (!hasSupabaseKeys) return false;

  const { error } = await supabase
    .from("requisicoes")
    .update({ ...assinaturas, conferente_id: conferenteId })
    .eq("id", id);

  if (!error) return true;

  console.error(
    "Falha ao gravar assinaturas com conferente_id, tentando sem a coluna:",
    error,
  );

  const { error: fallbackError } = await supabase
    .from("requisicoes")
    .update(assinaturas)
    .eq("id", id);

  if (fallbackError) {
    console.error("Falha ao gravar assinaturas:", fallbackError);
    return false;
  }
  return true;
};

/**
 * Compara o pedido antes e depois da edição e descreve, item a item, o que
 * mudou. O histórico antes dizia só "Requisição editada pelo solicitante", o
 * que não servia de nada para o almoxarifado conferir.
 */
const descreverEdicaoDeItens = (
  antes: { item_id: string; quantidade: number; unidade?: string | null; nome: string }[],
  depois: LinhaRequisicao[],
): string => {
  const rotulo = (item_id: string, nome?: string) =>
    formatItemName(nome) || antes.find((a) => a.item_id === item_id)?.nome || "Item";
  const un = (unidade?: string | null) => (unidade || "").toUpperCase();

  // O mesmo material pode estar no pedido em duas unidades (10 UN + 2 CX).
  // Casar só pelo material comparava a linha de CX com a de UN e o histórico
  // saía errado. Primeiro casa material + unidade; entre as linhas que
  // sobrarem, casa só pelo material (aí foi troca de unidade).
  const antigasSemPar = [...antes];
  const pares: { antiga?: (typeof antes)[number]; nova: LinhaRequisicao }[] = [];
  const novasSemPar: LinhaRequisicao[] = [];

  for (const nova of depois) {
    const i = antigasSemPar.findIndex(
      (a) => a.item_id === nova.item_id && un(a.unidade) === un(nova.unidade),
    );
    if (i >= 0) pares.push({ antiga: antigasSemPar.splice(i, 1)[0], nova });
    else novasSemPar.push(nova);
  }
  for (const nova of novasSemPar) {
    const i = antigasSemPar.findIndex((a) => a.item_id === nova.item_id);
    pares.push({ antiga: i >= 0 ? antigasSemPar.splice(i, 1)[0] : undefined, nova });
  }

  const mudancas: string[] = [];

  for (const { antiga, nova } of pares) {
    const nome = rotulo(nova.item_id, nova.nome);
    if (!antiga) {
      mudancas.push(`+ Incluído: ${nome} — ${nova.quantidade} ${un(nova.unidade)}`.trim());
      continue;
    }
    if (antiga.quantidade !== nova.quantidade) {
      mudancas.push(
        `~ Quantidade: ${nome} — de ${antiga.quantidade} para ${nova.quantidade} ${un(nova.unidade)}`.trim(),
      );
    }
    if (un(nova.unidade) && un(antiga.unidade) && un(nova.unidade) !== un(antiga.unidade)) {
      mudancas.push(`~ Unidade: ${nome} — de ${un(antiga.unidade)} para ${un(nova.unidade)}`);
    }
  }

  for (const antiga of antigasSemPar) {
    mudancas.push(`- Removido: ${antiga.nome} — ${antiga.quantidade} ${un(antiga.unidade)}`.trim());
  }

  if (mudancas.length === 0) return "Requisição editada. Nenhuma alteração nos itens.";
  return `Requisição editada.\n${mudancas.join("\n")}`;
};

export const updateRequisicaoCompleta = async (
  id: string,
  req: Partial<Requisicao>,
  itens: LinhaRequisicao[],
  usuarioId: string
): Promise<void> => {
  if (!hasSupabaseKeys) return;

  const { data: currReq } = await supabase.from("requisicoes").select("status").eq("id", id).single();
  if (currReq?.status !== "PENDENTE") throw new Error("Apenas requisições PENDENTES podem ser editadas");

  // 1. Fotografar o pedido como ele está agora, ANTES de apagar as linhas:
  //    é esta foto que permite dizer no histórico o que mudou.
  const { data: itensAntes } = await supabase
    .from("requisicao_itens")
    .select("item_id, quantidade, unidade, item:itens(nome)")
    .eq("requisicao_id", id);

  const antes = (itensAntes || []).map((linha: any) => ({
    item_id: linha.item_id as string,
    quantidade: Number(linha.quantidade),
    unidade: (linha.unidade as string | null) ?? null,
    nome: formatItemName(linha.item?.nome) || "Item",
  }));

  // 2. Atualizar a requisição
  const { error: reqError } = await supabase
    .from("requisicoes")
    .update(req)
    .eq("id", id);
  if (reqError) throw reqError;

  // 3. Deletar itens antigos
  const { error: deleteError } = await supabase
    .from("requisicao_itens")
    .delete()
    .eq("requisicao_id", id);
  if (deleteError) throw deleteError;

  // 4. Inserir itens novos
  if (itens && itens.length > 0) {
    const reqItens = itens.map((i) => ({
      requisicao_id: id,
      item_id: i.item_id,
      quantidade: i.quantidade,
      unidade: i.unidade || null,
    }));
    const { error: itensError } = await supabase
      .from("requisicao_itens")
      .insert(reqItens);
    if (itensError) {
      // As linhas antigas já foram apagadas no passo 3. Sem devolvê-las, uma
      // falha de rede aqui deixava o pedido sem nenhum item.
      if (antes.length > 0) {
        await supabase.from("requisicao_itens").insert(
          antes.map((a) => ({
            requisicao_id: id,
            item_id: a.item_id,
            quantidade: a.quantidade,
            unidade: a.unidade,
          })),
        );
      }
      throw itensError;
    }
  }

  // 5. Registrar no histórico exatamente o que mudou
  await addHistorico(id, "EDITADA", usuarioId, descreverEdicaoDeItens(antes, itens));
};

// ====================================== //
// ======= PAUSA PARA INVENTÁRIO ======== //
// ====================================== //

/** Situação da pausa. Sem a tabela (AJUSTE_04 não rodou), conta como liberado. */
export const getBloqueioRequisicoes = async (): Promise<BloqueioRequisicoes> => {
  if (!hasSupabaseKeys) return { ativo: false };
  const { data, error } = await supabase
    .from("bloqueio_requisicoes")
    .select("ativo, motivo, alterado_por, alterado_em")
    .eq("id", 1)
    .maybeSingle();
  if (error || !data) return { ativo: false };
  return data as BloqueioRequisicoes;
};

/**
 * Liga ou desliga a pausa. Vale na hora para todos os aparelhos.
 * Passa por uma função do banco que confere se quem pede é do Almoxarifado:
 * a tabela não aceita alteração direta pela API.
 */
export const definirBloqueioRequisicoes = async (
  ativo: boolean,
  usuarioId: string,
  motivo?: string,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.rpc("definir_bloqueio_requisicoes", {
    p_usuario_id: usuarioId,
    p_ativo: ativo,
    p_motivo: motivo?.trim() || null,
  });
  if (error) {
    // PGRST202 = função não encontrada: o AJUSTE_04 ainda não rodou.
    if (error.code === "PGRST202") {
      throw new Error("A pausa ainda não existe no banco. Rode o script AJUSTE_04 no Supabase.");
    }
    throw error;
  }
};

// ====================================== //
// ======== LANÇAMENTO NO TOTVS ========= //
// ====================================== //

/**
 * Marca a requisição como lançada no TOTVS. É aqui que o fluxo termina:
 * FINALIZADA quer dizer entregue, LANÇADA quer dizer baixada no sistema.
 */
export const marcarRequisicaoLancada = async (id: string, usuarioId: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicoes")
    .update({
      lancado: true,
      lancado_em: new Date().toISOString(),
      lancado_por: usuarioId,
    })
    .eq("id", id);
  if (error) throw error;

  await addHistorico(id, "LANCADA_NO_TOTVS", usuarioId, "Requisição lançada no TOTVS.");
};

/** Desfaz o lançamento, para o caso de ter sido marcado por engano. */
export const desfazerLancamento = async (id: string, usuarioId: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase
    .from("requisicoes")
    .update({ lancado: false, lancado_em: null, lancado_por: null })
    .eq("id", id);
  if (error) throw error;

  await addHistorico(id, "LANCAMENTO_DESFEITO", usuarioId, "Marcação de lançado no TOTVS desfeita.");
};

// ====================================== //
// ======= DEVOLUÇÃO AO ALMOXARIFADO ===== //
// ====================================== //

/** O banco ainda não tem a devolução: o AJUSTE_06 não rodou. */
const SEM_AJUSTE_06 = "A devolução ainda não existe no banco. Rode o script AJUSTE_06 no Supabase.";

/**
 * Devoluções da requisição, inclusive as desfeitas (aparecem riscadas).
 * Banco sem o AJUSTE_06 devolve lista vazia: a tela segue como antes.
 */
export const getDevolucoes = async (requisicaoId: string): Promise<Devolucao[]> => {
  if (!hasSupabaseKeys) return [];
  const { data, error } = await supabase
    .from("devolucoes")
    .select(`
      *,
      usuario:usuarios!devolucoes_usuario_id_fkey(nome),
      desfeita:usuarios!devolucoes_desfeita_por_fkey(nome)
    `)
    .eq("requisicao_id", requisicaoId)
    .order("created_at", { ascending: true });
  if (error) {
    console.warn("Devoluções indisponíveis (AJUSTE_06 rodado?):", error.message);
    return [];
  }
  return (data || []) as Devolucao[];
};

/**
 * Registra que parte do que foi entregue voltou. As regras (só Almoxarifado,
 * só antes de lançar, nunca mais do que saiu, motivo obrigatório) ficam no
 * banco; a mensagem de recusa dele chega pronta para mostrar na tela.
 */
export const registrarDevolucao = async (
  usuarioId: string,
  requisicaoItemId: string,
  quantidade: number,
  motivo: string,
) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.rpc("registrar_devolucao", {
    p_usuario_id: usuarioId,
    p_requisicao_item_id: requisicaoItemId,
    p_quantidade: quantidade,
    p_motivo: motivo.trim(),
  });
  if (error) {
    if (error.code === "PGRST202") throw new Error(SEM_AJUSTE_06);
    throw new Error(error.message);
  }
};

/** Desfaz uma devolução registrada errado. Ela continua guardada, marcada. */
export const desfazerDevolucao = async (usuarioId: string, devolucaoId: string) => {
  if (!hasSupabaseKeys) return;
  const { error } = await supabase.rpc("desfazer_devolucao", {
    p_usuario_id: usuarioId,
    p_devolucao_id: devolucaoId,
  });
  if (error) {
    if (error.code === "PGRST202") throw new Error(SEM_AJUSTE_06);
    throw new Error(error.message);
  }
};
