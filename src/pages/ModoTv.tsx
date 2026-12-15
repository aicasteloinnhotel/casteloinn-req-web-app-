import React, { useEffect, useMemo, useRef, useState } from "react";
import { format } from "date-fns";
import { Check, Maximize, Minimize, Volume2, VolumeX } from "lucide-react";
import { useTv } from "@/hooks/useTv";
import { usePassos } from "@/hooks/useAoVivo";
import type { AoVivo } from "@/lib/aoVivo";
import { audioService } from "@/lib/audio";
import { aplicarSaida, lerSaida, listarSaidas, nomeCurto, pedirSaidas, podeEscolherSaida, salvarSaida, type SaidaDeSom } from "@/lib/saidaDeSom";
import { dadosDoTipo, especialDa, type Especial } from "@/lib/especiais";
import {
  CABEM, COLUNAS, entregue, haQuanto, linhasDoEspelho, lugarNaFila, lugarSeparando, marcado, montarQuadro, setoresDoDia,
  type Lugar, type SetorDoDia,
} from "@/lib/tv";
import { formatItemName, unidadeDoItem } from "@/lib/utils";
import { avaliarSeparacao, formatarQtd, unidadeEntregue } from "@/lib/unidades";
import type { Requisicao } from "@/types";

/** Quanto tempo o "Novo pedido" ocupa a tela. */
const AVISO_MS = 6000;
/** Quanto tempo o "Entregue" fica no lugar antes de o cartão sair. */
const ENTREGUE_MS = 7000;

type Etapa = "FILA" | "SEPARANDO";
type PassoNaTela = AoVivo["passo"] | "ENTREGUE";

/**
 * TV do almoxarifado: segunda tela, vista de longe e sem ninguém tocar. Mostra o
 * que chegou, o que está sendo separado (espelho do celular de quem separa) e os
 * setores que pedem hoje: quem já pediu e quem já recebeu. Todo tamanho é
 * em "em", e a letra base acompanha a tela: serve em qualquer TV.
 */
