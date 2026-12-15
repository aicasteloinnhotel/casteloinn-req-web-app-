/**
 * Arruma as fotos do comprovante sem cortar nenhuma: cada linha ocupa a largura
 * toda e a altura sai do formato das fotos (em pé, deitada, misturadas).
 * Só conta aqui, para poder testar.
 */
export interface Quadro { x: number; y: number; w: number; h: number }
export interface BlocoDeFotos { quadros: Quadro[]; altura: number }

export const MAX_FOTOS = 10;
/** Até aqui a imagem cabe na prévia do WhatsApp, sem abrir. */
export const FOTOS_NA_PREVIA = 4;
const VAO = 12;
const POR_LINHA = 3;
/** Altura boa de uma linha quando a imagem pode crescer. */
const LINHA_IDEAL = 420;
const LINHA_MAX = 760;

/** Todos os jeitos de dividir n fotos em linhas, sem mudar a ordem. */
function divisoes(n: number): number[][] {
  if (n === 0) return [[]];
  const r: number[][] = [];
  for (let k = 1; k <= Math.min(POR_LINHA, n); k++) for (const resto of divisoes(n - k)) r.push([k, ...resto]);
  return r;
}

/** `proporcoes`: largura ÷ altura de cada foto. `alturaMax` só vale até 4 fotos. */
export function arrumarFotos(proporcoes: number[], largura: number, alturaMax: number): BlocoDeFotos {
  const n = proporcoes.length;
  if (!n) return { quadros: [], altura: 0 };
  const cresce = n > FOTOS_NA_PREVIA;
  let melhor: BlocoDeFotos | null = null;
  let nota = -Infinity;
  for (const linhas of divisoes(n)) {
    let i = 0;
    const grupos = linhas.map((k) => proporcoes.slice(i, (i += k)));
    const cheia = (g: number[]) => (largura - (g.length - 1) * VAO) / g.reduce((a, b) => a + b, 0);
    let alturas = grupos.map(cheia);
    let valor: number;
    if (cresce) {
      valor = -alturas.reduce((a, h) => a + (h - LINHA_IDEAL) ** 2, 0);
      alturas = alturas.map((h) => Math.min(h, LINHA_MAX));
    } else {
      const util = alturaMax - (grupos.length - 1) * VAO;
      const f = Math.min(1, util / alturas.reduce((a, b) => a + b, 0));
      alturas = alturas.map((h) => h * f);
      // As fotos do maior tamanho que a prévia deixa.
      valor = grupos.reduce((a, g, l) => a + g.reduce((s, p) => s + p * alturas[l] ** 2, 0), 0);
    }
    if (valor <= nota) continue;
    nota = valor;
    let y = 0;
    const quadros: Quadro[] = [];
    grupos.forEach((g, l) => {
      const h = alturas[l];
      const usada = g.reduce((a, p) => a + p * h, 0) + (g.length - 1) * VAO;
      let x = (largura - usada) / 2;
      for (const p of g) { quadros.push({ x, y, w: p * h, h }); x += p * h + VAO; }
      y += h + VAO;
    });
    melhor = { quadros, altura: y - VAO };
  }
  return melhor!;
}
