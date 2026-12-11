/**
 * Churrasco: uma requisição normal do setor Eventos com os dados do evento ao
 * lado (tabela churrascos, AJUSTE_11). Substitui a FICHA CHURRASCO.xlsx.
 *
 * Caminho: 1) monta a ficha (ida) → 2) separação e conferência do gerente
 * (assinaturas, como qualquer requisição) → 3) evento → 4) conta a volta das
 * carnes e bebidas → 5) lança no TOTVS só o que foi consumido. Hortifruti e
 * outros não voltam: são consumidos no evento.
 */

export type GrupoChurrasco = "CARNE" | "BEBIDA" | "HORTIFRUTI" | "OUTROS";
export type TipoChurrasco = "PEQUENO" | "GRANDE";

export const GRUPOS: { grupo: GrupoChurrasco; rotulo: string }[] = [
  { grupo: "CARNE", rotulo: "Carnes" },
  { grupo: "BEBIDA", rotulo: "Bebidas" },
  { grupo: "HORTIFRUTI", rotulo: "Hortifruti" },
  { grupo: "OUTROS", rotulo: "Outros" },
];

/** O que volta depois do evento (é contado e sai do lançamento). O resto é consumido. */
export const voltaDepoisDoEvento = (g: GrupoChurrasco) => g === "CARNE" || g === "BEBIDA";

/** Carne por pessoa (aba "QTD Carnes" da planilha). */
export const KG_POR_PAX: Record<TipoChurrasco, number> = { PEQUENO: 0.5, GRANDE: 0.47 };

/** kgPorPax: o do churrasco (editável, AJUSTE_15); sem ele, o do tipo. */
export const sugestaoCarneKg = (pax: number, tipo: TipoChurrasco, kgPorPax?: number | null): number =>
  pax > 0 ? Math.round(pax * (kgPorPax && kgPorPax > 0 ? Number(kgPorPax) : KG_POR_PAX[tipo]) * 100) / 100 : 0;

/** Itens da aba MODELO, com o nome do cadastro do app. `unidade` é a preferida. */
export type ItemDoModelo = { grupo: GrupoChurrasco; nome: string; unidade?: string };

