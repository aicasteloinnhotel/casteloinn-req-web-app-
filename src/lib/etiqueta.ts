/**
 * Etiqueta A4 para colar com fita na caixa (carnes, frios...): quem vai usar
 * bate o olho e sabe PARA ONDE vai, QUANDO e O QUE tem dentro.
 *
 * Folha deitada, preto e branco (sai bem em qualquer impressora), letras do
 * maior tamanho que couber. Uma folha com tudo, ou uma folha por item (uma
 * caixa para cada corte).
 */
import type { jsPDF } from "jspdf";

export type ItemEtiqueta = { nome: string; qtd: string };

export interface DadosEtiqueta {
  /** Destino em letras grandes: "BUFFET OURO FINO", "COZINHA", "JANTAR". */
  destino: string;
  /** Quando vai ser usado: "QUA 10/12 · 19H · 67 PAX". Vazio = não aparece. */
  uso?: string;
  codigo?: number | null;
  itens: ItemEtiqueta[];
  refrigerado?: boolean;
  /** Linha pequena do pé: "Separado por ... em ...". */
  rodape?: string;
}

const W = 297;
const H = 210;
const M = 10;
const PT = 0.3528; // mm por ponto

/** Maior tamanho (pt) em que o texto cabe na largura. */
const caber = (doc: jsPDF, texto: string, largura: number, max: number, min: number) => {
  for (let t = max; t > min; t -= 1) {
    doc.setFontSize(t);
    if (doc.getTextWidth(texto) <= largura) return t;
  }
  return min;
};

/** Corta com "..." o que não couber nem no menor tamanho. */
const cortar = (doc: jsPDF, texto: string, largura: number) => {
  if (doc.getTextWidth(texto) <= largura) return texto;
  let t = texto;
  while (t.length > 1 && doc.getTextWidth(t + "...") > largura) t = t.slice(0, -1);
  return t.trimEnd() + "...";
};

const maiusculo = (s: string) => (s || "").toLocaleUpperCase("pt-BR").replace(/\s+/g, " ").trim();

/** Desenha uma folha. `itens` com 1 item vira a etiqueta gigante de um corte só. */
function folha(doc: jsPDF, d: DadosEtiqueta, itens: ItemEtiqueta[], pagina?: string) {
  doc.setFont("helvetica", "bold");

  // 1. DESTINO: faixa preta com letras brancas, o que mais chama atenção.
  const alturaFaixa = 48;
  doc.setFillColor(0, 0, 0);
  doc.rect(0, 0, W, alturaFaixa, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text("DESTINO", M, M + 3);
  if (pagina) doc.text(pagina, W - M, M + 3, { align: "right" });
  const destino = maiusculo(d.destino) || "-";
  const tDest = caber(doc, destino, W - 2 * M, 72, 26);
  doc.text(cortar(doc, destino, W - 2 * M), M, alturaFaixa - 9);

  // 2. QUANDO: caixa com borda grossa logo abaixo.
  doc.setTextColor(0, 0, 0);
  let y = alturaFaixa + 6;
  if (d.uso?.trim()) {
    const uso = maiusculo(d.uso);
    doc.setLineWidth(1.2);
    doc.rect(M, y, W - 2 * M, 22);
    caber(doc, uso, W - 2 * M - 12, 40, 18);
    doc.text(cortar(doc, uso, W - 2 * M - 12), W / 2, y + 15.5, { align: "center" });
    y += 22 + 6;
  }

  // 3. O QUE TEM DENTRO
  const alturaPe = 26;
  const fimConteudo = H - alturaPe - 4;
  doc.setFontSize(12);
  doc.text("CONTEÚDO", M, y + 4);
  y += 7;
  const largura = W - 2 * M;

  if (itens.length === 1) {
    // Um corte só: quantidade e nome gigantes.
    const it = itens[0];
    const qtd = maiusculo(it.qtd);
    const tq = caber(doc, qtd, largura, 96, 30);
    const alturaQtd = tq * PT;
    const nome = maiusculo(it.nome);
    // Nome em até 2 linhas, no maior tamanho que couber no que sobra.
    const espaco = fimConteudo - y - alturaQtd - 10;
    let tn = 72;
    let linhas: string[] = [nome];
    for (; tn > 20; tn -= 2) {
      doc.setFontSize(tn);
      linhas = doc.splitTextToSize(nome, largura) as string[];
      if (linhas.length <= 2 && linhas.length * tn * PT * 1.08 <= espaco) break;
    }
    doc.setFontSize(tn);
    linhas = (doc.splitTextToSize(nome, largura) as string[]).slice(0, 2);
    let yy = y + tn * PT;
    for (const l of linhas) { doc.text(cortar(doc, l, largura), M, yy); yy += tn * PT * 1.08; }
    doc.setFontSize(tq);
    doc.text(qtd, M, Math.min(fimConteudo - 3, yy + alturaQtd * 0.8));
  } else {
    // Lista: quantidade em negrito numa coluna, nome ao lado. Duas colunas se não couber.
    const disponivel = fimConteudo - y;
    let cols = 1;
    let t = 58;
    const cabe = (c: number, tam: number) => Math.ceil(itens.length / c) * tam * PT * 1.35 <= disponivel;
    while (t > 14 && !cabe(1, t)) t -= 1;
    if (!cabe(1, t)) {
      cols = 2;
      t = 30;
      while (t > 10 && !cabe(2, t)) t -= 1;
    }
    const gap = 8;
    const wc = (largura - (cols - 1) * gap) / cols;
    const porColuna = Math.ceil(itens.length / cols);
    doc.setFontSize(t);
    const wq: number[] = [];
    itens.forEach((it, i) => {
      const c = Math.floor(i / porColuna);
      wq[c] = Math.max(wq[c] ?? 0, doc.getTextWidth(maiusculo(it.qtd)) + 5);
    });
    const passo = t * PT * 1.35;
    itens.forEach((it, i) => {
      const c = Math.floor(i / porColuna);
      const l = i % porColuna;
      const x = M + c * (wc + gap);
      const yy = y + t * PT + l * passo;
      doc.setFont("helvetica", "bold");
      doc.text(maiusculo(it.qtd), x, yy);
      doc.setFont("helvetica", "normal");
      doc.text(cortar(doc, maiusculo(it.nome), wc - wq[c]), x + wq[c], yy);
      // Linha fina entre os itens, para o olho não pular de linha.
      if (l < porColuna - 1 && i < itens.length - 1) {
        doc.setLineWidth(0.2);
        doc.setDrawColor(170, 170, 170);
        doc.line(x, yy + passo * 0.32, x + wc, yy + passo * 0.32);
        doc.setDrawColor(0, 0, 0);
      }
    });
    doc.setFont("helvetica", "bold");
  }

  // 4. PÉ: número da requisição e o aviso de geladeira.
  const yPe = H - alturaPe;
  doc.setLineWidth(1.2);
  doc.line(M, yPe, W - M, yPe);
  doc.setFontSize(30);
  doc.text(`REQ #${d.codigo ?? "---"}`, M, yPe + 14);
  if (d.refrigerado) {
    doc.setFontSize(22);
    const aviso = "MANTER REFRIGERADO";
    const wa = doc.getTextWidth(aviso) + 12;
    doc.setFillColor(0, 0, 0);
    doc.rect(W - M - wa, yPe + 4, wa, 14, "F");
    doc.setTextColor(255, 255, 255);
    doc.text(aviso, W - M - wa / 2, yPe + 13.8, { align: "center" });
    doc.setTextColor(0, 0, 0);
  }
  if (d.rodape) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.text(cortar(doc, d.rodape, W - 2 * M), M, H - 3.5);
  }
  void tDest;
}

