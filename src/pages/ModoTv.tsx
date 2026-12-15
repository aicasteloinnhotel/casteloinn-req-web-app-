import React, { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Check, Maximize, Minimize, Volume2, VolumeX } from "lucide-react";
import { useTv } from "@/hooks/useTv";
import { audioService } from "@/lib/audio";
import { aplicarSaida, lerSaida, listarSaidas, nomeCurto, pedirSaidas, podeEscolherSaida, salvarSaida, type SaidaDeSom } from "@/lib/saidaDeSom";
import { dadosDoTipo, especialDa, type Especial } from "@/lib/especiais";
import {
  CABEM, COLUNAS, haQuanto, linhasDoEspelho, lugarNaFila, lugarSeparando, marcado, montarQuadro, setoresDoDia,
  type Lugar, type SetorDoDia,
} from "@/lib/tv";
import { formatItemName, unidadeDoItem } from "@/lib/utils";
import { avaliarSeparacao, formatarQtd, unidadeEntregue } from "@/lib/unidades";
import type { Requisicao } from "@/types";

/** Quanto tempo o "Novo pedido" ocupa a tela. */
const AVISO_MS = 6000;

type Etapa = "FILA" | "SEPARANDO";

/**
 * TV do almoxarifado: segunda tela, vista de longe e sem ninguém tocar. Mostra o
 * que chegou, o que está sendo separado (espelho do celular de quem separa) e os
 * setores que pedem hoje: quem já pediu e quem já recebeu. Todo tamanho é
 * em "em", e a letra base acompanha a tela: serve em qualquer TV.
 */
