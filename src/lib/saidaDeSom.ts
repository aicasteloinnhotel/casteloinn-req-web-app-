/**
 * Por onde sai o som do app neste computador (ex.: a TV, pelo HDMI). Vale para
 * todas as janelas do app; os outros programas continuam na saída de sempre.
 *
 * O navegador só diz o nome das saídas com a permissão de microfone, mesmo sem
 * usar o microfone. Em computador sem microfone ele nem pergunta: a pessoa
 * libera nas configurações do site.
 */
const CHAVE = "saida_de_som";

export interface SaidaDeSom { id: string; nome: string }
type ContextoComSaida = AudioContext & { setSinkId?: (id: string) => Promise<void> };

/** Celular não troca de saída: lá a opção nem aparece. */
export const podeEscolherSaida = (): boolean =>
  typeof AudioContext !== "undefined" && "setSinkId" in AudioContext.prototype && !!navigator.mediaDevices?.enumerateDevices;

export const lerSaida = (): SaidaDeSom | null => {
  try {
    const s = JSON.parse(localStorage.getItem(CHAVE) || "null");
    return s && typeof s.id === "string" && typeof s.nome === "string" ? s : null;
  } catch {
    return null;
  }
};

export const salvarSaida = (s: SaidaDeSom | null) => {
  try {
    if (s) localStorage.setItem(CHAVE, JSON.stringify(s));
    else localStorage.removeItem(CHAVE);
  } catch { /* sem armazenamento: vale só até fechar */ }
};

/** "LG TV (Áudio Intel(R) para telas)" vira "LG TV". */
export const nomeCurto = (rotulo: string): string => rotulo.replace(/\s*\((?:[^()]|\([^()]*\))*\)\s*$/, "").trim() || rotulo;

/** As saídas com nome. Vazio = falta a permissão. */
export const listarSaidas = async (): Promise<SaidaDeSom[]> =>
  (await navigator.mediaDevices.enumerateDevices())
    .filter((d) => d.kind === "audiooutput" && d.label && d.deviceId !== "default" && d.deviceId !== "communications")
    .map((d) => ({ id: d.deviceId, nome: d.label }));

/** Pede a permissão onde o navegador pergunta, e solta o microfone na hora. */
export const pedirSaidas = async (): Promise<SaidaDeSom[]> => {
  const ja = await listarSaidas();
  if (ja.length) return ja;
  try {
    (await navigator.mediaDevices.getUserMedia({ audio: true })).getTracks().forEach((t) => t.stop());
  } catch { /* sem microfone, ou negado */ }
  return listarSaidas();
};

/** Manda o som para a saída escolhida. Se ela sumiu (TV desligada), usa a do computador. */
export const aplicarSaida = async (ctx: ContextoComSaida): Promise<void> => {
  if (!ctx.setSinkId) return;
  const escolhida = lerSaida();
  try {
    let id = "";
    if (escolhida) {
      const saidas = await listarSaidas();
      const achada = saidas.find((s) => s.id === escolhida.id) || saidas.find((s) => s.nome === escolhida.nome);
      id = achada ? achada.id : saidas.length ? "" : escolhida.id;
    }
    await ctx.setSinkId(id);
  } catch {
    await ctx.setSinkId("").catch(() => {});
  }
};

/** Outra janela trocou a saída, ou a TV ligou/desligou. */
export const aoMudarSaida = (fn: () => void) => {
  window.addEventListener("storage", (e) => { if (e.key === CHAVE) fn(); });
  navigator.mediaDevices?.addEventListener?.("devicechange", fn);
};
