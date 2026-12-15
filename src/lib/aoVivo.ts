/**
 * Em que passo está quem separa, do celular para a TV. É mensagem ao vivo: não
 * grava nada no banco. Vai só o passo e os itens conferidos; o desenho da
 * assinatura e o nome de quem assina nunca saem do celular por aqui.
 */
export type Passo = "SEPARANDO" | "CONFERENCIA" | "ASSINA_RECEBE" | "ASSINA_ALMOX";

export interface AoVivo {
  id: string;
  passo: Passo;
  /** Linhas já conferidas na frente de quem recebe. */
  conferidos: string[];
  assinado: boolean;
}

export const CANAL_AO_VIVO = "separacao-ao-vivo";
export const EVENTO_PASSO = "passo";

/** O celular repete o passo: mensagem perdida, ou TV aberta depois, se acerta. */
export const REPETE_MS = 10_000;
/** Sem notícia por este tempo, o celular saiu da tela: volta para os itens. */
export const VALE_MS = 35_000;

const PASSOS: Passo[] = ["SEPARANDO", "CONFERENCIA", "ASSINA_RECEBE", "ASSINA_ALMOX"];

/** O canal é aberto: só passa o que tem a forma certa. */
export function lerAoVivo(x: unknown): AoVivo | null {
  const m = x as Partial<AoVivo> | null;
  if (!m || typeof m.id !== "string" || !PASSOS.includes(m.passo as Passo)) return null;
  return {
    id: m.id,
    passo: m.passo as Passo,
    conferidos: Array.isArray(m.conferidos) ? m.conferidos.filter((c) => typeof c === "string") : [],
    assinado: m.assinado === true,
  };
}