export default function ModoTv() {
  const { reqs, especiais, usuarios, atualizadoEm, falhou } = useTv();
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAgora(Date.now()), 10_000);
    return () => clearInterval(t);
  }, []);

  // A TV não pode apagar sozinha. O navegador solta a trava ao esconder a aba.
  useEffect(() => {
    let trava: { release: () => Promise<void> } | null = null;
    const segurar = async () => {
      if (document.visibilityState !== "visible") return;
      try { trava = await (navigator as any).wakeLock?.request("screen"); } catch { /* sem suporte */ }
    };
    segurar();
    document.addEventListener("visibilitychange", segurar);
    return () => { document.removeEventListener("visibilitychange", segurar); trava?.release().catch(() => {}); };
  }, []);

  const quadro = useMemo(() => montarQuadro(reqs || [], agora), [reqs, agora]);
  const setores = useMemo(() => setoresDoDia(usuarios, reqs || [], agora), [usuarios, reqs, agora]);

  // Pedido que chegou com a TV ligada: toma a tela por alguns segundos.
  const conhecidos = useRef<Set<string> | null>(null);
  const [avisos, setAvisos] = useState<Requisicao[]>([]);
  useEffect(() => {
    if (!reqs) return;
    const antes = conhecidos.current;
    conhecidos.current = new Set([...(antes || []), ...reqs.map((r) => r.id)]);
    if (!antes) return; // primeira carga: nada é novidade
    const novos = quadro.fila.filter((r) => !antes.has(r.id));
    if (novos.length) setAvisos((a) => [...a, ...novos]);
    for (const r of novos) audioService.alarmeDeNova(r.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reqs]);
  const aviso = avisos[0];
  useEffect(() => {
    if (!aviso) return;
    const t = setTimeout(() => setAvisos((a) => a.slice(1)), AVISO_MS);
    return () => clearTimeout(t);
  }, [aviso]);

  const separandoNaTela = Math.min(quadro.separando.length, CABEM.separando);
  const cartoes: { r: Requisicao; etapa: Etapa; lugar: Lugar }[] = [
    ...quadro.fila.slice(0, CABEM.fila).map((r, i) => ({ r, etapa: "FILA" as const, lugar: lugarNaFila(i, quadro.fila.length) })),
    ...quadro.separando.slice(0, CABEM.separando).map((r, i) => ({ r, etapa: "SEPARANDO" as const, lugar: lugarSeparando(i, separandoNaTela) })),
  ].sort((a, b) => a.r.id.localeCompare(b.r.id)); // ordem fixa no HTML: só o lugar muda, e a animação não corta

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-slate-100 text-slate-900 flex flex-col select-none"
      style={{ fontSize: "min(1.04vw, 1.85vh)" }}
    >
      <header className="shrink-0 flex items-center justify-between gap-[2em] bg-teal-900 text-white px-[2.2em] py-[1em]">
        <div className="flex items-center gap-[1em] min-w-0">
          <img src="/icon-192x192.png" alt="" className="h-[3.4em] w-[3.4em] object-contain" />
          <p className="text-[1.9em] font-bold truncate">Almoxarifado</p>
        </div>
        <div className="flex items-center gap-[1.6em]">
          {falhou && (
            <span className="text-[1.3em] font-bold text-amber-300">
              {atualizadoEm ? `Sem conexão desde ${format(atualizadoEm, "HH:mm")}` : "Sem conexão"}
            </span>
          )}
          <Controles />
          <p className="text-[2.6em] font-bold leading-none tabular-nums">{format(agora, "HH:mm")}</p>
        </div>
      </header>

      <main className="flex-1 min-h-0 flex flex-col px-[2.2em] pt-[1.3em] pb-[1em]">
        <div className="relative shrink-0 h-[3.1em] mb-[.7em]">
          {/* É por aqui que o trabalho começa: com requisição esperando, o
              título leva o amarelo de pendente e chama quem está longe. */}
          <Titulo coluna={COLUNAS.fila} texto="Chegaram para separar" n={quadro.fila.length} chama={quadro.fila.length > 0} />
          <Titulo coluna={COLUNAS.separando} texto="Separando agora" n={quadro.separando.length > 1 ? quadro.separando.length : 0} />
          <Titulo coluna={COLUNAS.dia} texto="Pedem hoje" />
        </div>

        <div className="relative flex-1 min-h-0">
          {cartoes.map(({ r, etapa, lugar }) => (
            <Cartao key={r.id} r={r} etapa={etapa} lugar={lugar} especial={especialDa(r, especiais)} agora={agora} juntas={separandoNaTela} />
          ))}
          {reqs && quadro.fila.length === 0 && <Vazio coluna={COLUNAS.fila}>Nenhuma requisição esperando</Vazio>}
          {setores.length > 0 && <Setores setores={setores} />}
          {reqs && setores.length === 0 && <Vazio coluna={COLUNAS.dia}>Nenhum setor</Vazio>}
          {!reqs && <Vazio coluna={COLUNAS.separando}>{falhou ? "Sem conexão. Tentando de novo..." : "Carregando..."}</Vazio>}
          {reqs && quadro.separando.length === 0 && <Parado fila={quadro.fila.length} />}
        </div>
      </main>

      {aviso && <NovoPedido key={aviso.id} r={aviso} especial={especialDa(aviso, especiais)} />}
    </div>
  );
}

type Coluna = { x: number; l: number };

function Titulo({ coluna, texto, n = 0, chama }: { coluna: Coluna; texto: string; n?: number; chama?: boolean }) {
  return (
    <h2
      className={`absolute inset-y-0 flex items-center whitespace-nowrap font-bold ${chama ? "justify-between rounded-[.5em] bg-yellow-400 px-[.8em] text-slate-900" : "text-slate-700"}`}
      style={{ left: `${coluna.x}%`, width: `${coluna.l}%` }}
    >
      <span className="text-[1.5em]">{texto}{!chama && n > 0 && <span className="text-slate-500 tabular-nums"> · {n}</span>}</span>
      {chama && <span className="text-[2em] leading-none tabular-nums">{n}</span>}
    </h2>
  );
}

