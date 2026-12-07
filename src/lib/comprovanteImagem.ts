// Comprovante da entrega como IMAGEM (para o WhatsApp): requisição inteira,
// observação, itens, assinaturas e as fotos tiradas na hora, numa folha só.
// Desenhado à mão no canvas (não é "print" da tela): sai igual em qualquer
// celular e não depende do que está rolado na tela. Não grava nada.
import { format } from "date-fns";
import { antecedencia, type DadosComprovante } from "@/lib/comprovanteTexto";

export interface DadosImagem extends DadosComprovante {
  statusTexto: string;
  /** Assinaturas já em data URL (data:image/png;base64,...). */
  assinaturaEntregou?: string | null;
  assinaturaRecebeu?: string | null;
  geradoPor?: string | null;
  fotos?: Blob[];
}

const W = 900;
const P = 36;
const ESCALA = 1.5;
const FONTE = "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
const COR = {
  teal900: "#134e4a",
  teal700: "#0f766e",
  teal50: "#f0fdfa",
  texto: "#0f172a",
  suave: "#64748b",
  linha: "#e2e8f0",
  zebra: "#f8fafc",
  amberFundo: "#fffbeb",
  amberBorda: "#f59e0b",
  amberTexto: "#92400e",
  verde: "#047857",
  vermelho: "#b91c1c",
};

const dataHora = (iso: string) => format(new Date(iso), "dd/MM/yyyy 'às' HH:mm");

const carregar = (src: string) =>
  new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

/** Quebra o texto em linhas que cabem na largura. */
const quebrar = (ctx: CanvasRenderingContext2D, texto: string, largura: number): string[] => {
  const linhas: string[] = [];
  for (const paragrafo of texto.split(/\n/)) {
    let atual = "";
    for (const palavra of paragrafo.split(/\s+/).filter(Boolean)) {
      const tentativa = atual ? `${atual} ${palavra}` : palavra;
      if (ctx.measureText(tentativa).width <= largura || !atual) atual = tentativa;
      else {
        linhas.push(atual);
        atual = palavra;
      }
    }
    linhas.push(atual);
  }
  return linhas;
};

const caixa = (ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};

type Imagens = { entregou: HTMLImageElement | null; recebeu: HTMLImageElement | null; fotos: HTMLImageElement[] };

