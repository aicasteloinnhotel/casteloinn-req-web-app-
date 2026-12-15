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
  evento?: { tipo?: string | null; empresa?: string | null; data?: string | null; horario?: string | null; pax?: number | null } | null;
  /** Quando o pedido foi feito. ISO. */
  pedidoEm?: string | null;
  observacao?: string | null;
  /** Já com a quantidade entregue formatada; vazio/zero = faltou. */
  itens: { nome: string; qtd: number; texto: string; pedido?: string }[];
}

const dataHora = (iso: string) => format(new Date(iso), "dd/MM/yyyy 'às' HH:mm");

/**
 * "Churrasco TRUNFO", "Evento OURO FINO", "Jantar". Quem cadastrou como
 * "JANTAR HOSPEDES" já disse o tipo no nome: não repete.
 */
export const tituloDoEvento = (ev: Pick<NonNullable<DadosComprovante["evento"]>, "tipo" | "empresa">) => {
  const tipo = ev.tipo || "Churrasco";
  const nome = (ev.empresa || "").trim();
  return new RegExp(`^${tipo}s?(?![\\p{L}\\d])`, "iu").test(nome) ? nome : `${tipo} ${nome}`.trim();
};

/** "1 dia antes do evento", "no dia do evento"... Vazio se faltar data. */
export const antecedencia = (entregueEm?: string | null, dataEvento?: string | null): string => {
  if (!entregueEm || !dataEvento) return "";
  const dias = differenceInCalendarDays(parseISO(dataEvento), new Date(entregueEm));
  if (dias > 1) return `${dias} dias antes do evento`;
  if (dias === 1) return "1 dia antes do evento";
  if (dias === 0) return "no dia do evento";
  return "";
};

/** curto: sem a lista de itens (vai como legenda da imagem, que já tem tudo). */
export const montarComprovante = (d: DadosComprovante, opcoes: { curto?: boolean } = {}): string => {
  const l: string[] = [];
  if (opcoes.curto) {
    // Legenda da imagem, curta e alinhada: quem, quando e a observação.
    // Os itens, as fotos e as assinaturas estão na imagem.
    l.push(`*CASTELO INN · REQ #${d.codigo ?? "---"}*`);
    const quem = d.evento ? tituloDoEvento(d.evento) : d.departamento || "";
    const qtdItens = d.itens.length ? `${d.itens.length} ${d.itens.length === 1 ? "item" : "itens"}` : "";
    const pax = d.evento?.pax ? `${d.evento.pax} PAX` : "";
    const sub = [quem, d.evento ? pax : qtdItens].filter(Boolean).join(" · ");
    if (sub) l.push(sub);
    if (d.evento?.data) {
      l.push(`📅 Evento ${format(parseISO(d.evento.data), "dd/MM/yyyy")}${d.evento.horario ? ` ${d.evento.horario}` : ""}`);
    }
    if (d.entregueEm) {
      const antes = antecedencia(d.entregueEm, d.evento?.data);
      const comFalta = d.itens.some((i) => !(i.qtd > 0));
      l.push(`${comFalta ? "⚠️ Entregue com falta" : "✅ Entregue"} ${dataHora(d.entregueEm)}${antes ? ` — ${antes}` : ""}`);
    }
    // Observação: uma linha por linha, sem espaços sobrando na frente.
    const obs = (d.observacao || "").split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    if (obs.length === 1) l.push("", `*Obs.:* ${obs[0]}`);
    else if (obs.length > 1) l.push("", "*Obs.:*", ...obs);
    return l.join("\n");
  }
  l.push(`*Castelo Inn — Requisição #${d.codigo ?? "---"}*`);
  if (d.evento) {
    const partes = [tituloDoEvento(d.evento)];
    if (d.evento.data) {
      partes.push(
        `evento ${format(parseISO(d.evento.data), "dd/MM/yyyy")}${d.evento.horario ? ` ${d.evento.horario}` : ""}`,
      );
    }
    if (d.evento.pax) partes.push(`${d.evento.pax} PAX`);
    l.push(partes.join(" · "));
  }
  if (d.departamento) l.push(`Setor: ${d.departamento}`);
  if (d.pedidoEm) l.push(`Pedido em ${dataHora(d.pedidoEm)}`);
  if (d.observacao?.trim()) {
    l.push("");
    l.push(`*Observação:* ${d.observacao.trim()}`);
  }
  l.push("");
  if (d.entregueEm) {
    const antes = antecedencia(d.entregueEm, d.evento?.data);
    l.push(`✅ *Separado e entregue em ${dataHora(d.entregueEm)}*${antes ? ` (${antes})` : ""}`);
  }
  if (d.entregouNome) l.push(`Entregou: ${d.entregouNome} (almoxarifado)`);
  if (d.recebeuNome) {
    l.push(`Recebeu: ${d.recebeuNome}${d.recebeuEm ? ` — assinou em ${dataHora(d.recebeuEm)}` : ""}`);
  }
  const entregues = d.itens.filter((i) => i.qtd > 0);
  const faltaram = d.itens.filter((i) => !(i.qtd > 0));
  l.push("");
  l.push("*Itens entregues:*");
  for (const i of entregues) {
    l.push(`• ${i.nome} — ${i.texto}${i.pedido && i.pedido !== i.texto ? ` (pedido ${i.pedido})` : ""}`);
  }
  if (faltaram.length) l.push(`Faltou: ${faltaram.map((i) => i.nome).join(", ")}`);
  l.push("");
  l.push("_Registro do app de requisições do almoxarifado._");
  return l.join("\n");
};