/** A mesma caixa de marcar da tela de separação. */
function Caixa({ marcada }: { marcada: boolean }) {
  return (
    <span className={`shrink-0 flex h-[1.25em] w-[1.25em] items-center justify-center rounded-[.25em] border-[.1em] transition-colors duration-500 ${marcada ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-transparent"}`}>
      <Check className="h-[.95em] w-[.95em] stroke-[3.5]" />
    </span>
  );
}
const RISCADO = "text-slate-500 line-through decoration-slate-400";

/** Quem pede hoje. Sem nada na frente, ainda não pediu. */
function Setores({ setores }: { setores: SetorDoDia[] }) {
  return (
    <ul
      className="absolute top-0 grid overflow-hidden rounded-[.7em] border border-slate-200 bg-white px-[1.3em] shadow-sm"
      style={{
        left: `${COLUNAS.dia.x}%`, width: `${COLUNAS.dia.l}%`, height: `${Math.min(100, setores.length * 8.4)}%`,
        gridTemplateRows: `repeat(${setores.length}, minmax(0, 1fr))`,
      }}
    >
      {setores.map((s) => (
        <li key={s.setor} className="flex min-w-0 items-center justify-between gap-[1em] border-b border-slate-100 text-[1.5em] last:border-b-0">
          <span className={`truncate ${s.situacao === "Entregue" ? "text-slate-600" : "font-bold text-slate-900"}`}>{s.setor}</span>
          {s.situacao && (
            <span key={s.situacao} className={`tv-surge shrink-0 font-semibold ${s.situacao === "Entregue" ? "text-emerald-700" : "text-amber-700"}`}>{s.situacao}</span>
          )}
        </li>
      ))}
    </ul>
  );
}

/** Borda amarela: a cor de pendente do app. */
const CORES: Record<Etapa, string> = {
  FILA: "bg-white border-slate-200 border-l-yellow-400",
  SEPARANDO: "bg-white border-teal-900 border-l-teal-900",
};

