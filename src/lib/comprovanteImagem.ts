// Comprovante da entrega como IMAGEM (WhatsApp), feita para o gerente e o
// diretor baterem o olho: o quê, quando, fotos e assinaturas. Até 4 fotos, a
// folha cabe inteira na conversa do WhatsApp; com mais, ela cresce para baixo.
// As fotos nunca são cortadas.
// O resto (observação, evento, quem recebeu) vai no texto da mensagem.
// Desenhada no canvas (não é print da tela). Não grava nada.
import { format, parseISO } from "date-fns";
import { antecedencia, tituloDoEvento, type DadosComprovante } from "@/lib/comprovanteTexto";
import { gramasPorPax, totaisDoResumo, type LinhaResumo, type ResumoChurrasco } from "@/lib/churrasco";
import { formatarQtd } from "@/lib/unidades";
import { arrumarFotos, type BlocoDeFotos } from "@/lib/arrumarFotos";

export interface DadosImagem extends DadosComprovante {
  statusTexto: string;
  /** Assinaturas já em data URL (data:image/png;base64,...). */
  assinaturaEntregou?: string | null;
  assinaturaRecebeu?: string | null;
  geradoPor?: string | null;
  fotos?: Blob[];
}

const W = 1080;
const P = 40;
/** 4:5 — o mais alto que o WhatsApp mostra inteiro na conversa. */
const ALTURA_MAX = Math.round(W * 1.25);
const FONTE = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const COR = {
  teal900: "#134e4a",
  teal700: "#0f766e",
  texto: "#0f172a",
  suave: "#64748b",
  linha: "#e2e8f0",
  verde: "#047857",
  vermelho: "#b91c1c",
};

const carregar = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const caixa = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

/** Corta o texto com "…" para caber na largura. */
const caber = (ctx: CanvasRenderingContext2D, texto: string, largura: number) => {
  if (ctx.measureText(texto).width <= largura) return texto;
  let t = texto;
  while (t.length > 1 && ctx.measureText(t + "…").width > largura) t = t.slice(0, -1);
  return t.trimEnd() + "…";
};

/**
 * Foto do celular (12 MP ou mais) no tamanho que a folha usa. Dez originais
 * abertas ao mesmo tempo derrubariam o navegador do celular. Null se não abrir.
 */
export const reduzirFoto = async (arquivo: Blob): Promise<Blob | null> => {
  const url = URL.createObjectURL(arquivo);
  try {
    const img = await carregar(url);
    if (!img?.width || !img.height) return null;
    const r = Math.min(1, 1400 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(img.width * r));
    c.height = Math.max(1, Math.round(img.height * r));
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.9));
  } finally {
    URL.revokeObjectURL(url);
  }
};

type Imagens = { entregou: HTMLImageElement | null; recebeu: HTMLImageElement | null; fotos: HTMLImageElement[] };

