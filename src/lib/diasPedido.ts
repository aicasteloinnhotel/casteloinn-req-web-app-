// Dias de pedido de cada usuário (cronograma de requisições, AJUSTE_14).
// 0 = domingo ... 6 = sábado, como o getDay() do JavaScript.
// Sem regra (vazio/null) = pode todos os dias. Lista vazia = nenhum dia.

export const DIAS_CURTOS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];

/** Ordem de exibição: segunda primeiro, domingo no fim. */
export const ORDEM_SEMANA = [1, 2, 3, 4, 5, 6, 0];

export type DiasPedido = number[] | null | undefined;

export const temRegra = (dias: DiasPedido): dias is number[] => Array.isArray(dias);

export const podePedirNoDia = (dias: DiasPedido, data: Date = new Date()): boolean =>
  !temRegra(dias) || dias.includes(data.getDay());

/** Próximo dia liberado depois de `data` ("quarta-feira", "amanhã"). Vazio se não houver. */
export const proximoDiaLiberado = (dias: DiasPedido, data: Date = new Date()): string => {
  if (!temRegra(dias) || dias.length === 0) return "";
  for (let i = 1; i <= 7; i++) {
    const d = (data.getDay() + i) % 7;
    if (dias.includes(d)) return i === 1 ? "amanhã" : DIAS_LONGOS[d];
  }
  return "";
};

/** "Todos os dias", "Seg a Sex", "Seg, Qua e Sex", "Nenhum dia". */
export const resumoDosDias = (dias: DiasPedido): string => {
  if (!temRegra(dias)) return "Todos os dias";
  if (dias.length === 0) return "Nenhum dia";
  if (dias.length === 7) return "Todos os dias";
  const ordenados = ORDEM_SEMANA.filter((d) => dias.includes(d));
  const uteis = [1, 2, 3, 4, 5];
  if (ordenados.length === 5 && uteis.every((d) => dias.includes(d))) return "Seg a Sex";
  const nomes = ordenados.map((d) => DIAS_CURTOS[d]);
  return nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
};

/** O que vai para o banco: os 7 dias marcados = sem regra (null). */
export const paraGravar = (dias: number[]): number[] | null =>
  dias.length === 7 ? null : [...new Set(dias)].sort((a, b) => a - b);
