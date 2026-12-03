import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import {
  AlertTriangle, ArrowLeft, ArrowRightLeft, Check, ChevronDown, Copy, FileUp, MessageCircle, Pencil, Plus, Sparkles, Truck, X,
} from "lucide-react";
import { EditarFornecedor } from "@/components/FornecedoresDialog";
import { EditarCompraDoFornecedor, EditarLinhaCotacao, ImportarOrcamento, type ItemImportado } from "@/components/CotacaoDialogs";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/lib/toast";
import { getListaReposicao, restaurarEstado, tirarDaCotacao } from "@/services/reposicao";
import {
  adicionarFornecedorNaCotacao,
  criarFornecedor,
  escolherFornecedor,
  fazerPedido,
  getDadosDasCotacoes,
  getFornecedores,
  getLinhasEditadas,
  getUltimosPrecos,
  moverItensDeCotacao,
  salvarCompraDoFornecedor,
  salvarLinha,
  salvarPreco,
  tirarFornecedorDaCotacao,
  type UltimoPreco,
} from "@/services/cotacao";
import {
  alternativasDaLinha,
  compraNoFornecedor,
  faltaParaMinimo,
  formatarReais,
  lerPreco,
  linkWhatsapp,
  montarLinhas,
  partesDaCompra,
  pedidosPorFornecedor,
  precoNoCampo,
  precoPorUnidadeDaLinha,
  textoDoPedido,
  textoParaClaude,
  textoParaPedirPreco,
  totalNoFornecedor,
  vencedorDaLinha,
  type EdicaoDeLinha,
  type Fornecedor,
  type LinhaCotacao,
  type PedidoDoFornecedor,
  type PrecoCotado,
  type Vencedor,
} from "@/lib/cotacao";
import { PRAZOS_AGUARDANDO, type FotoDeEstado } from "@/lib/estadoReposicao";
import { formatarQtd } from "@/lib/unidades";
import { ABA_ATIVA, ABA_FILA, ABA_INATIVA, ABAS_FILA, CAMPO, TITULO } from "@/lib/estilos";
import type { ItemReposicao } from "@/types";

const CARTAO = "bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-lg shadow-slate-200/50";
const TITULO_DE_GRUPO = "px-1 text-xs font-black uppercase tracking-wider text-slate-600";
const ITEM_DO_MENU = "text-xs font-semibold text-slate-700 focus:bg-slate-50 cursor-pointer rounded-lg py-1.5";

/** Linha válida da lista: manual, ou ruptura cuja complementar ainda aguarda. */
const linhaAberta = (l: ItemReposicao) =>
  !l.resolvido && (l.tipo_origem === "MANUAL" || l.requisicao?.status === "AGUARDANDO");

const copiar = async (texto: string, aviso: string) => {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success(aviso);
  } catch {
    toast.error("O navegador não liberou a cópia. Tente de novo.");
  }
};

/** Preço muito longe da última compra (na mesma unidade): mais de 50% para cima ou para baixo. */
const LIMITE_FORA_DA_CURVA = 0.5;

/**
 * Campo de preço: digita como quiser ("4,10", "4.10", "R$ 4,10") e grava ao
 * sair do campo. Enter desce para o próximo item do MESMO fornecedor — é como
 * o orçamento chega, de cima para baixo. Vazio apaga o preço.
 */
function CampoPreco({
  valor, melhor, alerta, rotulo, fornecedorId, aoSalvar,
}: {
  valor: number | null;
  melhor: boolean;
  alerta?: string | null;
  rotulo: string;
  fornecedorId: string;
  aoSalvar: (preco: number | null) => void;
}) {
  const [texto, setTexto] = useState(precoNoCampo(valor));
  useEffect(() => setTexto(precoNoCampo(valor)), [valor]);
  const confirmar = () => {
    const lido = lerPreco(texto);
    if (lido === undefined) {
      toast.error("Preço inválido. Use números, por exemplo 4,10.");
      setTexto(precoNoCampo(valor));
      return;
    }
    setTexto(precoNoCampo(lido));
    if (lido !== valor) aoSalvar(lido);
  };
  const descer = (campo: HTMLInputElement) => {
    const daColuna = Array.from(document.querySelectorAll<HTMLInputElement>(`input[data-preco-de="${fornecedorId}"]`))
      .filter((c) => c.offsetParent !== null);
    const i = daColuna.indexOf(campo);
    if (i >= 0 && i < daColuna.length - 1) daColuna[i + 1].focus();
    else campo.blur();
  };
  return (
    <input
      type="text"
      inputMode="decimal"
      enterKeyHint="next"
      data-preco-de={fornecedorId}
      value={texto}
      onChange={(e) => setTexto(e.target.value)}
      onBlur={confirmar}
      onFocus={(e) => e.target.select()}
      onKeyDown={(e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          descer(e.currentTarget);
        }
      }}
      placeholder="—"
      aria-label={rotulo}
      title={alerta || undefined}
      className={`h-10 min-w-0 w-full rounded-lg border px-2 text-right text-base sm:text-sm tabular-nums font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500 ${
        alerta
          ? "bg-amber-50 border-amber-400 text-amber-900"
          : melhor
            ? "bg-emerald-50 border-emerald-300 text-emerald-800 font-black"
            : "bg-white border-slate-200 text-slate-800"
      }`}
    />
  );
}

/**
 * Uma célula de preço: o círculo diz quem leva (tocar escolhe este
 * fornecedor; tocar de novo volta ao menor total), o preço como ele mandou e,
 * embaixo, em que qtd/unidade ele cotou e o total da linha nele.
 */
