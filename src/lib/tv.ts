/**
 * O que a TV do almoxarifado mostra, e onde cada cartão fica. Só lógica (nada
 * grava), para poder testar. Só setores e eventos: a TV é vista por visitantes,
 * então não entram nome de pessoa, preço, fornecedor nem ruptura.
 */
import type { Requisicao, RequisicaoItemComDetalhes, Usuario } from "@/types";
import { foiEntregue } from "@/lib/utils";
import { podePedirNoDia, temRegra } from "@/lib/diasPedido";
import { tipoDa } from "@/lib/especiais";

export interface QuadroDaTv {
  /** Chegaram e ninguém começou, a mais antiga primeiro. */
  fila: Requisicao[];
  separando: Requisicao[];
  /** Entregues hoje, a mais nova primeiro. */
  entregues: Requisicao[];
}

export const inicioDoDia = (agora: number): number => new Date(agora).setHours(0, 0, 0, 0);

/** Quem separa renova a trava a cada 10 min: passou disso, saiu da tela. */
const TRAVA_VIVA_MS = 11 * 60_000;

/**
 * A complementar continua AGUARDANDO no banco enquanto é separada: o que diz
 * que alguém está nela é a trava.
 */
const emSeparacao = (r: Requisicao, agora: number): boolean => {
  if (r.status === "SEPARANDO") return true;
  const trava = r.locked_at ? new Date(r.locked_at).getTime() : 0;
  return r.status === "AGUARDANDO" && !!r.locked_by && agora - trava < TRAVA_VIVA_MS;
};

export function montarQuadro(reqs: Requisicao[], agora: number): QuadroDaTv {
  const t = (iso?: string | null) => (iso ? new Date(iso).getTime() : 0);
  const porChegada = (a: Requisicao, b: Requisicao) => t(a.created_at) - t(b.created_at);
  const hoje = inicioDoDia(agora);
  return {
    fila: reqs.filter((r) => r.status === "PENDENTE").sort(porChegada),
    separando: reqs.filter((r) => emSeparacao(r, agora)).sort(porChegada),
    // Ruptura total: nada saiu, então não é entrega.
    entregues: reqs
      .filter((r) => foiEntregue(r.status) && r.status !== "RUPTURA_TOTAL" && t(r.termo_aceito_em) >= hoje)
      .sort((a, b) => t(b.termo_aceito_em) - t(a.termo_aceito_em)),
  };
}

export interface SetorDoDia { setor: string; pediu: boolean }

/**
 * Os setores que pedem hoje (pelos dias marcados no cadastro) e se já pediram.
 * Quem não tem dia marcado só aparece quando pede: não dá para cobrar.
 * Não contam a complementar (nasce sozinha), a cancelada e churrasco, jantar e
 * evento, que são criados pelo almoxarifado no nome do setor.
 */
export function setoresDoDia(
  usuarios: Pick<Usuario, "departamento" | "perfil" | "ativo" | "dias_pedido">[], reqs: Requisicao[], agora: number,
): SetorDoDia[] {
  const nome = (s?: string | null) => (s || "").trim();
  const dia = new Date(agora);
  const doAlmoxarifado = new Set(usuarios.filter((u) => u.perfil !== "SOLICITANTE").map((u) => nome(u.departamento)));
  const esperados = usuarios
    .filter((u) => u.ativo && u.perfil === "SOLICITANTE" && temRegra(u.dias_pedido) && podePedirNoDia(u.dias_pedido, dia))
    .map((u) => nome(u.departamento));
  const comSolicitante = new Set(usuarios.filter((u) => u.perfil === "SOLICITANTE").map((u) => nome(u.departamento)));
  const pediram = new Set(
    reqs
      .filter((r) => new Date(r.created_at).getTime() >= inicioDoDia(agora) && r.status !== "CANCELADA" && !r.requisicao_origem_id && tipoDa(r) === "BASICA")
      .map((r) => nome(r.departamento))
      .filter((s) => comSolicitante.has(s) || !doAlmoxarifado.has(s)),
  );
  return [...new Set([...esperados, ...pediram])]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "pt-BR"))
    .map((setor) => ({ setor, pediu: pediram.has(setor) }));
}

/** Marcado no celular de quem separa: a quantidade separada já foi gravada. */
export const marcado = (l: RequisicaoItemComDetalhes): boolean => l.quantidade_separada !== null && l.quantidade_separada !== undefined;

/** "agora", "12 min", "3 h", "2 dias". */
export const haQuanto = (iso: string | null | undefined, agora: number): string => {
  if (!iso) return "";
  const min = Math.max(0, Math.floor((agora - new Date(iso).getTime()) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return `${d} ${d === 1 ? "dia" : "dias"}`;
};

export interface Lugar { x: number; y: number; l: number; a: number }

/** Quantos cartões cabem; a contagem no título diz o total. */
export const CABEM = { fila: 8, separando: 3 };

/** Colunas, em % da largura. */
export const COLUNAS = { fila: { x: 0, l: 27 }, separando: { x: 28.5, l: 44.5 }, dia: { x: 74.5, l: 25.5 } };

/**
 * Posição de cada cartão, em % da área do quadro. Como o cartão é sempre o
 * mesmo, mudar de coluna é só mudar de lugar: o navegador anima o caminho.
 * Até 5 na fila, cartão grande; mais que isso, todos encolhem para caber.
 */
export const lugarNaFila = (i: number, total: number): Lugar => {
  const passo = 100 / Math.min(CABEM.fila, Math.max(6, total));
  return { ...COLUNAS.fila, y: i * passo, a: passo - 1.6 };
};
export const lugarSeparando = (i: number, total: number): Lugar => {
  const n = Math.max(1, Math.min(total, CABEM.separando));
  const vao = 2;
  const a = (100 - vao * (n - 1)) / n;
  return { ...COLUNAS.separando, y: i * (a + vao), a };
};

const LINHA_SETOR = 5.6;
const ALTURA_ENTREGUE = 11;
/** Até 6 setores em uma coluna; mais que isso, em duas. */
export const colunasDeSetor = (n: number): number => (n > 6 ? 2 : 1);
/** Onde a lista de setores acaba e o "Entregues hoje" começa, em %. */
export const fimDosSetores = (n: number): number => (n === 0 ? 0 : Math.ceil(n / colunasDeSetor(n)) * LINHA_SETOR + 3);
const TITULO_ENTREGUES = 7;
export const topoDosEntregues = (setores: number): number => (setores === 0 ? 0 : fimDosSetores(setores) + TITULO_ENTREGUES);
export const cabemEntregues = (setores: number): number => Math.floor((100 - topoDosEntregues(setores) + 1.6) / ALTURA_ENTREGUE);
export const lugarEntregue = (i: number, setores: number): Lugar => ({
  ...COLUNAS.dia, y: topoDosEntregues(setores) + i * ALTURA_ENTREGUE, a: ALTURA_ENTREGUE - 1.6,
});

/** Quantos itens do espelho cabem por vez. Uma coluna só: em duas, o nome era cortado. */
export const linhasDoEspelho = (separacoes: number): number => (separacoes <= 1 ? 13 : separacoes === 2 ? 6 : 3);
