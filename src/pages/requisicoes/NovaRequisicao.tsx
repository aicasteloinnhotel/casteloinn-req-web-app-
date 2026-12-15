import React, { useState, useCallback, useEffect, useMemo, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { getItens, createRequisicao, getUsuarios, getRequisicao, updateRequisicaoCompleta } from "@/services/api";
import { Item } from "@/types";
import { Button } from "@/components/ui/button";
import { Trash2, Plus, ArrowLeft, Search, List, PauseCircle, MessageSquareWarning, Send } from "lucide-react";
import { toast } from "@/lib/toast";
import { playSound } from "@/lib/sounds";
import { formatItemName, UNIDADE_PADRAO } from "@/lib/utils";
import { opcoesDeUnidade } from "@/lib/unidades";
import { buscarItens, definirNoPedido, type LinhaPedido } from "@/lib/pedido";
import { Contador } from "@/components/AdicionarAoPedido";
import { MaterialDaBusca } from "@/components/MaterialDaBusca";
import { useTelaLarga } from "@/hooks/useEspeciais";
import { BOTAO_ICONE, BOTAO_PRIMARIO, CAMPO, SELETOR, TITULO } from "@/lib/estilos";
import { useBloqueio } from "@/contexts/BloqueioContext";
import { textoDoLimite, useDiasPedido } from "@/hooks/useDiasPedido";
import { CalendarX2 } from "lucide-react";
import { TipoDaNova } from "@/components/TipoRequisicao";

type Rascunho = {
  selecionados: LinhaPedido[];
  observacao: string;
  selectedUserId: string;
};

/** Caixa branca com linhas divididas: a mesma da tabela de Requisições. */
const LISTA = "bg-white rounded-xl border border-slate-200 shadow-lg shadow-slate-200/50 overflow-hidden divide-y divide-slate-100";
/** Computador: a lista de materiais ocupa a altura que sobra na tela. */
const ALTURA_LARGA = "h-[calc(100dvh-19rem)] min-h-80";

/** Computador (mouse): depois de adicionar, o cursor volta para a busca. No
 *  celular não, senão o teclado abria sozinho a cada item. */
const temMouse = () => typeof window !== "undefined" && window.matchMedia?.("(pointer: fine)").matches;


export default function NovaRequisicao() {
  const { id } = useParams<{ id: string }>();
  const isEditMode = !!id;
  const [isInitializing, setIsInitializing] = useState(isEditMode);
  // Na edição, de quem é o pedido: aparece só para leitura e nunca é regravado
  // (o almoxarifado corrige itens e medidas, mas o pedido continua do setor).
  const [donoDoPedido, setDonoDoPedido] = useState<{ nome: string; departamento: string } | null>(null);
  const { user } = useAuth();
  const navigate = useNavigate();
  const ehSolicitante = user?.perfil === "SOLICITANTE";

  const [estoqueItens, setEstoqueItens] = useState<Item[]>([]);
  const [usuarios, setUsuarios] = useState<any[]>([]);
  const [selectedUserId, setSelectedUserId] = useState<string>("");
  const [selecionados, setSelecionados] = useState<LinhaPedido[]>([]);
  const [observacao, setObservacao] = useState("");
  const [obsAberta, setObsAberta] = useState(false);
  const [loading, setLoading] = useState(false);
  const { bloqueio } = useBloqueio();
  // Cronograma: solicitante só pede nos dias marcados no cadastro dele.
  // O almoxarifado não tem trava (pode lançar pela pessoa numa urgência).
  const dias = useDiasPedido();
  // Tentou abrir Nova Requisição fora do dia: bipe de erro junto com o aviso.
  const bloqueadoHoje = !isEditMode && !dias.podeHoje;
  useEffect(() => {
    if (bloqueadoHoje) playSound("bloqueio");
  }, [bloqueadoHoje]);

  // Busca: o que foi digitado e, no celular, a lista inteira aberta pelo botão.
  const larga = useTelaLarga();
  const [busca, setBusca] = useState("");
  const [navegando, setNavegando] = useState(false);
  const [alturaPainel, setAlturaPainel] = useState(360);

  const ancoraRef = useRef<HTMLDivElement>(null);
  const buscaRef = useRef<HTMLInputElement>(null);
  const painelRef = useRef<HTMLDivElement>(null);

  // Rascunho por usuário: em um tablet compartilhado, a chave única fazia o
  // pedido em andamento de uma camareira aparecer para a próxima que logasse.
  const draftKey = user ? `nova_req_draft_${user.id}` : null;

  // Só começa a gravar o rascunho depois de ter tentado lê-lo. Sem esta trava,
  // o efeito de salvar rodava primeiro com a lista ainda vazia e APAGAVA o
  // rascunho — era o que fazia os itens sumirem quando a pessoa puxava a tela
  // para baixo e o navegador recarregava a página no meio do pedido.
  const rascunhoLido = useRef(false);

  // Carregar rascunho
  useEffect(() => {
    if (isEditMode || !draftKey) return;
    try {
      const bruto = localStorage.getItem(draftKey);
      if (bruto) {
        const dados = JSON.parse(bruto);
        // Formato antigo: só o array de itens. Formato atual: objeto completo.
        const rascunho: Partial<Rascunho> = Array.isArray(dados)
          ? { selecionados: dados }
          : dados;

        if (Array.isArray(rascunho.selecionados) && rascunho.selecionados.length > 0) {
          setSelecionados(
            rascunho.selecionados.map((linha) => ({
              ...linha,
              unidade: linha.unidade || linha.item?.unidade || UNIDADE_PADRAO,
            })),
          );
        }
        if (typeof rascunho.observacao === "string") setObservacao(rascunho.observacao);
        if (typeof rascunho.selectedUserId === "string") setSelectedUserId(rascunho.selectedUserId);
      }
    } catch (e) {
      console.error("Rascunho ilegível, começando do zero.", e);
    } finally {
      rascunhoLido.current = true;
    }
    // Limpa o rascunho antigo, de quando a chave era global.
    localStorage.removeItem("nova_req_draft");
  }, [isEditMode, draftKey]);

  // Salvar rascunho a cada mudança
  useEffect(() => {
    if (isEditMode || !draftKey || !rascunhoLido.current) return;
    if (selecionados.length > 0) {
      const rascunho: Rascunho = { selecionados, observacao, selectedUserId };
      try {
        localStorage.setItem(draftKey, JSON.stringify(rascunho));
      } catch (e) {
        console.error("Não foi possível guardar o rascunho.", e);
      }
    } else {
      localStorage.removeItem(draftKey);
    }
  }, [selecionados, observacao, selectedUserId, isEditMode, draftKey]);

  useEffect(() => {
    const load = async () => {
      try {
        const data = await getItens();
        const availableItems = data.filter(i => i.ativo);
        setEstoqueItens(availableItems);
        if (user?.perfil !== "SOLICITANTE") {
           const u = await getUsuarios();
           setUsuarios(u.filter(x => x.ativo));
        }

        if (isEditMode && id) {
          const req = await getRequisicao(id);
          if (req) {
            if (req.status !== "PENDENTE") {
              toast.error("Somente requisições pendentes podem ser editadas.");
              navigate("/");
              return;
            }
            // Mesma trava do detalhe: um solicitante não edita o pedido de
            // outro entrando pela URL /requisicoes/<id>/editar.
            if (user?.perfil === "SOLICITANTE" && req.usuario_id !== user.id) {
              toast.error("Você só pode editar as suas próprias requisições.");
              navigate("/requisicoes");
              return;
            }
            if (req.usuario_id && user?.perfil !== "SOLICITANTE") {
              setSelectedUserId(req.usuario_id);
            }
            setDonoDoPedido({ nome: req.usuario?.nome || "Solicitante", departamento: req.departamento });
            setObservacao(req.observacao || "");

            if (req.itens) {
              setSelecionados(req.itens.map(i => {
                const doCatalogo = availableItems.find(a => a.id === i.item_id);
                return {
                  item_id: i.item_id,
                  quantidade: i.quantidade,
                  unidade: i.unidade || i.item?.unidade || doCatalogo?.unidade || UNIDADE_PADRAO,
                  item: doCatalogo || i.item,
                };
              }));
            }
          }
          setIsInitializing(false);
        }
      } catch (err) {
        toast.error("Erro ao carregar dados");
      }
    };
    load();
  }, [user, id, isEditMode, navigate]);

  const painelAberto = larga || navegando || busca.trim().length > 0;
  const resultados = useMemo(
    () => (painelAberto ? buscarItens(estoqueItens, busca) : []),
    [painelAberto, busca, estoqueItens],
  );

  // A lista de resultados cabe sempre ACIMA do teclado do celular: a altura
  // acompanha o pedaço da tela que está visível (visualViewport) e a lista
  // rola por dentro. Antes ela descia por baixo do teclado.
  useEffect(() => {
    if (!painelAberto || larga) return;
    const vv = window.visualViewport;
    let quadro = 0;
    const medir = () => {
      cancelAnimationFrame(quadro);
      quadro = requestAnimationFrame(() => {
        const el = painelRef.current;
        if (!el) return;
        const fundo = vv ? vv.offsetTop + vv.height : window.innerHeight;
        const livre = Math.floor(fundo - el.getBoundingClientRect().top - 12);
        setAlturaPainel(Math.min(520, Math.max(180, livre)));
      });
    };
    medir();
    vv?.addEventListener("resize", medir);
    vv?.addEventListener("scroll", medir);
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      cancelAnimationFrame(quadro);
      vv?.removeEventListener("resize", medir);
      vv?.removeEventListener("scroll", medir);
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [painelAberto, larga]);

  // Abriu a lista (primeira letra ou o botão): a busca sobe para o alto. Só ao
  // tocar no campo não bastava — com o pedido vazio a página era curta demais
  // para rolar, e o espaço de baixo só aparece quando a lista abre.
  useEffect(() => {
    if (painelAberto && !larga) subirBusca();
  }, [painelAberto, larga]);

  /** Leva a busca para o alto da tela: o que aparece embaixo dela fica à vista. */
  const subirBusca = () => {
    // Sem animação: a rolagem suave era interrompida pelo teclado abrindo.
    setTimeout(() => ancoraRef.current?.scrollIntoView({ block: "start" }), 250);
  };

  const fecharPainel = () => {
    setBusca("");
    setNavegando(false);
  };

  /** Um toque no "+": entra 1 na unidade tocada; depois, o contador da linha manda. */
  const definir = useCallback((item: Item, unidade: string, quantidade: number | null) => {
    setSelecionados((atuais) => definirNoPedido(atuais, item, unidade, quantidade));
  }, []);

  /** Enter na busca: pede o primeiro resultado e o cursor vai para a quantidade.
   *  Com mais de uma unidade, para nos botões — a unidade é escolha da pessoa. */
  const pedirPrimeiro = () => {
    const linha = painelRef.current?.firstElementChild;
    const quantidade = linha?.querySelector<HTMLInputElement>("input");
    if (quantidade) return quantidade.focus();
    const unidades = linha?.querySelectorAll<HTMLButtonElement>("button");
    if (unidades?.length === 1) unidades[0].click();
    else unidades?.[0]?.focus();
  };

  /** Enter na quantidade: volta para a busca com o texto marcado, pronta para o próximo. */
  const voltarParaBusca = useCallback(() => buscaRef.current?.focus(), []);

  /**
   * Remove na hora e oferece "Desfazer": tirar um item por engano tem volta,
   * sem a pessoa ter de confirmar cada remoção.
   */
  const handleRemoverItem = (index: number) => {
    const linha = selecionados[index];
    if (!linha) return;
    setSelecionados((atuais) => atuais.filter((_, i) => i !== index));
    toast(`${formatItemName(linha.item?.nome)} saiu do pedido`, {
      duration: 6000,
      action: {
        label: "Desfazer",
        onClick: () =>
          setSelecionados((atuais) => {
            const novos = [...atuais];
            novos.splice(Math.min(index, novos.length), 0, linha);
            return novos;
          }),
      },
    });
  };

  /** Ajusta a quantidade de uma linha já adicionada, sem precisar remover e refazer. */
  const alterarQuantidade = (index: number, novaQuantidade: number) => {
    const valor = Number.isFinite(novaQuantidade) ? novaQuantidade : 0;
    setSelecionados((atuais) =>
      atuais.map((linha, i) =>
        i === index ? { ...linha, quantidade: Math.max(0, Math.round(valor * 1000) / 1000) } : linha,
      ),
    );
  };

  const alterarUnidade = (index: number, novaUnidade: string) => {
    setSelecionados((atuais) =>
      atuais.map((linha, i) => (i === index ? { ...linha, unidade: novaUnidade } : linha)),
    );
  };

  const voltar = () => navigate(ehSolicitante ? "/" : "/requisicoes");

  const handleSubmit = async () => {
    if (!isEditMode && !dias.podeAgora()) {
      playSound("bloqueio");
      toast.error(
        dias.motivo === "LIMITE" && dias.limite
          ? `Requisição de hoje já feita (${textoDoLimite(dias.limite)}).`
          : `Hoje não é dia de pedido. Seus dias: ${dias.resumo}.`,
      );
      return;
    }
    if (selecionados.length === 0) {
      toast.error("Adicione pelo menos um item na requisição.");
      return;
    }
    const semQuantidade = selecionados.find((s) => !s.quantidade || s.quantidade <= 0);
    if (semQuantidade) {
      toast.error(
        `"${formatItemName(semQuantidade.item?.nome)}" está com quantidade zerada. Ajuste ou remova o item.`,
      );
      return;
    }
    const semUnidade = selecionados.find((s) => !s.unidade);
    if (semUnidade) {
      toast.error(`Escolha a unidade de "${formatItemName(semUnidade.item?.nome)}".`);
      return;
    }
    if (!user) return;

    setLoading(true);
    try {
      const linhas = selecionados.map((s) => ({
        item_id: s.item_id,
        quantidade: s.quantidade,
        unidade: s.unidade,
        nome: formatItemName(s.item?.nome),
      }));

      if (isEditMode && id) {
        // Só a observação e os itens: quem pediu e o setor não mudam na edição.
        // Antes ia também usuario_id, e um pedido sem dono gravado (ou com o
        // seletor mexido) passava a ser de quem editou, com o setor antigo.
        await updateRequisicaoCompleta(id, { observacao }, linhas, user.id);
        playSound('notification');
        toast.success("Requisição atualizada com sucesso!");
        navigate(`/requisicoes/${id}`);
      } else {
        await createRequisicao(
          {
            usuario_id: selectedUserId || user.id,
            departamento: usuarios.find(u => u.id === selectedUserId)?.departamento || user.departamento,
            status: "PENDENTE",
            observacao,
          },
          linhas,
        );
        playSound('notification');
        toast.success("Requisição enviada com sucesso!");
        setSelecionados([]);
        setObservacao("");
        if (draftKey) localStorage.removeItem(draftKey);
        if (user?.perfil === "SOLICITANTE") {
          navigate("/");
        } else {
          // "A fazer", de todos os tipos: a requisição nova aparece, mesmo que
          // a lista estivesse em outra aba.
          navigate("/requisicoes?filter=pendente");
        }
      }
    } catch (err: any) {
      // P0001 = recusa do próprio banco com mensagem pronta (ex.: requisições
      // suspensas para inventário). O rascunho continua guardado.
      toast.error(
        err?.code === "P0001" && err?.message
          ? err.message
          : isEditMode ? "Erro ao atualizar requisição." : "Erro ao enviar requisição.",
      );
    } finally {
      setLoading(false);
    }
  };

  if (isInitializing) {
    return <div className="text-center py-10">Carregando dados...</div>;
  }

  // Pausa para inventário: pedido novo não sai. Editar um que já existe, sim.
  // O que estiver no rascunho fica guardado para quando liberar.
  if (!isEditMode && bloqueio.ativo) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 flex items-center justify-center mx-auto">
          <PauseCircle className="w-7 h-7 text-amber-600" />
        </div>
        <p className="font-bold text-slate-800">Novas requisições estão suspensas</p>
        <p className="text-sm text-slate-600">
          {bloqueio.motivo || "Inventário em andamento"}. Seu pedido fica guardado.
        </p>
        <Button variant="outline" onClick={voltar} className="font-bold">
          Voltar
        </Button>
      </div>
    );
  }

  // Dia fora do cronograma: o mesmo bloqueio da pausa. Rascunho fica guardado.
  if (!isEditMode && !dias.podeHoje) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <div className="tremer w-16 h-16 rounded-full bg-red-50 border-2 border-red-200 flex items-center justify-center mx-auto">
          <CalendarX2 className="w-8 h-8 text-red-600" />
        </div>
        <p className="text-lg font-black text-red-700">
          {dias.motivo === "LIMITE" ? "Você já fez a requisição de hoje" : "Hoje você não pode pedir"}
        </p>
        <p className="text-sm text-slate-600">
          {dias.motivo === "LIMITE" && dias.limite ? (
            <>Seu limite é <strong>{textoDoLimite(dias.limite)}</strong></>
          ) : (
            <>
              Seus dias: <strong>{dias.resumo}</strong>
              {dias.proximo && <>. Próximo: <strong>{dias.proximo}</strong></>}
            </>
          )}
          . Urgência: fale com o almoxarifado.
        </p>
        <Button variant="outline" onClick={voltar} className="font-bold">
          Voltar
        </Button>
      </div>
    );
  }

  const total = selecionados.length;
  const trocandoObs = obsAberta || !!observacao.trim();
  // No celular, só olhando a lista, o teclado não abre sozinho por cima dela.
  const digitarQuantidade = larga || !!busca.trim();
  const cartaoObs = (
    <div className="rounded-xl border-2 border-amber-300 bg-amber-50 p-2 sm:p-3 space-y-1">
      <label htmlFor="observacao-pedido" className="flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-amber-800">
        <MessageSquareWarning className="h-4 w-4 shrink-0" /> Observação
      </label>
      <textarea
        id="observacao-pedido"
        rows={2}
        autoFocus={obsAberta && !observacao}
        value={observacao}
        onChange={(e) => setObservacao(e.target.value)}
        onBlur={() => { if (!observacao.trim()) setObsAberta(false); }}
        placeholder="Ex.: entregar só amanhã; é para o evento de hoje à noite"
        className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1.5 sm:p-2.5 text-base text-slate-800 resize-y focus:outline-none focus:ring-2 focus:ring-amber-500"
      />
    </div>
  );

  return (
    <div className="space-y-3 sm:space-y-4 max-w-2xl lg:max-w-5xl mx-auto pb-4 lg:pb-0">
      {/* Cabeçalho */}
      <div className="flex items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={voltar}
          aria-label="Voltar"
          className="rounded-full bg-slate-100 hover:bg-slate-200 text-teal-900 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className={`${TITULO} min-w-0`}>
          {isEditMode ? "Editar requisição" : "Nova requisição"}
        </h1>
      </div>

      {/* Almoxarifado: o tipo. Tocar já abre a ficha dele. */}
      {!isEditMode && !ehSolicitante && <TipoDaNova tipo="BASICA" />}

      {/* Edição feita pelo almoxarifado: diz de quem é o pedido, sem deixar trocar. */}
      {isEditMode && !ehSolicitante && donoDoPedido && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-3 py-2.5 text-sm text-sky-900">
          Pedido de <strong>{donoDoPedido.nome}</strong> ({donoDoPedido.departamento})
        </div>
      )}

      {/* Para quem é e a observação, numa linha só. */}
      <div className="flex flex-wrap gap-2">
        {!isEditMode && !ehSolicitante && (
          <select
            value={selectedUserId}
            onChange={(e) => setSelectedUserId(e.target.value)}
            aria-label="Pedido para"
            className={`${SELETOR} flex-1 !w-auto min-w-[10rem]`}
          >
            <option value="">Para você mesmo</option>
            {usuarios.map(u => (
              <option key={u.id} value={u.id}>Para {u.nome} ({u.departamento})</option>
            ))}
          </select>
        )}
        {!trocandoObs && (
          <button
            type="button"
            onClick={() => setObsAberta(true)}
            className="inline-flex items-center justify-center gap-1.5 h-11 px-3 rounded-lg border border-dashed border-slate-300 text-sm font-semibold text-slate-600 hover:border-amber-400 hover:bg-amber-50 hover:text-amber-900 transition-colors"
          >
            <Plus className="h-4 w-4" /> Observação
          </button>
        )}
      </div>
      {trocandoObs && cartaoObs}

      {/* Celular: uma coluna, a busca presa no alto. Computador: os materiais
          à esquerda e o pedido à direita, os dois sempre à vista. */}
      <div className="flex flex-col gap-3 lg:grid lg:grid-cols-2 lg:gap-5 lg:items-start">
        <div className="max-lg:contents lg:space-y-2">
          <div ref={ancoraRef} className={`h-0 -mb-3 lg:hidden ${ehSolicitante ? "scroll-mt-16" : ""}`} aria-hidden />
          <div className={`sticky ${ehSolicitante ? "top-16" : "top-0"} lg:static z-20 -mx-1 px-1 py-1.5 bg-slate-50`}>
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  ref={buscaRef}
                  type="search"
                  enterKeyHint="search"
                  autoComplete="off"
                  autoFocus={temMouse()}
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  // Voltou para a busca: o texto de antes fica marcado, e a
                  // próxima palavra já o substitui.
                  onFocus={(e) => { e.target.select(); if (!larga) subirBusca(); }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && resultados[0] && busca.trim()) {
                      e.preventDefault();
                      pedirPrimeiro();
                    }
                    if (e.key === "Escape") fecharPainel();
                  }}
                  placeholder="Buscar material"
                  aria-label="Buscar material"
                  className={`${CAMPO} w-full pl-9 pr-3 text-base sm:text-sm font-medium placeholder:font-normal placeholder:text-slate-400`}
                />
              </div>
              {!larga && (painelAberto ? (
                <Button onClick={fecharPainel} className={BOTAO_PRIMARIO}>Pronto</Button>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setNavegando(true)}
                  title="Ver todos os materiais"
                  aria-label="Ver todos os materiais"
                  className={BOTAO_ICONE}
                >
                  <List className="w-4 h-4" />
                </Button>
              ))}
            </div>

            {painelAberto && (
              <div
                ref={painelRef}
                style={larga ? undefined : { maxHeight: alturaPainel }}
                className={`mt-2 ${LISTA} ${larga ? ALTURA_LARGA : ""} overflow-y-auto overscroll-contain`}
              >
                {resultados.length === 0 && (
                  <p className="px-3 py-6 text-center text-sm font-medium text-slate-600">
                    {busca.trim() ? `Nenhum material com “${busca.trim()}”.` : "Carregando materiais..."}
                  </p>
                )}
                {resultados.map((item) => (
                  <MaterialDaBusca
                    key={item.id}
                    item={item}
                    noPedido={selecionados.filter((s) => s.item_id === item.id)}
                    aoDefinir={definir}
                    digitarQuantidade={digitarQuantidade}
                    aoConfirmar={voltarParaBusca}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* O PEDIDO. No celular, some enquanto busca (volta no Pronto); o
            espaço deixa a busca subir até o alto mesmo com o pedido vazio. */}
        {painelAberto && !larga ? (
          <div className="h-[70vh]" aria-hidden />
        ) : (
          <div className="min-w-0 flex flex-col gap-3 lg:pt-1.5">
            {total === 0 ? (
              larga && <p className="px-1 text-sm text-slate-600">Toque na unidade do material para pedir.</p>
            ) : (
                <div className={LISTA}>
                  {selecionados.map((s, idx) => {
                    const nome = formatItemName(s.item?.nome);
                    // Cadastro atual, não a cópia guardada no rascunho: um rascunho
                    // antigo não conhece as unidades novas do item.
                    const unidades = opcoesDeUnidade(estoqueItens.find((e) => e.id === s.item_id) ?? s.item, s.unidade);
                    return (
                      <div
                        key={`${s.item_id}-${s.unidade}-${idx}`}
                        className="grid grid-cols-[minmax(0,1fr)_auto_auto_auto] items-center gap-1.5 pl-3 pr-1 py-1 sm:gap-2 sm:py-1.5"
                      >
                        {/* Uma linha por item, como lista. A unidade fica entre a
                            quantidade e a lixeira, para não remover sem querer. */}
                        <div className="min-w-0 leading-tight">
                          <p className="text-[13px] sm:text-sm font-bold text-slate-800 leading-tight [overflow-wrap:anywhere]">{nome}</p>
                          {s.quantidade <= 0 && (
                            <p className="text-[11px] font-bold text-red-600">Quantidade zerada</p>
                          )}
                        </div>
                        <Contador
                          valor={s.quantidade}
                          aoMudar={(v) => alterarQuantidade(idx, v === "" ? 0 : v)}
                          rotulo={`Quantidade de ${nome}`}
                        />
                        {unidades.length > 1 ? (
                          <select
                            value={s.unidade}
                            onChange={(e) => alterarUnidade(idx, e.target.value)}
                            aria-label={`Unidade de ${nome}`}
                            className="h-9 w-[3.25rem] sm:w-16 rounded-lg border border-slate-200 bg-white px-0.5 text-xs font-bold text-slate-700 shadow-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                          >
                            {unidades.map((u) => (
                              <option key={u} value={u}>{u}</option>
                            ))}
                          </select>
                        ) : (
                          <span className="min-w-8 text-center text-xs font-bold text-slate-600">{s.unidade}</span>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoverItem(idx)}
                          aria-label={`Remover ${nome}`}
                          title="Remover do pedido"
                          className="h-9 w-8 shrink-0 text-red-500 hover:text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    );
                  })}
                </div>
            )}

            {/* Enviar: sempre à mão, preso no pé da tela. */}
            {total > 0 && (
              <div className="sticky bottom-3 z-20 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-1.5 pl-4 shadow-md">
                <p className="flex-1 min-w-0 text-sm font-bold text-slate-700 whitespace-nowrap">
                  {total} {total === 1 ? "item" : "itens"}
                  <span className="font-medium text-slate-500 max-[359px]:hidden"> no pedido</span>
                </p>
                <Button
                  onClick={handleSubmit}
                  disabled={loading}
                  className={`${BOTAO_PRIMARIO} shadow-none`}
                >
                  <Send className="h-4 w-4" />
                  {loading
                    ? (isEditMode ? "Salvando..." : "Enviando...")
                    : (isEditMode ? "Salvar alterações" : "Enviar requisição")}
                </Button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