export const MODELO: ItemDoModelo[] = [
  // Carnes (em KG)
  { grupo: "CARNE", nome: "FRALDINHA MATURATTA", unidade: "KG" },
  { grupo: "CARNE", nome: "CUPIM MATURATTA", unidade: "KG" },
  { grupo: "CARNE", nome: "PICANHA MATTURATA", unidade: "KG" },
  { grupo: "CARNE", nome: "BIFE ANCHO", unidade: "KG" },
  { grupo: "CARNE", nome: "LINGUICA SUINA", unidade: "KG" },
  { grupo: "CARNE", nome: "LINGUICA DE FRANGO", unidade: "KG" },
  { grupo: "CARNE", nome: "MEIO DA ASA", unidade: "KG" },
  { grupo: "CARNE", nome: "CORAÇAO DE FRANGO", unidade: "KG" },
  { grupo: "CARNE", nome: "TULIPA", unidade: "KG" },
  { grupo: "CARNE", nome: "RIBEYE", unidade: "KG" },
  { grupo: "CARNE", nome: "DENVER", unidade: "KG" },
  // Bebidas (em UN)
  { grupo: "BEBIDA", nome: "HEINEKEN 600ML", unidade: "UN" },
  { grupo: "BEBIDA", nome: "AGUA SEM GÁS", unidade: "UN" },
  { grupo: "BEBIDA", nome: "AGUA COM GÁS", unidade: "UN" },
  { grupo: "BEBIDA", nome: "GUARANA ANTARTICA LATA 350ML", unidade: "UN" },
  { grupo: "BEBIDA", nome: "GUARANA ANTARTICA ZERO LATA 350ML", unidade: "UN" },
  { grupo: "BEBIDA", nome: "COCA COLA ZERO LATA 350ML", unidade: "UN" },
  { grupo: "BEBIDA", nome: "COCA COLA LATA 350ML", unidade: "UN" },
  { grupo: "BEBIDA", nome: "HEINEKEN ZERO LONG NECK 330ML", unidade: "UN" },
  { grupo: "BEBIDA", nome: "SUCO LATA", unidade: "UN" },
  // Hortifruti
  { grupo: "HORTIFRUTI", nome: "ABACAXI", unidade: "UN" },
  { grupo: "HORTIFRUTI", nome: "PIMENTAO AMARELO", unidade: "UN" },
  { grupo: "HORTIFRUTI", nome: "PIMENTAO VERMELHO", unidade: "UN" },
  { grupo: "HORTIFRUTI", nome: "BERINJELA", unidade: "UN" },
  { grupo: "HORTIFRUTI", nome: "MILHO VERDE ESPIGA", unidade: "UN" },
  { grupo: "HORTIFRUTI", nome: "PIMENTA DEDO DE MOCA", unidade: "KG" },
  { grupo: "HORTIFRUTI", nome: "REPOLHO ROXO", unidade: "UN" },
  // Outros
  { grupo: "OUTROS", nome: "TOUCINHO", unidade: "KG" },
  { grupo: "OUTROS", nome: "MANDIOCA", unidade: "KG" },
  { grupo: "OUTROS", nome: "PAO DE ALHO", unidade: "PCT" },
  { grupo: "OUTROS", nome: "QUEIJO COALHO", unidade: "KG" },
  { grupo: "OUTROS", nome: "SAL GROSSO", unidade: "KG" },
  { grupo: "OUTROS", nome: "MEL", unidade: "UN" },
  { grupo: "OUTROS", nome: "GELO", unidade: "PCT" },
  { grupo: "OUTROS", nome: "CARVAO", unidade: "PCT" },
  { grupo: "OUTROS", nome: "PAPEL TOALHA DEPARTAMENTOS ROLO 24RS 6 X 200MT", unidade: "RL" },
  { grupo: "OUTROS", nome: "ESPONJA DUPLA FACE", unidade: "UN" },
  { grupo: "OUTROS", nome: "DETERGENTE NEUTRO 5L", unidade: "UN" },
];

/** Tarefas da ficha. "Contar cerveja" virou o passo da volta, com trava. */
export type FaseTarefa = "ANTES" | "DEPOIS";
export const TAREFAS_MODELO: { fase: FaseTarefa; nome: string }[] = [
  { fase: "ANTES", nome: "Abastecer refrigerantes" },
  { fase: "ANTES", nome: "Levar o gelo" },
  { fase: "ANTES", nome: "Levar carvão" },
  { fase: "ANTES", nome: "Levar as taças" },
  { fase: "ANTES", nome: "Levar panela, gancho e espeto" },
  { fase: "ANTES", nome: "Levar papel, detergente e bucha" },
  { fase: "DEPOIS", nome: "Buscar carnes" },
  { fase: "DEPOIS", nome: "Pesar carne" },
  { fase: "DEPOIS", nome: "Temp. cervejeira" },
  { fase: "DEPOIS", nome: "Buscar itens do quiosque" },
];

export type TarefaChurrasco = {
  fase: FaseTarefa;
  nome: string;
  feito_em?: string | null;
  feito_por?: string | null;
};

export const tarefasIniciais = (): TarefaChurrasco[] =>
  TAREFAS_MODELO.map((t) => ({ fase: t.fase, nome: t.nome, feito_em: null, feito_por: null }));

/** Marca ou desmarca uma tarefa (pela posição), guardando quem e quando. */
export const marcarTarefa = (
  tarefas: TarefaChurrasco[],
  indice: number,
  feito: boolean,
  quem: string,
  agora: Date = new Date(),
): TarefaChurrasco[] =>
  tarefas.map((t, i) =>
    i !== indice ? t : feito ? { ...t, feito_em: agora.toISOString(), feito_por: quem } : { ...t, feito_em: null, feito_por: null },
  );

/** "Coração de frango" e "CORAÇAO  DE FRANGO" são o mesmo nome. */
export const normalizarNome = (s: string): string =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

type ItemDoCadastro = { id: string; nome: string; unidade?: string | null; unidades?: string[] | null; ativo?: boolean };

