/**
 * Tipo de cada requisição: Básica, Churrasco, Jantar ou Evento.
 *
 * É a mesma divisão na criação, na lista e na TV. O tipo vem das tabelas
 * churrascos e eventos; sem elas (banco sem o ajuste, falha de rede), vale o
 * começo da observação, que o app escreve sozinho ("Churrasco: Corteva · 50 PAX").
 * Só lógica aqui (nada grava), para poder testar.
 */
import type { Churrasco, Evento, Requisicao } from "@/types";
import { foiEntregue } from "@/lib/utils";
import { quantidadeDevolvida } from "@/lib/unidades";
import { grupoDoItem } from "@/lib/churrasco";

export type TipoRequisicao = "BASICA" | "CHURRASCO" | "JANTAR" | "BUFFET";

export const TIPOS: { tipo: TipoRequisicao; rotulo: string; href: string }[] = [
  { tipo: "BASICA", rotulo: "Básica", href: "/requisicoes/nova" },
  { tipo: "CHURRASCO", rotulo: "Churrasco", href: "/churrascos/novo" },
  { tipo: "JANTAR", rotulo: "Jantar", href: "/eventos/novo?tipo=JANTAR" },
  { tipo: "BUFFET", rotulo: "Evento", href: "/eventos/novo?tipo=BUFFET" },
];

export const dadosDoTipo = (t: TipoRequisicao) => TIPOS.find((x) => x.tipo === t)!;
export type TipoEspecial = Exclude<TipoRequisicao, "BASICA">;
export const ehTipo = (v: unknown): v is TipoRequisicao => TIPOS.some((t) => t.tipo === v);
export const ehEspecial = (v: unknown): v is TipoEspecial => v !== "BASICA" && TIPOS.some((t) => t.tipo === v);

export interface Especial {
  tipo: TipoEspecial;
  nome: string;
  /** aaaa-MM-dd */
  data?: string | null;
  horario?: string | null;
  pax?: number | null;
  churrasco?: Churrasco;
  evento?: Evento;
}

export type MapaDeEspeciais = Map<string, Especial>;

export function montarEspeciais(churrascos: Churrasco[], eventos: Evento[]): MapaDeEspeciais {
  const mapa: MapaDeEspeciais = new Map();
  for (const c of churrascos) {
    mapa.set(c.requisicao_id, { tipo: "CHURRASCO", nome: c.empresa, data: c.data_evento, horario: c.horario, pax: c.pax, churrasco: c });
  }
  for (const e of eventos) {
    mapa.set(e.requisicao_id, {
      tipo: e.tipo === "JANTAR" ? "JANTAR" : "BUFFET", nome: e.nome, data: e.data_evento, horario: e.horario, pax: e.pax, evento: e,
    });
  }
  return mapa;
}

const PELA_OBSERVACAO = /^(Churrasco|Jantar|Evento|Buffet): ([^·\n]+?)(?: · (\d+) PAX)?(?= ·|\s*$|\n| )/;

type ReqComTipo = Pick<Requisicao, "id" | "observacao">;

/** A ficha da requisição, ou null se for básica. */
export function especialDa(req: ReqComTipo, mapa?: MapaDeEspeciais | null): Especial | null {
  const doBanco = mapa?.get(req.id);
  if (doBanco) return doBanco;
  const linha = (req.observacao || "").trim().split("\n")[0];
  const m = linha.match(/^(Churrasco|Jantar|Evento|Buffet): (.+)$/);
  if (!m || !PELA_OBSERVACAO.test(linha)) return null;
  const partes = m[2].split(" · ");
  const pax = partes.map((p) => p.match(/^(\d+) PAX/)).find(Boolean);
  return {
    tipo: m[1] === "Churrasco" ? "CHURRASCO" : m[1] === "Jantar" ? "JANTAR" : "BUFFET",
    nome: partes[0].trim(),
    pax: pax ? Number(pax[1]) : null,
  };
}

export const tipoDa = (req: ReqComTipo, mapa?: MapaDeEspeciais | null): TipoRequisicao =>
  especialDa(req, mapa)?.tipo ?? "BASICA";