function Cartao({ r, etapa, lugar, especial, agora, juntas }: {
  r: Requisicao; etapa: Etapa; lugar: Lugar; especial: Especial | null; agora: number; juntas: number;
}) {
  const itens = r.itens || [];
  const separando = etapa === "SEPARANDO";
  const nome = especial?.nome || r.departamento;
  const detalhe = [
    `#${r.codigo_requisicao ?? ""}`,
    especial ? [dadosDoTipo(especial.tipo).rotulo, especial.pax ? `${especial.pax} PAX` : ""].filter(Boolean).join(" ") : "",
    // O churrasco já tem tipo e PAX na linha; os itens aparecem na separação.
    separando || especial ? "" : `${itens.length} ${itens.length === 1 ? "item" : "itens"}`,
  ].filter(Boolean).join(" · ");
  return (
    <article
      className={`tv-cartao absolute box-border overflow-hidden rounded-[.7em] border border-l-[.35em] shadow-sm text-slate-800 flex flex-col ${CORES[etapa]} ${separando ? "z-10" : "justify-center"}`}
      style={{ left: `${lugar.x}%`, top: `${lugar.y}%`, width: `${lugar.l}%`, height: `${lugar.a}%` }}
    >
      <div className={`shrink-0 flex items-center gap-[1em] min-w-0 transition-colors duration-700 ${separando ? `bg-teal-900 text-white px-[1.5em] ${juntas === 1 ? "py-[1em]" : "py-[.5em]"}` : "px-[1.1em]"}`}>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-bold leading-[1.15] ${separando ? (juntas === 1 ? "text-[2.6em]" : "text-[1.9em]") : "text-[1.6em]"}`}>{nome}</p>
          <p className={`truncate ${separando ? "text-[1.3em] text-teal-100" : "text-[1.15em] text-slate-600"}`}>{detalhe}</p>
        </div>
        {separando ? (
          <p className={`shrink-0 font-bold leading-none tabular-nums ${juntas === 1 ? "text-[2.6em]" : "text-[1.9em]"}`}>
            {itens.filter(marcado).length}<span className="font-medium text-teal-100"> de {itens.length}</span>
          </p>
        ) : (
          <span className="shrink-0 text-[1.15em] font-semibold text-slate-600 tabular-nums">
            {haQuanto(r.created_at, agora)}
          </span>
        )}
      </div>
      {separando && <Espelho itens={itens} juntas={juntas} />}
    </article>
  );
}

/**
 * Os itens como no celular de quem separa: marcou lá, risca aqui. Pedido que
 * não cabe inteiro vira páginas, e a TV acompanha onde a pessoa está marcando.
 */
function Espelho({ itens, juntas }: { itens: NonNullable<Requisicao["itens"]>; juntas: number }) {
  const cabem = linhasDoEspelho(juntas);
  const paginas = Math.max(1, Math.ceil(itens.length / cabem));
  const primeiroAberto = itens.findIndex((l) => !marcado(l));
  const [pagina, setPagina] = useState(() => Math.max(0, Math.floor(primeiroAberto / cabem)));
  const atual = Math.min(pagina, paginas - 1);
  const daPagina = itens.slice(atual * cabem, (atual + 1) * cabem);

  const antes = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ja = antes.current;
    antes.current = new Set(itens.filter(marcado).map((l) => l.id));
    if (!ja) return;
    const novo = itens.findIndex((l) => marcado(l) && !ja.has(l.id));
    if (novo >= 0) setPagina(Math.floor(novo / cabem));
  }, [itens, cabem]);

  // Página toda marcada: mostra um instante e vai para a que ainda tem item.
  const acabou = daPagina.every(marcado) && primeiroAberto >= 0;
  useEffect(() => {
    if (!acabou) return;
    const t = setTimeout(() => setPagina(Math.floor(primeiroAberto / cabem)), 3000);
    return () => clearTimeout(t);
  }, [acabou, primeiroAberto, cabem]);

  // Poucos itens: linhas mais altas e letra maior, em vez de espaço vazio.
  const folgado = juntas === 1 && itens.length <= 7;
  return (
    <div className="tv-surge flex-1 min-h-0 flex flex-col px-[1.5em] py-[.7em]">
      <ul
        className="flex-1 min-h-0 grid"
        style={{ gridTemplateRows: `repeat(${folgado ? 7 : cabem}, minmax(0, 1fr))` }}
      >
        {daPagina.map((l) => {
          const ok = marcado(l);
          const unidade = unidadeDoItem(l);
          const separado = ok ? Number(l.quantidade_separada) : l.quantidade;
          const r = avaliarSeparacao(l.quantidade, unidade, separado, ok ? unidadeEntregue(l) : unidade);
          return (
            <li key={l.id} className={`flex min-w-0 items-center gap-[.6em] border-b border-slate-100 ${folgado ? "text-[1.9em]" : "text-[1.55em]"}`}>
              <Caixa marcada={ok} />
              <span className={`min-w-0 flex-1 truncate ${ok ? RISCADO : "font-bold text-slate-900"}`}>{formatItemName(l.item?.nome) || "Item"}</span>
              {ok && r.situacao === "falta" ? (
                <span className="shrink-0 font-bold text-orange-700 tabular-nums">Falta {formatarQtd(r.faltante)} {unidade}</span>
              ) : (
                <span className={`shrink-0 tabular-nums ${ok ? "text-slate-500" : "font-bold text-teal-700"}`}>{formatarQtd(separado)} {ok ? unidadeEntregue(l) : unidade}</span>
              )}
            </li>
          );
        })}
      </ul>
      {paginas > 1 && (
        <p className="shrink-0 pt-[.4em] text-[1.1em] text-slate-600 tabular-nums">Itens {atual * cabem + 1} a {atual * cabem + daPagina.length} de {itens.length}</p>
      )}
    </div>
  );
}

function Vazio({ coluna, children }: { coluna: Coluna; children: React.ReactNode }) {
  return (
    <p className="absolute top-0 pt-[.2em] text-[1.3em] text-slate-600" style={{ left: `${coluna.x}%`, width: `${coluna.l}%` }}>{children}</p>
  );
}

/** Ninguém separando agora. */
function Parado({ fila }: { fila: number }) {
  return (
    <div
      className="tv-surge absolute inset-y-0 flex items-center justify-center rounded-[.7em] border border-slate-200 bg-white px-[2em] text-center shadow-sm"
      style={{ left: `${COLUNAS.separando.x}%`, width: `${COLUNAS.separando.l}%` }}
    >
      <p className="text-[2.6em] font-bold leading-tight text-teal-900">{fila > 0 ? "Ninguém separando" : "Tudo em dia"}</p>
    </div>
  );
}

function NovoPedido({ r, especial }: { r: Requisicao; especial: Especial | null }) {
  const n = r.itens?.length || 0;
  return (
    <div role="status" className="tv-aviso absolute inset-0 z-30 bg-teal-900 text-white flex flex-col items-center justify-center text-center px-[4em]">
      <p className="text-[2.6em] text-teal-100">
        {especial ? `Novo ${dadosDoTipo(especial.tipo).rotulo.toLowerCase()}` : "Novo pedido"}
      </p>
      <p className="max-w-full mt-[.1em] text-[7em] font-bold leading-[1.1] line-clamp-2 [overflow-wrap:anywhere]">{especial?.nome || r.departamento}</p>
      <p className="mt-[.4em] text-[2.4em] text-teal-100">
        {[`#${r.codigo_requisicao ?? ""}`, especial?.pax ? `${especial.pax} PAX` : "", `${n} ${n === 1 ? "item" : "itens"}`].filter(Boolean).join(" · ")}
      </p>
    </div>
  );
}

