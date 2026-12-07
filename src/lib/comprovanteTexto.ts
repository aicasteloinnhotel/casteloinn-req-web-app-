// Comprovante em texto para mandar no WhatsApp (gerente, diretor): o que foi
// separado, quando, quem entregou e quem recebeu. Não grava nada e não depende
// do lançamento no TOTVS — serve para provar a entrega no mesmo dia.
import { format, parseISO, differenceInCalendarDays } from "date-fns";

export interface DadosComprovante {
  codigo?: number | null;
  departamento?: string | null;
  /** Momento da entrega (finalização da separação). ISO. */
  entregueEm?: string | null;
  entregouNome?: string | null;
  recebeuNome?: string | null;
  /** Termo de recebimento aceito (assinatura). ISO. */
  recebeuEm?: string | null;
  /** Churrasco: empresa e data do evento (yyyy-mm-dd). */
  evento?: { empresa?: string | null; data?: string | null; horario?: string | null; pax?: number | null } | null;
  /** Já com a quantidade entregue formatada; vazio/zero = faltou. */
  itens: { nome: string; qtd: number; texto: string }[];
}

const dataHora = (iso: string) => format(new Date(iso), "dd/MM/yyyy 'às' HH:mm");

/** "1 dia antes do evento", "no dia do evento"... Vazio se faltar data. */
export const antecedencia = (entregueEm?: string | null, dataEvento?: string | null): string => {
  if (!entregueEm || !dataEvento) return "";
  const dias = differenceInCalendarDays(parseISO(dataEvento), new Date(entregueEm));
  if (dias > 1) return `${dias} dias antes do evento`;
  if (dias === 1) return "1 dia antes do evento";
  if (dias === 0) return "no dia do evento";
  return "";
};

export const montarComprovante = (d: DadosComprovante): string => {
  const l: string[] = [];
  l.push(`*Castelo Inn — Requisição #${d.codigo ?? "---"}*`);
  if (d.evento) {
    const partes = [`Churrasco ${d.evento.empresa || ""}`.trim()];
    if (d.evento.data) {
      partes.push(
        `evento ${format(parseISO(d.evento.data), "dd/MM/yyyy")}${d.evento.horario ? ` ${d.evento.horario}` : ""}`,
      );
    }
    if (d.evento.pax) partes.push(`${d.evento.pax} PAX`);
    l.push(partes.join(" · "));
  }
  if (d.departamento) l.push(`Setor: ${d.departamento}`);
  l.push("");
  if (d.entregueEm) {
    const antes = antecedencia(d.entregueEm, d.evento?.data);
    l.push(`✅ *Separado e entregue em ${dataHora(d.entregueEm)}*${antes ? ` (${antes})` : ""}`);
  }
  if (d.entregouNome) l.push(`Entregou: ${d.entregouNome} (almoxarifado)`);
  if (d.recebeuNome) {
    l.push(`Recebeu: ${d.recebeuNome}${d.recebeuEm ? ` — assinou em ${dataHora(d.recebeuEm)}` : ""}`);
  }
  l.push("");
  l.push("*Itens entregues:*");
  const entregues = d.itens.filter((i) => i.qtd > 0);
  const faltaram = d.itens.filter((i) => !(i.qtd > 0));
  for (const i of entregues) l.push(`• ${i.nome} — ${i.texto}`);
  if (faltaram.length) l.push(`Faltou: ${faltaram.map((i) => i.nome).join(", ")}`);
  l.push("");
  l.push("_Registro do app de requisições do almoxarifado._");
  return l.join("\n");
};