const diaMes = (data?: string | null) => {
  const [, m, d] = (data || "").split("-");
  return m && d ? `${d.slice(0, 2)}/${m}` : "";
};

/** "10/12 · 18h · 50 PAX": a linha que resume o evento. */
export const resumoDoEvento = (e: Especial): string =>
  [diaMes(e.data), e.horario?.trim(), e.pax ? `${e.pax} PAX` : ""].filter(Boolean).join(" · ");

/**
 * A observação sem o começo automático ("Churrasco: Corteva · 50 PAX"), que já
 * aparece no título do cartão. O que a pessoa escreveu depois continua.
 */
export function observacaoLivre(observacao: string | null | undefined, e: Especial | null): string {
  const texto = (observacao || "").trim();
  if (!e) return texto;
  const m = texto.match(/^(?:Churrasco|Jantar|Evento|Buffet): /);
  if (!m) return texto;
  let resto = texto.slice(m[0].length);
  if (!resto.startsWith(e.nome.trim())) return texto;
  resto = resto.slice(e.nome.trim().length);
  resto = resto.replace(/^ · \d+ PAX/, "");
  if (e.tipo !== "CHURRASCO") {
    resto = resto.replace(/^ · \d{2}\/\d{2}/, "");
    const h = e.horario?.trim();
    if (h) for (const inicio of [` · ${h}`, ` ${h}`]) if (resto.startsWith(inicio)) { resto = resto.slice(inicio.length); break; }
  }
  return resto.replace(/^[\s·]+/, "").trim();
}

/** Evento de hoje em diante que ainda vai acontecer: vem primeiro na lista. */
export const aindaVai = (req: Pick<Requisicao, "status">, e: Especial | null, hoje: string): boolean =>
  !!e?.data && e.data >= hoje && req.status !== "CANCELADA";

/**
 * Lista de um tipo especial pela data do EVENTO, e não pela do pedido:
 * próximos primeiro (o mais perto em cima), depois os que já passaram.
 */
export function agruparPorEvento<R extends Requisicao>(
  reqs: R[], mapa: MapaDeEspeciais | null, hoje: string,
): { titulo: string | null; reqs: R[] }[] {
  const data = (r: R) => especialDa(r, mapa)?.data || r.created_at.slice(0, 10);
  const proximos = reqs.filter((r) => aindaVai(r, especialDa(r, mapa), hoje)).sort((a, b) => data(a).localeCompare(data(b)));
  const noFuturo = new Set(proximos.map((r) => r.id));
  const passados = reqs.filter((r) => !noFuturo.has(r.id)).sort((a, b) => data(b).localeCompare(data(a)));
  // Um grupo só não precisa de título.
  if (!proximos.length || !passados.length) return [{ titulo: null, reqs: [...proximos, ...passados] }].filter((g) => g.reqs.length > 0);
  return [
    { titulo: "Próximos", reqs: proximos },
    { titulo: "Já realizados", reqs: passados },
  ];
}

const casas = (n: number) => Math.round(n * 1000) / 1000;

/** Kg de carne do churrasco: o que saiu menos o que voltou. */
function carneConsumida(c: Churrasco, req: Requisicao): number {
  let kg = 0;
  for (const l of req.itens || []) {
    if (grupoDoItem(c.grupos, l.item_id, l.item?.nome) !== "CARNE") continue;
    if ((l.unidade_separada || l.unidade || l.item?.unidade || "").toUpperCase() !== "KG") continue;
    kg += Number(l.quantidade_separada ?? 0) - quantidadeDevolvida(l);
  }
  return kg;
}

/** Média real de carne por PAX, só com churrascos já entregues. */
export function mediaDeCarne(reqs: Requisicao[], mapa: MapaDeEspeciais | null) {
  let kg = 0, pax = 0, n = 0;
  for (const r of reqs) {
    const c = mapa?.get(r.id)?.churrasco;
    if (!c || !(Number(c.pax) > 0)) continue;
    if (!foiEntregue(r.status) || r.status === "RUPTURA_TOTAL") continue;
    kg += carneConsumida(c, r); pax += Number(c.pax); n += 1;
  }
  return { n, gramasPorPax: pax > 0 ? Math.round((kg / pax) * 1000) : 0 };
}
