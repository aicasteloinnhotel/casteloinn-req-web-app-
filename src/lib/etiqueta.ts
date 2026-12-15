/**
 * Etiqueta A4 para colar com fita na caixa (carnes, frios...): quem vai usar
 * bate o olho e sabe PARA ONDE vai, QUANDO, de QUEM é e O QUE tem dentro.
 *
 * Negrito e maiúsculas só nos títulos, no nome e no peso dos itens; o resto sai
 * normal, como foi escrito. Folha deitada, só contorno e texto preto (sai todo dia sem gastar tinta),
 * letras do maior tamanho que couber. Nome de item NUNCA é cortado: quebra
 * em linhas e a letra diminui até caber. Tudo fica a 12 mm da borda, longe
 * da margem que a impressora não imprime.
 */
import type { jsPDF } from "jspdf";

export type ItemEtiqueta = { nome: string; qtd: string };

export interface DadosEtiqueta {
  /** Destino em letras grandes: "BUFFET OURO FINO", "COZINHA". */
  destino: string;
  /** Quando vai ser usado: "Qui 10/12 · 19h · 67 PAX". Vazio = não aparece. */
  uso?: string;
  /** Informações da requisição (cliente, empresa, observação). Uma por linha. */
  info?: string;
  codigo?: number | null;
  itens: ItemEtiqueta[];
  refrigerado?: boolean;
  /** Linha pequena do pé: "Almoxarifado Castelo Inn · impresso em ...". */
  rodape?: string;
  /** Logo em data URL (PNG). Sem ela, a etiqueta busca a do app. */
  logo?: string | null;
}