function CelulaPreco({
  linha, fornecedor, preco, vencedor, alerta, aoSalvarPreco, aoLevar, aoEditarCompra,
}: {
  linha: LinhaCotacao;
  fornecedor: Fornecedor;
  preco: PrecoCotado | undefined;
  vencedor: Vencedor | null;
  alerta: string | null;
  aoSalvarPreco: (p: number | null) => void;
  aoLevar: () => void;
  aoEditarCompra: () => void;
}) {
  const temPreco = preco?.preco != null;
  const leva = vencedor?.fornecedor_id === fornecedor.id;
  const compra = compraNoFornecedor(linha, preco);
  const total = totalNoFornecedor(linha, preco);
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-1.5">
        {temPreco ? (
          <button
            type="button"
            onClick={aoLevar}
            aria-label={leva ? `${fornecedor.nome} leva ${linha.nome}` : `Levar ${linha.nome} da ${fornecedor.nome}`}
            title={leva ? (vencedor?.manual ? "Escolhido à mão — tocar volta ao menor total" : "Menor total: leva daqui") : "Levar daqui"}
            className={`h-6 w-6 shrink-0 rounded-full border-2 flex items-center justify-center transition-colors ${
              leva
                ? vencedor?.manual
                  ? "border-teal-700 bg-teal-700 text-white"
                  : "border-emerald-500 bg-emerald-500 text-white"
                : "border-slate-300 bg-white hover:border-teal-500"
            }`}
          >
            {leva && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
          </button>
        ) : (
          <span className="h-6 w-6 shrink-0" aria-hidden />
        )}
        <CampoPreco
          valor={preco?.preco ?? null}
          melhor={leva}
          alerta={alerta}
          rotulo={`Preço de ${linha.nome} na ${fornecedor.nome}`}
          fornecedorId={fornecedor.id}
          aoSalvar={aoSalvarPreco}
        />
      </div>
      <div className="flex items-center justify-between gap-1 pl-7">
        <button
          type="button"
          onClick={aoEditarCompra}
          title="Em que quantidade e unidade este fornecedor cotou"
          className={`inline-flex items-center gap-0.5 rounded-md px-1 -mx-1 text-[11px] tabular-nums hover:bg-slate-100 ${
            compra.propria ? "font-black text-teal-700" : "font-medium text-slate-400"
          }`}
        >
          {formatarQtd(compra.quantidade)} {compra.unidade}
          <Pencil className="h-2.5 w-2.5 opacity-60" />
        </button>
        {total != null && (
          <span className={`text-[11px] tabular-nums ${leva ? "font-bold text-emerald-800" : "text-slate-500"}`}>
            {formatarReais(total)}
          </span>
        )}
      </div>
      {/* Outra embalagem: como vem e o preço verdadeiro na unidade da cotação. */}
      {temPreco && compra.propria && (
        <p className="pl-7 text-[10px] leading-tight text-slate-500 [overflow-wrap:anywhere]">
          {preco?.embalagem ? `${preco.embalagem} · ` : ""}
          <span className="font-bold text-slate-700 tabular-nums whitespace-nowrap">
            ≈ {formatarReais(precoPorUnidadeDaLinha(linha, preco))}/{linha.unidadeCompra}
          </span>
        </p>
      )}
      {alerta && (
        <p className="pl-7 flex items-center gap-1 text-[10px] font-semibold text-amber-800 leading-tight">
          <AlertTriangle className="h-3 w-3 shrink-0" /> {alerta}
        </p>
      )}
    </div>
  );
}