/**
 * Casa o modelo com o cadastro pelo nome. O que não existe no cadastro volta
 * em `faltando` (precisa ser cadastrado em Itens para ir ao TOTVS).
 */
export function resolverModelo<T extends ItemDoCadastro>(catalogo: T[], modelo: ItemDoModelo[] = MODELO) {
  const porNome = new Map<string, T>();
  for (const i of catalogo) if (i.ativo !== false) porNome.set(normalizarNome(i.nome), i);
  const encontrados: { grupo: GrupoChurrasco; item: T; unidade: string }[] = [];
  const faltando: ItemDoModelo[] = [];
  const vistos = new Set<string>();
  for (const m of modelo) {
    const item = porNome.get(normalizarNome(m.nome));
    if (!item) { faltando.push(m); continue; }
    if (vistos.has(item.id)) continue;
    vistos.add(item.id);
    const unidades = (item.unidades && item.unidades.length ? item.unidades : [item.unidade || "UN"]).map((u) => (u || "").toUpperCase());
    const preferida = (m.unidade || "").toUpperCase();
    const unidade = preferida && unidades.includes(preferida) ? preferida : unidades[0] || "UN";
    encontrados.push({ grupo: m.grupo, item, unidade });
  }
  return { encontrados, faltando };
}

/**
 * Item do padrão gravado pelo app (AJUSTE_13). Vai pelo id do cadastro; o nome
 * fica guardado só para avisar quando o item foi excluído do cadastro.
 */
export type ItemDoPadrao = { item_id: string; nome: string; grupo: GrupoChurrasco; unidade: string };

const GRUPO_VALIDO = new Set<string>(["CARNE", "BEBIDA", "HORTIFRUTI", "OUTROS"]);

/** Lê o que veio do banco, descartando o que não tem cara de item do padrão. */
export const lerPadrao = (bruto: unknown): ItemDoPadrao[] =>
  (Array.isArray(bruto) ? bruto : [])
    .filter((x: any) => x && typeof x.item_id === "string" && GRUPO_VALIDO.has(x.grupo))
    .map((x: any) => ({ item_id: x.item_id, nome: String(x.nome || ""), grupo: x.grupo, unidade: String(x.unidade || "").toUpperCase() }));

/**
 * Casa o padrão gravado com o cadastro de hoje, pelo id. Item excluído (ou
 * inativo) volta em `faltando`; unidade que o item não tem mais vira a primeira dele.
 */
export function resolverPadrao<T extends ItemDoCadastro>(catalogo: T[], padrao: ItemDoPadrao[]) {
  const porId = new Map<string, T>();
  for (const i of catalogo) if (i.ativo !== false) porId.set(i.id, i);
  const encontrados: { grupo: GrupoChurrasco; item: T; unidade: string }[] = [];
  const faltando: ItemDoModelo[] = [];
  const vistos = new Set<string>();
  for (const p of padrao) {
    if (vistos.has(p.item_id)) continue;
    vistos.add(p.item_id);
    const item = porId.get(p.item_id);
    if (!item) { faltando.push({ grupo: p.grupo, nome: p.nome, unidade: p.unidade }); continue; }
    const unidades = (item.unidades && item.unidades.length ? item.unidades : [item.unidade || "UN"]).map((u) => (u || "").toUpperCase());
    const unidade = p.unidade && unidades.includes(p.unidade) ? p.unidade : unidades[0] || "UN";
    encontrados.push({ grupo: p.grupo, item, unidade });
  }
  return { encontrados, faltando };
}

/** O padrão a gravar: as linhas da ficha, na ordem, sem as quantidades. */
export const padraoDaFicha = (
  linhas: { item: { id: string; nome: string }; grupo: GrupoChurrasco; unidade: string }[],
): ItemDoPadrao[] => {
  const vistos = new Set<string>();
  const r: ItemDoPadrao[] = [];
  for (const l of linhas) {
    if (vistos.has(l.item.id)) continue;
    vistos.add(l.item.id);
    r.push({ item_id: l.item.id, nome: l.item.nome, grupo: l.grupo, unidade: (l.unidade || "").toUpperCase() });
  }
  return r;
};