/** Desenha a folha inteira e devolve a altura usada. */
const desenhar = (ctx: CanvasRenderingContext2D, d: DadosImagem, im: Imagens): number => {
  const fonte = (peso: number, tam: number) => (ctx.font = `${peso} ${tam}px ${FONTE}`);
  const L = W - 2 * P;
  ctx.textBaseline = "top";

  // Fundo
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, 99999);

  // Cabeçalho teal
  ctx.fillStyle = COR.teal900;
  ctx.fillRect(0, 0, W, 132);
  ctx.fillStyle = "rgba(255,255,255,0.7)";
  fonte(800, 15);
  ctx.fillText("CASTELO INN · ALMOXARIFADO", P, 30);
  ctx.fillStyle = "#ffffff";
  fonte(900, 40);
  ctx.fillText(`Requisição #${d.codigo ?? "---"}`, P, 56);
  // Selo do status
  fonte(900, 15);
  const selo = d.statusTexto.toUpperCase();
  const ws = ctx.measureText(selo).width + 28;
  ctx.fillStyle = "#ffffff";
  caixa(ctx, W - P - ws, 66, ws, 34, 17);
  ctx.fill();
  ctx.fillStyle = COR.teal900;
  ctx.fillText(selo, W - P - ws + 14, 75);

  let y = 132;

  // Churrasco
  if (d.evento) {
    ctx.fillStyle = COR.teal50;
    ctx.fillRect(0, y, W, 96);
    ctx.fillStyle = COR.teal700;
    fonte(800, 14);
    ctx.fillText("CHURRASCO", P, y + 18);
    ctx.fillStyle = COR.texto;
    fonte(800, 24);
    ctx.fillText(d.evento.empresa || "", P, y + 38);
    const partes: string[] = [];
    if (d.evento.data) partes.push(`Evento ${format(new Date(d.evento.data + "T12:00:00"), "dd/MM/yyyy")}${d.evento.horario ? ` ${d.evento.horario}` : ""}`);
    if (d.evento.pax) partes.push(`${d.evento.pax} PAX`);
    fonte(500, 17);
    ctx.fillStyle = COR.suave;
    ctx.fillText(partes.join(" · "), P, y + 68);
    const antes = antecedencia(d.entregueEm, d.evento.data);
    if (antes) {
      fonte(900, 17);
      const wa = ctx.measureText(antes).width + 24;
      ctx.fillStyle = COR.verde;
      caixa(ctx, W - P - wa, y + 32, wa, 32, 16);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillText(antes, W - P - wa + 12, y + 39);
    }
    y += 96;
  }

  // Dados
  y += 24;
  const linhaInfo = (rotulo: string, valor: string | null | undefined, destaque = false) => {
    if (!valor) return;
    fonte(800, 13);
    ctx.fillStyle = COR.suave;
    ctx.fillText(rotulo.toUpperCase(), P, y + 4);
    fonte(destaque ? 800 : 600, destaque ? 19 : 18);
    ctx.fillStyle = destaque ? COR.verde : COR.texto;
    const linhas = quebrar(ctx, valor, L - 230);
    linhas.forEach((t, i) => ctx.fillText(t, P + 230, y + i * 24));
    y += Math.max(1, linhas.length) * 24 + 10;
  };
  linhaInfo("Setor", d.departamento);
  linhaInfo("Solicitante", d.recebeuNome);
  linhaInfo("Pedido em", d.pedidoEm ? dataHora(d.pedidoEm) : null);
  linhaInfo("Separado e entregue", d.entregueEm ? dataHora(d.entregueEm) : null, true);
  linhaInfo("Entregou", d.entregouNome);

  // Observação
  const obs = d.observacao?.trim();
  if (obs) {
    y += 8;
    fonte(500, 18);
    const linhas = quebrar(ctx, obs, L - 32);
    const h = 44 + linhas.length * 25 + 14;
    ctx.fillStyle = COR.amberFundo;
    caixa(ctx, P, y, L, h, 12);
    ctx.fill();
    ctx.strokeStyle = COR.amberBorda;
    ctx.lineWidth = 2;
    ctx.stroke();
    fonte(900, 13);
    ctx.fillStyle = COR.amberTexto;
    ctx.fillText("OBSERVAÇÃO", P + 16, y + 16);
    fonte(500, 18);
    ctx.fillStyle = COR.texto;
    linhas.forEach((t, i) => ctx.fillText(t, P + 16, y + 42 + i * 25));
    y += h + 8;
  }

  // Itens
  y += 18;
  const cPedido = W - P - 300;
  const cEntregue = W - P - 150;
  ctx.fillStyle = COR.teal900;
  caixa(ctx, P, y, L, 38, 8);
  ctx.fill();
  fonte(800, 13);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(`ITEM (${d.itens.length})`, P + 14, y + 13);
  ctx.fillText("PEDIDO", cPedido, y + 13);
  ctx.fillText("ENTREGUE", cEntregue, y + 13);
  y += 38;
  d.itens.forEach((it, i) => {
    fonte(600, 17);
    const nomes = quebrar(ctx, it.nome, cPedido - P - 28);
    const h = Math.max(1, nomes.length) * 22 + 16;
    if (i % 2 === 1) {
      ctx.fillStyle = COR.zebra;
      ctx.fillRect(P, y, L, h);
    }
    ctx.fillStyle = COR.texto;
    nomes.forEach((t, k) => ctx.fillText(t, P + 14, y + 9 + k * 22));
    fonte(500, 17);
    ctx.fillStyle = COR.suave;
    ctx.fillText(it.pedido || "", cPedido, y + 9);
    if (it.qtd > 0) {
      fonte(800, 17);
      ctx.fillStyle = COR.texto;
      ctx.fillText(it.texto, cEntregue, y + 9);
    } else {
      fonte(900, 15);
      ctx.fillStyle = COR.vermelho;
      ctx.fillText("FALTOU", cEntregue, y + 10);
    }
    y += h;
    ctx.fillStyle = COR.linha;
    ctx.fillRect(P, y - 1, L, 1);
  });

  // Termo aceito
  if (d.recebeuEm) {
    y += 22;
    fonte(600, 16);
    ctx.fillStyle = COR.suave;
    const termo = `Recebimento aceito por ${d.recebeuNome || "solicitante"} em ${dataHora(d.recebeuEm)}.`;
    quebrar(ctx, termo, L).forEach((t) => {
      ctx.fillText(t, P, y);
      y += 22;
    });
  }

  // Assinaturas
  y += 20;
  const wA = (L - 24) / 2;
  const assinatura = (x: number, img: HTMLImageElement | null, titulo: string, nome?: string | null) => {
    ctx.strokeStyle = COR.linha;
    ctx.lineWidth = 2;
    caixa(ctx, x, y, wA, 190, 12);
    ctx.stroke();
    if (img) {
      const r = Math.min((wA - 32) / img.width, 110 / img.height);
      const iw = img.width * r;
      const ih = img.height * r;
      ctx.drawImage(img, x + (wA - iw) / 2, y + 12 + (110 - ih) / 2, iw, ih);
    } else {
      fonte(500, 15);
      ctx.fillStyle = COR.suave;
      ctx.fillText("sem assinatura", x + wA / 2 - ctx.measureText("sem assinatura").width / 2, y + 60);
    }
    ctx.fillStyle = COR.linha;
    ctx.fillRect(x + 20, y + 128, wA - 40, 2);
    fonte(900, 13);
    ctx.fillStyle = COR.teal700;
    ctx.fillText(titulo, x + 20, y + 140);
    fonte(700, 16);
    ctx.fillStyle = COR.texto;
    ctx.fillText(nome || "", x + 20, y + 160);
  };
  assinatura(P, im.entregou, "ALMOXARIFADO · ENTREGOU", d.entregouNome);
  assinatura(P + wA + 24, im.recebeu, "SOLICITANTE · RECEBEU", d.recebeuNome);
  y += 190;

  // Fotos
  if (im.fotos.length) {
    y += 28;
    fonte(900, 14);
    ctx.fillStyle = COR.teal700;
    ctx.fillText(`FOTOS DA SEPARAÇÃO (${im.fotos.length})`, P, y);
    y += 26;
    for (const f of im.fotos) {
      const r = Math.min(L / f.width, 760 / f.height);
      const fw = f.width * r;
      const fh = f.height * r;
      ctx.save();
      caixa(ctx, P + (L - fw) / 2, y, fw, fh, 12);
      ctx.clip();
      ctx.drawImage(f, P + (L - fw) / 2, y, fw, fh);
      ctx.restore();
      y += fh + 14;
    }
  }

  // Rodapé
  y += 18;
  ctx.fillStyle = COR.linha;
  ctx.fillRect(P, y, L, 1);
  y += 14;
  fonte(500, 14);
  ctx.fillStyle = COR.suave;
  ctx.fillText(
    `Gerado${d.geradoPor ? ` por ${d.geradoPor}` : ""} em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")} · app de requisições do almoxarifado`,
    P,
    y,
  );
  return y + 36;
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

    // 1ª passada num canvas de 1 px só para medir a altura.
    const teste = document.createElement("canvas").getContext("2d")!;
    const altura = desenhar(teste, d, im);

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(W * ESCALA);
    canvas.height = Math.round(altura * ESCALA);
    const ctx = canvas.getContext("2d")!;
    ctx.scale(ESCALA, ESCALA);
    desenhar(ctx, d, im);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não foi possível gerar a imagem."))), "image/jpeg", 0.88),
    );
  } finally {
    urls.forEach((u) => URL.revokeObjectURL(u));
  }
};