/** Logo do app (a versão leve, 25 KB) em data URL; null se não carregar. */
async function carregarLogo(): Promise<string | null> {
  if (typeof window === "undefined" || typeof FileReader === "undefined") return null;
  try {
    const r = await fetch("/icon-192x192.png");
    if (!r.ok) return null;
    const blob = await r.blob();
    return await new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(typeof fr.result === "string" ? fr.result : null);
      fr.onerror = () => ok(null);
      fr.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const W = 297;
const H = 210;
const M = 12; // margem segura: a impressora corta uns 5 mm
const L = W - 2 * M;
const PT = 0.3528; // mm por ponto

const limpo = (s: string) => (s || "").replace(/[ \t]+/g, " ").trim();
const maiusculo = (s: string) => limpo(s).toLocaleUpperCase("pt-BR");

/** Quebra o texto em linhas na largura, com a fonte atual. */
const quebrar = (doc: jsPDF, texto: string, largura: number) => doc.splitTextToSize(texto, largura) as string[];

/**
 * Maior tamanho (pt) em que o texto cabe na largura em até `maxLinhas` linhas.
 * Devolve o tamanho e as linhas.
 */
const ajustar = (doc: jsPDF, texto: string, largura: number, max: number, min: number, maxLinhas: number) => {
  for (let t = max; t >= min; t -= 1) {
    doc.setFontSize(t);
    const linhas = quebrar(doc, texto, largura);
    if (linhas.length <= maxLinhas) return { t, linhas };
  }
  doc.setFontSize(min);
  return { t: min, linhas: quebrar(doc, texto, largura) };
};

type Linha = { qtd: string; nomes: string[] };

/**
 * Distribui os itens em colunas no tamanho `t`. Nome quebra em linhas.
 * Devolve null se não couber na altura.
 */
function arrumar(doc: jsPDF, itens: ItemEtiqueta[], t: number, cols: number, altura: number, maxLinhas = 3) {
  const gap = 10;
  const wc = (L - (cols - 1) * gap) / cols;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(t);
  const wq = Math.max(...itens.map((i) => doc.getTextWidth(maiusculo(i.qtd)))) + t * PT * 0.6;
  if (wq > wc * 0.5) return null;
  const linhaH = t * PT * 1.12;
  const espaco = t * PT * 0.45;
  const colunas: Linha[][] = [[]];
  let usado = 0;
  for (const it of itens) {
    const nomes = quebrar(doc, maiusculo(it.nome), wc - wq);
    if (nomes.length > maxLinhas) return null; // nome de 4 linhas: letra pequena demais para a lista
    const h = nomes.length * linhaH + espaco;
    if (usado + h > altura && colunas[colunas.length - 1].length > 0) {
      if (colunas.length === cols) return null;
      colunas.push([]);
      usado = 0;
    }
    if (h > altura) return null;
    colunas[colunas.length - 1].push({ qtd: maiusculo(it.qtd), nomes });
    usado += h;
  }
  return { colunas, wc, wq, gap, linhaH, espaco };
}

/** Desenha uma folha. `itens` com 1 item vira a etiqueta gigante de um corte só. */
function folha(doc: jsPDF, d: DadosEtiqueta, itens: ItemEtiqueta[], pagina?: string) {
  doc.setTextColor(0, 0, 0);
  doc.setDrawColor(0, 0, 0);
  let y = M;

  // 1. DESTINO: caixa com contorno grosso, letras pretas grandes (até 2 linhas).
  // A logo fica no canto direito da caixa; o destino usa o resto da largura.
  const lado = d.logo ? 26 : 0;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.text("DESTINO", M + 4, y + 5.5);
  if (pagina) {
    doc.setFont("helvetica", "normal");
    doc.text(pagina, W - M - 4 - (lado ? lado + 4 : 0), y + 5.5, { align: "right" });
    doc.setFont("helvetica", "bold");
  }
  // Uma linha enquanto a letra ficar grande; só quebra em 2 se precisar.
  const wDest = L - 8 - (lado ? lado + 6 : 0);
  let dest = ajustar(doc, maiusculo(d.destino) || "-", wDest, 60, 36, 1);
  if (dest.linhas.length > 1) dest = ajustar(doc, maiusculo(d.destino) || "-", wDest, 48, 22, 2);
  const hLinhaDest = dest.t * PT * 1.05;
  const hDest = Math.max(8 + dest.linhas.length * hLinhaDest + 3, lado ? lado + 6 : 0);
  doc.setLineWidth(1.4);
  doc.rect(M, y, L, hDest);
  if (d.logo) {
    try {
      doc.addImage(d.logo, "PNG", W - M - 3 - lado, y + (hDest - lado) / 2, lado, lado);
    } catch {
      /* logo com defeito: segue sem ela */
    }
  }
  doc.setFontSize(dest.t);
  dest.linhas.forEach((l, i) => doc.text(l, M + 4, y + 8 + (i + 1) * hLinhaDest - dest.t * PT * 0.22));
  y += hDest + 5;

  // 2. QUANDO + INFORMAÇÕES da requisição (cliente, empresa...).
  const uso = limpo(d.uso || "");
  const infos = (d.info || "").split(/\r?\n/).map(limpo).filter(Boolean);
  doc.setFont("helvetica", "normal");
  if (uso) {
    const u = ajustar(doc, uso, L, 34, 16, 1);
    doc.setFontSize(u.t);
    doc.text(u.linhas[0], M, y + u.t * PT * 0.8);
    y += u.t * PT + 2;
  }
  if (infos.length) {
    // Cliente/empresa: letra média, até 3 linhas (diminui se a observação for longa).
    let ti = 24;
    let linhas: string[] = [];
    for (; ti >= 13; ti -= 1) {
      doc.setFontSize(ti);
      linhas = infos.flatMap((i) => quebrar(doc, i, L));
      if (linhas.length <= 3) break;
    }
    linhas = linhas.slice(0, 3);
    linhas.forEach((l) => { doc.text(l, M, y + ti * PT * 0.8); y += ti * PT * 1.15; });
    y += 1;
  }
  doc.setFont("helvetica", "bold");
  if (uso || infos.length) {
    doc.setLineWidth(0.4);
    doc.line(M, y + 1, W - M, y + 1);
    y += 4;
  }

  // 3. CONTEÚDO
  const yPe = H - M - 15;
  const fim = yPe - 3;
  doc.setFontSize(10);
  doc.text("CONTEÚDO", M, y + 3.5);
  y += 6;

  if (itens.length === 1) {
    // Um corte só: nome grande (até 3 linhas) e a quantidade gigante embaixo.
    const it = itens[0];
    const q = ajustar(doc, maiusculo(it.qtd), L, 110, 30, 1);
    const hQtd = q.t * PT;
    const disponivel = fim - y - hQtd - 4;
    let n = ajustar(doc, maiusculo(it.nome), L, 80, 18, 3);
    while (n.t > 18 && n.linhas.length * n.t * PT * 1.1 > disponivel) n = ajustar(doc, maiusculo(it.nome), L, n.t - 2, 18, 3);
    doc.setFontSize(n.t);
    let yy = y;
    n.linhas.forEach((l) => { yy += n.t * PT * 1.1; doc.text(l, M, yy - n.t * PT * 0.25); });
    doc.setFontSize(q.t);
    doc.text(q.linhas[0], M, Math.min(fim - 1, yy + hQtd * 0.85));
  } else {
    // Lista: quantidade e nome em negrito, nome inteiro ao lado (quebra linha se precisar).
    const altura = fim - y;
    let melhor: { t: number; r: NonNullable<ReturnType<typeof arrumar>> } | null = null;
    // Cada nome numa linha só fica mais fácil de ler; quebra só se a letra
    // ficar bem maior (ou se não couber de outro jeito).
    for (let t = 56; t >= 9 && !melhor; t -= 1) {
      const r = arrumar(doc, itens, t, 1, altura, 1);
      if (r) melhor = { t, r };
    }
    for (let t = 56; t >= 9; t -= 1) {
      if (melhor && t <= melhor.t * 1.3) break;
      const r = arrumar(doc, itens, t, 1, altura);
      if (r) { melhor = { t, r }; break; }
    }
    // Duas colunas só se a letra ficar bem maior.
    for (let t = 40; t >= 9; t -= 1) {
      if (melhor && t <= melhor.t + 4) break;
      const r = arrumar(doc, itens, t, 2, altura);
      if (r) { melhor = { t, r }; break; }
    }
    if (!melhor) {
      for (let t = 9; t >= 6 && !melhor; t -= 1) {
        const r = arrumar(doc, itens, t, 3, altura);
        if (r) melhor = { t, r };
      }
    }
    if (melhor) {
      const { t, r } = melhor;
      r.colunas.forEach((col, c) => {
        const x = M + c * (r.wc + r.gap);
        let yy = y;
        col.forEach((lin, i) => {
          const base = yy + t * PT * 0.85;
          doc.setFontSize(t);
          doc.text(lin.qtd, x, base);
          lin.nomes.forEach((nm, k) => doc.text(nm, x + r.wq, base + k * r.linhaH));
          yy += lin.nomes.length * r.linhaH + r.espaco;
          if (i < col.length - 1) {
            doc.setLineWidth(0.2);
            doc.setDrawColor(160, 160, 160);
            doc.line(x, yy - r.espaco * 0.55, x + r.wc, yy - r.espaco * 0.55);
            doc.setDrawColor(0, 0, 0);
          }
        });
      });
    }
  }

  // 4. PÉ: número da requisição, aviso de geladeira (só contorno) e quem/quando.
  doc.setLineWidth(1);
  doc.line(M, yPe, W - M, yPe);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(24);
  doc.text(`Req #${d.codigo ?? "---"}`, M, yPe + 9.5);
  if (d.refrigerado) {
    doc.setFontSize(17);
    const aviso = "Manter refrigerado";
    const wa = doc.getTextWidth(aviso) + 10;
    doc.setLineWidth(1.2);
    doc.rect(W - M - wa, yPe + 2.5, wa, 10);
    doc.text(aviso, W - M - wa / 2, yPe + 9.5, { align: "center" });
  }
  if (d.rodape) {
    doc.setFontSize(9);
    const wDisp = L - (d.refrigerado ? 80 : 0);
    doc.text(quebrar(doc, d.rodape, wDisp)[0], M, yPe + 14.5);
  }
}

/** Monta o PDF: uma folha com tudo, ou uma por item. */
export async function gerarEtiqueta(d: DadosEtiqueta, umaPorItem: boolean): Promise<jsPDF> {
  const { default: JsPDF } = await import("jspdf");
  const doc = new JsPDF({ orientation: "landscape", unit: "mm", format: "a4", compress: true });
  if (d.logo === undefined) d = { ...d, logo: await carregarLogo() };
  const grupos = umaPorItem ? d.itens.map((i) => [i]) : [d.itens];
  grupos.forEach((itens, i) => {
    if (i > 0) doc.addPage("a4", "landscape");
    folha(doc, d, itens, grupos.length > 1 ? `${i + 1} de ${grupos.length}` : undefined);
  });
  return doc;
}

/** Nome com cara de carne, frango, peixe ou frios: liga o "Manter refrigerado". */
export const pareceRefrigerado = (nomes: string[]) =>
  nomes.some((n) =>
    /CARNE|FILE|FILÉ|CONTRA|PICANHA|MAMINHA|FRALD|CUPIM|ALCATRA|PATINHO|COXA|ASA|PEITO|FRANGO|COSTELA|RABADA|LOMBO|PERNIL|LINGUI|BACON|PRESUNTO|QUEIJO|MUSSARELA|MUÇARELA|PEIXE|TILAPIA|TILÁPIA|SALM|CAMAR|FRIOS|PEITO DE PERU|SALAME|MORTADELA|IOGURTE|MANTEIGA|CREME DE LEITE|CONG|RESFR|BIFE|ANCHO|RIBEYE|DENVER|TULIPA|CORA[ÇC]/i.test(n),
  );

/** Linhas da observação que interessam na caixa (tira o texto automático). */
export const infoDaObservacao = (obs?: string | null, tirar: RegExp[] = []) =>
  (obs || "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^Complementar gerada automaticamente/i.test(l) && !tirar.some((r) => r.test(l)))
    .join("\n");

const palavras = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9/]+/g) || [];

/** Tira as linhas que só repetem o que o destino e o "quando" já dizem. */
export const semRepetir = (info: string, jaDito: string) => {
  const ditas = new Set(palavras(jaDito));
  return info.split("\n").filter((l) => palavras(l).some((p) => !ditas.has(p))).join("\n");
};

const DIAS = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** "Qui 10/12 · 19h · 67 PAX" a partir da data (yyyy-mm-dd), horário e PAX. */
export const textoDoUso = (data?: string | null, horario?: string | null, pax?: number | null) => {
  const partes: string[] = [];
  if (data) {
    const [a, m, dia] = data.split("-").map(Number);
    if (a && m && dia) partes.push(`${DIAS[new Date(a, m - 1, dia).getDay()]} ${String(dia).padStart(2, "0")}/${String(m).padStart(2, "0")}`);
  }
  if (horario?.trim()) partes.push(horario.trim().replace(/(\d)H/g, "$1h"));
  if (pax) partes.push(`${pax} PAX`);
  return partes.join(" · ");
};
