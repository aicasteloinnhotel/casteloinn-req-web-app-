/**
 * Evento (jantar ou buffet): uma requisição com os dados do evento ao lado
 * (tabela eventos, AJUSTE_15). Substitui a aba "Eventos Gerais" da planilha
 * CONTROLE EVENTOS E CHURRASCO.
 *
 * Cada corte de carne tem a sua cor (vermelha/branca) e se é com ou sem osso;
 * a quantidade sugerida é PAX × kg por PAX daquele tipo (ex.: 67 PAX de contra
 * filé sem osso = 67 × 0,27 = 18,09 kg). Cada corte leva o PAX inteiro, como
 * na planilha (frango com osso e filé de peito no mesmo evento: os dois × 67).
 */

export type TipoEvento = "JANTAR" | "BUFFET";
export type CorCarne = "VERMELHA" | "BRANCA";

export const TIPOS_EVENTO: { tipo: TipoEvento; rotulo: string }[] = [
  { tipo: "JANTAR", rotulo: "Jantar" },
  { tipo: "BUFFET", rotulo: "Eventos" },
];

/**
 * Nome na tela. No banco o tipo continua BUFFET; para o usuário a aba se
 * chama "Buffet" (jantar + eventos) e o tipo BUFFET aparece como "Evento".
 */
export const rotuloDoTipo = (t: string | null | undefined) => (t === "JANTAR" ? "Jantar" : "Evento");

/** kg por PAX de cada tipo de carne e fatores do jantar (tabela parametros_carne). */
export type ParametrosCarne = {
  vermelha_sem_osso: number;
  vermelha_com_osso: number;
  branca_sem_osso: number;
  branca_com_osso: number;
  churrasco_pequeno: number;
  churrasco_grande: number;
  /** Fatores do PAX do jantar: total do dia seguinte × margem × fração. */
  jantar_margem: number;
  jantar_fracao: number;
};

/** Os valores da planilha: valem até o AJUSTE_15 ser rodado ou se o banco falhar. */
export const PARAMETROS_PADRAO: ParametrosCarne = {
  vermelha_sem_osso: 0.27,
  vermelha_com_osso: 0.32,
  branca_sem_osso: 0.17,
  branca_com_osso: 0.22,
  churrasco_pequeno: 0.5,
  churrasco_grande: 0.47,
  jantar_margem: 1.1,
  jantar_fracao: 0.4,
};

export const CHAVES_EVENTO: { chave: keyof ParametrosCarne; cor: CorCarne; osso: boolean; rotulo: string }[] = [
  { chave: "vermelha_sem_osso", cor: "VERMELHA", osso: false, rotulo: "Vermelha s/ osso" },
  { chave: "vermelha_com_osso", cor: "VERMELHA", osso: true, rotulo: "Vermelha c/ osso" },
  { chave: "branca_sem_osso", cor: "BRANCA", osso: false, rotulo: "Branca s/ osso" },
  { chave: "branca_com_osso", cor: "BRANCA", osso: true, rotulo: "Branca c/ osso" },
];

export const chaveDe = (cor: CorCarne, osso: boolean): keyof ParametrosCarne =>
  cor === "VERMELHA" ? (osso ? "vermelha_com_osso" : "vermelha_sem_osso") : osso ? "branca_com_osso" : "branca_sem_osso";

/** Um valor de kg/PAX que faz sentido (5 g a 5 kg por pessoa). */
export const kgValido = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && n > 0 && n <= 5;

/** Lê o que veio do banco; o que faltar ou vier estranho fica com o padrão. */
export const lerParametros = (bruto: unknown): ParametrosCarne => {
  const r: ParametrosCarne = { ...PARAMETROS_PADRAO };
  if (bruto && typeof bruto === "object") {
    for (const k of Object.keys(r) as (keyof ParametrosCarne)[]) {
      const v = Number((bruto as Record<string, unknown>)[k]);
      if (kgValido(v)) r[k] = v;
    }
  }
  return r;
};

/** PAX × kg por PAX, com 2 casas (como a planilha). */
export const sugestaoKg = (pax: number, kgPorPax: number): number =>
  pax > 0 && kgPorPax > 0 ? Math.round(pax * kgPorPax * 100) / 100 : 0;