const BOTAO = "flex h-11 items-center justify-center gap-2 rounded-lg px-2.5 text-teal-100 hover:text-white";

/** Som e tela cheia. Como no player de vídeo, somem com o mouse parado. */
function Controles() {
  const [cheia, setCheia] = useState(() => !!document.fullscreenElement);
  const [mexendo, setMexendo] = useState(true);
  const [aberto, setAberto] = useState(false);
  // O navegador só deixa a janela tocar depois de um clique nela.
  const [comSom, setComSom] = useState(false);
  useEffect(() => {
    audioService.init();
    const ctx = audioService.audioCtx;
    if (!ctx) return;
    const ver = () => setComSom(ctx.state === "running");
    ver();
    ctx.addEventListener("statechange", ver);
    return () => ctx.removeEventListener("statechange", ver);
  }, []);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const mexeu = () => {
      setMexendo(true);
      clearTimeout(t);
      t = setTimeout(() => setMexendo(false), 3000);
    };
    const mudou = () => { setCheia(!!document.fullscreenElement); mexeu(); };
    mexeu();
    window.addEventListener("pointermove", mexeu);
    window.addEventListener("pointerdown", mexeu);
    document.addEventListener("fullscreenchange", mudou);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pointermove", mexeu);
      window.removeEventListener("pointerdown", mexeu);
      document.removeEventListener("fullscreenchange", mudou);
    };
  }, []);
  // Sem som liberado, fica à vista: senão o alarme falharia calado.
  const visivel = mexendo || aberto || !comSom;
  // O ponteiro parado no meio da TV também some.
  useEffect(() => {
    document.body.style.cursor = cheia && !visivel ? "none" : "";
    return () => { document.body.style.cursor = ""; };
  }, [cheia, visivel]);
  const IconeTela = cheia ? Minimize : Maximize;
  const nomeTela = cheia ? "Sair da tela cheia" : "Tela cheia";
  return (
    <div className={`relative flex items-center transition-opacity duration-300 focus-within:opacity-100 ${visivel ? "opacity-100" : "opacity-0"}`}>
      {!comSom ? (
        // O clique em si já libera o som (App.tsx liga o áudio em qualquer clique).
        <button type="button" className={`${BOTAO} text-sm font-semibold`}>
          <VolumeX className="h-6 w-6" /> Ligar o som
        </button>
      ) : podeEscolherSaida() && (
        <button type="button" aria-label="Saída de som" title="Saída de som" aria-expanded={aberto} onClick={() => setAberto(!aberto)} className={BOTAO}>
          <Volume2 className="h-6 w-6" />
        </button>
      )}
      {!!document.documentElement.requestFullscreen && (
        <button
          type="button"
          aria-label={nomeTela}
          title={nomeTela}
          onClick={() => (cheia ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {})}
          className={BOTAO}
        >
          <IconeTela className="h-6 w-6" />
        </button>
      )}
      {aberto && <PainelDeSom aoFechar={() => setAberto(false)} />}
    </div>
  );
}