/** Monta o PDF: uma folha com tudo, ou uma por item. */
export async function gerarEtiqueta(d: DadosEtiqueta, umaPorItem: boolean): Promise<jsPDF> {
  const { default: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  const grupos = umaPorItem ? d.itens.map((i) => [i]) : [d.itens];
  grupos.forEach((itens, i) => {
    if (i > 0) doc.addPage("a4", "landscape");
    folha(doc, d, itens, grupos.length > 1 ? `${i + 1} DE ${grupos.length}` : undefined);
  });
  return doc;
}

/** Nome com cara de carne, frango, peixe ou frios: liga o "Manter refrigerado". */
export const pareceRefrigerado = (nomes: string[]) =>
  nomes.some((n) =>
    /CARNE|FILE|FILÉ|CONTRA|PICANHA|MAMINHA|FRALD|CUPIM|ALCATRA|PATINHO|COXA|ASA|PEITO|FRANGO|COSTELA|RABADA|LOMBO|PERNIL|LINGUI|BACON|PRESUNTO|QUEIJO|MUSSARELA|MUÇARELA|PEIXE|TILAPIA|TILÁPIA|SALM|CAMAR|FRIOS|PEITO DE PERU|SALAME|MORTADELA|IOGURTE|MANTEIGA|CREME DE LEITE|CONG|RESFR|BIFE|ANCHO|RIBEYE|DENVER|TULIPA|CORA[ÇC]/i.test(n),
  );

const DIAS = ["DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB"];

/** "QUA 10/12 · 19H · 67 PAX" a partir da data (yyyy-mm-dd), horário e PAX. */
export const textoDoUso = (data?: string | null, horario?: string | null, pax?: number | null) => {
  const partes: string[] = [];
  if (data) {
    const [a, m, dia] = data.split("-").map(Number);
    if (a && m && dia) partes.push(`${DIAS[new Date(a, m - 1, dia).getDay()]} ${String(dia).padStart(2, "0")}/${String(m).padStart(2, "0")}`);
  }
  if (horario?.trim()) partes.push(horario.trim());
  if (pax) partes.push(`${pax} PAX`);
  return partes.join(" · ");
};