/** Desenha a folha e devolve a altura usada. */
const desenhar = (ctx: CanvasRenderingContext2D, d: DadosImagem, im: Imagens, bloco: BlocoDeFotos | null): number => {
  const fonte = (peso: number, tam: number) => (ctx.font = `${peso} ${tam}px ${FONTE}`);
  const L = W - 2 * P;
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, 99999);

  // Cabeçalho: de quem é e quando foi entregue.
  ctx.fillStyle = COR.teal900;
  ctx.fillRect(0, 0, W, 156);
  fonte(800, 20);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(`CASTELO INN · REQUISIÇÃO #${d.codigo ?? "---"}`, P, 26);
  fonte(900, 40);
  ctx.fillStyle = "#ffffff";
  const titulo = d.evento ? tituloDoEvento(d.evento) : d.departamento || "Requisição";
  ctx.fillText(caber(ctx, titulo, L), P, 54);
  fonte(700, 24);
  ctx.fillStyle = "#ccfbf1";
  const quando = d.entregueEm ? `${d.statusTexto} ${format(new Date(d.entregueEm), "dd/MM/yyyy 'às' HH:mm")}` : d.statusTexto;
  ctx.fillText(quando, P, 108);
  const antes = antecedencia(d.entregueEm, d.evento?.data);
  if (antes) {
    const x = P + ctx.measureText(quando).width + 16;
    fonte(900, 20);
    const wa = ctx.measureText(antes).width + 28;
    ctx.fillStyle = "#10b981";
    caixa(ctx, x, 102, wa, 36, 18);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(antes, x + 14, 110);
  }

  let y = 156 + 28;

  // Fotos: a prova mais forte, logo em cima, sempre inteiras.
  if (bloco?.altura) {
    bloco.quadros.forEach((q, i) => ctx.drawImage(im.fotos[i], P + q.x, y + q.y, q.w, q.h));
    y += bloco.altura + 28;
  }

  // Itens: quantidade entregue + nome, em colunas.
  const entregues = d.itens.filter((i) => i.qtd > 0);
  const faltaram = d.itens.filter((i) => !(i.qtd > 0));
  fonte(900, 18);
  ctx.fillStyle = COR.teal700;
  ctx.fillText(`${entregues.length} ITENS ENTREGUES`, P, y);
  y += 34;
  const cols = entregues.length <= 8 ? 1 : entregues.length <= 24 ? 2 : 3;
  // Poucos itens: letra grande, para ler na prévia do WhatsApp sem abrir.
  const tam = cols === 1 ? 30 : cols === 2 ? 22 : 18;
  const alturaLinha = tam + 12;
  const gc = 20;
  const wc = (L - (cols - 1) * gc) / cols;
  const linhas = Math.ceil(entregues.length / cols);
  // Largura da quantidade por coluna (a maior dela): o nome fica com o resto.
  fonte(800, tam);
  const larguraQtd: number[] = [];
  entregues.forEach((it, i) => {
    const col = Math.floor(i / linhas);
    larguraQtd[col] = Math.max(larguraQtd[col] ?? 0, ctx.measureText(it.texto).width + 12);
  });
  entregues.forEach((it, i) => {
    const col = Math.floor(i / linhas);
    const lin = i % linhas;
    const x = P + col * (wc + gc);
    const yy = y + lin * alturaLinha;
    fonte(800, tam);
    ctx.fillStyle = COR.texto;
    ctx.fillText(it.texto, x, yy);
    const wq = larguraQtd[col];
    fonte(500, tam);
    ctx.fillStyle = "#334155";
    ctx.fillText(caber(ctx, it.nome, wc - wq), x + wq, yy);
  });
  y += linhas * alturaLinha;
  if (faltaram.length) {
    y += 8;
    fonte(800, 19);
    ctx.fillStyle = COR.vermelho;
    ctx.fillText(caber(ctx, `Faltou: ${faltaram.map((i) => i.nome).join(", ")}`, L), P, y);
    y += 30;
  }

  // Assinaturas lado a lado, pequenas.
  y += 20;
  ctx.fillStyle = COR.linha;
  ctx.fillRect(P, y, L, 2);
  y += 18;
  const wA = (L - 24) / 2;
  const assinatura = (x: number, img: HTMLImageElement | null, papel: string, nome?: string | null) => {
    if (img) {
      const r = Math.min((wA - 20) / img.width, 90 / img.height);
      ctx.drawImage(img, x + (wA - img.width * r) / 2, y + (90 - img.height * r) / 2, img.width * r, img.height * r);
    }
    ctx.fillStyle = COR.linha;
    ctx.fillRect(x + 30, y + 96, wA - 60, 2);
    fonte(900, 15);
    ctx.fillStyle = COR.teal700;
    const rotulo = papel;
    ctx.fillText(rotulo, x + wA / 2 - ctx.measureText(rotulo).width / 2, y + 106);
    fonte(700, 19);
    ctx.fillStyle = COR.texto;
    const nm = caber(ctx, nome || "", wA - 20);
    ctx.fillText(nm, x + wA / 2 - ctx.measureText(nm).width / 2, y + 128);
  };
  assinatura(P, im.entregou, "ENTREGOU", d.entregouNome);
  assinatura(P + wA + 24, im.recebeu, "RECEBEU", d.recebeuNome);
  y += 158;
  return y + 22;
};

export const gerarImagemComprovante = async (d: DadosImagem): Promise<Blob> => {
  const urls = (d.fotos || []).map((f) => URL.createObjectURL(f));
  try {
    const [entregou, recebeu, ...fotos] = await Promise.all([
      d.assinaturaEntregou ? carregar(d.assinaturaEntregou) : Promise.resolve(null),
      d.assinaturaRecebeu ? carregar(d.assinaturaRecebeu) : Promise.resolve(null),
      ...urls.map(carregar),
    ]);
    const im: Imagens = { entregou, recebeu, fotos: fotos.filter((f): f is HTMLImageElement => !!f) };

    // Mede a folha sem as fotos: até 4, elas usam o espaço que falta para 4:5
    // (mais alta que isso, o WhatsApp corta a prévia). Com mais, a folha cresce.
    const teste = document.createElement("canvas").getContext("2d")!;
    const semFotos = desenhar(teste, d, im, null);
    const bloco = arrumarFotos(im.fotos.map((f) => f.width / f.height), W - 2 * P, Math.max(300, ALTURA_MAX - semFotos - 28));
    const altura = semFotos + (bloco.altura ? bloco.altura + 28 : 0);

    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = Math.round(altura);
    desenhar(canvas.getContext("2d")!, d, im, bloco);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a imagem."))), "image/jpeg", 0.88),
    );
  } finally {
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
};

