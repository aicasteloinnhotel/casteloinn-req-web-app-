import React, { useEffect, useState } from "react";
import { useParams, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { foiEntregue, formatItemName, precisaLancar, unidadeDoItem } from "@/lib/utils";
import {
  avaliarSeparacao,
  formatarQtd,
  quantidadeDevolvida,
  quantidadeQueSaiu,
  unidadeEntregue,
} from "@/lib/unidades";
import { TERMO_TITULO, TERMO_RESUMO_PDF } from "@/lib/termoEntrega";
import {
  getRequisicao,
  updateRequisicaoStatus,
  updateRequisicaoInfo,
  getHistorico,
  addHistorico,
  getRequisicaoComplementar,
  getRequisicaoOriginal,
  getUsuarioNome,
  lockRequisicao,
  marcarRequisicaoLancada,
  desfazerLancamento,
  getDevolucoes,
  registrarDevolucao,
  desfazerDevolucao,
  getChurrasco,
  getEvento,
  marcarVoltaChurrasco
} from "@/services/api";
import { CartaoEvento } from "@/components/CartaoEvento";
import { rotuloDoTipo } from "@/lib/eventos";
import { EtiquetaCaixa } from "@/components/EtiquetaCaixa";
import { infoDaObservacao, pareceRefrigerado, semRepetir, textoDoUso, type DadosEtiqueta } from "@/lib/etiqueta";
import { ObservacaoDestaque } from "@/components/ObservacaoDestaque";
import { playSound } from "@/lib/sounds";
import { imprimirPdf } from "@/lib/imprimir";
import { textoDaObservacao } from "@/lib/observacao";
import { calcularVolta } from "@/lib/devolucaoEmLote";
import { montarComprovante, tituloDoEvento, type DadosComprovante } from "@/lib/comprovanteTexto";
import type { DadosImagem } from "@/lib/comprovanteImagem";
import { CompartilharEntrega } from "@/components/CompartilharEntrega";
import { FichaChurrasco } from "@/components/FichaChurrasco";
import { etapaDoChurrasco, grupoDoItem, resumirChurrasco, textoDoResumo, voltaDepoisDoEvento } from "@/lib/churrasco";
import { Requisicao, Historico, Devolucao, Churrasco, Evento } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";

import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { format } from "date-fns";
import {
  Printer,
  Flame,
  ArrowLeft,
  Check,
  Ban,
  PlayCircle,
  Download,
  AlertTriangle,
  Edit2,
  ClipboardCheck,
  ClipboardList,
  ShieldCheck,
  Undo2,
  Lock,
  PackageMinus,
  PackagePlus,
  Calculator,
  ChevronRight,
  Share2,
  Tag
} from "lucide-react";
import { MiniCalculadora } from "@/components/MiniCalculadora";
import { AdicionarItemEntregue } from "@/components/AdicionarItemEntregue";
import { toast } from "@/lib/toast";
import { supabase } from "@/lib/supabase";


const fetchImageAsBase64 = async (url: string): Promise<string> => {
  try {
    const response = await fetch(url, { mode: 'cors' });
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Failed to fetch image as base64:", error);
    return "";
  }
};

/**
 * Texto de cada evento da linha do tempo. O código gravado no banco não tem
 * acento ("LANCADA_NO_TOTVS"); na tela ele aparece escrito direito.
 * Ação desconhecida cai no código com os "_" trocados por espaço, como antes.
 */
const ROTULOS_HISTORICO: Record<string, string> = {
  CRIADA: "CRIADA",
  EDITADA: "EDITADA",
  ITENS_EDITADOS: "ITENS AJUSTADOS NA SEPARAÇÃO",
  TERMO_ACEITO: "TERMO DE RECEBIMENTO ACEITO",
  RUPTURA_PARCIAL: "RUPTURA PARCIAL",
  RUPTURA_TOTAL: "RUPTURA TOTAL",
  RUPTURA_GEROU_COMPLEMENTAR: "RUPTURA GEROU COMPLEMENTAR",
  AGUARDANDO: "MANTIDA AGUARDANDO",
  IMPRESSO: "IMPRESSA",
  EXPORTADO: "PDF EXPORTADO",
  LANCADA_NO_TOTVS: "LANÇADA NO TOTVS",
  LANCAMENTO_DESFEITO: "LANÇAMENTO DESFEITO",
  DEVOLUCAO: "DEVOLUÇÃO AO ALMOXARIFADO",
  DEVOLUCAO_DESFEITA: "DEVOLUÇÃO DESFEITA",
  ITEM_INCLUIDO_APOS_ENTREGA: "ITEM ADICIONADO DEPOIS DA ENTREGA",
  OBSERVACAO_EDITADA: "OBSERVAÇÃO EDITADA",
  CHURRASCO_VOLTA_CONTADA: "VOLTA DO EVENTO CONTADA",
  CHURRASCO_VOLTA_REABERTA: "CONTAGEM DA VOLTA REABERTA",
};

/** Motivos que mais se repetem: um toque preenche, e dá para editar depois. */
// Sem travessão: o motivo vai para o PDF, e a fonte padrão dele não tem o "—".
const MOTIVOS_DEVOLUCAO = [
  "Volta do evento",
  "Excesso, recolhido no setor",
  "Entregue errado",
  "Avaria ou não serviu",
];

const rotuloDoHistorico = (acao: string): string => {
  if (acao.startsWith("STATUS_ALTERADO_")) {
    return `STATUS: ${acao.replace("STATUS_ALTERADO_", "").replace(/_/g, " ")}`;
  }
  return ROTULOS_HISTORICO[acao] || acao.replace(/_/g, " ");
};

/** Faixa que liga a requisição à sua origem ou à sua complementar. */
const VinculoRequisicao = ({
  texto,
  rotuloBotao,
  onAbrir,
}: {
  texto: React.ReactNode;
  rotuloBotao: string;
  onAbrir: () => void;
}) => (
  <div className="bg-slate-100 hover:bg-slate-200 border border-slate-200/80 text-slate-800 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all shadow-lg shadow-slate-200/50">
    <div className="flex items-center gap-2.5">
      <span className="flex h-3 w-3 relative shrink-0">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal-400 opacity-75"></span>
        <span className="relative inline-flex rounded-full h-3 w-3 bg-teal-500"></span>
      </span>
      <p className="text-sm font-semibold text-slate-700">{texto}</p>
    </div>
    <Button
      size="sm"
      variant="outline"
      className="h-8 bg-white hover:bg-teal-50 hover:text-teal-900 border-slate-300 font-bold self-start sm:self-auto shrink-0 shadow-xs"
      onClick={onAbrir}
    >
      {rotuloBotao}
    </Button>
  </div>
);

export default function DetalheRequisicao() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [req, setReq] = useState<Requisicao | null>(null);
  const [historico, setHistorico] = useState<Historico[]>([]);
  const [devolucoes, setDevolucoes] = useState<Devolucao[]>([]);
  // Churrasco (AJUSTE_11): a ficha do evento, quando esta requisição é um.
  const [churrasco, setChurrasco] = useState<Churrasco | null>(null);
  // Evento (AJUSTE_15): jantar ou buffet, com os cortes e as gramas por PAX.
  const [evento, setEvento] = useState<Evento | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [rel, setRel] = useState<{ original?: { id: string, codigo: number }, complementar?: { id: string, codigo: number } } | null>(null);

  useEffect(() => {
    if (!id) return;

    // "Abrir Original" / "Abrir Complemento" trocam de requisição sem desmontar
    // esta tela. Sem zerar aqui, a requisição nova aparecia por um instante com
    // os dados da anterior — e dava para tocar num botão da requisição errada.
    setLoading(true);
    setReq(null);
    setHistorico([]);
    setDevolucoes([]);
    setChurrasco(null);
    setEvento(null);
    setRel(null);

    carregarDetalhes(id);

    // Finalizar uma requisição escreve em 3 tabelas de uma vez; sem o atraso
    // curto abaixo, a tela recarregava tudo 3 ou mais vezes seguidas.
    let timer: ReturnType<typeof setTimeout> | null = null;
    const recarregarComAtraso = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => carregarDetalhes(id), 300);
    };

    const channel = supabase
      .channel(`detalhes-${id}-${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "requisicoes", filter: `id=eq.${id}` },
        recarregarComAtraso
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "requisicao_itens", filter: `requisicao_id=eq.${id}` },
        recarregarComAtraso
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "historico", filter: `requisicao_id=eq.${id}` },
        recarregarComAtraso
      )
      .subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [id]);

  const carregarDetalhes = async (reqId: string) => {
    try {
      const data = await getRequisicao(reqId);
      setReq(data);
      // As assinaturas vêm SEMPRE da requisição carregada. Antes só eram lidas
      // "se ainda não houvesse uma na tela": ao ir de uma requisição para outra
      // pelos botões de vínculo, a tela guardava as da anterior e o PDF da nova
      // saía com a assinatura de outra entrega.
      // O estado da navegação só cobre o instante logo após finalizar, caso a
      // gravação no banco tenha falhado e a pessoa precise imprimir mesmo assim.
      setSignatureRecebedorBase64(
        data?.assinatura_solicitante || location.state?.assinaturaSolicitante || null,
      );
      setSignatureConferenteBase64(
        data?.assinatura_almoxarifado || location.state?.assinaturaAlmoxarifado || null,
      );
      const [hist, devs, churr, ev] = await Promise.all([
        getHistorico(reqId), getDevolucoes(reqId), getChurrasco(reqId), getEvento(reqId),
      ]);
      setHistorico(hist);
      setDevolucoes(devs);
      setChurrasco(churr);
      setEvento(ev);

      // Vínculos: uma requisição pode ser complementar de outra E ter gerado a
      // sua própria complementar (ruptura em cima de ruptura). Antes só um dos
      // dois lados aparecia e o outro ficava invisível.
      const [original, comp] = await Promise.all([
        data?.requisicao_origem_id
          ? getRequisicaoOriginal(data.requisicao_origem_id)
          : Promise.resolve(null),
        getRequisicaoComplementar(reqId),
      ]);

      const vinculos: { original?: { id: string, codigo: number }, complementar?: { id: string, codigo: number } } = {};
      if (original) vinculos.original = { id: original.id, codigo: original.codigo_requisicao || 0 };
      if (comp) vinculos.complementar = { id: comp.id, codigo: comp.codigo_requisicao || 0 };
      setRel(Object.keys(vinculos).length > 0 ? vinculos : null);
    } catch (e: any) {
      toast.error("Erro ao carregar requisição");
    } finally {
      setLoading(false);
    }
  };

  const location = useLocation();
  const [signatureRecebedorBase64, setSignatureRecebedorBase64] = useState<string | null>(location.state?.assinaturaSolicitante || null);
  const [signatureConferenteBase64, setSignatureConferenteBase64] = useState<string | null>(location.state?.assinaturaAlmoxarifado || null);

  // Logo depois de finalizar a separação. O passo seguinte é LANÇAR no TOTVS
  // (imprimir só vem depois), mas a requisição ainda está carregando aqui —
  // então só marca, e o efeito abaixo decide quando ela chegar.
  const [aposFinalizar, setAposFinalizar] = useState(false);
  useEffect(() => {
    if (location.state?.showPrintModal) {
      setAposFinalizar(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  
  const finalizacaoHist = historico.find(h =>
    h.acao.includes('FINALIZADA') ||
    h.acao.includes('RUPTURA_PARCIAL') ||
    h.acao.includes('RUPTURA_TOTAL') ||
    h.acao === 'CONFERÊNCIA_FINALIZADA'
  );

  // No TOTVS a data é a da saída do material, não a do pedido: uma requisição
  // que ficou aguardando entra no dia em que foi finalizada.
  const dataDaEntrega = finalizacaoHist?.created_at ?? req?.termo_aceito_em ?? req?.created_at ?? "";

  // A consulta principal não traz o conferente (não há join para conferente_id),
  // então buscamos o nome à parte; se a coluna não existir, cai no histórico.
  const [conferenteNomeDb, setConferenteNomeDb] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    if (req?.conferente_id) {
      getUsuarioNome(req.conferente_id).then(nome => {
        if (ativo) setConferenteNomeDb(nome);
      });
    } else {
      setConferenteNomeDb(null);
    }
    return () => { ativo = false; };
  }, [req?.conferente_id]);

  const conferenteNome =
    req?.conferente?.nome || conferenteNomeDb || finalizacaoHist?.usuario?.nome;

  // Quem lançou no TOTVS: aparece no detalhe e no comprovante impresso.
  const [lancadoPorNome, setLancadoPorNome] = useState<string | null>(null);
  useEffect(() => {
    let ativo = true;
    if (req?.lancado && req.lancado_por) {
      getUsuarioNome(req.lancado_por).then((nome) => {
        if (ativo) setLancadoPorNome(nome);
      });
    } else {
      setLancadoPorNome(null);
    }
    return () => { ativo = false; };
  }, [req?.lancado, req?.lancado_por]);

  /** Entregue e ainda não lançada: a impressão espera o lançamento. */
  const aguardaLancamento = !!req && precisaLancar(req.status) && !req.lancado;
  // Churrasco: em que passo está. Entregue e sem a volta contada, o
  // lançamento fica travado (o banco também recusa, AJUSTE_11).
  const etapaChurrasco = req && churrasco ? etapaDoChurrasco(req.status, req.lancado, churrasco.volta_conferida_em) : null;
  const aguardaVolta = etapaChurrasco === "VOLTA";
  const abrirLancamento = () => {
    if (aguardaVolta) {
      toast.info("Churrasco: conte a volta das carnes e bebidas antes de lançar.");
      return;
    }
    setShowLancamento(true);
  };

  const handleStartSeparacao = async () => {
    if (!req || !user) return;
    setUpdating(true);
    try {
      // A trava é decidida no banco (condicional + TTL), então dois conferentes
      // clicando ao mesmo tempo não entram os dois na separação.
      const trava = await lockRequisicao(req.id, user.id);
      if (!trava.ok) {
        toast.error("Esta requisição já está sendo separada por outro operador.");
        await carregarDetalhes(req.id);
        return;
      }

      // Marca SEPARANDO antes de navegar, para a lista de todo mundo refletir.
      if (req.status === "PENDENTE") {
        try {
          await updateRequisicaoStatus(req.id, "SEPARANDO", user.id);
        } catch (e) {
          console.error("Falha ao marcar status SEPARANDO:", e);
        }
      }

      navigate(`/requisicoes/${req.id}/separacao`);
    } catch (e: any) {
      console.error("Error in handleStartSeparacao:", e);
      toast.error(`Erro ao acessar separação: ${e?.message || 'Erro desconhecido'}`);
    } finally {
      setUpdating(false);
    }
  };

  const handleStatusChange = async (novoStatus: string) => {
    if (!req || !user) return;

    setUpdating(true);
    try {
      await updateRequisicaoStatus(req.id, novoStatus, user.id);
      toast.success(`Status alterado para ${novoStatus}`);
      if (novoStatus === 'CANCELADA') playSound('cancel');
      await carregarDetalhes(req.id);
    } catch (e: any) {
      toast.error("Erro ao atualizar status");
    } finally {
      setUpdating(false);
    }
  };

  // Comprovante da entrega (WhatsApp): imagem com tudo + fotos, e um texto
  // curto de legenda. Não espera o TOTVS e não grava nada.
  const [showCompartilhar, setShowCompartilhar] = useState(false);
  const [showResumo, setShowResumo] = useState(false);
  // Etiqueta A4 para a caixa (destino, quando, conteúdo). Não grava nada.
  const [showEtiqueta, setShowEtiqueta] = useState(false);
  const dadosEtiqueta = (): DadosEtiqueta | null => {
    if (!req) return null;
    const separou = req.status !== "PENDENTE";
    // O mesmo item em mais de uma linha (ex.: item a mais depois da entrega)
    // vira uma linha só, somada: na caixa é uma coisa só.
    const somados = new Map<string, { nome: string; qtd: number; und: string }>();
    for (const i of req.itens || []) {
      const usarSeparado = separou && i.quantidade_separada != null;
      const qtd = usarSeparado ? Number(i.quantidade_separada ?? 0) : Number(i.quantidade ?? 0);
      if (!(qtd > 0)) continue; // não foi na caixa
      const und = usarSeparado ? unidadeEntregue(i) : unidadeDoItem(i);
      const chave = `${i.item_id}|${und}`;
      const ja = somados.get(chave);
      if (ja) ja.qtd += qtd;
      else somados.set(chave, { nome: formatItemName(i.item?.nome), qtd, und });
    }
    const itens = [...somados.values()].map((s) => ({ nome: s.nome, qtd: `${formatarQtd(Math.round(s.qtd * 1000) / 1000)} ${s.und}` }));
    // Informações da requisição (cliente, empresa...) sem o texto automático
    // que o app escreve no evento/churrasco (já está no destino e no "quando").
    let info = infoDaObservacao(req.observacao, [/^(Churrasco|Jantar|Buffet|Evento):/i]);
    let destino = churrasco
      ? tituloDoEvento({ empresa: churrasco.empresa })
      : evento
        ? tituloDoEvento({ tipo: rotuloDoTipo(evento.tipo), empresa: evento.nome })
        : req.departamento || "";
    // Pedido do próprio almoxarifado (ex.: carne de buffet lançada à mão):
    // o destino de verdade está na observação, na primeira linha.
    if (!churrasco && !evento && /almox/i.test(destino) && info) {
      const [primeira, ...resto] = info.split("\n");
      destino = primeira;
      info = resto.join("\n");
    }
    const ev = churrasco || evento;
    const uso = ev ? textoDoUso(ev.data_evento, ev.horario, ev.pax) : "";
    return {
      destino,
      info: ev ? semRepetir(info, `${destino} ${uso}`) : info,
      uso,
      codigo: req.codigo_requisicao,
      itens,
      refrigerado: pareceRefrigerado(itens.map((i) => i.nome)),
      rodape: `Almoxarifado Castelo Inn · ${req.usuario?.nome ? `para ${req.usuario.nome} · ` : ""}impresso em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}`,
    };
  };
  const dadosComprovante = (): DadosComprovante | null =>
    req
      ? {
          codigo: req.codigo_requisicao,
          departamento: req.departamento,
          pedidoEm: req.created_at,
          observacao: textoDaObservacao(req.observacao) || null,
          entregueEm: finalizacaoHist?.created_at ?? req.termo_aceito_em ?? null,
          entregouNome: conferenteNome || null,
          recebeuNome: req.usuario?.nome || null,
          recebeuEm: req.termo_aceito_em ?? null,
          evento: churrasco
            ? { empresa: churrasco.empresa, data: churrasco.data_evento, horario: churrasco.horario, pax: churrasco.pax }
            : evento
              ? {
                  tipo: rotuloDoTipo(evento.tipo),
                  empresa: evento.nome,
                  data: evento.data_evento, horario: evento.horario, pax: evento.pax,
                }
              : null,
          itens: (req.itens || []).map((i) => {
            const qtd = Number(i.quantidade_separada ?? 0);
            return {
              nome: formatItemName(i.item?.nome),
              qtd,
              texto: `${formatarQtd(qtd)} ${unidadeEntregue(i)}`,
              pedido: `${formatarQtd(i.quantidade)} ${unidadeDoItem(i)}`,
            };
          }),
        }
      : null;
  // Resumo do churrasco: só com a volta contada (antes, o que sobrou não se sabe).
  const dadosResumo = () => {
    if (!req || !churrasco || !foiEntregue(req.status) || !(churrasco.volta_conferida_em || req.lancado)) return null;
    const dados = resumirChurrasco(
      {
        codigo: req.codigo_requisicao, empresa: churrasco.empresa,
        data: churrasco.data_evento, horario: churrasco.horario, pax: churrasco.pax,
      },
      (req.itens || []).map((l) => ({
        item_id: l.item_id,
        nomeCadastro: l.item?.nome,
        nome: formatItemName(l.item?.nome),
        unidade: unidadeEntregue(l),
        foi: Number(l.quantidade_separada ?? 0),
        sobrou: quantidadeDevolvida(l),
      })),
      churrasco.grupos,
    );
    return { dados, texto: textoDoResumo(dados), nomeArquivo: `Resumo_Churrasco_REQ_${req.codigo_requisicao ?? req.id.slice(0, 5)}` };
  };
  const comoDataUrl = async (s: string | null) => {
    if (!s) return null;
    if (s.startsWith("http")) return (await fetchImageAsBase64(s)) || null;
    return s.startsWith("data:image") ? s : `data:image/png;base64,${s}`;
  };
  const carregarDadosImagem = async (): Promise<DadosImagem> => {
    const d = dadosComprovante()!;
    const [assinaturaEntregou, assinaturaRecebeu] = await Promise.all([
      comoDataUrl(signatureConferenteBase64),
      comoDataUrl(signatureRecebedorBase64),
    ]);
    const statusTexto =
      req?.status === "RUPTURA_TOTAL" ? "Não entregue" : req?.status === "RUPTURA_PARCIAL" ? "Entregue com falta" : "Entregue";
    return { ...d, statusTexto, assinaturaEntregou, assinaturaRecebeu, geradoPor: user?.nome || null };
  };

  const exportPDF = async (mode: 'download' | 'print' = 'download') => {
    if (!req) return;
    if (user?.perfil !== "ALMOXARIFADO") return;
    // Regra da operação: o comprovante só sai depois do lançamento no TOTVS.
    if (aguardaLancamento) {
      toast.info("Lance no TOTVS antes de imprimir.");
      abrirLancamento();
      return;
    }
    setIsExporting(true);
    try {
    // A biblioteca de PDF (jsPDF + html2canvas) pesa quase 400 kB e só é usada
    // aqui: carregar sob demanda evita empurrá-la para o celular de quem só
    // consulta a requisição.
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);

    // Sem compressão, as duas assinaturas entravam como imagem crua e um
    // comprovante de uma página passava de 2 MB.
    const doc = new jsPDF({ compress: true });

    // Pedido e entregue cada um com a sua unidade: "5 UN" pedido, "6,2 KG" entregue.
    // Com devolução, "Entregue" é o que ficou (bate com o TOTVS), marcado com
    // "*"; a nota abaixo da tabela diz quanto saiu e quanto voltou.
    const head = [["Item", "Solicitado", "Entregue", "Conferência"]];
    const body = req.itens?.map((i) => [
      formatItemName(i.item?.nome),
      `${formatarQtd(i.quantidade)} ${unidadeDoItem(i)}`,
      i.quantidade_separada !== undefined && i.quantidade_separada !== null
        ? `${formatarQtd(quantidadeQueSaiu(i))} ${unidadeEntregue(i)}${quantidadeDevolvida(i) > 0 ? " *" : ""}`
        : "",
      (req.status === 'FINALIZADA' || req.status === 'RUPTURA_PARCIAL' || req.status === 'RUPTURA_TOTAL' || signatureRecebedorBase64 || signatureConferenteBase64) ? "[X]" : ""
    ]) || [];

    const totalPagesExp = "{total_pages_count_string}";

    // Observação ANTES dos itens, numa caixa: é o aviso do setor, e no fim da
    // folha ninguém lia.
    const observacao = textoDaObservacao(req.observacao);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    const linhasObs: string[] = observacao ? doc.splitTextToSize(observacao, 174) : [];
    let inicioDaTabela = 45;
    if (linhasObs.length > 0) {
      const topo = 39;
      const altura = 9 + linhasObs.length * 4;
      doc.setFillColor(255, 248, 225);
      doc.setDrawColor(217, 160, 40);
      doc.setLineWidth(0.4);
      doc.rect(14, topo, 182, altura, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text("OBSERVAÇÃO", 17, topo + 5);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(linhasObs, 17, topo + 9.5);
      inicioDaTabela = topo + altura + 5;
    }

    autoTable(doc, {
      startY: inicioDaTabela,
      // Da 2ª página em diante a tabela começa abaixo do cabeçalho (que é
      // redesenhado em toda página); antes ela subia por cima dele.
      margin: { top: 40 },
      head,
      body,
      theme: 'grid',
      headStyles: { 
        fillColor: [240, 240, 240],
        textColor: 0,
        fontStyle: 'bold',
        halign: 'center',
        lineWidth: 0.1,
        lineColor: [200, 200, 200]
      },
      columnStyles: {
        0: { halign: 'left', cellWidth: 'auto' }, // Item
        1: { halign: 'center', cellWidth: 32 }, // Solicitado (qtd + unidade)
        2: { halign: 'center', cellWidth: 32 }, // Entregue (qtd + unidade)
        3: { halign: 'center', cellWidth: 25 }  // Conferência
      },
      styles: { 
        fontSize: 9,
        cellPadding: 1.5,
        valign: 'middle',
        lineColor: [200, 200, 200],
        lineWidth: 0.1,
        textColor: 0
      },
      alternateRowStyles: { fillColor: [255, 255, 255] },
      didDrawPage: (data) => {
        // Cabeçalho (em todas as páginas)
        doc.setFontSize(14);
        doc.setFont("helvetica", "bold");
        doc.text("Castelo Inn", 14, 15);
        
        doc.setFontSize(12);
        doc.text("REQUISIÇÃO DE ALMOXARIFADO", 14, 22);
        
        // Dados de Destaque
        doc.setFontSize(13);
        doc.setFont("helvetica", "bold");
        doc.text(`REQ #${req.codigo_requisicao || "---"}`, 196, 15, { align: "right" });
        
        doc.setFontSize(11);
        doc.text(`DEPTO: ${req.departamento?.toUpperCase() || ""}`, 196, 22, { align: "right" });
        
        doc.setFontSize(10);
        doc.text(`DATA: ${format(new Date(req.created_at), "dd/MM/yyyy HH:mm")}`, 196, 28, { align: "right" });
        
        doc.setFontSize(9);
        doc.setFont("helvetica", "normal");
        
        doc.text(`Solicitante: ${req.usuario?.nome || "---"}`, 14, 32);
        
        doc.setDrawColor(200, 200, 200);
        doc.setLineWidth(0.5);
        doc.line(14, 36, 196, 36);
        
        // Rodapé (em todas as páginas)
        const pageCurrent = data.pageNumber;
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        
        doc.text("Documento emitido automaticamente pelo Sistema Castelo Inn.", 14, 285);
        doc.text(`Emitido em: ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}`, 14, 290);
        
        doc.text(`Página ${pageCurrent} de ${totalPagesExp}`, 196, 290, { align: "right" });
        doc.setTextColor(0, 0, 0); // reset
      }
    });

    let finalY = (doc as any).lastAutoTable.finalY + 8;

    // Devoluções ao almoxarifado: o papel assinado dizia "5 KG"; aqui fica
    // registrado que 1,2 KG voltou, quando, com quem e por quê.
    const devolucoesAtivas = devolucoes.filter((d) => !d.desfeita_em);
    if (devolucoesAtivas.length > 0) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.text("* Devoluções ao almoxarifado depois da entrega:", 14, finalY);
      finalY += 4.5;
      doc.setFont("helvetica", "normal");
      for (const d of devolucoesAtivas) {
        const linha = req.itens?.find((l) => l.id === d.requisicao_item_id);
        const texto =
          `${formatItemName(linha?.item?.nome)}: entregue ${formatarQtd(linha?.quantidade_separada)} ${d.unidade}, ` +
          `voltou ${formatarQtd(d.quantidade)} ${d.unidade} em ${format(new Date(d.created_at), "dd/MM/yyyy 'às' HH:mm")}` +
          ` (${d.usuario?.nome || "---"}). Motivo: ${d.motivo}`;
        const partes = doc.splitTextToSize(texto, 180);
        if (finalY + partes.length * 4 > 270) {
          doc.addPage();
          finalY = 45;
        }
        doc.text(partes, 14, finalY);
        finalY += partes.length * 4 + 1;
      }
      finalY += 4;
    }

    // Quem lançou no TOTVS e quem imprimiu: o papel diz de quem cobrar.
    const nomeDeQuemLancou =
      lancadoPorNome || (req.lancado && req.lancado_por ? await getUsuarioNome(req.lancado_por) : null);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    if (req.lancado) {
      doc.text(
        `Lançado no TOTVS por: ${nomeDeQuemLancou || "---"}` +
          (req.lancado_em ? ` em ${format(new Date(req.lancado_em), "dd/MM/yyyy 'às' HH:mm")}` : ""),
        14,
        finalY,
      );
      finalY += 5;
    }
    doc.text(
      `${mode === "print" ? "Impresso" : "PDF gerado"} por: ${user?.nome || "---"} em ${format(new Date(), "dd/MM/yyyy 'às' HH:mm")}`,
      14,
      finalY,
    );
    finalY += 9;

    // A observação foi para o topo, antes da tabela.

    // Termo de recebimento + assinaturas (somente na última página)
    const alturaTermo = req.termo_aceito_em ? 24 : 0;
    if (finalY + alturaTermo > 240) {
       doc.addPage();
       finalY = 45;
    }

    // Declaração aceita pelo solicitante antes de assinar. Sem ela, o PDF
    // mostrava só um rabisco, sem dizer com o que a pessoa concordou.
    if (req.termo_aceito_em) {
      doc.setFillColor(245, 245, 245);
      doc.setDrawColor(200, 200, 200);
      doc.setLineWidth(0.1);
      doc.rect(14, finalY, 182, 20, "FD");

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8);
      doc.text(TERMO_TITULO.toUpperCase(), 17, finalY + 5);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(7.5);
      doc.text(doc.splitTextToSize(TERMO_RESUMO_PDF, 176), 17, finalY + 9.5);

      doc.setFont("helvetica", "bold");
      doc.text(
        `Aceito por ${req.usuario?.nome || "solicitante"} em ` +
          `${format(new Date(req.termo_aceito_em), "dd/MM/yyyy 'às' HH:mm")}` +
          `${req.termo_versao ? `  (versão ${req.termo_versao})` : ""}`,
        17,
        finalY + 17.5,
      );

      finalY += 24;
    }

    finalY += 20;
    doc.setDrawColor(150, 150, 150);
    doc.setLineWidth(0.1);


    let confBase64 = signatureConferenteBase64;
    let recBase64 = signatureRecebedorBase64;
    
    if (confBase64 && confBase64.startsWith('http')) {
       confBase64 = await fetchImageAsBase64(confBase64);
    } else if (confBase64 && !confBase64.startsWith('data:image')) {
       confBase64 = `data:image/png;base64,${confBase64}`;
    }
    
    if (recBase64 && recBase64.startsWith('http')) {
       recBase64 = await fetchImageAsBase64(recBase64);
    } else if (recBase64 && !recBase64.startsWith('data:image')) {
       recBase64 = `data:image/png;base64,${recBase64}`;
    }

    if (confBase64) {
      doc.addImage(confBase64, "PNG", 40, finalY - 15, 40, 15);
    }
    doc.line(30, finalY, 90, finalY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("ALMOXARIFADO", 60, finalY + 4, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text("(quem entregou)", 60, finalY + 8, { align: "center" });
    if (conferenteNome) {
      doc.setFontSize(8);
      doc.text(conferenteNome, 60, finalY + 12, { align: "center" });
    }

    if (recBase64) {
      doc.addImage(recBase64, "PNG", 130, finalY - 15, 40, 15);
    }
    doc.line(120, finalY, 180, finalY);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("SOLICITANTE", 150, finalY + 4, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7);
    doc.text("(quem recebeu)", 150, finalY + 8, { align: "center" });
    if (req.usuario?.nome) {
      doc.setFontSize(8);
      doc.text(req.usuario.nome, 150, finalY + 12, { align: "center" });
    }

    if (typeof doc.putTotalPages === 'function') {
        doc.putTotalPages(totalPagesExp);
    }

    if (mode === 'print') {
      imprimirPdf(doc);
    } else {
      doc.save(`Requisicao_${req.codigo_requisicao || req.id.substring(0, 5)}.pdf`);
    }

    if (user) {
      try {
        const updatePayload = mode === "print" ? { impresso: true } : { exportado: true };
        await updateRequisicaoInfo(req.id, updatePayload);
        await addHistorico(req.id, mode === "print" ? "IMPRESSO" : "EXPORTADO", user.id, `Requisição ${mode === "print" ? "impressa" : "exportada"}`);
        carregarDetalhes(req.id);
      } catch (e) {
        console.error(e);
      }
    }
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = async () => {
    if (user?.perfil !== "ALMOXARIFADO") return;
    await exportPDF('print');
  };




  const [showPrintModal, setShowPrintModal] = React.useState(false);
  // Cancelar é irreversível e não tinha nenhuma confirmação: um toque errado
  // no celular matava o pedido.
  const [confirmarCancelamento, setConfirmarCancelamento] = React.useState(false);
  // Lançamento no TOTVS: a requisição só sai do radar depois de lançada.
  const [showLancamento, setShowLancamento] = React.useState(false);
  // A calculadora do lançamento lembra se ficou aberta: quem usa, usa em
  // toda requisição, e não precisa abrir de novo a cada uma.
  const [calculadoraAberta, setCalculadoraAberta] = React.useState(() => {
    try {
      return localStorage.getItem("calculadora_aberta") === "1";
    } catch {
      return false;
    }
  });
  // "Onde estou no lançamento": itens já digitados no TOTVS, marcados um a um
  // na janela. Ficam guardados por requisição neste aparelho (fechar a janela
  // ou recarregar no meio não perde) e somem ao marcar como lançada.
  const chaveMarcas = (id: string) => `lancamento_marcas_${id}`;
  const [jaLancados, setJaLancados] = React.useState<Set<string>>(new Set());
  // Cópia sempre atual das marcas, para toques seguidos não partirem de um
  // valor velho.
  const marcasAtuais = React.useRef<Set<string>>(new Set());
  const linhaDoLancamento = React.useRef<Record<string, HTMLButtonElement | null>>({});
  /** Troca as marcas na tela, na cópia atual e no armazenamento do aparelho. */
  const aplicarMarcas = (reqId: string, marcas: Set<string>, guardar = true) => {
    marcasAtuais.current = marcas;
    setJaLancados(marcas);
    if (!guardar) return;
    try {
      if (marcas.size === 0) localStorage.removeItem(chaveMarcas(reqId));
      else localStorage.setItem(chaveMarcas(reqId), JSON.stringify([...marcas]));
    } catch {
      /* sem armazenamento: as marcas só não sobrevivem a fechar a janela */
    }
  };
  React.useEffect(() => {
    if (!id) return;
    let salvas: string[] = [];
    try {
      const lido = JSON.parse(localStorage.getItem(chaveMarcas(id)) || "[]");
      if (Array.isArray(lido)) salvas = lido;
    } catch {
      /* armazenamento indisponível ou corrompido: começa sem marcas */
    }
    aplicarMarcas(id, new Set(salvas), false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  const alternarCalculadora = (aberta: boolean) => {
    setCalculadoraAberta(aberta);
    try {
      localStorage.setItem("calculadora_aberta", aberta ? "1" : "0");
    } catch {
      /* sem armazenamento: só não lembra */
    }
  };

  // Recém-finalizada: só confirma que deu certo. Lançar no TOTVS e imprimir
  // ficam para depois, quando der tempo — na operação real ninguém lança na
  // hora da entrega.
  const [showFinalizada, setShowFinalizada] = React.useState(false);
  useEffect(() => {
    if (!aposFinalizar || !req) return;
    setAposFinalizar(false);
    setShowFinalizada(true);
  }, [aposFinalizar, req]);

  const handleMarcarLancada = async () => {
    if (!req || !user) return;
    setUpdating(true);
    try {
      await marcarRequisicaoLancada(req.id, user.id);
      playSound('notification');
      toast.success(`REQ #${req.codigo_requisicao} marcada como lançada no TOTVS.`);
      // Lançada: as marcas de "onde estou" já não servem.
      aplicarMarcas(req.id, new Set());
      setShowLancamento(false);
      await carregarDetalhes(req.id);
      // Lançou: agora sim, oferece imprimir o comprovante.
      setShowPrintModal(true);
    } catch (e: any) {
      toast.error(`Não foi possível marcar como lançada: ${e?.message || "erro de comunicação"}`);
    } finally {
      setUpdating(false);
    }
  };

  // Item entregue que não estava no pedido (entregue e ainda não lançada).
  const [showAdicionarItem, setShowAdicionarItem] = React.useState(false);

  // Devolução ao almoxarifado: mandou a mais e buscou de volta no setor.
  const [showDevolucao, setShowDevolucao] = React.useState(false);
  // Quanto voltou de cada linha (texto digitado), todas de uma vez: na volta
  // de um evento são dezenas de bebidas, e uma janela por item era gambiarra.
  const [devVoltou, setDevVoltou] = React.useState<Record<string, string>>({});
  const [devMotivo, setDevMotivo] = React.useState("");
  const [desfazendo, setDesfazendo] = React.useState<Devolucao | null>(null);

  // Volta do churrasco: a mesma janela, só com carnes e bebidas, e no fim marca a
  // volta como contada (libera o lançamento). Pode concluir sem nada voltar.
  const [modoVolta, setModoVolta] = React.useState(false);

  const abrirDevolucao = (volta = false) => {
    setDevVoltou({});
    setModoVolta(volta);
    setDevMotivo(volta ? "Volta do evento" : "");
    setShowDevolucao(true);
  };

  const handleReabrirVolta = async () => {
    if (!req || !user) return;
    setUpdating(true);
    try {
      await marcarVoltaChurrasco(req.id, user.id, false);
      toast.info("Contagem reaberta.");
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível reabrir a contagem.");
    } finally {
      await carregarDetalhes(req.id);
      setUpdating(false);
    }
  };

  const handleRegistrarDevolucao = async (aRegistrar: { id: string; quantidade: number }[]) => {
    if (!req || !user || (aRegistrar.length === 0 && !modoVolta)) return;
    setUpdating(true);
    let feitas = 0;
    try {
      // Uma de cada vez: cada devolução é conferida no banco (AJUSTE_06). Se
      // uma falhar, as anteriores ficam e a mensagem diz quantas entraram.
      for (const d of aRegistrar) {
        await registrarDevolucao(user.id, d.id, d.quantidade, devMotivo);
        feitas++;
      }
      if (modoVolta) {
        await marcarVoltaChurrasco(req.id, user.id, true);
        toast.success(
          feitas === 0
            ? "Volta contada: nada voltou. Já pode lançar no TOTVS."
            : `Volta contada (${feitas} ${feitas === 1 ? "item voltou" : "itens voltaram"}). Já pode lançar no TOTVS.`,
        );
      } else {
        toast.success(
          feitas === 1
            ? "Devolução registrada."
            : `${feitas} devoluções registradas. O lançamento já mostra só o que ficou.`,
        );
      }
      setShowDevolucao(false);
    } catch (e: any) {
      const motivo = e?.message || "Não foi possível registrar a devolução.";
      toast.error(feitas > 0 ? `${feitas} de ${aRegistrar.length} registradas. Parou em: ${motivo}` : motivo);
      // As que entraram saem da janela: dá para corrigir e tentar o resto.
      if (feitas > 0) {
        const entraram = new Set(aRegistrar.slice(0, feitas).map((d) => d.id));
        setDevVoltou((v) => Object.fromEntries(Object.entries(v).filter(([id]) => !entraram.has(id))));
      }
    } finally {
      await carregarDetalhes(req.id);
      setUpdating(false);
    }
  };

  const handleDesfazerDevolucao = async () => {
    if (!req || !user || !desfazendo) return;
    setUpdating(true);
    try {
      await desfazerDevolucao(user.id, desfazendo.id);
      toast.info("Devolução desfeita.");
      setDesfazendo(null);
      await carregarDetalhes(req.id);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível desfazer a devolução.");
    } finally {
      setUpdating(false);
    }
  };

  // Observação editável quando quiser. O histórico guarda o antes e o depois,
  // para ninguém ficar sem saber o que estava escrito.
  const handleSalvarObservacao = async (texto: string) => {
    if (!req || !user) return;
    const antes = (req.observacao || "").trim();
    try {
      await updateRequisicaoInfo(req.id, { observacao: texto });
      await addHistorico(
        req.id,
        "OBSERVACAO_EDITADA",
        user.id,
        `Antes: ${antes || "(sem observação)"}\nAgora: ${texto || "(sem observação)"}`,
      );
      toast.success(texto ? "Observação salva." : "Observação removida.");
      await carregarDetalhes(req.id);
    } catch (e: any) {
      toast.error(`Não foi possível salvar a observação: ${e?.message || "erro de comunicação"}`);
      throw e;
    }
  };

  const handleDesfazerLancamento = async () => {
    if (!req || !user) return;
    setUpdating(true);
    try {
      await desfazerLancamento(req.id, user.id);
      toast.info("Marcação de lançado desfeita.");
      setShowLancamento(false);
      await carregarDetalhes(req.id);
    } catch (e: any) {
      toast.error(`Não foi possível desfazer: ${e?.message || "erro de comunicação"}`);
    } finally {
      setUpdating(false);
    }
  };


  if (loading)
    return (
      <div className="text-center py-10 text-slate-700">
        Carregando detalhes...
      </div>
    );
  // Com o app instalado não existe botão "voltar" do navegador (no iPhone,
  // nenhum): sem o botão aqui, a pessoa ficava presa nesta mensagem.
  if (!req)
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <p className="font-bold text-slate-800">Requisição não encontrada.</p>
        <p className="text-sm text-slate-600">Ela pode ter sido apagada, ou o link está incompleto.</p>
        <Button variant="outline" onClick={() => navigate("/requisicoes")} className="font-bold">
          Ver requisições
        </Button>
      </div>
    );

  const ehDono = !!user && req.usuario_id === user.id;
  const ehAlmoxarifado = user?.perfil === "ALMOXARIFADO";

  // Um solicitante só enxerga as próprias requisições. A lista já filtra por
  // usuário, mas abrir a URL de outra pessoa direto trazia o pedido inteiro
  // de outro setor na tela.
  if (user?.perfil === "SOLICITANTE" && !ehDono) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <div className="w-14 h-14 rounded-full bg-orange-50 border border-orange-200 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-7 h-7 text-orange-500" />
        </div>
        <p className="font-bold text-slate-800">Esta requisição não é sua.</p>
        <p className="text-sm text-slate-600">
          Você só tem acesso às requisições que você mesmo criou.
        </p>
        <Button variant="outline" onClick={() => navigate("/requisicoes")} className="font-bold">
          Ver minhas requisições
        </Button>
      </div>
    );
  }

  const documentoFechado = req.impresso || req.exportado;

  const podeAlterarStatus =
    ehAlmoxarifado &&
    req.status !== "FINALIZADA" &&
    req.status !== "CANCELADA";

  // O solicitante pode desfazer o próprio pedido enquanto ninguém o pegou.
  // Antes ele precisava ligar para o almoxarifado para cancelar um engano.
  const podeCancelarComoDono =
    ehDono && !ehAlmoxarifado && req.status === "PENDENTE";


  const getImageUrl = (urlOrBase64: string) => {
    if (!urlOrBase64) return "";
    if (urlOrBase64.startsWith("http")) return urlOrBase64;
    if (urlOrBase64.startsWith("data:")) return urlOrBase64;
    return `data:image/png;base64,${urlOrBase64}`;
  };

    const podeEditarItens = user?.perfil !== "SOLICITANTE" && !documentoFechado;
  const isPendenteOuSeparando = req.status === "PENDENTE" || req.status === "SEPARANDO" || req.status === "AGUARDANDO";

  const podeExportarEImprimir = (user?.perfil === "ALMOXARIFADO") && !isPendenteOuSeparando;

  // Etiqueta da caixa: do pedido até depois da entrega (cancelada, não).
  const botaoEtiqueta = ehAlmoxarifado && req && req.status !== "CANCELADA" && (req.itens || []).length > 0 ? (
    <button
      type="button"
      onClick={() => setShowEtiqueta(true)}
      title="Imprimir etiqueta A4 para a caixa (destino e conteúdo)"
      className="w-full sm:w-auto flex items-center justify-center gap-2 h-9 px-4 estreito:px-2 rounded-lg text-sm font-medium transition-colors border text-teal-900 hover:bg-slate-100 border-slate-300 bg-white"
    >
      <Tag className="h-4 w-4" /> Etiqueta
    </button>
  ) : null;

  // Só se lança no TOTVS o que foi de fato entregue: cancelada e ruptura total
  // (nada saiu) não entram. Já lançada continua acessível, para desfazer.
  const podeLancar = ehAlmoxarifado && (precisaLancar(req.status) || !!req.lancado);

  /** Linhas do jeito que o TOTVS precisa: material, quantidade que SAIU e a
   *  unidade em que saiu (pedido 5 UN, entregue 6,2 KG → lança 6,2 KG).
   *  Devolução ao almoxarifado já vem descontada (entregue 5, voltou 1,2 → 3,8). */
  const todasAsLinhas = (req.itens || []).map((linha) => {
    const separada = linha.quantidade_separada !== undefined && linha.quantidade_separada !== null;
    return {
      id: linha.id,
      nome: formatItemName(linha.item?.nome),
      quantidade: separada ? quantidadeQueSaiu(linha) : linha.quantidade,
      unidade: separada ? unidadeEntregue(linha) : unidadeDoItem(linha),
      entregou: separada && Number(linha.quantidade_separada) > 0,
      voltou: quantidadeDevolvida(linha),
    };
  });
  // Item que não saiu (entregue 0) não se lança: ele foi para a complementar.
  // Antes aparecia "PAPEL TOALHA — 0" na lista de lançamento.
  const linhasParaLancamento = todasAsLinhas.filter((l) => Number(l.quantidade) > 0);
  // Marcas de "já digitei no TOTVS" (só das linhas que ainda existem).
  const marcadosNoTotvs = linhasParaLancamento.filter((l) => jaLancados.has(l.id)).length;
  const proximaParaLancar = linhasParaLancamento.find((l) => !jaLancados.has(l.id));
  const marcarLinhaLancada = (linhaId: string) => {
    // Parte do valor mais recente (dois toques seguidos não se perdem).
    const novas = new Set(marcasAtuais.current);
    const marcou = !novas.has(linhaId);
    if (marcou) novas.add(linhaId);
    else novas.delete(linhaId);
    aplicarMarcas(req.id, novas);
    if (!marcou) return;
    // Leva o foco e a rolagem para a próxima a lançar: na volta do ALT+TAB ela
    // está à vista, e Espaço ou Enter já marca a seguinte.
    const proxima = linhasParaLancamento.find((l) => !novas.has(l.id));
    if (proxima) {
      const botao = linhaDoLancamento.current[proxima.id];
      botao?.focus({ preventScroll: true });
      botao?.scrollIntoView({ block: "nearest" });
    }
  };
  const foraDoLancamento = todasAsLinhas.filter((l) => Number(l.quantidade) <= 0);
  // Entregue e devolvido por inteiro: também fica de fora, mas não é falta.
  const linhasDevolvidasInteiras = foraDoLancamento.filter((l) => l.entregou).length;
  const linhasNaoEntregues = foraDoLancamento.length - linhasDevolvidasInteiras;
  const linhasComDevolucao = todasAsLinhas.filter((l) => l.voltou > 0).length;

  // Devolução: só o almoxarifado, só entregue e ainda não lançada, e só se
  // ainda há o que devolver. A regra de verdade está no banco (AJUSTE_06).
  // No churrasco voltam carnes e bebidas: hortifruti e outros são consumidos.
  // Na volta, carnes primeiro e bebidas depois (como se confere na cozinha).
  const linhasDevolviveis = (req.itens || [])
    .filter((l) => quantidadeQueSaiu(l) > 0 && (!churrasco || voltaDepoisDoEvento(grupoDoItem(churrasco.grupos, l.item_id, l.item?.nome))))
    .sort((a, b) =>
      !churrasco
        ? 0
        : Number(grupoDoItem(churrasco.grupos, a.item_id, a.item?.nome) !== "CARNE") -
          Number(grupoDoItem(churrasco.grupos, b.item_id, b.item?.nome) !== "CARNE"),
    );
  // Enquanto a volta do churrasco não foi contada, a devolução é pela ficha.
  const podeDevolver =
    ehAlmoxarifado && foiEntregue(req.status) && !req.lancado && linhasDevolviveis.length > 0 && !aguardaVolta;
  const podeDesfazerDevolucao = ehAlmoxarifado && !req.lancado;
  // Adicionar item depois da entrega: mesma janela da devolução (entregue e
  // ainda não lançada), mesmo sem linha para devolver.
  const podeAdicionarItem = ehAlmoxarifado && precisaLancar(req.status) && !req.lancado;
  const volta = calcularVolta(
    linhasDevolviveis.map((l) => ({ id: l.id, saiu: quantidadeQueSaiu(l) })),
    devVoltou,
  );
  const resumoChurrasco = ehAlmoxarifado ? dadosResumo() : null;
  // Volta do churrasco: concluir vale mesmo sem nada voltar (tudo vendido).
  const devolucaoValida = modoVolta
    ? volta.comErro === 0 && (volta.aRegistrar.length === 0 || devMotivo.trim().length >= 3)
    : volta.valido && devMotivo.trim().length >= 3;
  // Enter num campo de "Voltou" vai para o próximo: conta-se a caixa de
  // bebidas de cima para baixo, sem tirar a mão do teclado.
  const proximoCampoDaVolta = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const campos = Array.from(document.querySelectorAll<HTMLInputElement>("input[data-volta]"));
    const i = campos.indexOf(e.currentTarget);
    if (i >= 0 && i < campos.length - 1) campos[i + 1].focus();
    else document.getElementById("dev-motivo")?.focus();
  };

  return (
    <div className="space-y-3 sm:space-y-6 max-w-3xl mx-auto pb-10 print:p-0 print:max-w-none">
          <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-3 sm:gap-4 print:hidden border-b pb-3 sm:pb-4">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="icon"
            // Aberta direto (link, aviso do celular), não há tela anterior no
            // app: o "voltar" do navegador sairia do sistema. Vai para a lista.
            onClick={() =>
              (window.history.state?.idx ?? 0) > 0 ? navigate(-1) : navigate("/requisicoes")
            }
            className="rounded-full bg-slate-100 hover:bg-slate-200 text-teal-900 shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-teal-900 break-words whitespace-normal">
              Requisição #{req.codigo_requisicao || "---"}
            </h1>
          </div>
        </div>
        
        {/* Editar: o dono do pedido, ou o almoxarifado (para corrigir medida ou
            item pedido errado), só enquanto está PENDENTE — depois de começar a
            separar, a correção é na própria separação. Cancelar continua só do
            dono. O "|| perfil === SOLICITANTE" que havia aqui anulava a checagem
            de dono e deixava um solicitante editar o pedido de outro pela URL. */}
        {/* No topo, o editar só para o almoxarifado. Quem pediu tem as ações
            embaixo, grandes e separadas (ver "Ações" no fim da coluna). */}
        {req.status === "PENDENTE" && ehAlmoxarifado && (
          <div className="grid grid-cols-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
            <Button
              onClick={() => navigate(`/requisicoes/${req.id}/editar`)}
              className="bg-teal-600 hover:bg-teal-700 text-white w-full sm:w-auto flex items-center justify-center gap-2 h-9 px-4 estreito:px-2 rounded-lg text-sm font-medium transition-colors"
            >
              <Edit2 className="h-4 w-4" /> Editar
            </Button>
            {botaoEtiqueta}
          </div>
        )}

        {/* Separando: só a etiqueta (é quando as caixas são montadas). */}
        {ehAlmoxarifado && req.status === "SEPARANDO" && !(podeExportarEImprimir || podeLancar) && (
          <div className="grid grid-cols-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">{botaoEtiqueta}</div>
        )}

        {(podeExportarEImprimir || podeLancar) && (
          <div className="grid grid-cols-2 [&>*:last-child:nth-child(odd)]:col-span-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center gap-2 w-full sm:w-auto">
            {/* Imprimir só depois de lançar no TOTVS. Antes disso o botão
                aparece apagado; tocar nele explica e abre o lançamento. */}
            {podeExportarEImprimir && (
              <button
                type="button"
                onClick={handlePrint}
                disabled={isExporting}
                title={aguardaLancamento ? "Lance no TOTVS antes de imprimir" : "Imprimir o comprovante"}
                className={`w-full sm:w-auto flex items-center justify-center gap-2 h-9 px-4 estreito:px-2 rounded-lg text-sm font-medium transition-colors border ${
                  aguardaLancamento
                    ? "border-slate-200 bg-slate-50 text-slate-400"
                    : "text-teal-900 hover:text-teal-950 hover:bg-slate-100 border-slate-300 bg-white"
                }`}
              >
                {aguardaLancamento ? <Lock className="h-4 w-4" /> : <Printer className="h-4 w-4" />} Imprimir
              </button>
            )}

            {/* Provar a entrega (gerente, diretor) sem esperar o TOTVS. */}
            {ehAlmoxarifado && foiEntregue(req.status) && (
              <button
                type="button"
                onClick={() => setShowCompartilhar(true)}
                title="Mandar o comprovante da entrega (WhatsApp)"
                className="w-full sm:w-auto flex items-center justify-center gap-2 h-9 px-4 estreito:px-2 rounded-lg text-sm font-medium transition-colors border text-teal-900 hover:bg-slate-100 border-slate-300 bg-white"
              >
                <Share2 className="h-4 w-4" /> Compartilhar
              </button>
            )}

            {/* Fim do churrasco: o que foi, o que sobrou e o que consumiu. */}
            {resumoChurrasco && (
              <button
                type="button"
                onClick={() => setShowResumo(true)}
                title="Mandar o resumo do churrasco: foi, sobrou e consumiu (WhatsApp)"
                className="w-full sm:w-auto flex items-center justify-center gap-2 h-9 px-4 estreito:px-2 rounded-lg text-sm font-medium transition-colors border text-teal-900 hover:bg-slate-100 border-slate-300 bg-white"
              >
                <Flame className="h-4 w-4" /> Resumo
              </button>
            )}

            {ehAlmoxarifado && botaoEtiqueta}

            {/* Lançamento no TOTVS: pendente fica âmbar, lançada fica verde.
                Dá para saber a situação só de bater o olho no botão. */}
            {podeLancar && (
              <button
                type="button"
                onClick={abrirLancamento}
                title={
                  req.lancado
                    ? "Já lançada no TOTVS — tocar para rever ou desfazer"
                    : aguardaVolta
                      ? "Conte a volta das carnes e bebidas antes de lançar"
                      : "Abrir os dados para lançar no TOTVS"
                }
                className={`w-full sm:w-auto flex items-center justify-center gap-2 h-9 px-4 estreito:px-2 rounded-lg text-sm font-bold border transition-colors ${
                  req.lancado
                    ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700"
                    : aguardaVolta
                      ? "border-slate-200 bg-slate-50 text-slate-400"
                      : "bg-amber-50 border-amber-300 text-amber-800 hover:bg-amber-100"
                }`}
              >
                {req.lancado ? (
                  <><ClipboardCheck className="h-4 w-4" /> Lançada</>
                ) : aguardaVolta ? (
                  <><Lock className="h-4 w-4" /> Lançar</>
                ) : (
                  <><ClipboardList className="h-4 w-4" /> Lançar</>
                )}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Observação acima de tudo: é onde o setor avisa o que evita erro.
          O almoxarifado edita quando quiser; quem pediu, enquanto está pendente. */}
      <ObservacaoDestaque
        observacao={req.observacao}
        aoSalvar={ehAlmoxarifado || (ehDono && req.status === "PENDENTE") ? handleSalvarObservacao : undefined}
      />

      {/* Churrasco: a ficha do evento até ser lançado. Depois, requisição comum. */}
      {churrasco && etapaChurrasco && etapaChurrasco !== "PRONTO" && etapaChurrasco !== "CANCELADO" && (
        <FichaChurrasco
          churrasco={churrasco}
          req={req}
          podeMexer={ehAlmoxarifado}
          nomeUsuario={user?.nome || ""}
          aoContarVolta={() => abrirDevolucao(true)}
          aoReabrirVolta={handleReabrirVolta}
          aoMudar={setChurrasco}
          ocupado={updating}
        />
      )}

      {/* Evento (jantar/buffet): os dados e os cortes com as gramas usadas. */}
      {evento && <CartaoEvento evento={evento} />}

      {/* Vínculos: origem e/ou complementar. Podem existir os dois ao mesmo tempo. */}
      {rel && (
        <div className="space-y-3 print:hidden">
          {rel.original && (
            <VinculoRequisicao
              texto={<>Esta requisição complementar foi originada da <span className="font-extrabold text-teal-700">REQ #{rel.original.codigo}</span></>}
              rotuloBotao="Abrir Original"
              onAbrir={() => navigate(`/requisicoes/${rel.original!.id}`)}
            />
          )}
          {rel.complementar && (
            <VinculoRequisicao
              texto={<>Existe uma requisição complementar vinculada: <span className="font-extrabold text-teal-700">REQ #{rel.complementar.codigo}</span></>}
              rotuloBotao="Abrir Complemento"
              onAbrir={() => navigate(`/requisicoes/${rel.complementar!.id}`)}
            />
          )}
        </div>
      )}

      {documentoFechado && (
        <div className="p-4 bg-orange-50 text-orange-800 rounded-xl text-sm border border-orange-200 shadow-lg shadow-slate-200/50 print:hidden">
          <strong>Aviso:</strong> Esta requisição já foi documentada e não pode mais ser alterada.
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4 sm:gap-6">
        <div className="md:col-span-2 space-y-4 sm:space-y-6 min-w-0">
          <Card className="print:shadow-none print:border-black border-none shadow-xl shadow-slate-200/60 border-slate-200/60 bg-teal-50/50 max-sm:py-0">
            <CardContent className="px-3 py-2.5 text-sm sm:text-base sm:p-6 sm:pb-2">
              <div className="flex justify-between items-start gap-2 mb-2 sm:mb-4">
                <div>
                  <p className="text-[10px] sm:text-xs text-slate-600 uppercase tracking-wider font-semibold">
                    Status
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    {/* Mesma pílula da lista de requisições. Antes aqui o
                        status era texto solto e não batia com a lista. */}
                    <StatusBadge status={req.status} tamanho="md" />
                    {/* Finalizada é entregue; lançada é baixada no TOTVS. São
                        coisas diferentes e agora aparecem lado a lado.
                        Só para o almoxarifado, que é quem lança. */}
                    {podeLancar && (
                      req.lancado ? (
                        <span className="text-xs font-bold text-white bg-emerald-600 px-2 py-1 rounded-full flex items-center">
                          <ClipboardCheck className="w-3 h-3 mr-1" /> LANÇADA
                        </span>
                      ) : aguardaVolta ? (
                        <span className="text-xs font-bold text-violet-800 bg-violet-100 border border-violet-200 px-2 py-1 rounded-full flex items-center">
                          <PackageMinus className="w-3 h-3 mr-1" /> AGUARDANDO VOLTA
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-800 bg-amber-100 border border-amber-200 px-2 py-1 rounded-full flex items-center">
                          <ClipboardList className="w-3 h-3 mr-1" /> A LANÇAR
                        </span>
                      )
                    )}
                    {req.termo_aceito_em && (
                       <span className="text-xs font-semibold text-teal-800 bg-teal-100 px-2 py-1 rounded-full flex items-center" title={`Termo aceito em ${format(new Date(req.termo_aceito_em), "dd/MM/yyyy 'às' HH:mm")}`}>
                         <ShieldCheck className="w-3 h-3 mr-1" /> Termo aceito
                       </span>
                    )}
                    {req.impresso && (
                       <span className="text-xs font-semibold text-emerald-700 bg-emerald-100 px-2 py-1 rounded-full flex items-center">
                         <Check className="w-3 h-3 mr-1" /> Impresso
                       </span>
                    )}
                    {req.exportado && (
                       <span className="text-xs font-semibold text-teal-700 bg-teal-100 px-2 py-1 rounded-full flex items-center">
                         <Check className="w-3 h-3 mr-1" /> Exportado PDF
                       </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] sm:text-xs text-slate-600 uppercase tracking-wider font-semibold">
                    Data
                  </p>
                  <p className="font-medium text-slate-700">
                    {format(new Date(req.created_at), "dd/MM/yyyy HH:mm")}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:gap-4 border-t pt-2 sm:pt-4 border-teal-100">
                <div>
                  <p className="text-[10px] sm:text-xs text-slate-600 uppercase tracking-wider font-semibold">
                    Solicitante
                  </p>
                  <p className="font-medium text-slate-800">
                    {req.usuario?.nome || "---"}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] sm:text-xs text-slate-600 uppercase tracking-wider font-semibold">
                    Departamento
                  </p>
                  <p className="font-medium text-slate-800">
                    {req.departamento}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="space-y-2 sm:space-y-4">
            <h3 className="font-bold text-teal-900 text-base sm:text-lg flex justify-between items-center">
              Itens Solicitados
              <div className="flex items-center gap-3">
                <span className="bg-teal-100 text-slate-800 text-xs sm:text-sm px-2 py-0.5 rounded-full">
                  {req.itens?.length || 0}
                </span>

              </div>
            </h3>



            {/* Uma lista só, uma linha por item (antes, um cartão para cada). */}
            <div className="bg-white border border-slate-200/80 rounded-xl shadow-lg shadow-slate-200/50 overflow-hidden divide-y divide-slate-100">
              {req.itens?.map((prod) => {
                const devsDaLinha = devolucoes.filter((d) => d.requisicao_item_id === prod.id);
                const voltou = quantidadeDevolvida(prod);
                return (
                <div
                  key={prod.id}
                  className="px-3 py-1.5 sm:px-4 sm:py-3"
                >
                {/* O nome tem largura mínima garantida (12rem): com Solicitado,
                    Entregue, Excedente e Voltou lado a lado, as caixas tomavam
                    a linha e o nome quebrava letra por letra ("FI / LE / DE...").
                    Sem espaço, as caixas descem para a linha de baixo. */}
                <div className="flex flex-wrap items-center justify-between gap-x-3 sm:gap-x-4 gap-y-1 sm:gap-y-3">
                  <div className="flex-1 basis-40 min-w-[10rem] sm:min-w-[12rem]">
                    <p className="font-bold text-slate-800 text-[13px] leading-tight sm:text-base break-words">
                      {formatItemName(prod.item?.nome)}
                    </p>
                  </div>
                  {/* flex-wrap: com Solicitado, Entregue, Ruptura e Voltou são
                      quatro caixas, e no celular de 360px não cabem numa linha. */}
                  <div className="flex flex-wrap items-center justify-end gap-x-2.5 gap-y-1 sm:gap-x-6 sm:gap-y-2 ml-auto">
                      <div className="flex items-baseline gap-1 sm:block text-center">
                        <p className={`text-[10px] font-bold text-slate-500 sm:text-slate-700 uppercase sm:mb-1 ${prod.quantidade_separada == null ? "max-sm:hidden" : ""}`}>Solicitado</p>
                        <p className="text-sm sm:text-lg font-black text-slate-700 whitespace-nowrap">{formatarQtd(prod.quantidade)} <span className="text-xs sm:text-sm font-bold text-slate-700">{unidadeDoItem(prod)}</span></p>
                      </div>

                      {(() => {
                        if (prod.quantidade_separada === undefined || prod.quantidade_separada === null) return null;
                        const unEntregue = unidadeEntregue(prod);
                        const r = avaliarSeparacao(prod.quantidade, unidadeDoItem(prod), prod.quantidade_separada, unEntregue);
                        return (
                          <>
                            {/* O que fica registrado é o entregue, na unidade
                                em que saiu (pedido 5 UN, entregue 6,2 KG). */}
                            <div className="flex items-baseline gap-1 sm:block text-center">
                              <p className="text-[10px] font-bold text-teal-600 uppercase sm:mb-1">Entregue</p>
                              <p className="text-sm sm:text-lg font-black text-teal-700 whitespace-nowrap">{formatarQtd(prod.quantidade_separada)} <span className="text-xs sm:text-sm font-bold text-teal-600">{unEntregue}</span></p>
                            </div>

                            {r.situacao === "falta" && (
                              <div className="flex items-baseline gap-1 sm:block text-center bg-orange-50 px-1.5 sm:px-3 sm:py-1 rounded-md sm:rounded-lg border border-orange-200">
                                <p className="text-[10px] font-bold text-orange-600 uppercase sm:mb-1">Ruptura</p>
                                <p className="text-sm sm:text-lg font-black text-orange-700 whitespace-nowrap">-{formatarQtd(r.faltante)} <span className="text-xs sm:text-sm font-bold text-orange-500">{unidadeDoItem(prod)}</span></p>
                              </div>
                            )}

                            {r.situacao === "excedente" && (
                              <div className="flex items-baseline gap-1 sm:block text-center bg-teal-50 px-1.5 sm:px-3 sm:py-1 rounded-md sm:rounded-lg border border-teal-200">
                                <p className="text-[10px] font-bold text-teal-600 uppercase sm:mb-1">Excedente</p>
                                <p className="text-sm sm:text-lg font-black text-teal-700 whitespace-nowrap">+{formatarQtd(r.excedente)} <span className="text-xs sm:text-sm font-bold text-teal-500">{unEntregue}</span></p>
                              </div>
                            )}

                            {r.situacao === "outra_unidade" && (
                              <div className="flex items-baseline gap-1 sm:block text-center bg-sky-50 px-1.5 sm:px-3 sm:py-1 rounded-md sm:rounded-lg border border-sky-200">
                                <p className="text-[10px] font-bold text-sky-700 uppercase sm:mb-1">Unidade</p>
                                <p className="text-xs font-bold text-sky-800 leading-tight">trocada <br className="max-sm:hidden" />na entrega</p>
                              </div>
                            )}

                            {/* Devolução: o entregue (assinado) fica; aqui o que
                                voltou e, embaixo, o que saiu de verdade. */}
                            {voltou > 0 && (
                              <div className="flex flex-wrap items-baseline gap-x-1 sm:block text-center bg-violet-50 px-1.5 sm:px-3 sm:py-1 rounded-md sm:rounded-lg border border-violet-200">
                                <p className="text-[10px] font-bold text-violet-700 uppercase sm:mb-1">Voltou</p>
                                <p className="text-sm sm:text-lg font-black text-violet-800 whitespace-nowrap">-{formatarQtd(voltou)} <span className="text-xs sm:text-sm font-bold text-violet-600">{unEntregue}</span></p>
                                <p className="text-[10px] font-bold text-violet-700 whitespace-nowrap">saiu {formatarQtd(quantidadeQueSaiu(prod))} {unEntregue}</p>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                </div>

                {/* Cada devolução da linha: quanto, quando, quem e por quê.
                    Desfeita continua aqui, riscada, para ninguém achar que sumiu. */}
                {devsDaLinha.length > 0 && (
                  <ul className="mt-1.5 pt-1.5 sm:mt-3 sm:pt-3 border-t border-slate-100 space-y-1.5 sm:space-y-2">
                    {devsDaLinha.map((d) => (
                      <li key={d.id} className="flex items-start justify-between gap-3 text-xs">
                        <div className={`min-w-0 ${d.desfeita_em ? "text-slate-400" : "text-slate-700"}`}>
                          <p className={`font-bold ${d.desfeita_em ? "line-through" : "text-violet-800"}`}>
                            <Undo2 className="inline h-3.5 w-3.5 mr-1 -mt-0.5" />
                            Voltou {formatarQtd(d.quantidade)} {d.unidade}
                            <span className="font-medium">
                              {" "}— {format(new Date(d.created_at), "dd/MM 'às' HH:mm")}, {d.usuario?.nome || "---"}
                            </span>
                          </p>
                          <p className={`[overflow-wrap:anywhere] ${d.desfeita_em ? "line-through" : ""}`}>Motivo: {d.motivo}</p>
                          {d.desfeita_em && (
                            <p className="font-semibold text-slate-500">
                              Desfeita em {format(new Date(d.desfeita_em), "dd/MM 'às' HH:mm")}
                              {d.desfeita?.nome ? ` por ${d.desfeita.nome}` : ""}
                            </p>
                          )}
                        </div>
                        {!d.desfeita_em && podeDesfazerDevolucao && (
                          <button
                            type="button"
                            onClick={() => setDesfazendo(d)}
                            className="shrink-0 h-8 px-2.5 rounded-md border border-slate-200 bg-white font-bold text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                          >
                            Desfazer
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                </div>
                );
              })}

              {req.itens?.length === 0 && (
                <div className="p-4 text-center text-slate-700">Nenhum item na requisição.</div>
              )}


            </div>

            {(podeDevolver || podeAdicionarItem) && (
              // Quadro neutro: cada botão leva a sua cor (roxo = devolução, verde =
              // adicionar). Todo roxo, o "Adicionar item" parecia devolução.
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 sm:p-4 flex flex-col gap-2 sm:gap-3 print:hidden">
                <p className="text-sm font-bold text-slate-800">Mudou algo depois da entrega?</p>
                <div className="grid grid-cols-2 estreito:grid-cols-1 sm:flex gap-2 sm:[&>*:only-child]:col-span-2 max-sm:[&>*:only-child]:col-span-full">
                  {podeDevolver && (
                    <Button
                      onClick={() => abrirDevolucao(false)}
                      variant="outline"
                      disabled={updating}
                      className="h-10 sm:h-11 px-2 max-sm:text-xs sm:flex-1 border-violet-300 bg-white text-violet-800 hover:bg-violet-100 hover:text-violet-900 font-bold"
                    >
                      <PackageMinus className="h-4 w-4 sm:mr-2" /> Registrar devolução
                    </Button>
                  )}
                  {podeAdicionarItem && (
                    <Button
                      onClick={() => setShowAdicionarItem(true)}
                      variant="outline"
                      disabled={updating}
                      className="h-10 sm:h-11 px-2 max-sm:text-xs sm:flex-1 border-teal-300 bg-white text-teal-800 hover:bg-teal-50 hover:text-teal-900 font-bold"
                    >
                      <PackagePlus className="h-4 w-4 sm:mr-2" /> Adicionar item
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* A observação subiu para o topo da página (ObservacaoDestaque). */}

          {/* Ações de quem pediu, enquanto ninguém começou: os mesmos botões
              das "Ações de Atendimento" do almoxarifado — o principal grande,
              e o cancelar largo, vermelho e afastado (antes eram dois botões
              pequenos colados no topo). */}
          {podeCancelarComoDono && (
            <div className="space-y-2 sm:space-y-3 pt-2 sm:pt-6 print:hidden">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider mb-2">Ações</h3>
              <Button
                onClick={() => navigate(`/requisicoes/${req.id}/editar`)}
                className="w-full h-11 sm:h-14 bg-teal-600 hover:bg-teal-700 text-white font-bold text-base sm:text-lg rounded-xl shadow-lg shadow-slate-200/50 transition-all"
              >
                <Edit2 className="mr-2 h-5 w-5" /> Editar Requisição
              </Button>
              <Button
                onClick={() => setConfirmarCancelamento(true)}
                variant="outline"
                className="w-full h-10 sm:h-12 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl font-semibold mt-6"
                disabled={updating}
              >
                <Ban className="mr-2 h-5 w-5" /> Cancelar Pedido
              </Button>
            </div>
          )}

          {/* Botões de Ação para Almoxarife/Gerente */}
          {podeAlterarStatus && (
            <div className="space-y-2 sm:space-y-3 pt-2 sm:pt-6 print:hidden">
              <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wider mb-2">
                Ações de Atendimento
              </h3>

              {(req.status === "PENDENTE" || req.status === "AGUARDANDO") && (
                <Button
                  onClick={handleStartSeparacao}
                  className="w-full h-11 sm:h-14 bg-teal-600 hover:bg-teal-700 text-white font-bold text-base sm:text-lg rounded-xl shadow-lg shadow-slate-200/50 transition-all"
                  disabled={updating}
                >
                  <PlayCircle className="mr-2 h-6 w-6" /> Iniciar Separação
                </Button>
              )}

              {req.status === "SEPARANDO" && (
                <Button
                  onClick={handleStartSeparacao}
                  className="w-full h-11 sm:h-14 bg-teal-600 hover:bg-teal-700 text-white font-bold text-base sm:text-lg rounded-xl shadow-lg shadow-slate-200/50 transition-all"
                  disabled={updating}
                >
                  <PlayCircle className="mr-2 h-6 w-6" /> Continuar Separação
                </Button>
              )}

              {(req.status === "PENDENTE" || req.status === "AGUARDANDO") && (
                <Button
                  onClick={() => setConfirmarCancelamento(true)}
                  variant="outline"
                  className="w-full h-10 sm:h-12 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700 rounded-xl font-semibold mt-4"
                  disabled={updating}
                >
                  <Ban className="mr-2 h-5 w-5" /> Cancelar Pedido
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="space-y-6 print:hidden">
          <Card className="border-none shadow-xl shadow-slate-200/60 border-slate-200/60 bg-white">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-xs uppercase text-slate-700 tracking-widest">
                Histórico do Pedido
              </CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="relative border-l-2 border-slate-200 ml-3 pl-4 sm:pl-6 py-2 overflow-hidden">
                {historico.length === 0 ? (
                  <p className="text-xs text-slate-700">
                    Nenhum evento registrado.
                  </p>
                ) : (
                  <div className="space-y-6">
                    {historico.map((h) => (
                      <div
                        key={h.id}
                        className="relative flex flex-col items-start gap-1 w-full"
                      >
                        <div className="absolute -left-[23px] sm:-left-[31px] mt-1 h-3 w-3 rounded-full bg-teal-500 ring-4 ring-white shrink-0" />
                        <div className="w-full space-y-1 min-w-0">
                          <div className="flex flex-col gap-0.5">
                            <span className="font-bold text-slate-800 text-sm break-words leading-tight whitespace-normal">
                              {rotuloDoHistorico(h.acao)}
                            </span>
                            <span className="text-[11px] text-slate-700 font-medium">
                              Por: {h.usuario?.nome || "Sistema"} &mdash; {format(new Date(h.created_at), "dd/MM/yy")} às {format(new Date(h.created_at), "HH:mm")}
                            </span>
                          </div>
                          {h.observacao && !h.observacao.startsWith('Status alterado para') && !['Requisição criada pelo usuário.', 'Requisição impressa', 'Requisição exportada'].includes(h.observacao) && (
                            <div className="text-xs text-slate-600 leading-relaxed bg-slate-50 p-2 sm:p-3 rounded-lg mt-2 border border-slate-100 w-full whitespace-pre-wrap break-words overflow-wrap-anywhere">
                              {h.observacao}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Footer for print only */}
      <div className="hidden print:block mt-16 pt-8 border-t border-black text-center text-sm w-full">
        {req.termo_aceito_em && (
          <div className="border border-black/40 rounded p-3 mb-8 text-left">
            <p className="font-bold text-xs uppercase">{TERMO_TITULO}</p>
            <p className="text-xs mt-1">{TERMO_RESUMO_PDF}</p>
            <p className="text-xs font-semibold mt-1">
              Aceito por {req.usuario?.nome || "solicitante"} em{" "}
              {format(new Date(req.termo_aceito_em), "dd/MM/yyyy 'às' HH:mm")}
              {req.termo_versao ? ` (versão ${req.termo_versao})` : ""}
            </p>
          </div>
        )}
        <div className="flex justify-between px-8 w-full gap-8">
          <div className="w-1/2 text-center relative">
            {signatureRecebedorBase64 ? (
              <div className="border-b border-black w-full pb-1 flex justify-center">
                <img src={getImageUrl(signatureRecebedorBase64)} alt="Assinatura" className="h-12 object-contain" crossOrigin="anonymous" />
              </div>
            ) : (
              <p className="border-b border-black w-full inline-block pb-1"></p>
            )}
            <p className="mt-2 font-semibold">
              Assinatura Solicitante
              <span className="block text-xs text-slate-500 font-normal">(quem recebeu)</span>
              {req.usuario?.nome && <span className="block text-sm text-slate-500 font-normal">{req.usuario.nome}</span>}
            </p>
          </div>
          <div className="w-1/2 text-center relative">
            {signatureConferenteBase64 ? (
              <div className="border-b border-black w-full pb-1 flex justify-center">
                <img src={getImageUrl(signatureConferenteBase64)} alt="Assinatura Almoxarifado" className="h-12 object-contain" crossOrigin="anonymous" />
              </div>
            ) : (
              <p className="border-b border-black w-full inline-block pb-1"></p>
            )}
            <p className="mt-2 font-semibold">
              Assinatura Almoxarifado
              <span className="block text-xs text-slate-500 font-normal">(quem entregou)</span>
              {conferenteNome && <span className="block text-sm text-slate-500 font-normal">{conferenteNome}</span>}
            </p>
          </div>
        </div>
      </div>

      {ehAlmoxarifado && foiEntregue(req.status) && (
        <CompartilharEntrega
          aberto={showCompartilhar}
          onFechar={() => setShowCompartilhar(false)}
          carregarDados={carregarDadosImagem}
          texto={montarComprovante(dadosComprovante()!, { curto: true })}
          nomeArquivo={`Entrega_REQ_${req.codigo_requisicao ?? req.id.slice(0, 5)}`}
        />
      )}
      {resumoChurrasco && (
        <CompartilharEntrega
          aberto={showResumo}
          onFechar={() => setShowResumo(false)}
          carregarDados={async () => ({ ...dadosComprovante()!, statusTexto: "" })}
          texto={resumoChurrasco.texto}
          nomeArquivo={resumoChurrasco.nomeArquivo}
          resumo={resumoChurrasco}
        />
      )}

      {botaoEtiqueta && showEtiqueta && (
        <EtiquetaCaixa aberto={showEtiqueta} onFechar={() => setShowEtiqueta(false)} dados={dadosEtiqueta()!} />
      )}

      {/* Adicionar item entregue que não estava no pedido */}
      {podeAdicionarItem && user && (
        <AdicionarItemEntregue
          req={req}
          usuarioId={user.id}
          aberto={showAdicionarItem}
          aoFechar={() => setShowAdicionarItem(false)}
          aoConcluir={() => carregarDetalhes(req.id)}
        />
      )}

      {/* Registrar devolução ao almoxarifado */}
      <Dialog open={showDevolucao} onOpenChange={(a) => { if (!updating) setShowDevolucao(a); }}>
        <DialogContent className="sm:max-w-lg w-[94vw] max-h-[90vh] p-0 flex flex-col overflow-hidden">
          <DialogHeader className="p-4 border-b bg-slate-50 shrink-0 pr-10">
            <DialogTitle className="flex items-center gap-2 text-violet-900 font-bold">
              <PackageMinus className="h-5 w-5 shrink-0" /> {modoVolta ? "Volta do evento" : "Registrar devolução"}
            </DialogTitle>
            <DialogDescription>
              REQ #{req.codigo_requisicao} · {modoVolta ? "carne pesada na unidade em que saiu; em branco = nada voltou" : "preencha só o que voltou"}
            </DialogDescription>
          </DialogHeader>

          <div className="p-4 overflow-y-auto flex-1 space-y-4">
            {/* Todos os itens de uma vez: saiu, quanto voltou e o que fica para
                lançar, calculado na hora. Em branco = não voltou nada. */}
            <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
              <div className="grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem] estreito:grid-cols-[minmax(0,1fr)_3.5rem_2.75rem] estreito:px-2 items-center gap-2 bg-slate-50 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                <span>Item · saiu</span>
                <span className="text-center">Voltou</span>
                <span className="text-right">Lança</span>
              </div>
              <ul className="divide-y divide-slate-100">
                {linhasDevolviveis.map((l, i) => {
                  const r = volta.linhas.find((x) => x.id === l.id);
                  const und = unidadeEntregue(l);
                  const mexeu = !!r && r.voltou > 0 && !r.erro;
                  // Na volta do churrasco, um rótulo onde começam as carnes e as bebidas.
                  const grupo = modoVolta && churrasco ? grupoDoItem(churrasco.grupos, l.item_id, l.item?.nome) : null;
                  const anterior = linhasDevolviveis[i - 1];
                  const mudouGrupo =
                    !!grupo && (!anterior || grupoDoItem(churrasco!.grupos, anterior.item_id, anterior.item?.nome) !== grupo);
                  return (
                    <React.Fragment key={l.id}>
                    {mudouGrupo && (
                      <li className="bg-violet-50 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-violet-800">
                        {grupo === "CARNE" ? "Carnes" : "Bebidas"}
                      </li>
                    )}
                    <li
                      className={`grid grid-cols-[minmax(0,1fr)_4.5rem_3.75rem] estreito:grid-cols-[minmax(0,1fr)_3.5rem_2.75rem] estreito:px-2 items-center gap-2 px-3 py-2 ${mexeu ? "bg-violet-50/60" : ""}`}
                    >
                      <label htmlFor={`volta-${l.id}`} className="min-w-0">
                        <span className="block text-sm font-bold text-slate-800 [overflow-wrap:anywhere]">
                          {formatItemName(l.item?.nome)}
                        </span>
                        <span className="block text-xs text-slate-500 tabular-nums">
                          saiu {formatarQtd(quantidadeQueSaiu(l))} {und}
                        </span>
                        {r?.erro && (
                          <span className="block text-xs font-semibold text-red-700">
                            {r.erro.startsWith("Máximo") ? `Voltou mais do que saiu (máx. ${formatarQtd(r.saiu)})` : r.erro}
                          </span>
                        )}
                      </label>
                      {/* Texto com teclado numérico: aceita "1,2", que é o que
                          se digita no celular. */}
                      <input
                        id={`volta-${l.id}`}
                        data-volta
                        type="text"
                        inputMode="decimal"
                        enterKeyHint="next"
                        autoComplete="off"
                        value={devVoltou[l.id] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value.replace(/[^\d.,]/g, "");
                          setDevVoltou((atual) => ({ ...atual, [l.id]: v }));
                        }}
                        onKeyDown={proximoCampoDaVolta}
                        onFocus={(e) => e.target.select()}
                        placeholder="0"
                        aria-label={`Quanto voltou de ${formatItemName(l.item?.nome)}`}
                        className={`h-11 w-full rounded-lg border bg-white px-2 text-base font-black text-center text-slate-800 focus:outline-none focus:ring-2 tabular-nums ${
                          r?.erro ? "border-red-400 focus:ring-red-400" : "border-slate-300 focus:ring-violet-500"
                        }`}
                      />
                      <span className={`text-right text-sm tabular-nums ${mexeu ? "font-black text-violet-900" : "font-semibold text-slate-400"}`}>
                        {formatarQtd(r?.lanca ?? quantidadeQueSaiu(l))}
                      </span>
                    </li>
                    </React.Fragment>
                  );
                })}
              </ul>
            </div>

            <div>
              <label htmlFor="dev-motivo" className="text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 block">
                Motivo
              </label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {MOTIVOS_DEVOLUCAO.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setDevMotivo(m)}
                    className={`text-xs font-semibold px-2.5 py-1.5 rounded-full border transition-colors ${
                      devMotivo === m
                        ? "border-violet-400 bg-violet-100 text-violet-900"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
              <textarea
                id="dev-motivo"
                rows={2}
                value={devMotivo}
                onChange={(e) => setDevMotivo(e.target.value)}
                placeholder="Ex.: carne a mais, recolhida na cozinha"
                className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm text-slate-800 resize-none focus:outline-none focus:ring-2 focus:ring-violet-500"
              />
            </div>
          </div>

          <div className="p-4 border-t bg-white shrink-0 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            {(volta.aRegistrar.length > 0 || modoVolta) && (
              <p className="order-last sm:order-first text-xs font-semibold text-slate-600 sm:mr-auto text-center sm:text-left">
                {volta.aRegistrar.length === 0
                  ? "Nada voltou: tudo o que saiu será lançado"
                  : `${volta.aRegistrar.length} ${volta.aRegistrar.length === 1 ? "item voltou" : "itens voltaram"} · o TOTVS recebe o que está em Lança`}
              </p>
            )}
            <Button variant="outline" onClick={() => setShowDevolucao(false)} disabled={updating} className="font-bold h-11">
              Cancelar
            </Button>
            <Button
              onClick={() => handleRegistrarDevolucao(volta.aRegistrar)}
              disabled={!devolucaoValida || updating}
              className="font-bold h-11 bg-violet-700 hover:bg-violet-800 text-white"
            >
              {updating ? "Registrando..." : modoVolta ? "Concluir volta" : "Registrar devolução"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Desfazer devolução registrada errado */}
      <Dialog open={!!desfazendo} onOpenChange={(abrir) => { if (!abrir) setDesfazendo(null); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pr-8">
            <DialogTitle>Desfazer esta devolução?</DialogTitle>
            <DialogDescription>
              {desfazendo && (
                <>
                  {formatarQtd(desfazendo.quantidade)} {desfazendo.unidade} de{" "}
                  {formatItemName(req.itens?.find((l) => l.id === desfazendo.requisicao_item_id)?.item?.nome)}, registrada em{" "}
                  {format(new Date(desfazendo.created_at), "dd/MM 'às' HH:mm")} por {desfazendo.usuario?.nome || "---"}.
                  Ela continua no histórico, marcada como desfeita, e a quantidade volta a contar como entregue.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setDesfazendo(null)} className="font-bold h-11">
              Voltar
            </Button>
            <Button
              onClick={handleDesfazerDevolucao}
              disabled={updating}
              className="font-bold h-11 bg-slate-800 hover:bg-slate-900 text-white"
            >
              {updating ? "Desfazendo..." : "Desfazer devolução"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmação de cancelamento */}
      <Dialog open={confirmarCancelamento} onOpenChange={setConfirmarCancelamento}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancelar a requisição #{req.codigo_requisicao}?</DialogTitle>
            <DialogDescription>
              Não pode ser reaberta depois.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setConfirmarCancelamento(false)}
              disabled={updating}
              className="font-bold"
            >
              Voltar
            </Button>
            <Button
              variant="destructive"
              disabled={updating}
              onClick={async () => {
                setConfirmarCancelamento(false);
                await handleStatusChange("CANCELADA");
              }}
              className="font-bold"
            >
              {updating ? "Cancelando..." : "Sim, cancelar"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Lançamento no TOTVS — só o que precisa ser digitado lá, sem o resto
          da tela atrapalhando a conferência. */}
      {podeLancar && (
      <Dialog open={showLancamento} onOpenChange={setShowLancamento}>
        {/* Com a calculadora aberta (só no computador), a janela alarga e ela
            fica colada à esquerda: dentro da janela, para o teclado funcionar
            nela, e sem sair do ALT+TAB entre o TOTVS e o app. */}
        <DialogContent
          className={`w-[94vw] max-h-[88vh] p-0 flex overflow-hidden ${
            calculadoraAberta ? "sm:max-w-lg lg:max-w-[50rem]" : "sm:max-w-lg"
          }`}
        >
          {/* À esquerda: o X do canto direito é o da janela inteira, e ficava
              em cima da calculadora. */}
          {calculadoraAberta && (
            <div className="hidden lg:flex">
              <MiniCalculadora />
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col">
          <DialogHeader className="p-4 border-b bg-slate-50 shrink-0">
            <DialogTitle className="text-teal-900 flex items-center gap-2">
              <ClipboardList className="h-5 w-5 shrink-0" />
              Lançar no TOTVS — REQ #{req.codigo_requisicao}
            </DialogTitle>
            <DialogDescription className={req.lancado ? undefined : "sr-only"}>
              {req.lancado ? "Já marcada como lançada." : "Lançar no TOTVS"}
            </DialogDescription>
            {/* "Onde estou": no cabeçalho, que não rola — dentro da lista a barra
                sumia conforme a lista descia. Diz também qual é o próximo item,
                para ler direto na volta do ALT+TAB. */}
            {!req.lancado && linhasParaLancamento.length > 0 && (
              <div className="mt-3 space-y-1.5">
                <div className="flex items-center gap-3">
                  <div
                    className="flex-1 h-2 rounded-full bg-slate-200 overflow-hidden"
                    role="progressbar"
                    aria-valuenow={marcadosNoTotvs}
                    aria-valuemin={0}
                    aria-valuemax={linhasParaLancamento.length}
                    aria-label="Itens já digitados no TOTVS"
                  >
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all"
                      style={{ width: `${(marcadosNoTotvs / linhasParaLancamento.length) * 100}%` }}
                    />
                  </div>
                  <span className="shrink-0 text-xs font-bold text-slate-700 tabular-nums">
                    {marcadosNoTotvs} de {linhasParaLancamento.length} no TOTVS
                  </span>
                  {marcadosNoTotvs > 0 && (
                    <button
                      type="button"
                      onClick={() => aplicarMarcas(req.id, new Set())}
                      className="shrink-0 text-xs font-bold text-slate-500 hover:text-slate-800 underline underline-offset-2"
                    >
                      desmarcar
                    </button>
                  )}
                </div>
                <p className="text-xs leading-snug text-slate-600 [overflow-wrap:anywhere]">
                  {proximaParaLancar ? (
                    <>
                      Próximo:{" "}
                      <button
                        type="button"
                        onClick={() => {
                          const botao = linhaDoLancamento.current[proximaParaLancar.id];
                          botao?.focus({ preventScroll: true });
                          botao?.scrollIntoView({ block: "nearest" });
                        }}
                        title="Mostrar na lista"
                        className="font-bold uppercase text-amber-800 hover:underline"
                      >
                        {proximaParaLancar.nome} · {formatarQtd(proximaParaLancar.quantidade)} {proximaParaLancar.unidade}
                      </button>
                    </>
                  ) : (
                    <span className="font-bold text-emerald-700">Tudo digitado. Agora é só marcar como lançada.</span>
                  )}
                </p>
              </div>
            )}
          </DialogHeader>

          <div className="p-4 overflow-y-auto flex-1 space-y-4">
            {/* Os três campos do cabeçalho da Requisição Manual do TOTVS, com
                os mesmos nomes de lá, para bater campo a campo sem tradução. */}
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 bg-teal-50 border-2 border-teal-300 rounded-lg p-3">
                <p className="text-[10px] font-bold text-teal-700 uppercase tracking-wider">Destino — Almoxarifado</p>
                <p className="text-xl font-black text-teal-900 break-words leading-tight uppercase">
                  {req.departamento}
                </p>
              </div>
              <div className="bg-slate-50 border-2 border-slate-300 rounded-lg p-3">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Nº da Requisição</p>
                <p className="text-xl font-black text-slate-800 tabular-nums">{req.codigo_requisicao ?? "---"}</p>
              </div>
              <div className="bg-slate-50 border-2 border-slate-300 rounded-lg p-3">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Data</p>
                <p className="text-xl estreito:text-sm font-black text-slate-800 tabular-nums">
                  {format(new Date(dataDaEntrega), "dd/MM/yyyy")}
                </p>
                {format(new Date(dataDaEntrega), "dd/MM/yyyy") !== format(new Date(req.created_at), "dd/MM/yyyy") && (
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    pedida em {format(new Date(req.created_at), "dd/MM")}
                  </p>
                )}
              </div>
            </div>

            {/* Colunas na mesma ordem e com os mesmos rótulos da aba Detalhe. */}
            <div className="border border-slate-200 rounded-lg overflow-hidden">
              <div className="grid grid-cols-[1.5rem_minmax(0,1fr)_3rem_4rem] estreito:grid-cols-[1.25rem_minmax(0,1fr)_2rem_3rem] estreito:gap-1.5 estreito:px-2 gap-2 bg-slate-100 px-3 py-2 text-[10px] font-bold text-slate-600 uppercase tracking-wider">
                <span aria-hidden="true" />
                <span>Descrição do Item</span>
                <span className="text-center">Unid.</span>
                <span className="text-right">Qtde.</span>
              </div>
              <div className="divide-y divide-slate-100">
                {linhasParaLancamento.map((linha) => {
                  const feita = !req.lancado && jaLancados.has(linha.id);
                  const proxima = !req.lancado && proximaParaLancar?.id === linha.id;
                  return (
                    <button
                      key={linha.id}
                      type="button"
                      ref={(el) => { linhaDoLancamento.current[linha.id] = el; }}
                      disabled={!!req.lancado}
                      onClick={() => marcarLinhaLancada(linha.id)}
                      aria-pressed={feita}
                      title={req.lancado ? undefined : feita ? "Desmarcar" : "Marcar como já digitado no TOTVS"}
                      className={`w-full text-left grid grid-cols-[1.5rem_minmax(0,1fr)_3rem_4rem] estreito:grid-cols-[1.25rem_minmax(0,1fr)_2rem_3rem] estreito:gap-1.5 estreito:px-2 gap-2 px-3 py-2.5 items-center transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-500 disabled:cursor-default ${
                        feita
                          ? "bg-emerald-50/70 hover:bg-emerald-50"
                          : proxima
                            ? "bg-amber-50 shadow-[inset_4px_0_0_#f59e0b] hover:bg-amber-100/70"
                            : "hover:bg-slate-50"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`h-5 w-5 rounded-md border-2 flex items-center justify-center ${
                          feita
                            ? "bg-emerald-600 border-emerald-600 text-white"
                            : proxima
                              ? "border-amber-500 text-amber-600"
                              : req.lancado ? "border-transparent" : "border-slate-300 text-transparent"
                        }`}
                      >
                        {feita ? <Check className="h-3.5 w-3.5 stroke-[3]" /> : proxima ? <ChevronRight className="h-3.5 w-3.5 stroke-[3]" /> : null}
                      </span>
                      <span className={`text-sm font-semibold break-words min-w-0 uppercase ${feita ? "text-slate-400 line-through" : "text-slate-800"}`}>
                        {linha.nome}
                      </span>
                      <span className={`text-xs font-bold text-center ${feita ? "text-slate-400" : "text-slate-600"}`}>{linha.unidade}</span>
                      <span className={`text-base font-black text-right tabular-nums ${feita ? "text-slate-400" : "text-teal-800"}`}>
                        {formatarQtd(linha.quantidade)}
                      </span>
                    </button>
                  );
                })}
                {linhasParaLancamento.length === 0 && (
                  <p className="px-3 py-4 text-sm text-center text-slate-500">Nenhum item nesta requisição.</p>
                )}
              </div>
            </div>

            <p className="text-xs text-slate-500">
              Solicitante: <span className="font-semibold text-slate-700">{req.usuario?.nome || "---"}</span>
              {linhasComDevolucao > 0 && <> · já sem as <strong>devoluções</strong></>}
              {linhasNaoEntregues > 0 && (
                <>
                  {" "}
                  {linhasNaoEntregues === 1
                    ? "1 item não foi entregue e ficou de fora"
                    : `${linhasNaoEntregues} itens não foram entregues e ficaram de fora`}
                  {rel?.complementar ? ` (vai na REQ #${rel.complementar.codigo}).` : "."}
                </>
              )}
              {linhasDevolvidasInteiras > 0 && (
                <>
                  {" "}
                  {linhasDevolvidasInteiras === 1
                    ? "1 item voltou inteiro ao almoxarifado e ficou de fora."
                    : `${linhasDevolvidasInteiras} itens voltaram inteiros ao almoxarifado e ficaram de fora.`}
                </>
              )}
            </p>

            {req.lancado && req.lancado_em && (
              <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg p-3 font-medium">
                Lançada em {format(new Date(req.lancado_em), "dd/MM/yyyy 'às' HH:mm")}
                {lancadoPorNome ? <> por <strong>{lancadoPorNome}</strong></> : null}.
              </p>
            )}
          </div>

          <div className="p-4 border-t bg-white shrink-0 flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            {/* Só no computador: no celular o lançamento quase não é feito. */}
            <Button
              variant="outline"
              onClick={() => alternarCalculadora(!calculadoraAberta)}
              aria-pressed={calculadoraAberta}
              title={calculadoraAberta ? "Fechar a calculadora" : "Abrir a calculadora ao lado"}
              className={`hidden lg:inline-flex font-bold h-11 sm:mr-auto ${
                calculadoraAberta ? "border-teal-300 bg-teal-50 text-teal-800 hover:bg-teal-100" : ""
              }`}
            >
              <Calculator className="h-4 w-4 mr-2" />
              Calculadora
            </Button>
            <Button variant="outline" onClick={() => setShowLancamento(false)} className="font-bold h-11">
              Fechar
            </Button>
            {req.lancado ? (
              <Button
                variant="outline"
                onClick={handleDesfazerLancamento}
                disabled={updating}
                className="font-bold h-11 border-amber-300 text-amber-800 hover:bg-amber-50"
              >
                <Undo2 className="h-4 w-4 mr-2" />
                {updating ? "Desfazendo..." : "Desfazer lançamento"}
              </Button>
            ) : (
              <Button
                onClick={handleMarcarLancada}
                disabled={updating}
                className={`font-bold h-11 bg-emerald-600 hover:bg-emerald-700 text-white ${
                  // Todos os itens marcados: o próximo passo é este botão.
                  linhasParaLancamento.length > 0 && marcadosNoTotvs === linhasParaLancamento.length
                    ? "ring-4 ring-emerald-200"
                    : ""
                }`}
              >
                <ClipboardCheck className="h-4 w-4 mr-2" />
                {updating ? "Marcando..." : "Marcar como lançada"}
              </Button>
            )}
          </div>
          </div>
        </DialogContent>
      </Dialog>
      )}

      {/* Confirmação logo depois de finalizar a separação. Só isso: lançar e
          imprimir são feitos depois, pelos botões do topo. */}
      <Dialog open={showFinalizada} onOpenChange={setShowFinalizada}>
        <DialogContent className="sm:max-w-md">
          <div className="flex flex-col items-center gap-3 pt-2 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <Check className="h-8 w-8" />
            </span>
            <DialogHeader className="items-center">
              <DialogTitle className="text-center">Requisição #{req.codigo_requisicao} finalizada com sucesso</DialogTitle>
              <DialogDescription className="text-center">
                {req.status === "RUPTURA_PARCIAL" || req.status === "RUPTURA_TOTAL"
                  ? `Entrega registrada. O que faltou foi para a requisição complementar${rel?.complementar ? ` REQ #${rel.complementar.codigo}` : ""} e para a Lista de Reposição.`
                  : req.status === "AGUARDANDO"
                    ? "Entrega registrada. Ainda há itens pendentes: a requisição continua aguardando reposição."
                    : "Entrega registrada com as assinaturas."}
                {precisaLancar(req.status) &&
                  (churrasco
                    ? " Churrasco: depois do evento, conte a volta das carnes e bebidas na ficha para liberar o lançamento."
                    : " Quando der tempo, use o botão Lançar no topo; o Imprimir libera depois do lançamento.")}
              </DialogDescription>
            </DialogHeader>
          </div>
          <Button
            onClick={() => setShowFinalizada(false)}
            className="mt-2 h-12 w-full bg-emerald-600 font-bold text-white hover:bg-emerald-700"
          >
            OK
          </Button>
        </DialogContent>
      </Dialog>

      {(user?.perfil === "ALMOXARIFADO") && (
      <Dialog open={showPrintModal} onOpenChange={setShowPrintModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{req.lancado ? "Lançada no TOTVS" : "Imprimir comprovante"}</DialogTitle>
            <DialogDescription className={req.lancado ? undefined : "sr-only"}>
              {req.lancado ? "Agora imprima ou exporte o comprovante." : "Imprimir ou exportar"}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3 py-4">
            <button
              type="button"
              onClick={() => { setShowPrintModal(false); handlePrint(); }}
              disabled={isExporting}
              className="w-full h-11 sm:h-14 bg-teal-600 hover:bg-teal-700 text-white font-bold text-base sm:text-lg rounded-xl shadow-lg shadow-slate-200/50 flex items-center justify-center transition-colors disabled:opacity-50"
            >
              <Printer className="mr-2 h-6 w-6" /> Imprimir Documento
            </button>
            <Button
              onClick={() => { setShowPrintModal(false); exportPDF('download'); }}
              variant="outline"
              disabled={isExporting}
              className="w-full h-14 border-slate-300 text-slate-700 hover:bg-slate-50 font-bold text-lg rounded-xl"
            >
              <Download className="mr-2 h-6 w-6" /> Exportar PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      )}


    </div>
  );
}