/** Nome com cara de bebida (lata, garrafa, cerveja...). */
const PARECE_BEBIDA =
  /\b(LATA|LONG NECK|\d+ ?ML|\d+ ?L|AGUA|SUCO|REFRIGERANTE|REFRI|CERVEJA|CHOPP?|HEINEKEN|BRAHMA|SKOL|BUDWEISER|STELLA|COCA|GUARANA|FANTA|SPRITE|SCHWEPPES|TONICA|ENERGETICO|RED BULL|VINHO|ESPUMANTE|WHISKY|VODKA|GIN|CACHACA|AGUARDENTE)\b/;

/**
 * Grupo de um item do churrasco. Vale o que foi marcado ao criar a ficha; um
 * item que entrou depois (pelo "Editar Requisição") é reconhecido pelo nome:
 * primeiro pelo modelo, depois pela cara de bebida; o resto conta como OUTROS.
 */
export const grupoDoItem = (
  grupos: Record<string, string> | null | undefined,
  itemId: string,
  nome?: string | null,
): GrupoChurrasco => {
  const g = grupos?.[itemId];
  if (g === "CARNE" || g === "BEBIDA" || g === "HORTIFRUTI" || g === "OUTROS") return g;
  if (nome) {
    const n = normalizarNome(nome);
    const doModelo = MODELO.find((m) => normalizarNome(m.nome) === n);
    if (doModelo) return doModelo.grupo;
    if (PARECE_BEBIDA.test(n)) return "BEBIDA";
  }
  return "OUTROS";
};

export type EtapaChurrasco = "SEPARAR" | "VOLTA" | "LANCAR" | "PRONTO" | "CANCELADO";

const ENTREGUE = new Set(["FINALIZADA", "RUPTURA_PARCIAL"]);

/**
 * Onde o churrasco está. Enquanto não chega a PRONTO (lançado), a requisição
 * mostra a ficha do churrasco; depois, é uma requisição igual às outras.
 */
export function etapaDoChurrasco(
  status: string,
  lancado: boolean | null | undefined,
  voltaConferidaEm: string | null | undefined,
): EtapaChurrasco {
  if (status === "CANCELADA" || status === "RUPTURA_TOTAL") return "CANCELADO";
  // Lançada é o fim, aconteça o que acontecer antes (o banco já impede lançar
  // sem a volta; isto só cobre dado antigo).
  if (lancado) return "PRONTO";
  if (!ENTREGUE.has(status)) return "SEPARAR";
  return voltaConferidaEm ? "LANCAR" : "VOLTA";
}

export const ROTULO_ETAPA: Record<EtapaChurrasco, string> = {
  SEPARAR: "Separar e conferir",
  VOLTA: "Contar a volta",
  LANCAR: "Lançar no TOTVS",
  PRONTO: "Lançado",
  CANCELADO: "Cancelado",
};

/** Kg de carne de uma lista de linhas (só as linhas do grupo CARNE em KG). */
export function kgDeCarne(
  linhas: { item_id: string; quantidade: number; unidade?: string | null; nome?: string | null }[],
  grupos: Record<string, string> | null | undefined,
): number {
  let total = 0;
  for (const l of linhas) {
    if (grupoDoItem(grupos, l.item_id, l.nome) !== "CARNE") continue;
    if ((l.unidade || "").toUpperCase() !== "KG") continue;
    total += Number(l.quantidade) || 0;
  }
  return Math.round(total * 1000) / 1000;
}

// ---------------------------------------------------------------------------
// Resumo do churrasco: o que foi, o que sobrou e o que consumiu.

export type LinhaResumo = { nome: string; unidade: string; foi: number; sobrou: number; consumiu: number };
export type TotalResumo = Omit<LinhaResumo, "nome">;

export interface ResumoChurrasco {
  codigo?: number | null;
  empresa: string;
  data?: string | null;
  horario?: string | null;
  pax?: number | null;
  bebidas: LinhaResumo[];
  carnes: LinhaResumo[];
  /** Hortifruti e outros: não voltam, só o que foi usado. */
  outros: LinhaResumo[];
}