export default function ModoTv() {
  const { reqs, especiais, usuarios, atualizadoEm, falhou } = useTv();
  const passos = usePassos();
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

  // Terminou com a TV olhando: o cartão diz "Entregue" por uns segundos e sai.
  const vistos = useRef(new Set<string>());
  const [encerrados, setEncerrados] = useState<Set<string>>(new Set());
  const entreguesAgora = (reqs || []).filter((r) => entregue(r) && vistos.current.has(r.id) && !encerrados.has(r.id));
  const idsEntregues = entreguesAgora.map((r) => r.id).join();
  useEffect(() => {
    for (const r of quadro.separando) vistos.current.add(r.id);
  }, [quadro.separando]);
  useEffect(() => {
    if (!idsEntregues) return;
    const ts = idsEntregues.split(",").map((id) => setTimeout(() => setEncerrados((e) => new Set(e).add(id)), ENTREGUE_MS + 900));
    return () => ts.forEach(clearTimeout);
  }, [idsEntregues]);
  const noCentro = [...quadro.separando, ...entreguesAgora].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const passoDe = (r: Requisicao): PassoNaTela => (entregue(r) ? "ENTREGUE" : passos.get(r.id)?.passo ?? "SEPARANDO");
  const ocioso = !!reqs && quadro.fila.length === 0 && noCentro.length === 0;

  const separandoNaTela = Math.min(noCentro.length, CABEM.separando);
  const cartoes: { r: Requisicao; etapa: Etapa; lugar: Lugar }[] = [
    ...quadro.fila.slice(0, CABEM.fila).map((r, i) => ({ r, etapa: "FILA" as const, lugar: lugarNaFila(i, quadro.fila.length) })),
    ...noCentro.slice(0, CABEM.separando).map((r, i) => ({ r, etapa: "SEPARANDO" as const, lugar: lugarSeparando(i, separandoNaTela) })),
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

      <main className="relative flex-1 min-h-0 flex flex-col px-[2.2em] pt-[1.3em] pb-[1em]">
        <Facetas aparece={ocioso} />
        <div className="relative shrink-0 h-[3.1em] mb-[.7em]">
          {/* É por aqui que o trabalho começa: com requisição esperando, o
              título leva o amarelo de pendente e chama quem está longe. */}
          <Titulo coluna={COLUNAS.fila} texto="Chegaram para separar" n={quadro.fila.length} chama={quadro.fila.length > 0} />
          <Titulo coluna={COLUNAS.separando} texto="Separando agora" n={quadro.separando.length > 1 ? quadro.separando.length : 0} />
          <Titulo coluna={COLUNAS.dia} texto="Pedem hoje" />
        </div>

        <div className="relative flex-1 min-h-0">
          {cartoes.map(({ r, etapa, lugar }) => (
            <Cartao key={r.id} r={r} etapa={etapa} lugar={lugar} especial={especialDa(r, especiais)} agora={agora} juntas={separandoNaTela} passo={passoDe(r)} aoVivo={passos.get(r.id)} />
          ))}
          {reqs && quadro.fila.length === 0 && <Vazio coluna={COLUNAS.fila}>Nenhuma requisição esperando</Vazio>}
          {setores.length > 0 && <Setores setores={setores} />}
          {reqs && setores.length === 0 && <Vazio coluna={COLUNAS.dia}>Nenhum setor</Vazio>}
          {!reqs && <Vazio coluna={COLUNAS.separando}>{falhou ? "Sem conexão. Tentando de novo..." : "Carregando..."}</Vazio>}
          {reqs && noCentro.length === 0 && <Parado fila={quadro.fila.length} />}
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
    <span key={String(marcada)} className={`${marcada ? "tv-estala" : ""} shrink-0 flex h-[1.25em] w-[1.25em] items-center justify-center rounded-[.25em] border-[.1em] transition-colors duration-500 ${marcada ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-transparent"}`}>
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
        <li key={s.setor + s.situacao} className={`${s.situacao ? "tv-marcou" : ""} -mx-[.87em] flex min-w-0 px-[.87em] items-center justify-between gap-[1em] border-b border-slate-100 text-[1.5em] last:border-b-0`}>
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

function Cartao({ r, etapa, lugar, especial, agora, juntas, passo, aoVivo }: {
  r: Requisicao; etapa: Etapa; lugar: Lugar; especial: Especial | null; agora: number; juntas: number;
  passo: PassoNaTela; aoVivo?: AoVivo;
}) {
  const itens = r.itens || [];
  const separando = etapa === "SEPARANDO";
  const conferidos = useMemo(() => new Set(passo === "CONFERENCIA" ? aoVivo?.conferidos : []), [passo, aoVivo]);
  const prontos = passo === "CONFERENCIA" ? conferidos.size : itens.filter(marcado).length;
  const nome = especial?.nome || r.departamento;
  const detalhe = [
    `#${r.codigo_requisicao ?? ""}`,
    especial ? [dadosDoTipo(especial.tipo).rotulo, especial.pax ? `${especial.pax} PAX` : ""].filter(Boolean).join(" ") : "",
    // O churrasco já tem tipo e PAX na linha; os itens aparecem na separação.
    separando || especial ? "" : `${itens.length} ${itens.length === 1 ? "item" : "itens"}`,
  ].filter(Boolean).join(" · ");
  return (
    <article
      className={`tv-cartao absolute box-border overflow-hidden rounded-[.7em] border border-l-[.35em] shadow-sm text-slate-800 flex flex-col ${CORES[etapa]} ${separando ? "z-10" : "justify-center"} ${separando && passo === "ENTREGUE" ? "tv-sai" : ""}`}
      style={{ ["--tv-espera" as string]: `${ENTREGUE_MS}ms`, left: `${lugar.x}%`, top: `${lugar.y}%`, width: `${lugar.l}%`, height: `${lugar.a}%` }}
    >
      <div className={`shrink-0 flex items-center gap-[1em] min-w-0 transition-colors duration-700 ${separando ? `bg-teal-900 text-white px-[1.5em] ${juntas === 1 ? "py-[1em]" : "py-[.5em]"}` : "px-[1.1em]"}`}>
        <div className="min-w-0 flex-1">
          <p className={`truncate font-bold leading-[1.15] ${separando ? (juntas === 1 ? "text-[2.6em]" : "text-[1.9em]") : "text-[1.6em]"}`}>{nome}</p>
          <p className={`truncate ${separando ? "text-[1.3em] text-teal-100" : "text-[1.15em] text-slate-600"}`}>{detalhe}</p>
        </div>
        {separando ? (
          <p className={`shrink-0 font-bold leading-none tabular-nums ${juntas === 1 ? "text-[2.6em]" : "text-[1.9em]"}`}>
            {prontos}<span className="font-medium text-teal-100"> de {itens.length}</span>
          </p>
        ) : (
          <span className="shrink-0 text-[1.15em] font-semibold text-slate-600 tabular-nums">
            {haQuanto(r.created_at, agora)}
          </span>
        )}
      </div>
      {separando && juntas < 3 && <Etapas passo={passo} />}
      {separando && (
        passo === "ENTREGUE" ? <Entregue />
          : passo === "ASSINA_RECEBE" || passo === "ASSINA_ALMOX" ? <Assinando key={passo} passo={passo} assinado={!!aoVivo?.assinado} />
            : <Espelho key={passo} itens={itens} juntas={juntas} feito={passo === "CONFERENCIA" ? (l) => conferidos.has(l.id) : marcado} conferencia={passo === "CONFERENCIA"} />
      )}
    </article>
  );
}

const ETAPAS = ["Separação", "Conferência", "Assinaturas", "Entregue"];
const LUGAR_DO_PASSO: Record<PassoNaTela, number> = { SEPARANDO: 0, CONFERENCIA: 1, ASSINA_RECEBE: 2, ASSINA_ALMOX: 2, ENTREGUE: 3 };

/** Em que ponto está, de ponta a ponta. */
function Etapas({ passo }: { passo: PassoNaTela }) {
  const atual = LUGAR_DO_PASSO[passo];
  return (
    <ol className="shrink-0 grid grid-cols-4 gap-[.5em] px-[1.5em] pt-[.9em]">
      {ETAPAS.map((nome, i) => (
        <li key={nome} aria-current={i === atual ? "step" : undefined}>
          <span className="block h-[.35em] overflow-hidden rounded-full bg-slate-200">
            <span className={`block h-full origin-left rounded-full transition-transform duration-700 ${passo === "ENTREGUE" ? "bg-emerald-500" : "bg-teal-600"} ${i <= atual ? "scale-x-100" : "scale-x-0"}`} />
          </span>
          <span className={`mt-[.3em] block truncate text-[1.25em] ${i === atual ? "font-bold text-teal-900" : "text-slate-500"}`}>{nome}</span>
        </li>
      ))}
    </ol>
  );
}

function Assinando({ passo, assinado }: { passo: "ASSINA_RECEBE" | "ASSINA_ALMOX"; assinado: boolean }) {
  return (
    <div className="tv-surge flex-1 min-h-0 flex flex-col items-center justify-center gap-[.6em] px-[2em] text-center">
      <p className="text-[2.2em] font-bold leading-tight text-teal-900">{passo === "ASSINA_RECEBE" ? "Assinatura de quem recebe" : "Assinatura do almoxarifado"}</p>
      {/* Um risco qualquer, sempre o mesmo: a assinatura de verdade não vem para a TV. */}
      <svg viewBox="0 0 300 70" className="h-[6em] min-h-0 shrink" fill="none" aria-hidden="true">
        <path d="M20 62H280" className="stroke-slate-300" strokeWidth="2" />
        <path
          key={String(assinado)}
          d="M40 48C55 10 72 8 66 34C62 54 84 46 96 28C104 16 112 22 106 38C102 52 122 48 134 32C146 18 152 30 148 42C146 54 170 46 186 30C200 18 208 30 204 42C202 52 232 46 262 26"
          pathLength={1}
          className={`stroke-teal-700 ${assinado ? "tv-traco" : "tv-traco-repete"}`}
          strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"
        />
      </svg>
      <p className={`text-[1.5em] ${assinado ? "font-bold text-emerald-700" : "text-slate-600"}`}>{assinado ? "Assinado" : "Assinando no celular"}</p>
    </div>
  );
}

function Entregue() {
  return (
    <div className="tv-surge flex-1 min-h-0 flex flex-col items-center justify-center gap-[1em]">
      <svg viewBox="0 0 100 100" className="tv-estala h-[11em] min-h-0 shrink" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="46" className="fill-emerald-600" />
        <path d="M29 52L44 67L72 36" pathLength={1} className="tv-traco stroke-white" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p className="text-[3em] font-bold leading-none text-emerald-700">Entregue</p>
    </div>
  );
}

/**
 * Os itens como no celular de quem separa: marcou lá, marca aqui. Na separação
 * o item pronto fica riscado; na conferência, é ticado de novo com a quantidade
 * que vai. Pedido que não cabe inteiro vira páginas, e a TV acompanha.
 */
type Linha = NonNullable<Requisicao["itens"]>[number];
function Espelho({ itens, juntas, feito, conferencia }: { itens: Linha[]; juntas: number; feito: (l: Linha) => boolean; conferencia: boolean }) {
  const cabem = linhasDoEspelho(juntas);
  const paginas = Math.max(1, Math.ceil(itens.length / cabem));
  const primeiroAberto = itens.findIndex((l) => !feito(l));
  const [pagina, setPagina] = useState(() => Math.max(0, Math.floor(primeiroAberto / cabem)));
  const atual = Math.min(pagina, paginas - 1);
  const daPagina = itens.slice(atual * cabem, (atual + 1) * cabem);

  const antes = useRef<Set<string> | null>(null);
  useEffect(() => {
    const ja = antes.current;
    antes.current = new Set(itens.filter(feito).map((l) => l.id));
    if (!ja) return;
    const novo = itens.findIndex((l) => feito(l) && !ja.has(l.id));
    if (novo >= 0) setPagina(Math.floor(novo / cabem));
  }, [itens, cabem, feito]);

  // Página toda marcada: mostra um instante e vai para a que ainda tem item.
  const acabou = daPagina.every(feito) && primeiroAberto >= 0;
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
        key={atual}
        className={`${paginas > 1 ? "tv-surge" : ""} flex-1 min-h-0 grid`}
        style={{ gridTemplateRows: `repeat(${folgado ? 7 : cabem}, minmax(0, 1fr))` }}
      >
        {daPagina.map((l) => {
          const ok = feito(l);
          const pronto = marcado(l);
          const unidade = unidadeDoItem(l);
          const separado = pronto ? Number(l.quantidade_separada) : l.quantidade;
          const r = avaliarSeparacao(l.quantidade, unidade, separado, pronto ? unidadeEntregue(l) : unidade);
          return (
            <li key={l.id + ok} className={`${ok ? "tv-marcou" : ""} flex min-w-0 items-center gap-[.6em] border-b border-slate-100 ${folgado ? "text-[1.9em]" : "text-[1.55em]"}`}>
              <Caixa marcada={ok} />
              <span className={`min-w-0 flex-1 truncate ${ok && !conferencia ? RISCADO : "font-bold text-slate-900"}`}>{formatItemName(l.item?.nome) || "Item"}</span>
              {pronto && r.situacao === "falta" && !conferencia ? (
                <span className="shrink-0 font-bold text-orange-700 tabular-nums">Falta {formatarQtd(r.faltante)} {unidade}</span>
              ) : (
                <span className={`shrink-0 tabular-nums ${ok && !conferencia ? "text-slate-500" : "font-bold text-teal-700"}`}>{formatarQtd(separado)} {pronto ? unidadeEntregue(l) : unidade}</span>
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

/** As peças da logo do hotel, recortadas da própria imagem. */
const PECAS = [
  { corte: "polygon(22.4% 17.9%, 78.7% 17.9%, 22.4% 66.7%)", x: "-4%", y: "-9%", g: "-3deg" },
  { corte: "polygon(17.5% 32.4%, 22.6% 37%, 22.6% 66.8%, 41.2% 50.8%, 77.4% 81.9%, 17.5% 81.9%)", x: "-7%", y: "8%", g: "3deg" },
  { corte: "polygon(81% 25.4%, 52.8% 49.6%, 82.4% 75.4%, 71.3% 49.6%)", x: "14%", y: "0%", g: "0deg" },
];

/** Ninguém separando agora: a logo do hotel se monta e desmonta devagar. */
function Parado({ fila }: { fila: number }) {
  return (
    <div
      className="tv-surge absolute inset-y-0 flex flex-col items-center justify-center text-center"
      style={{ left: `${COLUNAS.separando.x}%`, width: `${COLUNAS.separando.l}%` }}
    >
      <div aria-hidden="true" className="relative h-[24em] w-[24em]">
        {PECAS.map((p) => (
          <img
            key={p.corte}
            src="/icon-512x512.png"
            alt=""
            className="tv-peca absolute inset-0 h-full w-full"
            style={{ clipPath: p.corte, ["--x" as string]: p.x, ["--y" as string]: p.y, ["--g" as string]: p.g }}
          />
        ))}
      </div>
      <p className="text-[2.6em] font-bold leading-tight text-teal-900">{fila > 0 ? "Ninguém separando" : "Tudo em dia"}</p>
    </div>
  );
}

/** Fundo da TV parada: os recortes da logo, bem claros, andando devagar. */
const FACETAS = [
  { corte: "polygon(0 0, 100% 0, 0 88%)", cor: "bg-teal-700/10", lugar: "left-[-12%] top-[-18%] h-[95%] w-[58%]", t: "26s" },
  { corte: "polygon(0 12%, 100% 100%, 0 100%)", cor: "bg-teal-900/10", lugar: "left-[-8%] bottom-[-22%] h-[85%] w-[62%]", t: "34s" },
  { corte: "polygon(100% 0, 0 50%, 100% 100%, 66% 50%)", cor: "bg-red-600/[.07]", lugar: "right-[-9%] top-[22%] h-[100%] w-[36%]", t: "30s" },
];
function Facetas({ aparece }: { aparece: boolean }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-1000 ${aparece ? "opacity-100" : "opacity-0"}`}>
      {aparece && FACETAS.map((f) => (
        <div key={f.corte} className={`tv-faceta absolute ${f.cor} ${f.lugar}`} style={{ clipPath: f.corte, ["--t" as string]: f.t }} />
      ))}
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
        // Primeira vez: já abre a escolha da TV, senão sairia na caixa.
        <button type="button" onClick={() => { if (!lerSaida() && podeEscolherSaida()) setAberto(true); }} className={`${BOTAO} text-sm font-semibold`}>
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
