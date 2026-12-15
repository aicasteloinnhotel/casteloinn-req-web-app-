import React, { useState, useMemo, useEffect, useDeferredValue } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { format, startOfDay, endOfDay } from "date-fns";
import { dataInputParaLocal } from "@/lib/utils";
import { lerFiltros, salvarFiltros } from "@/lib/filtrosRequisicoes";
import { ORDEM_PADRAO, ORDENS, ehOrdem, ordenarEmGrupos, type OrdemRequisicoes } from "@/lib/ordemRequisicoes";
import {
  ABA_PADRAO, abaDoAtalho, abasPara, casaComBusca, ehAba, estaNaAba, naSituacao, numeroDaBusca, situacaoDoAtalho, situacoesPara,
  type AbaRequisicoes, type Situacao,
} from "@/lib/abasRequisicoes";
import { ABA_ATIVA, ABA_FILA, ABA_INATIVA, ABAS_FILA, BOTAO_ICONE, BOTAO_PRIMARIO, BOTAO_SECUNDARIO, CAMPO, SELETOR, TITULO } from "@/lib/estilos";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCcw, SlidersHorizontal, X, ArrowLeft, Search } from "lucide-react";
import { hasSupabaseKeys } from "@/lib/supabase";
import { useRequisicoesSync } from "@/hooks/useRequisicoesSync";
import { RequisicaoCard, CabecalhoDaTabela } from "@/components/RequisicaoCard";
import { useEspeciais } from "@/hooks/useEspeciais";
import { agruparPorEvento, dadosDoTipo, ehEspecial, ehTipo, especialDa, mediaDeCarne, TIPOS, tipoDa, type TipoRequisicao } from "@/lib/especiais";
import { contemTexto } from "@/lib/utils";

const ROTULO_DO_CAMPO = "mb-1 block text-xs font-semibold text-slate-600";