/**
 * Quantas pessoas jantam: o total de pessoas do dia seguinte × os dois fatores
 * (começam em 1,1 e 0,4 e mudam na ficha). Ex.: 49 pessoas = 21,56, ou seja,
 * 22 PAX. O toFixed tira a sobra de casa decimal antes de arredondar.
 */
export const paxDoJantar = (total: number, margem: number, fracao: number): number =>
  total > 0 ? Math.max(1, Math.round(Number((total * margem * fracao).toFixed(6)))) : 0;

/** "1,1" → 1.1; vazio ou fora de 0 a 5 = NaN. */
export const lerFator = (texto: string): number => {
  const t = texto.trim().replace(",", ".");
  const n = t ? Number(t) : NaN;
  return kgValido(n) ? n : NaN;
};
export const mostrarFator = (n: number) => String(n).replace(".", ",");

/** kg ↔ gramas na tela (a pessoa pensa em "270 g por pessoa"). */
export const paraGramas = (kg: number) => Math.round(kg * 1000);
export const deGramas = (g: number) => Math.round(g) / 1000;

const sem = (s: string) =>
  (s || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase();

const BRANCA = /\b(FRANGO|PEITO|COXA|SOBRECOXA|SOBRE COXA|S\/ ?COXA|ASA|TULIPA|PEIXE|TILAPIA|SALMAO|MERLUZA|PESCADA|BACALHAU|CAMARAO|PERU|CHESTER|GALINHA|FILEZINHO)/;
const COM_OSSO = /\b(C\/ ?OSSO|COM OSSO|COXA|SOBRECOXA|SOBRE COXA|S\/ ?COXA|ASA|TULIPA|RABADA|COSTELA|OSSOBUCO|T-?BONE|BISTECA|PERNIL|CARRE|COPA LOMBO C)/;
const SEM_OSSO = /\b(S\/ ?OSSO|SEM OSSO|DESOSSAD)/;

/**
 * Palpite pelo nome do corte: frango/peixe = branca; coxa, asa, rabada,
 * costela = com osso. A pessoa troca com um toque se errar.
 */
export const palpiteDoCorte = (nome: string): { cor: CorCarne; osso: boolean } => {
  const n = sem(nome);
  return { cor: BRANCA.test(n) ? "BRANCA" : "VERMELHA", osso: !SEM_OSSO.test(n) && COM_OSSO.test(n) };
};

/** Corte gravado no evento. */
export type CarneDoEvento = {
  item_id: string;
  nome: string;
  cor: CorCarne;
  osso: boolean;
  pax: number;
  kg_por_pax: number;
};

export const lerCarnes = (bruto: unknown): CarneDoEvento[] =>
  (Array.isArray(bruto) ? bruto : [])
    .filter((x: any) => x && typeof x.item_id === "string")
    .map((x: any) => ({
      item_id: x.item_id,
      nome: String(x.nome || ""),
      cor: x.cor === "BRANCA" ? "BRANCA" : "VERMELHA",
      osso: !!x.osso,
      pax: Math.max(0, Math.floor(Number(x.pax) || 0)),
      kg_por_pax: kgValido(Number(x.kg_por_pax)) ? Number(x.kg_por_pax) : 0,
    }));

/** "Vermelha s/ osso · 270 g/PAX" */
export const descricaoDoCorte = (c: { cor: CorCarne; osso: boolean; kg_por_pax?: number }) =>
  `${c.cor === "VERMELHA" ? "Vermelha" : "Branca"} ${c.osso ? "c/" : "s/"} osso` +
  (c.kg_por_pax ? ` · ${paraGramas(c.kg_por_pax)} g/PAX` : "");

/** Texto da observação da requisição: "Buffet: OURO FINO · 30 PAX · 10/12 19h". */
export const observacaoDoEvento = (d: {
  tipo: TipoEvento; nome: string; pax?: number | null; data?: string | null; horario?: string | null;
}) => {
  const partes = [`${rotuloDoTipo(d.tipo)}: ${d.nome.trim()}`];
  if (d.pax) partes.push(`${d.pax} PAX`);
  if (d.data) {
    const [a, m, dia] = d.data.split("-");
    if (a && m && dia) partes.push(`${dia}/${m}${d.horario?.trim() ? ` ${d.horario.trim()}` : ""}`);
  } else if (d.horario?.trim()) partes.push(d.horario.trim());
  return partes.join(" · ");
};