/** Escolhe por onde sai o som do app neste computador. */
function PainelDeSom({ aoFechar }: { aoFechar: () => void }) {
  const [saidas, setSaidas] = useState<SaidaDeSom[] | null>(null);
  const [atual, setAtual] = useState(() => lerSaida());
  useEffect(() => {
    let vivo = true;
    const por = (l: SaidaDeSom[]) => { if (vivo) setSaidas(l); };
    const reler = () => { listarSaidas().then(por).catch(() => por([])); };
    pedirSaidas().then(por).catch(() => por([]));
    // Liberou nas configurações do site: a lista aparece sozinha.
    let permissao: PermissionStatus | null = null;
    navigator.permissions?.query({ name: "microphone" as PermissionName })
      .then((p) => { if (vivo) { permissao = p; p.addEventListener("change", reler); } }).catch(() => {});
    navigator.mediaDevices.addEventListener("devicechange", reler);
    const tecla = (e: KeyboardEvent) => { if (e.key === "Escape") aoFechar(); };
    window.addEventListener("keydown", tecla);
    return () => {
      vivo = false;
      permissao?.removeEventListener("change", reler);
      navigator.mediaDevices.removeEventListener("devicechange", reler);
      window.removeEventListener("keydown", tecla);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const escolher = async (s: SaidaDeSom | null) => {
    salvarSaida(s);
    setAtual(s);
    if (audioService.audioCtx) await aplicarSaida(audioService.audioCtx);
    audioService.playSuccess(); // para ouvir onde saiu
  };

  return (
    <>
      <div className="fixed inset-0 z-40" onClick={aoFechar} />
      <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-2 text-sm text-slate-700 shadow-lg">
        <p className="px-2 py-1.5 font-bold text-slate-900">Som do app sai em</p>
        {saidas && saidas.length > 0 ? (
          [null, ...saidas].map((s) => {
            const marcada = s ? atual?.nome === s.nome : !atual;
            return (
              <button
                key={s?.id ?? "padrao"}
                type="button"
                aria-pressed={marcada}
                onClick={() => escolher(s)}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-2 text-left hover:bg-slate-50 ${marcada ? "font-bold text-teal-800" : "font-medium"}`}
              >
                <span className="truncate">{s ? nomeCurto(s.nome) : "Saída normal do computador"}</span>
                {marcada && <Check className="h-4 w-4 shrink-0 text-teal-600" />}
              </button>
            );
          })
        ) : saidas ? (
          <div className="space-y-2 px-2 pb-2 leading-relaxed">
            <p>O navegador só mostra a TV com o microfone liberado para este site. O app não grava nada.</p>
            <p>Clique no ícone à esquerda do endereço, abra <strong>Configurações do site</strong> e, em <strong>Microfone</strong>, escolha <strong>Permitir</strong>.</p>
          </div>
        ) : null}
      </div>
    </>
  );
}