export default function ListaRequisicoes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const ehAlmoxarifado = user?.perfil === "ALMOXARIFADO";
  // Filtros guardados neste menu: voltar de uma requisição ou dar F5 não os
  // perde. Somem ao ir para outro menu (ver filtrosRequisicoes.ts).
  const [salvos] = useState(() => lerFiltros(user?.id));

  const {
    reqs,
    loading,
    updating,
    lastUpdated,
    atualizarManualmente,
  } = useRequisicoesSync(user?.perfil === "SOLICITANTE" ? user.id : undefined);

  // Tipo: só para o almoxarifado, que é quem cria churrasco, jantar e evento.
  // null = todos.
  const especiais = useEspeciais(ehAlmoxarifado, lastUpdated);
  const [tipo, setTipo] = useState<TipoRequisicao | null>(() => {
    if (!ehAlmoxarifado || searchParams.has("filter") || searchParams.has("lancamento")) return null;
    const escolhido = searchParams.get("tipo") ?? salvos.tipo;
    return ehTipo(escolhido) ? escolhido : null;
  });
  const especial = ehEspecial(tipo);

  // Aba: atalho do painel (?filter=aguardando, ?lancamento=a_lancar) vale
  // mais que a guardada. "A lançar" só existe para o almoxarifado.
  const abas = abasPara(ehAlmoxarifado);
  const [aba, setAba] = useState<AbaRequisicoes>(() => {
    const doAtalho = abaDoAtalho(searchParams.get("filter"), searchParams.get("lancamento"));
    // Atalho para um tipo (?tipo=CHURRASCO): mostra todos dele.
    if (!doAtalho && ehAlmoxarifado && ehEspecial(searchParams.get("tipo"))) return "TODAS";
    const escolhida = doAtalho ?? (ehAba(salvos.aba) ? salvos.aba : ABA_PADRAO);
    return abas.some((a) => a.aba === escolhida) ? escolhida : ABA_PADRAO;
  });

  // Busca única: número, item, setor ou quem pediu. Procura em todas as abas.
  // Adiada para a digitação não engasgar no celular com centenas de requisições.
  const [busca, setBusca] = useState(salvos.busca || "");
  const buscaAdiada = useDeferredValue(busca.trim());
  const numeroBuscado = numeroDaBusca(buscaAdiada);

  // Filtros. A situação só separa o que já acabou: as abas cuidam do resto.
  const situacoes = situacoesPara(ehAlmoxarifado);
  const [situacao, setSituacao] = useState<Situacao>(() => {
    if (searchParams.has("filter")) return situacaoDoAtalho(searchParams.get("filter"));
    const guardada = situacoes.find((s) => s.valor === salvos.situacao)?.valor;
    return guardada && !searchParams.has("lancamento") ? guardada : "TODAS";
  });
  const [advDateStart, setAdvDateStart] = useState(salvos.dataInicial || "");
  const [advDateEnd, setAdvDateEnd] = useState(salvos.dataFinal || "");
  // Sempre começa fechado: o que está ligado aparece em etiquetas acima da lista.
  const [painelAberto, setPainelAberto] = useState(false);

  // Ordem da lista: só o almoxarifado escolhe (o solicitante vê só as dele,
  // e setor/solicitante não fazem sentido para ele). Guardada como os filtros.
  const [ordem, setOrdem] = useState<OrdemRequisicoes>(() =>
    ehAlmoxarifado && ehOrdem(salvos.ordem) ? salvos.ordem : ORDEM_PADRAO
  );
  const ordemLigada = ordem !== ORDEM_PADRAO;
  // Churrasco, jantar e evento já vêm pela data do evento.
  const rotuloDaOrdem = (o: (typeof ORDENS)[number]) => (especial && o.valor === ORDEM_PADRAO ? "Pela data do evento" : o.rotulo);

  useEffect(() => {
    salvarFiltros(user?.id, {
      aba,
      busca,
      situacao,
      dataInicial: advDateStart,
      dataFinal: advDateEnd,
      ordem,
      tipo: tipo ?? "",
    });
  }, [user?.id, aba, busca, situacao, advDateStart, advDateEnd, ordem, tipo]);

  // O atalho do painel já virou aba guardada: tira da URL, senão um F5
  // depois de trocar de aba voltaria para a do atalho.
  useEffect(() => {
    if (["filter", "lancamento", "tipo"].some((p) => searchParams.has(p))) setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tudo o que vale antes da aba e da busca: dono (solicitante) e os filtros.
  const semSituacao = useMemo(() => {
    let result = reqs;

    // Filtrar estritamente pelo ID do usuário autenticado se for SOLICITANTE
    if (user?.perfil === "SOLICITANTE") {
      result = result.filter(r => r.usuario_id === user.id);
    }

    if (tipo) result = result.filter((r) => tipoDa(r, especiais) === tipo);

    // As datas do filtro são lidas como data local (ver dataInputParaLocal):
    // usar new Date("2026-09-22") direto jogava o corte para o dia anterior.
    const inicio = dataInputParaLocal(advDateStart);
    if (inicio) {
      const start = startOfDay(inicio).getTime();
      result = result.filter(r => new Date(r.created_at).getTime() >= start);
    }
    const fim = dataInputParaLocal(advDateEnd);
    if (fim) {
      const end = endOfDay(fim).getTime();
      result = result.filter(r => new Date(r.created_at).getTime() <= end);
    }
    return result;
  }, [reqs, user?.perfil, user?.id, tipo, especiais, advDateStart, advDateEnd]);

  const filtradas = useMemo(
    () => (situacao === "TODAS" ? semSituacao : semSituacao.filter((r) => naSituacao(r, situacao))),
    [semSituacao, situacao],
  );

  // Sem a situação: tocar numa aba tira esse filtro, e o número tem de bater.
  const contagem = useMemo(() => {
    const n: Partial<Record<AbaRequisicoes, number>> = {};
    for (const a of abas) if (a.conta) n[a.aba] = semSituacao.filter((r) => estaNaAba(r, a.aba)).length;
    return n;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semSituacao, ehAlmoxarifado]);

  // Com busca, procura em todas as abas (como no e-mail): achar a #72 não
  // pode depender de saber em que aba ela está.
  const requisicoes = useMemo(
    () => buscaAdiada
      ? filtradas.filter((r) => casaComBusca(r, buscaAdiada) || contemTexto(especialDa(r, especiais)?.nome, buscaAdiada))
      : filtradas.filter((r) => estaNaAba(r, aba)),
    [filtradas, aba, buscaAdiada, especiais]
  );

  // Churrasco, jantar e evento vão pela data DELES: os próximos em cima. Quem
  // escolher outra ordem nos filtros continua mandando.
  const hoje = format(new Date(), "yyyy-MM-dd");
  const grupos = useMemo(
    () => (especial && !buscaAdiada && ordem === ORDEM_PADRAO ? agruparPorEvento(requisicoes, especiais, hoje) : ordenarEmGrupos(requisicoes, ordem)),
    [requisicoes, ordem, especial, buscaAdiada, especiais, hoje],
  );
  const media = useMemo(() => (tipo === "CHURRASCO" ? mediaDeCarne(reqs, especiais) : null), [tipo, reqs, especiais]);

  const filtrosAtivos = !!tipo || situacao !== "TODAS" || !!advDateStart || !!advDateEnd;

  const trocarAba = (nova: AbaRequisicoes) => {
    // "Canceladas" dentro de "A fazer" seria sempre vazio.
    if (nova !== "TODAS") setSituacao("TODAS");
    setAba(nova);
    setBusca("");
  };

  // Procurar um churrasco é querer achar o evento, feito ou por fazer: abre
  // com todos. Saindo dos especiais, volta para a fila do dia.
  const trocarTipo = (novo: TipoRequisicao | null) => {
    if (ehEspecial(novo)) setAba("TODAS");
    else if (especial && situacao === "TODAS") setAba(ABA_PADRAO);
    setTipo(novo);
  };

  const trocarSituacao = (nova: Situacao) => {
    setSituacao(nova);
    if (nova !== "TODAS") setAba("TODAS");
  };

  const limparTudo = () => {
    setTipo(null);
    if (especial) setAba(ABA_PADRAO);
    setSituacao("TODAS");
    setAdvDateStart("");
    setAdvDateEnd("");
    setOrdem(ORDEM_PADRAO);
  };

  // Vendo churrascos, "Nova" já abre na ficha do churrasco.
  const hrefDaNova = dadosDoTipo(tipo ?? "BASICA").href;

  // Cada filtro ligado vira uma etiqueta acima da lista, com o X dele. Com os
  // filtros guardados entre telas, era fácil esquecer que um estava ligado.
  const dataCurta = (valor: string) => {
    const d = dataInputParaLocal(valor);
    return d ? format(d, "dd/MM/yy") : valor;
  };
  const filtrosLigados: { chave: string; rotulo: string; limpar: () => void }[] = [];
  if (tipo) filtrosLigados.push({ chave: "tipo", rotulo: dadosDoTipo(tipo).rotulo, limpar: () => trocarTipo(null) });
  if (situacao !== "TODAS") {
    filtrosLigados.push({ chave: "situacao", rotulo: situacoes.find((s) => s.valor === situacao)!.rotulo, limpar: () => setSituacao("TODAS") });
  }
  if (advDateStart) filtrosLigados.push({ chave: "de", rotulo: `De ${dataCurta(advDateStart)}`, limpar: () => setAdvDateStart("") });
  if (advDateEnd) filtrosLigados.push({ chave: "ate", rotulo: `Até ${dataCurta(advDateEnd)}`, limpar: () => setAdvDateEnd("") });
  if (ordemLigada) filtrosLigados.push({ chave: "ordem", rotulo: ORDENS.find((o) => o.valor === ordem)!.rotulo, limpar: () => setOrdem(ORDEM_PADRAO) });

  const rotuloDaAba = abas.find((a) => a.aba === aba)?.rotulo || "";
  const textoDaBusca = numeroBuscado ? `#${numeroBuscado}` : `“${buscaAdiada}”`;

  return (
    <div className="space-y-4 max-w-5xl mx-auto pb-10">
      {user?.perfil === "SOLICITANTE" && (
        <div className="flex items-center">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/")}
            className="text-teal-950 hover:bg-teal-50 hover:text-teal-900 font-bold px-3 h-9 rounded-lg"
          >
            <ArrowLeft className="h-4 w-4 mr-2" /> Voltar ao Início
          </Button>
        </div>
      )}

      {/* Cabeçalho: título e as duas ações da tela (Nova, atualizar). */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className={TITULO}>Requisições</h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            onClick={atualizarManualmente}
            disabled={updating}
            title={`Atualizado às ${format(lastUpdated, "HH:mm")}`}
            aria-label="Atualizar a lista"
            className={BOTAO_ICONE}
          >
            <RefreshCcw className={`w-4 h-4 ${updating ? "animate-spin" : ""}`} />
          </Button>
          <Link to={hrefDaNova}>
            <Button title="Criar nova requisição" className={`${BOTAO_PRIMARIO} estreito:px-3`}>
              <Plus className="h-4 w-4 sm:mr-1.5" /> <span className="estreito:sr-only">Nova</span>
            </Button>
          </Link>
        </div>
      </div>

      {!hasSupabaseKeys && import.meta.env.DEV && (
        <div className="p-4 bg-orange-100 text-orange-800 rounded-xl text-sm border border-orange-200 shadow-md">
          <strong>Atenção:</strong> Supabase não configurado.
        </div>
      )}

      {/* A única escolha à vista: em que pé está. O resto fica em Filtros. */}
      <div
        role="tablist"
        aria-label="Requisições por situação"
        className={ABAS_FILA}
      >
        {abas.map((a) => {
          const ativa = !buscaAdiada && a.aba === aba;
          return (
            <button
              key={a.aba}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => trocarAba(a.aba)}
              className={`${ABA_FILA} max-sm:!gap-1 max-sm:!px-1 ${ativa ? ABA_ATIVA : ABA_INATIVA}`}
            >
              <span>{a.rotulo}</span>
              {a.conta && (
                <span className={`tabular-nums text-xs ${ativa ? "text-teal-700" : "text-slate-500"}`}>
                  {contagem[a.aba] ?? 0}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Busca + um botão só para tipo, situação, período e ordem. */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1 min-w-0">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder={ehAlmoxarifado ? "Nº, item ou setor" : "Nº ou item"}
            aria-label="Buscar requisição por número, item, setor ou pessoa"
            className={`${CAMPO} w-full pl-9 pr-3 font-medium placeholder:font-normal placeholder:text-slate-400`}
          />
        </div>

        <Button
          variant="outline"
          onClick={() => setPainelAberto(!painelAberto)}
          aria-expanded={painelAberto}
          aria-controls="painel-filtros"
          className={`${BOTAO_SECUNDARIO} shrink-0 ${painelAberto ? "!bg-teal-50 !text-teal-700 !border-teal-200" : ""}`}
        >
          <SlidersHorizontal className="w-4 h-4 sm:mr-1.5" /> Filtros
        </Button>
      </div>

      <div className="flex flex-col gap-3 empty:hidden">
        {painelAberto && (
          <div
            id="painel-filtros"
            className={`grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm ${ehAlmoxarifado ? "lg:grid-cols-5" : "lg:grid-cols-3"}`}
          >
            {ehAlmoxarifado && (
              <div className="min-w-0">
                <label htmlFor="filtro-tipo" className={ROTULO_DO_CAMPO}>Tipo</label>
                <select
                  id="filtro-tipo"
                  value={tipo ?? ""}
                  onChange={(e) => trocarTipo(ehTipo(e.target.value) ? e.target.value : null)}
                  className={`${SELETOR} w-full`}
                >
                  <option value="">Todos</option>
                  {TIPOS.map((t) => <option key={t.tipo} value={t.tipo}>{t.rotulo}</option>)}
                </select>
              </div>
            )}
            <div className={`min-w-0 ${ehAlmoxarifado ? "" : "col-span-2 lg:col-span-1"}`}>
              <label htmlFor="filtro-situacao" className={ROTULO_DO_CAMPO}>Situação</label>
              <select
                id="filtro-situacao"
                value={situacao}
                onChange={(e) => trocarSituacao(e.target.value as Situacao)}
                className={`${SELETOR} w-full`}
              >
                {situacoes.map((s) => <option key={s.valor} value={s.valor}>{s.rotulo}</option>)}
              </select>
            </div>
            <div className="min-w-0">
              <label htmlFor="filtro-de" className={ROTULO_DO_CAMPO}>Pedidas de</label>
              <input id="filtro-de" type="date" value={advDateStart} onChange={(e) => setAdvDateStart(e.target.value)} className={`${SELETOR} w-full`} />
            </div>
            <div className="min-w-0">
              <label htmlFor="filtro-ate" className={ROTULO_DO_CAMPO}>Até</label>
              <input id="filtro-ate" type="date" value={advDateEnd} onChange={(e) => setAdvDateEnd(e.target.value)} className={`${SELETOR} w-full`} />
            </div>
            {ehAlmoxarifado && (
              <div className="col-span-2 min-w-0 lg:col-span-1">
                <label htmlFor="filtro-ordem" className={ROTULO_DO_CAMPO}>Ordem</label>
                <select
                  id="filtro-ordem"
                  value={ordem}
                  onChange={(e) => setOrdem(e.target.value as OrdemRequisicoes)}
                  className={`${SELETOR} w-full`}
                >
                  {ORDENS.map((o) => <option key={o.valor} value={o.valor}>{rotuloDaOrdem(o)}</option>)}
                </select>
              </div>
            )}
          </div>
        )}

        {/* O que está ligado, cada um com o seu X. */}
        {filtrosLigados.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {filtrosLigados.map((f) => (
              <button
                key={f.chave}
                type="button"
                onClick={f.limpar}
                aria-label={`Tirar o filtro ${f.rotulo}`}
                className="inline-flex h-9 max-w-full items-center gap-1 rounded-full border border-teal-200 bg-teal-50 pl-3 pr-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-100"
              >
                <span className="truncate">{f.rotulo}</span>
                <X className="h-3.5 w-3.5 shrink-0 opacity-70" />
              </button>
            ))}
            {filtrosLigados.length > 1 && (
              <button type="button" onClick={limparTudo} className="h-9 px-2 text-xs font-bold text-slate-600 hover:text-slate-900">
                Limpar
              </button>
            )}
          </div>
        )}

        {/* Buscando, a lista sai de todas as abas: diz isso, para ninguém
            achar que a busca está presa na aba de antes. */}
        {buscaAdiada && !loading && requisicoes.length > 0 && (
          <p className="text-xs text-slate-600 [overflow-wrap:anywhere]">
            <strong className="text-slate-800">{requisicoes.length}</strong>{" "}
            {requisicoes.length === 1 ? "requisição" : "requisições"} com{" "}
            <strong className="text-slate-800">{textoDaBusca}</strong> em todas as abas
            {filtrosAtivos && ", nos filtros atuais"}.
          </p>
        )}
      </div>

      {media && media.n > 0 && !buscaAdiada && (
        <p className="px-1 text-sm text-slate-600">
          Média real de carne: <strong className="text-slate-800">{media.gramasPorPax} g por PAX</strong>
        </p>
      )}

      {loading ? (
        <div className="text-center py-10 text-slate-700 font-medium">
          Carregando requisições...
        </div>
      ) : requisicoes.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-xl border border-slate-200/80 shadow-md shadow-slate-200/50 border-dashed">
          <p className="text-slate-700 mb-4 font-medium px-4 [overflow-wrap:anywhere]">
            {buscaAdiada
              ? `Nenhuma requisição com ${textoDaBusca}${filtrosAtivos ? " nos filtros atuais" : ""}.`
              : filtrosAtivos
                ? (aba === "TODAS" ? "Nada com esses filtros." : `Nada em “${rotuloDaAba}” com esses filtros.`)
                : aba === "A_FAZER"
                  ? (ehAlmoxarifado ? "Nada a fazer agora." : "Nenhuma requisição em aberto.")
                  : aba === "TODAS"
                    ? "Nenhuma requisição ainda."
                    : `Nada em “${rotuloDaAba}”.`}
          </p>
          {filtrosAtivos ? (
            <Button
              variant="outline"
              onClick={limparTudo}
              className="border-teal-600 text-teal-700 hover:bg-teal-50 font-bold"
            >
              Limpar filtros
            </Button>
          ) : !buscaAdiada && aba !== "TODAS" ? (
            <Button
              variant="outline"
              onClick={() => trocarAba("TODAS")}
              className="border-teal-600 text-teal-700 hover:bg-teal-50 font-bold"
            >
              Ver todas
            </Button>
          ) : !buscaAdiada ? (
            <Link to={hrefDaNova}>
              <Button
                variant="outline"
                className="border-teal-600 text-teal-700 hover:bg-teal-50 font-bold"
              >
                Criar Nova Requisição
              </Button>
            </Link>
          ) : null}
        </div>
      ) : (
        <div className="space-y-5">
          {grupos.map((g) => (
            <section key={g.titulo ?? "todas"} className="space-y-2">
              {g.titulo && (
                <h2 className="flex items-baseline gap-1.5 px-1 text-xs font-black uppercase tracking-wider text-slate-600">
                  <span className="truncate">{g.titulo}</span>
                  <span className="font-semibold text-slate-400">· {g.reqs.length}</span>
                </h2>
              )}
              {/* Celular: cartões. Computador: uma tabela, com o cabeçalho
                  das colunas uma vez só em vez de um rótulo em cada cartão. */}
              <div className="grid gap-2 lg:gap-0 lg:bg-white lg:rounded-xl lg:border lg:border-slate-200 lg:shadow-lg lg:shadow-slate-200/50 lg:overflow-hidden lg:divide-y lg:divide-slate-100">
                <CabecalhoDaTabela />
                {g.reqs.map((req) => (
                  <RequisicaoCard
                    key={req.id}
                    req={req}
                    especial={ehAlmoxarifado ? especialDa(req, especiais) : null}
                    buscaItem={numeroBuscado ? undefined : buscaAdiada}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