/** Resumo do churrasco: tabela Foi / Sobrou / Consumiu. Devolve a altura. */
const desenharResumo = (ctx: CanvasRenderingContext2D, r: ResumoChurrasco): number => {
  const fonte = (peso: number, tam: number) => (ctx.font = `${peso} ${tam}px ${FONTE}`);
  const L = W - 2 * P;
  const direita = (texto: string, x: number, y: number) => ctx.fillText(texto, x - ctx.measureText(texto).width, y);
  ctx.textBaseline = "top";
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, 99999);

  ctx.fillStyle = COR.teal900;
  ctx.fillRect(0, 0, W, 156);
  fonte(800, 20);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  ctx.fillText(`CASTELO INN · RESUMO DO CHURRASCO · REQ #${r.codigo ?? "---"}`, P, 26);
  fonte(900, 40);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(caber(ctx, r.empresa || "Churrasco", L), P, 54);
  fonte(700, 24);
  ctx.fillStyle = "#ccfbf1";
  const sub = [r.data ? format(parseISO(r.data), "dd/MM/yyyy") : "", r.horario || "", r.pax ? `${r.pax} PAX` : ""].filter(Boolean).join(" · ");
  ctx.fillText(sub, P, 108);

  let y = 156 + 30;
  const xFoi = W - P - 340;
  const xSobrou = W - P - 175;
  const xConsumiu = W - P;

  const tabela = (titulo: string, linhas: LinhaResumo[], nota = "") => {
    if (!linhas.length) return;
    const tam = r.bebidas.length + r.carnes.length > 16 ? 24 : 28;
    const alt = tam + 18;
    fonte(900, 22);
    ctx.fillStyle = COR.teal700;
    ctx.fillText(titulo, P, y);
    fonte(800, 20);
    ctx.fillStyle = COR.suave;
    direita("FOI", xFoi, y + 2);
    direita("SOBROU", xSobrou, y + 2);
    direita("CONSUMIU", xConsumiu, y + 2);
    y += 36;
    ctx.fillStyle = COR.linha;
    ctx.fillRect(P, y, L, 2);
    y += 2;
    const linha = (nome: string, l: Omit<LinhaResumo, "nome">, total: boolean) => {
      const ty = y + (alt - tam) / 2;
      if (total) {
        ctx.fillStyle = "#f0fdfa";
        ctx.fillRect(P - 12, y, L + 24, alt);
      }
      fonte(total ? 900 : 500, tam);
      ctx.fillStyle = total ? COR.teal900 : "#334155";
      ctx.fillText(caber(ctx, nome, xFoi - P - 80), P, ty);
      fonte(total ? 800 : 500, tam);
      direita(formatarQtd(l.foi), xFoi, ty);
      fonte(total ? 900 : 700, tam);
      ctx.fillStyle = l.sobrou > 0 ? COR.verde : "#94a3b8";
      direita(formatarQtd(l.sobrou), xSobrou, ty);
      ctx.fillStyle = COR.texto;
      direita(`${formatarQtd(l.consumiu)} ${l.unidade}`, xConsumiu, ty);
      y += alt;
      if (!total) {
        ctx.fillStyle = "#f1f5f9";
        ctx.fillRect(P, y - 1, L, 1);
      }
    };
    for (const l of linhas) linha(l.nome, l, false);
    if (linhas.length > 1) for (const t of totaisDoResumo(linhas)) linha("TOTAL", t, true);
    if (nota) {
      fonte(700, 21);
      ctx.fillStyle = COR.suave;
      ctx.fillText(nota, P, y + 8);
      y += 34;
    }
    y += 34;
  };
  const g = gramasPorPax(r);
  tabela("BEBIDAS", r.bebidas);
  tabela("CARNES", r.carnes, g ? `${formatarQtd(g)} g de carne por pessoa` : "");

  if (r.outros.length) {
    fonte(900, 22);
    ctx.fillStyle = COR.teal700;
    ctx.fillText("OUTROS ITENS USADOS", P, y);
    y += 38;
    const gc = 24;
    const wc = (L - gc) / 2;
    const metade = Math.ceil(r.outros.length / 2);
    fonte(800, 20);
    const larg = [0, 1].map((c) =>
      Math.max(0, ...r.outros.slice(c * metade, (c + 1) * metade).map((o) => ctx.measureText(`${formatarQtd(o.consumiu)} ${o.unidade}`).width)) + 14,
    );
    r.outros.forEach((o, i) => {
      const c = Math.floor(i / metade);
      const x = P + c * (wc + gc);
      const yy = y + (i % metade) * 30;
      fonte(800, 20);
      ctx.fillStyle = COR.texto;
      ctx.fillText(`${formatarQtd(o.consumiu)} ${o.unidade}`, x, yy);
      fonte(500, 20);
      ctx.fillStyle = "#334155";
      ctx.fillText(caber(ctx, o.nome, wc - larg[c]), x + larg[c], yy);
    });
    y += metade * 30 + 24;
  }
  return y + 6;
};

export const gerarImagemResumo = async (r: ResumoChurrasco): Promise<Blob> => {
  const altura = desenharResumo(document.createElement("canvas").getContext("2d")!, r);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = Math.round(altura);
  desenharResumo(canvas.getContext("2d")!, r);
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a imagem."))), "image/jpeg", 0.9),
  );
};