const tresCasas = (n: number) => Math.round(n * 1000) / 1000;

/** Um total por unidade: não se soma KG com UN. */
export const totaisDoResumo = (linhas: LinhaResumo[]): TotalResumo[] => {
  const m = new Map<string, TotalResumo>();
  for (const l of linhas) {
    const t = m.get(l.unidade) || { unidade: l.unidade, foi: 0, sobrou: 0, consumiu: 0 };
    t.foi = tresCasas(t.foi + l.foi);
    t.sobrou = tresCasas(t.sobrou + l.sobrou);
    t.consumiu = tresCasas(t.consumiu + l.consumiu);
    m.set(l.unidade, t);
  }
  return [...m.values()];
};

/** Gramas de carne consumidas por pessoa (só as carnes em KG); 0 = não dá para calcular. */
export const gramasPorPax = (r: ResumoChurrasco): number => {
  const kg = totaisDoResumo(r.carnes).find((t) => t.unidade === "KG")?.consumiu ?? 0;
  return r.pax && r.pax > 0 && kg > 0 ? Math.round((kg * 1000) / r.pax) : 0;
};

/** `linhas`: o entregue e o que voltou de cada linha da requisição. */
export function resumirChurrasco(
  dados: Omit<ResumoChurrasco, "bebidas" | "carnes" | "outros">,
  linhas: { item_id: string; nomeCadastro?: string | null; nome: string; unidade: string; foi: number; sobrou: number }[],
  grupos: Record<string, string> | null | undefined,
): ResumoChurrasco {
  const r: ResumoChurrasco = { ...dados, bebidas: [], carnes: [], outros: [] };
  // O mesmo item em duas linhas (pedido + incluído depois) vira uma só.
  const vistas = new Map<string, LinhaResumo>();
  for (const l of linhas) {
    if (!(l.foi > 0)) continue;
    const unidade = (l.unidade || "UN").toUpperCase();
    const chave = `${l.item_id}|${unidade}`;
    let linha = vistas.get(chave);
    if (!linha) {
      linha = { nome: l.nome, unidade, foi: 0, sobrou: 0, consumiu: 0 };
      vistas.set(chave, linha);
      const g = grupoDoItem(grupos, l.item_id, l.nomeCadastro ?? l.nome);
      (g === "BEBIDA" ? r.bebidas : g === "CARNE" ? r.carnes : r.outros).push(linha);
    }
    linha.foi = tresCasas(linha.foi + l.foi);
    linha.sobrou = tresCasas(linha.sobrou + l.sobrou);
    linha.consumiu = tresCasas(linha.foi - linha.sobrou);
  }
  const maior = (a: LinhaResumo, b: LinhaResumo) => b.consumiu - a.consumiu || a.nome.localeCompare(b.nome);
  r.bebidas.sort(maior);
  r.carnes.sort(maior);
  return r;
}

const qtdBr = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 3 });

/** Legenda da imagem do resumo no WhatsApp: só os totais. */
export const textoDoResumo = (r: ResumoChurrasco): string => {
  const l = [`*CASTELO INN · REQ #${r.codigo ?? "---"}*`];
  l.push([`Resumo do churrasco ${r.empresa}`.trim(), r.pax ? `${r.pax} PAX` : ""].filter(Boolean).join(" · "));
  if (r.data) l.push(`📅 ${r.data.slice(0, 10).split("-").reverse().join("/")}${r.horario ? ` ${r.horario}` : ""}`);
  const bloco = (icone: string, nome: string, linhas: LinhaResumo[], extra = "") => {
    for (const t of totaisDoResumo(linhas)) {
      l.push(`${icone} ${nome}: consumiu ${qtdBr(t.consumiu)} ${t.unidade} · sobrou ${qtdBr(t.sobrou)} ${t.unidade}${extra && t.unidade === "KG" ? extra : ""}`);
    }
  };
  bloco("🍺", "Bebidas", r.bebidas);
  const g = gramasPorPax(r);
  bloco("🥩", "Carnes", r.carnes, g ? ` (${qtdBr(g)} g por pessoa)` : "");
  return l.join("\n");
};