export default function CotacaoReposicao() {
  const { lote = "" } = useParams<{ lote: string }>();
  const navigate = useNavigate();

  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [linhasReposicao, setLinhasReposicao] = useState<ItemReposicao[]>([]);
  const [numero, setNumero] = useState(1);
  const [outrasCotacoes, setOutrasCotacoes] = useState<{ lote: string; numero: number }[]>([]);
  const [criadaEm, setCriadaEm] = useState<string | null>(null);
  const [todos, setTodos] = useState<Fornecedor[]>([]);
  const [participantes, setParticipantes] = useState<string[]>([]);
  const [precos, setPrecos] = useState<PrecoCotado[]>([]);
  const [ultimos, setUltimos] = useState<Record<string, UltimoPreco>>({});
  const [fornecedorAtivo, setFornecedorAtivo] = useState<string | null>(null);
  const [novoNome, setNovoNome] = useState("");
  const [paraTirar, setParaTirar] = useState<Fornecedor | null>(null);
  const [incluindo, setIncluindo] = useState(false);
  const [editandoFornecedor, setEditandoFornecedor] = useState<Fornecedor | null>(null);
  const [aplicando, setAplicando] = useState(false);
  const [edicoes, setEdicoes] = useState<EdicaoDeLinha[]>([]);
  const [editandoLinha, setEditandoLinha] = useState<LinhaCotacao | null>(null);
  const [editandoCompra, setEditandoCompra] = useState<{ linha: LinhaCotacao; fornecedor: Fornecedor } | null>(null);
  const [importando, setImportando] = useState(false);

  const carregar = useCallback(async (mostrar = true) => {
    if (mostrar) setCarregando(true);
    try {
      const [lista, fornecedores, dados, editadas] = await Promise.all([
        getListaReposicao(),
        getFornecedores(),
        getDadosDasCotacoes([lote]),
        getLinhasEditadas(lote),
      ]);
      setEdicoes(editadas);
      const abertas = lista.filter(linhaAberta);
      const daCotacao = abertas.filter((l) => l.cotacao_lote === lote);
      // Mesmo número da Lista de Reposição: a mais antiga é a Cotação 1.
      const inicioDeCada = new Map<string, string>();
      for (const l of abertas) {
        if (!l.cotacao_lote) continue;
        const em = l.cotacao_em || "";
        const atual = inicioDeCada.get(l.cotacao_lote);
        if (atual === undefined || em < atual) inicioDeCada.set(l.cotacao_lote, em);
      }
      const ordem = [...inicioDeCada.entries()].sort((a, b) => a[1].localeCompare(b[1])).map(([l]) => l);
      setNumero(Math.max(1, ordem.indexOf(lote) + 1));
      setOutrasCotacoes(ordem.map((l, i) => ({ lote: l, numero: i + 1 })).filter((c) => c.lote !== lote));
      setCriadaEm(inicioDeCada.get(lote) || null);
      setLinhasReposicao(daCotacao);
      setTodos(fornecedores);
      setParticipantes(dados[lote]?.fornecedorIds || []);
      setPrecos(dados[lote]?.precos || []);
      setErro(null);
      const ids = [...new Set(daCotacao.map((l) => l.item_id))];
      getUltimosPrecos(ids).then(setUltimos).catch(() => setUltimos({}));
    } catch (e: any) {
      setErro(e?.message || "Não foi possível abrir a cotação.");
    } finally {
      if (mostrar) setCarregando(false);
    }
  }, [lote]);

  useEffect(() => {
    carregar(true);
  }, [carregar]);

  const linhas = useMemo(() => montarLinhas(linhasReposicao, edicoes), [linhasReposicao, edicoes]);
  const fornecedoresDaCotacao = useMemo(
    () => participantes.map((id) => todos.find((f) => f.id === id)).filter((f): f is Fornecedor => !!f),
    [participantes, todos],
  );
  const ordem = fornecedoresDaCotacao.map((f) => f.id);
  const foraDaCotacao = todos.filter((f) => f.ativo !== false && !participantes.includes(f.id));
  const { pedidos, semPreco } = useMemo(
    () => pedidosPorFornecedor(linhas, precos, fornecedoresDaCotacao),
    [linhas, precos, fornecedoresDaCotacao],
  );
  const ativo = fornecedoresDaCotacao.find((f) => f.id === fornecedorAtivo) ?? fornecedoresDaCotacao[0] ?? null;
  const totalGeral = Math.round(pedidos.reduce((s, p) => s + p.total, 0) * 100) / 100;

  const precoDaCelula = (linha: LinhaCotacao, fornecedorId: string) =>
    precos.find((p) => p.item_id === linha.item_id && p.unidade === linha.unidade && p.fornecedor_id === fornecedorId);

  const nomeDe = (id: string | null | undefined) => todos.find((f) => f.id === id)?.nome || "";
  const pedidoDe = (fornecedorId: string) => pedidos.find((p) => p.fornecedor.id === fornecedorId);
  const preenchidosDe = (fornecedorId: string) => linhas.filter((l) => precoDaCelula(l, fornecedorId)?.preco != null).length;

  /** Aviso quando o preço está muito longe da última compra, na mesma unidade. */
  const alertaDe = (linha: LinhaCotacao, preco: PrecoCotado | undefined): string | null => {
    const u = ultimos[linha.item_id];
    if (!u || preco?.preco == null || !(u.preco > 0)) return null;
    const unidade = compraNoFornecedor(linha, preco).unidade;
    if ((u.unidade || "").toUpperCase() !== unidade) return null;
    const razao = preco.preco / u.preco;
    if (Math.abs(razao - 1) <= LIMITE_FORA_DA_CURVA) return null;
    return `Última compra: ${formatarReais(u.preco)}/${unidade}. Confira a embalagem.`;
  };

  // ---------- ações ----------

  const atualizarCelula = (linha: LinhaCotacao, fornecedorId: string, mudar: (p: PrecoCotado) => PrecoCotado) =>
    setPrecos((atual) => {
      const ehDela = (p: PrecoCotado) => p.item_id === linha.item_id && p.unidade === linha.unidade && p.fornecedor_id === fornecedorId;
      const anterior = atual.find(ehDela) ?? { item_id: linha.item_id, unidade: linha.unidade, fornecedor_id: fornecedorId, preco: null };
      return [...atual.filter((p) => !ehDela(p)), mudar(anterior)];
    });

  const gravarPreco = async (linha: LinhaCotacao, fornecedorId: string, preco: number | null) => {
    const antes = precos;
    atualizarCelula(linha, fornecedorId, (p) => ({ ...p, preco, escolhido: !!p.escolhido && preco != null }));
    try {
      await salvarPreco(lote, linha.item_id, linha.unidade, fornecedorId, preco);
    } catch (e: any) {
      setPrecos(antes);
      toast.error(e?.message || "Não foi possível gravar o preço.");
    }
  };

  const gravarCompra = async (compra: { quantidade: number; unidade_compra: string } | null) => {
    if (!editandoCompra) return;
    const { linha, fornecedor } = editandoCompra;
    const antes = precos;
    // A descrição da embalagem (do orçamento importado) continua; voltar à linha a apaga.
    const embalagem = compra ? precoDaCelula(linha, fornecedor.id)?.embalagem ?? null : null;
    atualizarCelula(linha, fornecedor.id, (p) => ({
      ...p, quantidade: compra?.quantidade ?? null, unidade_compra: compra?.unidade_compra ?? null, embalagem,
    }));
    setEditandoCompra(null);
    try {
      await salvarCompraDoFornecedor(lote, linha.item_id, linha.unidade, fornecedor.id, compra ? { ...compra, embalagem } : null);
    } catch (e: any) {
      setPrecos(antes);
      toast.error(e?.message || "Não foi possível salvar a quantidade.");
    }
  };

  const escolher = async (linha: LinhaCotacao, fornecedorId: string | null) => {
    const antes = precos;
    setPrecos((atual) =>
      atual.map((p) =>
        p.item_id === linha.item_id && p.unidade === linha.unidade ? { ...p, escolhido: p.fornecedor_id === fornecedorId } : p,
      ),
    );
    try {
      await escolherFornecedor(lote, linha.item_id, linha.unidade, fornecedorId);
    } catch (e: any) {
      setPrecos(antes);
      toast.error(e?.message || "Não foi possível escolher o fornecedor.");
    }
  };

  /** O círculo: leva deste fornecedor; tocar no escolhido à mão volta ao menor total. */
  const tocarLeva = (linha: LinhaCotacao, fornecedorId: string) => {
    const v = vencedorDaLinha(precos, linha, ordem);
    if (v?.fornecedor_id === fornecedorId) {
      if (v.manual) escolher(linha, null);
      return;
    }
    escolher(linha, fornecedorId);
  };

  const incluirFornecedor = async (f: Fornecedor) => {
    try {
      await adicionarFornecedorNaCotacao(lote, f.id);
      setParticipantes((atual) => (atual.includes(f.id) ? atual : [...atual, f.id]));
      setFornecedorAtivo(f.id);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível incluir o fornecedor.");
    }
  };

  const cadastrarEIncluir = async () => {
    try {
      const f = await criarFornecedor(novoNome);
      setTodos((atual) => (atual.some((x) => x.id === f.id) ? atual : [...atual, f].sort((a, b) => a.nome.localeCompare(b.nome))));
      setNovoNome("");
      await incluirFornecedor(f);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível cadastrar o fornecedor.");
    }
  };

  const tirarFornecedor = async (f: Fornecedor) => {
    try {
      await tirarFornecedorDaCotacao(lote, f.id);
      setParticipantes((atual) => atual.filter((id) => id !== f.id));
      setPrecos((atual) => atual.filter((p) => p.fornecedor_id !== f.id));
      setParaTirar(null);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível tirar o fornecedor.");
    }
  };

  /** Grava como a linha vai na cotação (igual para todos os fornecedores). */
  const gravarLinha = async (linha: LinhaCotacao, campos: Parameters<typeof salvarLinha>[3]) => {
    try {
      await salvarLinha(lote, linha.item_id, linha.unidade, campos);
      setEdicoes((atual) => {
        const resto = atual.filter((e) => !(e.item_id === linha.item_id && e.unidade === linha.unidade));
        return campos ? [...resto, { item_id: linha.item_id, unidade: linha.unidade, ...campos }] : resto;
      });
      setEditandoLinha(null);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível salvar o item.");
    }
  };

  /**
   * Preenche o orçamento importado na coluna do fornecedor: o preço e, quando
   * o bloco traz, quanto pedir na embalagem dele (2 CX em vez de 48 UN).
   */
  const preencherOrcamento = async (fornecedor: Fornecedor, itens: ItemImportado[]) => {
    let feitos = 0;
    let emOutraEmbalagem = 0;
    for (const { chave, preco, quantidade, unidade, embalagem } of itens) {
      const linha = linhas.find((l) => l.chave === chave);
      if (!linha) continue;
      await gravarPreco(linha, fornecedor.id, preco);
      if (quantidade && unidade) {
        const igual = quantidade === linha.quantidade && unidade.toUpperCase() === linha.unidadeCompra;
        const compra = igual && !embalagem ? null : { quantidade, unidade_compra: unidade.toUpperCase(), embalagem: embalagem || null };
        atualizarCelula(linha, fornecedor.id, (p) => ({
          ...p, quantidade: compra?.quantidade ?? null, unidade_compra: compra?.unidade_compra ?? null, embalagem: compra?.embalagem ?? null,
        }));
        try {
          await salvarCompraDoFornecedor(lote, linha.item_id, linha.unidade, fornecedor.id, compra);
          if (!igual) emOutraEmbalagem++;
        } catch (e: any) {
          toast.error(e?.message || "Não foi possível salvar a embalagem.");
          break;
        }
      }
      feitos++;
    }
    setImportando(false);
    setFornecedorAtivo(fornecedor.id);
    toast.success(
      `${feitos} ${feitos === 1 ? "preço preenchido" : "preços preenchidos"} na ${fornecedor.nome}` +
        (emOutraEmbalagem > 0 ? ` (${emOutraEmbalagem} em outra embalagem).` : "."),
    );
  };

  /** Abre a conversa do fornecedor com o texto escrito; sem número, copia. */
  const abrirWhatsapp = (f: Fornecedor, texto: string) => {
    const link = linkWhatsapp(f.whatsapp, texto);
    if (link) {
      window.open(link, "_blank", "noopener");
      return;
    }
    copiar(texto, `${f.nome} não tem WhatsApp cadastrado: o texto foi copiado.`);
  };

  /** Pedido abaixo do mínimo: cada item vai para o próximo de menor total. */
  const passarParaOutros = async (pedido: PedidoDoFornecedor) => {
    let movidos = 0;
    for (const i of pedido.itens) {
      const outro = alternativasDaLinha(precos, i.linha, ordem, pedido.fornecedor.id)[0];
      if (!outro) continue;
      await escolher(i.linha, outro.fornecedor_id);
      movidos++;
    }
    const ficaram = pedido.itens.length - movidos;
    toast.success(
      `${movidos} ${movidos === 1 ? "item passou" : "itens passaram"} para outros fornecedores` +
        (ficaram > 0 ? `; ${ficaram} só ${ficaram === 1 ? "tem" : "têm"} preço na ${pedido.fornecedor.nome}.` : "."),
    );
  };

  /** Para o "Desfazer": o estado de agora das linhas da reposição. */
  const fotoDe = (filtro: (l: ItemReposicao) => boolean): FotoDeEstado[] =>
    linhasReposicao.filter(filtro).map((l) => ({
      id: l.id,
      urgente: !!l.urgente,
      prazo_original: l.prazo_original ?? null,
      prazo_target_date: l.prazo_target_date ?? null,
      cotacao_lote: l.cotacao_lote ?? null,
      cotacao_em: l.cotacao_em ?? null,
    }));

  /**
   * Tira um item desta cotação: para outra (ou uma nova, sem destino), com os
   * preços dele, ou de volta para A comprar. Com "Desfazer".
   */
  const tirarItem = async (linha: LinhaCotacao, para: { destino?: string } | "COMPRAR") => {
    const foto = fotoDe((l) => l.item_id === linha.item_id);
    const sobra = linhasReposicao.filter((l) => l.item_id !== linha.item_id).length;
    setEditandoLinha(null);
    setAplicando(true);
    try {
      let mensagem: string;
      if (para === "COMPRAR") {
        await tirarDaCotacao([linha.item_id]);
        mensagem = `${linha.nome}: de volta em A comprar.`;
      } else {
        await moverItensDeCotacao(lote, [linha.item_id], para.destino);
        const numeroDestino = outrasCotacoes.find((c) => c.lote === para.destino)?.numero;
        mensagem = para.destino ? `${linha.nome}: foi para a Cotação ${numeroDestino}.` : `${linha.nome}: foi para uma cotação nova.`;
      }
      toast.success(mensagem, {
        duration: 10000,
        action: {
          label: "Desfazer",
          onClick: async () => {
            try {
              await restaurarEstado(foto);
              toast.info("Desfeito: o item voltou para esta cotação.");
              if (sobra === 0) navigate(`/reposicao/cotacao/${lote}`);
              carregar(false);
            } catch (e: any) {
              toast.error(e?.message || "Não foi possível desfazer.");
            }
          },
        },
      });
      if (sobra === 0) navigate("/reposicao");
      else await carregar(false);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível tirar o item da cotação.");
    } finally {
      setAplicando(false);
    }
  };

  const pedidoFeito = async (pedido: PedidoDoFornecedor, prazo: string) => {
    const ids = new Set(pedido.itens.flatMap((i) => i.linha.ids));
    const foto = fotoDe((l) => ids.has(l.id));
    setAplicando(true);
    try {
      await fazerPedido(
        pedido.itens.map((i) => {
          // A compra é a do fornecedor (2 CX), não necessariamente a da necessidade (24 UN).
          const outraCompra = i.unidade !== i.linha.unidade || i.quantidade !== i.linha.quantidadeReposicao;
          return {
            ids: i.linha.ids,
            preco: i.preco,
            ...(outraCompra ? { compra: { unidade: i.unidade, partes: partesDaCompra(i.linha, i.quantidade) } } : {}),
          };
        }),
        pedido.fornecedor.id,
        prazo,
      );
      const sobra = linhasReposicao.filter((l) => !ids.has(l.id)).length;
      toast.success(`Pedido ${pedido.fornecedor.nome}: ${pedido.itens.length} ${pedido.itens.length === 1 ? "item" : "itens"} em Aguardando entrega.`, {
        duration: 10000,
        action: {
          label: "Desfazer",
          onClick: async () => {
            try {
              await restaurarEstado(foto);
              toast.info("Desfeito: os itens voltaram para a cotação.");
              if (sobra === 0) navigate(`/reposicao/cotacao/${lote}`);
              carregar(false);
            } catch (e: any) {
              toast.error(e?.message || "Não foi possível desfazer.");
            }
          },
        },
      });
      if (sobra === 0) navigate("/reposicao");
      else await carregar(false);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível registrar o pedido.");
    } finally {
      setAplicando(false);
    }
  };

  // ---------- telas ----------

  if (carregando) {
    return <div className="text-center py-10 text-slate-600 font-medium">Carregando a cotação...</div>;
  }

  if (erro || linhas.length === 0) {
    return (
      <div className="max-w-md mx-auto text-center py-16 space-y-4">
        <p className="font-bold text-slate-800">{erro || "Esta cotação não tem mais itens."}</p>
        <Button variant="outline" onClick={() => navigate("/reposicao")} className="font-bold">
          Voltar para a Lista de Reposição
        </Button>
      </div>
    );
  }

  /** Os que ainda não estão na cotação, um toque para incluir. */
  const botoesParaIncluir = foraDaCotacao.map((f) => (
    <button
      key={f.id}
      type="button"
      onClick={() => incluirFornecedor(f)}
      className="inline-flex items-center gap-1 h-9 px-3 rounded-full border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
    >
      <Plus className="h-3.5 w-3.5" /> {f.nome}
    </button>
  ));

  const campoNovoFornecedor = (
    <div className="flex gap-2">
      <input
        value={novoNome}
        onChange={(e) => setNovoNome(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && novoNome.trim()) cadastrarEIncluir();
        }}
        placeholder="Outro fornecedor"
        aria-label="Nome do novo fornecedor"
        className={`${CAMPO} min-w-0 flex-1 px-3 text-base sm:text-sm`}
      />
      <Button
        onClick={cadastrarEIncluir}
        disabled={!novoNome.trim()}
        className="h-11 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-none"
      >
        Incluir
      </Button>
    </div>
  );

  const ultimoDe = (linha: LinhaCotacao) => {
    const u = ultimos[linha.item_id];
    if (!u) return null;
    return (
      <span className="block text-[11px] font-medium text-slate-500">
        Última: {formatarReais(u.preco)}
        {u.unidade ? `/${u.unidade}` : ""}
        {u.fornecedor_id && nomeDe(u.fornecedor_id) ? ` · ${nomeDe(u.fornecedor_id)}` : ""}
        {` · ${format(new Date(u.em), "dd/MM")}`}
      </span>
    );
  };

  /** Nome do fornecedor com o menu: pedir preço, cadastro, tirar. */
  const menuDoFornecedor = (f: Fornecedor, classe: string) => (
    <DropdownMenu>
      <DropdownMenuTrigger render={<button type="button" className={classe} />}>
        <span className="truncate">{f.nome}</span>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64 p-1.5 bg-white border border-slate-200 rounded-xl shadow-lg">
        <DropdownMenuItem onClick={() => abrirWhatsapp(f, textoParaPedirPreco(linhas))} className={ITEM_DO_MENU}>
          <MessageCircle className="h-3.5 w-3.5 mr-2 text-slate-500" />
          {f.whatsapp ? "Pedir preço no WhatsApp" : "Copiar lista para pedir preço"}
        </DropdownMenuItem>
        <DropdownMenuItem
          onClick={() =>
            copiar(textoParaClaude(f, linhas), "Copiado. Cole no Claude junto com a foto ou o PDF do orçamento da " + f.nome + ".")
          }
          className={ITEM_DO_MENU}
        >
          <Sparkles className="h-3.5 w-3.5 mr-2 text-slate-500" /> Copiar para o Claude (orçamento)
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setEditandoFornecedor(f)} className={ITEM_DO_MENU}>
          <Pencil className="h-3.5 w-3.5 mr-2 text-slate-500" /> WhatsApp, mínimo e prazo do boleto
        </DropdownMenuItem>
        <div className="h-px bg-slate-100 my-1.5" />
        <DropdownMenuItem
          onClick={() => (precos.some((p) => p.fornecedor_id === f.id && p.preco != null) ? setParaTirar(f) : tirarFornecedor(f))}
          className={`${ITEM_DO_MENU} text-red-700 focus:bg-red-50`}
        >
          <X className="h-3.5 w-3.5 mr-2" /> Tirar desta cotação
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  /**
   * O pé da coluna do fornecedor: o que ele ganhou (só isso soma), o mínimo,
   * o prazo do boleto e o pedido. "Enviar pedido" fica cinza até o mínimo.
   */
  const rodapeDe = (f: Fornecedor, compacto = false) => {
    const pedido = pedidoDe(f.id);
    const total = pedido?.total ?? 0;
    const falta = pedido ? faltaParaMinimo(pedido) : Number(f.pedido_minimo) || 0;
    const minimo = Number(f.pedido_minimo) || 0;
    const liberado = !!pedido && falta === 0;
    const podeTrocar = !!pedido && falta > 0 && pedido.itens.some((i) => alternativasDaLinha(precos, i.linha, ordem, f.id).length > 0);
    const motivo = !pedido ? "Não ganhou nenhum item" : falta > 0 ? `Faltam ${formatarReais(falta)} para o mínimo` : undefined;
    const ganhou = pedido ? `Ganhou ${pedido.itens.length} ${pedido.itens.length === 1 ? "item" : "itens"}` : "Não ganhou itens";
    const linhaDoMinimo = minimo > 0 && (
      falta > 0 ? (
        <p className="font-semibold text-amber-800 tabular-nums">Faltam {formatarReais(falta)} <span className="font-medium">(mín. {formatarReais(minimo)})</span></p>
      ) : (
        <p className="font-semibold text-emerald-700 tabular-nums"><Check className="inline h-3 w-3 -mt-0.5" /> Mínimo atingido</p>
      )
    );
    const prazo = (
      <button type="button" onClick={() => setEditandoFornecedor(f)} className="text-left text-slate-500 hover:text-teal-700">
        {f.prazo_boleto ? <>Boleto <strong className="text-slate-700">{f.prazo_boleto}</strong></> : compacto ? "Sem prazo" : "Prazo do boleto não informado"}
      </button>
    );
    return (
      <div className="space-y-2">
        {compacto ? (
          // Celular: total e prazo numa linha, o mínimo embaixo; os botões lado a lado.
          <div className="text-[11px] leading-snug">
            <div className="flex items-baseline justify-between gap-2">
              <p className="min-w-0">
                <span className="font-black uppercase tracking-wider text-slate-500 text-[10px]">{ganhou}</span>{" "}
                <strong className="text-base font-black text-slate-900 tabular-nums">{formatarReais(total)}</strong>
              </p>
              <span className="shrink-0">{prazo}</span>
            </div>
            {linhaDoMinimo}
          </div>
        ) : (
          <>
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">{ganhou}</p>
              <p className="text-lg font-black text-slate-900 tabular-nums leading-tight">{formatarReais(total)}</p>
            </div>
            <div className="space-y-0.5 text-[11px] leading-snug">
              {linhaDoMinimo}
              {prazo}
            </div>
          </>
        )}
        <div className={compacto ? "flex gap-2" : "space-y-2"}>
        <Button
          onClick={() => pedido && abrirWhatsapp(f, textoDoPedido(pedido))}
          disabled={!liberado}
          title={motivo || (f.whatsapp ? "Abrir a conversa com o pedido escrito" : "Copiar o pedido (sem WhatsApp cadastrado)")}
          className={`${compacto ? "flex-1 min-w-0" : "w-full"} h-10 font-bold shadow-none bg-teal-600 hover:bg-teal-700 text-white disabled:bg-slate-200 disabled:text-slate-500 disabled:opacity-100`}
        >
          {f.whatsapp ? <MessageCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          Enviar pedido
        </Button>
        {pedido && (
          <DropdownMenu>
            <DropdownMenuTrigger
              disabled={aplicando}
              render={<Button variant="outline" className={`${compacto ? "shrink-0 h-10 px-3" : "w-full h-9"} text-xs font-bold text-teal-800 border-teal-200 bg-white hover:bg-teal-50 shadow-none`} />}
            >
              <Truck className="h-3.5 w-3.5" /> Pedido feito <ChevronDown className="h-3.5 w-3.5" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 p-1.5 bg-white border border-slate-200 rounded-xl shadow-lg">
              <div className="px-2 pt-1.5 pb-1 text-[10px] font-black text-slate-500 uppercase tracking-wider">
                Previsão de chegada
              </div>
              {PRAZOS_AGUARDANDO.map((o) => (
                <DropdownMenuItem key={o.prazo} onClick={() => pedidoFeito(pedido, o.prazo)} className={`${ITEM_DO_MENU} pl-4`}>
                  {o.rotulo}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
        </div>
        {podeTrocar && (
          <button
            type="button"
            onClick={() => pedido && passarParaOutros(pedido)}
            className="w-full inline-flex items-center justify-center gap-1 text-[11px] font-bold text-amber-900 hover:underline"
          >
            <ArrowRightLeft className="h-3 w-3" /> Passar os itens para outros
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto pb-10">
      {/* Cabeçalho */}
      <div className="flex flex-wrap items-center gap-3">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => navigate("/reposicao")}
          aria-label="Voltar para a Lista de Reposição"
          className="rounded-full bg-slate-100 hover:bg-slate-200 text-teal-900 shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1 basis-40">
          <h1 className={TITULO}>Cotação {numero}</h1>
          <p className="text-xs font-medium text-slate-500 tabular-nums">
            {criadaEm ? `${format(new Date(criadaEm), "dd/MM HH:mm")} · ` : ""}
            {linhas.length} {linhas.length === 1 ? "item" : "itens"}
            {semPreco.length > 0 && semPreco.length < linhas.length && ` · ${semPreco.length} sem preço`}
            {totalGeral > 0 && <> · total <strong className="text-slate-700">{formatarReais(totalGeral)}</strong></>}
          </p>
        </div>
        {fornecedoresDaCotacao.length > 0 && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => setImportando(true)}
              className="h-10 px-3 font-bold text-teal-700 border-teal-200 bg-white hover:bg-teal-50 shadow-none"
            >
              <FileUp className="h-4 w-4" /> Importar orçamento
            </Button>
            <Button
              variant="outline"
              onClick={() => setIncluindo(true)}
              className="h-10 px-3 font-bold text-teal-700 border-dashed border-teal-300 bg-white hover:bg-teal-50 shadow-none"
            >
              <Plus className="h-4 w-4" /> Fornecedor
            </Button>
          </div>
        )}
      </div>

      {fornecedoresDaCotacao.length === 0 ? (
        // Cotação nova: os fornecedores cadastrados à mão, um toque para incluir.
        <div className={`${CARTAO} px-4 py-8 text-center space-y-3`}>
          <p className="text-sm font-semibold text-slate-700">Quem vai cotar?</p>
          <div className="flex flex-wrap justify-center gap-2">{botoesParaIncluir}</div>
          <div className="max-w-sm mx-auto pt-1">{campoNovoFornecedor}</div>
        </div>
      ) : (
        <>
          {/* COMPUTADOR: uma coluna por fornecedor, com o pedido dele no pé. */}
          <div className={`${CARTAO} hidden lg:block`}>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-separate border-spacing-0">
                <thead>
                  <tr className="text-[11px] font-black uppercase tracking-wider text-slate-600">
                    <th className="text-left px-4 py-2.5 sticky left-0 z-10 bg-slate-50 border-b border-slate-200 min-w-[15rem]">Item</th>
                    {fornecedoresDaCotacao.map((f) => (
                      <th key={f.id} className="text-left px-2 py-2 bg-slate-50 border-b border-l border-slate-200 w-44 min-w-[11rem] align-top">
                        {menuDoFornecedor(f, "flex max-w-full items-center gap-1 rounded-lg px-1.5 py-1 -mx-1.5 text-[12px] font-black uppercase tracking-wider text-slate-800 hover:bg-white")}
                        <span className="block px-0.5 text-[10px] font-semibold normal-case tracking-normal text-slate-500 tabular-nums">
                          {preenchidosDe(f.id)}/{linhas.length} com preço
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {linhas.map((linha) => {
                    const v = vencedorDaLinha(precos, linha, ordem);
                    return (
                      <tr key={linha.chave} className="align-top">
                        <td className="px-4 py-2.5 sticky left-0 z-10 bg-white border-b border-slate-100">
                          {/* Tocar no nome edita como ele vai na cotação (para todos). */}
                          <button type="button" onClick={() => setEditandoLinha(linha)} title="Editar o item, ou mover para outra cotação" className="group text-left">
                            <span className="flex items-center gap-1.5 font-bold text-teal-950">
                              {linha.nome}
                              <Pencil className="h-3 w-3 text-slate-300 group-hover:text-teal-600 shrink-0" />
                            </span>
                            <span className="block text-xs font-bold text-slate-700 tabular-nums">
                              {formatarQtd(linha.quantidade)} {linha.unidadeCompra}
                              {linha.marca && <span className="font-semibold text-slate-500"> · {linha.marca}</span>}
                            </span>
                          </button>
                          {!v && <span className="block text-[11px] font-medium text-slate-400">sem preço</span>}
                          {ultimoDe(linha)}
                        </td>
                        {fornecedoresDaCotacao.map((f) => {
                          const p = precoDaCelula(linha, f.id);
                          return (
                            <td key={f.id} className={`px-2 py-2 border-b border-l border-slate-100 ${v?.fornecedor_id === f.id ? "bg-emerald-50/40" : ""}`}>
                              <CelulaPreco
                                linha={linha}
                                fornecedor={f}
                                preco={p}
                                vencedor={v}
                                alerta={alertaDe(linha, p)}
                                aoSalvarPreco={(x) => gravarPreco(linha, f.id, x)}
                                aoLevar={() => tocarLeva(linha, f.id)}
                                aoEditarCompra={() => setEditandoCompra({ linha, fornecedor: f })}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="align-top">
                    <td className="px-4 py-3 sticky left-0 z-10 bg-slate-50 border-t-2 border-slate-200">
                      <p className="text-[10px] font-black uppercase tracking-wider text-slate-500">Pedido de cada um</p>
                      <p className="mt-1 text-xs text-slate-600">
                        Soma só os itens que o fornecedor ganhou (círculo verde).
                      </p>
                      {totalGeral > 0 && (
                        <p className="mt-2 text-sm text-slate-700">Total da cotação: <strong className="text-slate-900 tabular-nums">{formatarReais(totalGeral)}</strong></p>
                      )}
                    </td>
                    {fornecedoresDaCotacao.map((f) => (
                      <td key={f.id} className="px-2 py-3 bg-slate-50 border-t-2 border-l border-slate-200">
                        {rodapeDe(f)}
                      </td>
                    ))}
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* CELULAR: um fornecedor por vez (é como o orçamento chega), com o pedido dele embaixo. */}
          <div className="lg:hidden space-y-2">
            <div role="tablist" aria-label="Fornecedor" className={ABAS_FILA}>
              {fornecedoresDaCotacao.map((f) => {
                const ehAtivo = f.id === ativo?.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={ehAtivo}
                    onClick={() => setFornecedorAtivo(f.id)}
                    className={`${ABA_FILA} ${ehAtivo ? ABA_ATIVA : ABA_INATIVA}`}
                  >
                    <span>{f.nome}</span>
                    <span className={`tabular-nums text-xs ${ehAtivo ? "text-teal-700" : "text-slate-500"}`}>
                      {preenchidosDe(f.id)}/{linhas.length}
                    </span>
                  </button>
                );
              })}
            </div>
            {ativo && (
              <>
                <div className="flex items-center justify-between gap-2 px-1">
                  {menuDoFornecedor(ativo, "flex min-w-0 items-center gap-1 rounded-lg px-1.5 py-1 -mx-1.5 text-sm font-black text-slate-800 hover:bg-slate-100")}
                  {ativo.prazo_boleto && <span className="text-xs text-slate-500 shrink-0">Boleto {ativo.prazo_boleto}</span>}
                </div>
                <div className={`${CARTAO} divide-y divide-slate-100`}>
                  {linhas.map((linha) => {
                    const v = vencedorDaLinha(precos, linha, ordem);
                    const p = precoDaCelula(linha, ativo.id);
                    return (
                      <div key={linha.chave} className={`grid grid-cols-[minmax(0,1fr)_10.5rem] gap-2 px-3 py-2.5 ${v?.fornecedor_id === ativo.id ? "bg-emerald-50/40" : ""}`}>
                        <button type="button" onClick={() => setEditandoLinha(linha)} aria-label={`Editar ${linha.nome}`} className="min-w-0 text-left">
                          <p className="text-sm font-bold text-teal-950 [overflow-wrap:anywhere]">
                            {linha.nome} <Pencil className="inline h-3 w-3 -mt-0.5 text-slate-300" />
                          </p>
                          <p className="text-xs text-slate-600">
                            <span className="font-bold text-slate-800">{formatarQtd(linha.quantidade)} {linha.unidadeCompra}</span>
                            {linha.marca && <> · {linha.marca}</>}
                          </p>
                          {v && v.fornecedor_id !== ativo.id && (
                            <p className="text-[11px] text-slate-500">Leva: {nomeDe(v.fornecedor_id)} {formatarReais(v.total)}</p>
                          )}
                          {!v && <p className="text-[11px] font-medium text-slate-400">sem preço</p>}
                          {ultimoDe(linha)}
                        </button>
                        <CelulaPreco
                          linha={linha}
                          fornecedor={ativo}
                          preco={p}
                          vencedor={v}
                          alerta={alertaDe(linha, p)}
                          aoSalvarPreco={(x) => gravarPreco(linha, ativo.id, x)}
                          aoLevar={() => tocarLeva(linha, ativo.id)}
                          aoEditarCompra={() => setEditandoCompra({ linha, fornecedor: ativo })}
                        />
                      </div>
                    );
                  })}
                </div>
                {/* O pé da coluna, preso embaixo: o pedido deste fornecedor. */}
                <div className={`${CARTAO} sticky bottom-3 z-20 p-3`}>{rodapeDe(ativo, true)}</div>
              </>
            )}
          </div>

          {semPreco.length > 0 && (
            <p className="px-1 text-xs text-slate-600 [overflow-wrap:anywhere]">
              <span className="font-bold">Sem preço ({semPreco.length}):</span> {semPreco.map((l) => l.nome).join(", ")}
            </p>
          )}
        </>
      )}

      <EditarLinhaCotacao
        linha={editandoLinha}
        aoFechar={() => setEditandoLinha(null)}
        aoSalvar={gravarLinha}
        outrasCotacoes={outrasCotacoes}
        aoMover={(linha, destino) => !aplicando && tirarItem(linha, { destino })}
        aoDevolver={(linha) => !aplicando && tirarItem(linha, "COMPRAR")}
      />
      <EditarCompraDoFornecedor
        alvo={
          editandoCompra
            ? (() => {
                const p = precoDaCelula(editandoCompra.linha, editandoCompra.fornecedor.id);
                const c = compraNoFornecedor(editandoCompra.linha, p);
                return { ...editandoCompra, quantidade: c.quantidade, unidade: c.unidade, propria: c.propria, preco: p?.preco ?? null };
              })()
            : null
        }
        aoFechar={() => setEditandoCompra(null)}
        aoSalvar={gravarCompra}
      />
      <ImportarOrcamento
        aberto={importando}
        fornecedores={fornecedoresDaCotacao}
        inicial={ativo?.id ?? null}
        linhas={linhas}
        aoFechar={() => setImportando(false)}
        aoPreencher={preencherOrcamento}
      />

      <EditarFornecedor
        fornecedor={editandoFornecedor}
        aoFechar={() => setEditandoFornecedor(null)}
        aoSalvar={(f) => setTodos((atual) => atual.map((x) => (x.id === f.id ? f : x)))}
      />

      {/* Incluir fornecedor: os cadastrados num toque, ou um novo. */}
      <Dialog open={incluindo} onOpenChange={(o) => { setIncluindo(o); if (!o) setNovoNome(""); }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Incluir fornecedor</DialogTitle>
            <DialogDescription className="sr-only">Escolha um fornecedor cadastrado ou cadastre outro.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {foraDaCotacao.length > 0 && <div className="flex flex-wrap gap-2">{botoesParaIncluir}</div>}
            {campoNovoFornecedor}
          </div>
        </DialogContent>
      </Dialog>

      {/* Tirar fornecedor que já tem preço: confirma, porque os preços dele somem. */}
      <Dialog open={!!paraTirar} onOpenChange={(o) => { if (!o) setParaTirar(null); }}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Tirar {paraTirar?.nome} da cotação?</DialogTitle>
            <DialogDescription>Os preços dele nesta cotação são apagados.</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setParaTirar(null)}>Voltar</Button>
            <Button variant="destructive" className="font-bold" onClick={() => paraTirar && tirarFornecedor(paraTirar)}>
              <Check className="h-4 w-4" /> Tirar
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
