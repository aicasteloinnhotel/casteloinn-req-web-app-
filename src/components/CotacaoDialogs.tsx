import React, { useEffect, useMemo, useState } from "react";
import { Copy, FileUp, MessageCircle, Plus, RotateCcw, Undo2 } from "lucide-react";
import { PRAZOS_AGUARDANDO } from "@/lib/estadoReposicao";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/lib/toast";
import { CAMPO, SELETOR } from "@/lib/estilos";
import { UNIDADES_CADASTRO, formatarQtd } from "@/lib/unidades";
import {
  casarOrcamento,
  formatarReais,
  lerOrcamento,
  lerPreco,
  type Correspondencia,
  type Fornecedor,
  type LinhaCotacao,
  type PedidoDoFornecedor,
} from "@/lib/cotacao";

const ROTULO = "text-[10px] font-bold text-slate-700 uppercase tracking-wider mb-1 block";
/** Mesmo botão redondo do "incluir fornecedor" da cotação. */
const CHIP =
  "inline-flex items-center gap-1 h-9 px-3 rounded-full border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800";

type CamposDaLinha = { nome: string | null; marca: string | null; unidade_compra: string | null; quantidade: number | null };

/**
 * Como o item vai na cotação: nome, marca, unidade e quantidade da compra.
 * Vale para todos os fornecedores desta cotação. O cadastro não muda.
 */
export function EditarLinhaCotacao({
  linha, aoFechar, aoSalvar, outrasCotacoes = [], aoMover, aoDevolver,
}: {
  linha: LinhaCotacao | null;
  aoFechar: () => void;
  aoSalvar: (linha: LinhaCotacao, campos: CamposDaLinha | null) => void;
  /** As outras cotações abertas, pelo número que aparece na tela. */
  outrasCotacoes?: { lote: string; numero: number }[];
  /** Leva o item para outra cotação; sem destino, para uma nova. */
  aoMover?: (linha: LinhaCotacao, destino?: string) => void;
  /** Tira o item da cotação: volta para A comprar. */
  aoDevolver?: (linha: LinhaCotacao) => void;
}) {
  const [nome, setNome] = useState("");
  const [marca, setMarca] = useState("");
  const [unidade, setUnidade] = useState("");
  const [quantidade, setQuantidade] = useState("");

  useEffect(() => {
    if (!linha) return;
    setNome(linha.nome);
    setMarca(linha.marca);
    setUnidade(linha.unidadeCompra);
    setQuantidade(formatarQtd(linha.quantidade));
  }, [linha]);

  const salvar = () => {
    if (!linha) return;
    const qtd = lerPreco(quantidade); // mesmo leitor: aceita 1,5 e 1.5
    if (typeof qtd !== "number" || qtd <= 0) {
      toast.error("Quantidade inválida.");
      return;
    }
    const n = nome.trim().toUpperCase();
    const u = unidade.trim().toUpperCase();
    if (!n || !u) {
      toast.error("Nome e unidade não podem ficar vazios.");
      return;
    }
    // Só guarda o que mudou; tudo igual ao original = sem edição.
    const campos: CamposDaLinha = {
      nome: n !== linha.nomeCadastro ? n : null,
      marca: marca.trim() || null,
      unidade_compra: u !== linha.unidade ? u : null,
      quantidade: qtd !== linha.quantidadeReposicao ? qtd : null,
    };
    const nada = !campos.nome && !campos.marca && !campos.unidade_compra && campos.quantidade == null;
    aoSalvar(linha, nada ? null : campos);
  };

  return (
    <Dialog open={!!linha} onOpenChange={(o) => { if (!o) aoFechar(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Item da cotação</DialogTitle>
          <DialogDescription>
            Vale para todos os fornecedores desta cotação. O cadastro do item não muda.
          </DialogDescription>
        </DialogHeader>
        {linha && (
          <div className="space-y-4">
            <div>
              <label htmlFor="linha-nome" className={ROTULO}>Produto</label>
              <input id="linha-nome" value={nome} onChange={(e) => setNome(e.target.value)} className={`${CAMPO} w-full px-3 text-base sm:text-sm`} />
              {nome.trim().toUpperCase() !== linha.nomeCadastro.toUpperCase() && (
                <p className="mt-1 text-[11px] text-slate-500">No cadastro: {linha.nomeCadastro}</p>
              )}
            </div>
            <div>
              <label htmlFor="linha-marca" className={ROTULO}>Marca</label>
              <input id="linha-marca" value={marca} onChange={(e) => setMarca(e.target.value)} placeholder="Qualquer" className={`${CAMPO} w-full px-3 text-base sm:text-sm`} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="linha-qtd" className={ROTULO}>Quantidade</label>
                <input id="linha-qtd" inputMode="decimal" value={quantidade} onChange={(e) => setQuantidade(e.target.value)} className={`${CAMPO} w-full px-3 text-base sm:text-sm`} />
              </div>
              <div>
                <label htmlFor="linha-un" className={ROTULO}>Unidade</label>
                <input
                  id="linha-un"
                  list="unidades-da-cotacao"
                  value={unidade}
                  onChange={(e) => setUnidade(e.target.value)}
                  className={`${CAMPO} w-full px-3 uppercase text-base sm:text-sm`}
                />
                <datalist id="unidades-da-cotacao">
                  {UNIDADES_CADASTRO.map((u) => (
                    <option key={u.valor} value={u.valor}>{u.rotulo}</option>
                  ))}
                </datalist>
              </div>
            </div>
            {(unidade.trim().toUpperCase() !== linha.unidade || lerPreco(quantidade) !== linha.quantidadeReposicao) && (
              <p className="text-[11px] text-slate-500">
                Precisa: {formatarQtd(linha.quantidadeReposicao)} {linha.unidade}. O preço é por {unidade.trim().toUpperCase() || "unidade"}.
              </p>
            )}
            <div className="flex items-center gap-2 pt-1">
              {linha.editada && (
                <Button
                  variant="ghost"
                  onClick={() => aoSalvar(linha, null)}
                  className="h-10 px-2.5 mr-auto font-bold text-slate-600 hover:bg-slate-100"
                >
                  <RotateCcw className="h-4 w-4" /> Original
                </Button>
              )}
              <Button variant="outline" onClick={aoFechar} className={`h-10 font-bold ${linha.editada ? "" : "ml-auto"}`}>Cancelar</Button>
              <Button onClick={salvar} className="h-10 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold">Salvar</Button>
            </div>
            {/* Tirar só este item da cotação: para outra (os preços vão junto) ou de volta para A comprar. */}
            {aoMover && aoDevolver && (
              <div className="border-t border-slate-100 pt-3 space-y-2">
                <p className={ROTULO}>Mover para</p>
                <div className="flex flex-wrap gap-2">
                  {outrasCotacoes.map((c) => (
                    <button key={c.lote} type="button" onClick={() => aoMover(linha, c.lote)} className={CHIP}>
                      Cotação {c.numero}
                    </button>
                  ))}
                  <button type="button" onClick={() => aoMover(linha)} className={CHIP}>
                    <Plus className="h-3.5 w-3.5" /> Cotação nova
                  </button>
                  <button type="button" onClick={() => aoDevolver(linha)} className={CHIP}>
                    <Undo2 className="h-3.5 w-3.5" /> A comprar
                  </button>
                </div>
                <p className="text-[11px] text-slate-500">Os preços já digitados vão junto para a outra cotação.</p>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Fazer o pedido a um fornecedor, num lugar só: confere o que vai, manda pelo
 * WhatsApp (ou copia) e, ao escolher a previsão de chegada, o pedido fica
 * feito — os itens vão para Aguardando entrega e o fornecedor sai da cotação.
 */
export function FazerPedido({
  pedido, aplicando, aoFechar, aoEnviar, aoCopiar, aoConfirmar,
}: {
  pedido: PedidoDoFornecedor | null;
  aplicando: boolean;
  aoFechar: () => void;
  aoEnviar: (pedido: PedidoDoFornecedor) => void;
  aoCopiar: (pedido: PedidoDoFornecedor) => void;
  aoConfirmar: (pedido: PedidoDoFornecedor, prazo: string) => void;
}) {
  const [enviado, setEnviado] = useState(false);
  useEffect(() => setEnviado(false), [pedido?.fornecedor.id]);
  const f = pedido?.fornecedor;
  return (
    <Dialog open={!!pedido} onOpenChange={(o) => { if (!o && !aplicando) aoFechar(); }}>
      <DialogContent className="sm:max-w-md p-0 gap-0 overflow-hidden">
        {pedido && f && (
          <>
            <DialogHeader className="px-5 pt-5 pb-3 border-b border-slate-100">
              <DialogTitle>Pedido {f.nome}</DialogTitle>
              <DialogDescription>
                {pedido.itens.length} {pedido.itens.length === 1 ? "item" : "itens"} ·{" "}
                <strong className="text-slate-800">{formatarReais(pedido.total)}</strong>
                {f.prazo_boleto?.trim() ? ` · boleto ${f.prazo_boleto.trim()}` : ""}
              </DialogDescription>
            </DialogHeader>
            <ul className="max-h-[38vh] overflow-y-auto divide-y divide-slate-100 px-5">
              {pedido.itens.map((i) => (
                <li key={i.linha.chave} className="flex items-baseline gap-2 py-2 text-sm">
                  <span className="shrink-0 w-16 font-bold text-slate-800 tabular-nums">{formatarQtd(i.quantidade)} {i.unidade}</span>
                  <span className="min-w-0 flex-1 text-slate-700 [overflow-wrap:anywhere]">
                    {i.linha.nome}
                    {i.embalagem && <span className="block text-[11px] text-slate-500">{i.embalagem}</span>}
                  </span>
                  <span className="shrink-0 font-semibold text-slate-800 tabular-nums">{formatarReais(i.subtotal)}</span>
                </li>
              ))}
            </ul>
            <div className="px-5 py-4 space-y-4 bg-slate-50 border-t border-slate-100">
              <div className="space-y-1.5">
                <p className={ROTULO}>1. Mandar ao fornecedor</p>
                <div className="flex gap-2">
                  <Button
                    onClick={() => { aoEnviar(pedido); setEnviado(true); }}
                    className="flex-1 h-10 bg-teal-600 hover:bg-teal-700 text-white font-bold shadow-none"
                  >
                    <MessageCircle className="h-4 w-4" /> {f.whatsapp ? "Abrir o WhatsApp" : "Copiar o pedido"}
                  </Button>
                  {f.whatsapp && (
                    <Button variant="outline" onClick={() => { aoCopiar(pedido); setEnviado(true); }} className="h-10 px-3 font-bold shadow-none" aria-label="Copiar o pedido" title="Copiar o pedido">
                      <Copy className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>
              <div className="space-y-1.5">
                <p className={ROTULO}>2. Quando chega? (o pedido fica feito)</p>
                <div className="grid grid-cols-2 gap-2">
                  {PRAZOS_AGUARDANDO.map((o) => (
                    <button
                      key={o.prazo}
                      type="button"
                      disabled={aplicando}
                      onClick={() => aoConfirmar(pedido, o.prazo)}
                      className={`${CHIP} justify-center disabled:opacity-50 ${enviado ? "border-teal-300" : ""}`}
                    >
                      {o.prazo === "Já Solicitado" ? "Sem previsão" : o.rotulo}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">
                  Os itens vão para Aguardando entrega e {f.nome} sai desta cotação. Dá para desfazer logo depois.
                </p>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/**
 * Quantidade e unidade em que UM fornecedor cotou a linha: ele mandou o preço
 * da caixa, os outros o da unidade. O app não converte embalagem: guarda o
 * que ele cotou e compara o total da linha (preço × quantidade).
 */
export function EditarCompraDoFornecedor({
  alvo, aoFechar, aoSalvar,
}: {
  alvo: { linha: LinhaCotacao; fornecedor: Fornecedor; quantidade: number; unidade: string; propria: boolean; preco: number | null } | null;
  aoFechar: () => void;
  aoSalvar: (compra: { quantidade: number; unidade_compra: string } | null) => void;
}) {
  const [quantidade, setQuantidade] = useState("");
  const [unidade, setUnidade] = useState("");

  useEffect(() => {
    if (!alvo) return;
    setQuantidade(formatarQtd(alvo.quantidade));
    setUnidade(alvo.unidade);
  }, [alvo]);

  const qtd = lerPreco(quantidade);
  const u = unidade.trim().toUpperCase();
  const valido = typeof qtd === "number" && qtd > 0 && !!u;
  const total = valido && alvo?.preco != null ? Math.round(alvo.preco * (qtd as number) * 100) / 100 : null;

  const salvar = () => {
    if (!alvo || !valido) {
      toast.error("Informe a quantidade e a unidade.");
      return;
    }
    // Igual à linha = sem embalagem própria.
    const igual = qtd === alvo.linha.quantidade && u === alvo.linha.unidadeCompra;
    aoSalvar(igual ? null : { quantidade: qtd as number, unidade_compra: u });
  };

  return (
    <Dialog open={!!alvo} onOpenChange={(o) => { if (!o) aoFechar(); }}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle className="[overflow-wrap:anywhere]">{alvo?.linha.nome}</DialogTitle>
          <DialogDescription>
            Como a <strong className="text-slate-700">{alvo?.fornecedor.nome}</strong> cotou. Vale só para ela.
          </DialogDescription>
        </DialogHeader>
        {alvo && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="compra-qtd" className={ROTULO}>Quantidade</label>
                <input id="compra-qtd" inputMode="decimal" value={quantidade} onChange={(e) => setQuantidade(e.target.value)}
                  onFocus={(e) => e.target.select()} className={`${CAMPO} w-full px-3 text-base sm:text-sm`} />
              </div>
              <div>
                <label htmlFor="compra-un" className={ROTULO}>Unidade</label>
                <input id="compra-un" list="unidades-da-compra" value={unidade} onChange={(e) => setUnidade(e.target.value)}
                  className={`${CAMPO} w-full px-3 uppercase text-base sm:text-sm`} />
                <datalist id="unidades-da-compra">
                  {UNIDADES_CADASTRO.map((x) => <option key={x.valor} value={x.valor}>{x.rotulo}</option>)}
                </datalist>
              </div>
            </div>
            <p className="text-xs text-slate-600">
              Na cotação: {formatarQtd(alvo.linha.quantidade)} {alvo.linha.unidadeCompra}.
              {total != null && valido && (
                <> Aqui: {formatarQtd(qtd as number)} {u} × {formatarReais(alvo.preco)} = <strong className="text-slate-900">{formatarReais(total)}</strong>.</>
              )}
            </p>
            <div className="flex items-center gap-2 pt-1">
              {alvo.propria && (
                <Button variant="ghost" onClick={() => aoSalvar(null)} className="h-10 px-2.5 mr-auto font-bold text-slate-600 hover:bg-slate-100">
                  <RotateCcw className="h-4 w-4" /> Igual à linha
                </Button>
              )}
              <Button variant="outline" onClick={aoFechar} className={`h-10 font-bold ${alvo.propria ? "" : "ml-auto"}`}>Cancelar</Button>
              <Button onClick={salvar} disabled={!valido} className="h-10 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold">Salvar</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Uma linha do orçamento já casada com a cotação. */
export type ItemImportado = {
  chave: string;
  preco: number;
  quantidade?: number | null;
  unidade?: string | null;
  embalagem?: string | null;
};

/**
 * Importar o orçamento de um fornecedor. O orçamento chega em foto ou PDF; vira
 * texto .csv (produto e preço) e é colado aqui — ou vem como arquivo. Mostra o
 * que foi achado antes de preencher; o que não foi achado dá para escolher.
 */
export function ImportarOrcamento({
  aberto, fornecedores, inicial, linhas, aoFechar, aoPreencher,
}: {
  aberto: boolean;
  fornecedores: Fornecedor[];
  inicial: string | null;
  linhas: LinhaCotacao[];
  aoFechar: () => void;
  aoPreencher: (fornecedor: Fornecedor, itens: ItemImportado[]) => Promise<void>;
}) {
  const [fornecedorId, setFornecedorId] = useState("");
  const [texto, setTexto] = useState("");
  const [escolhas, setEscolhas] = useState<Record<number, string>>({});
  const [preenchendo, setPreenchendo] = useState(false);
  const fornecedor = fornecedores.find((f) => f.id === fornecedorId) ?? null;

  useEffect(() => {
    if (aberto) { setTexto(""); setEscolhas({}); setFornecedorId(inicial || fornecedores[0]?.id || ""); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  const { linhas: orcamento, ignoradas } = useMemo(() => lerOrcamento(texto), [texto]);
  const casadas: Correspondencia[] = useMemo(() => casarOrcamento(orcamento, linhas), [orcamento, linhas]);
  const final = casadas.map((c, i) => ({ ...c, chave: i in escolhas ? escolhas[i] || null : c.chave }));
  const prontas = final.filter((c) => c.chave);

  const lerArquivo = (arquivo: File | undefined) => {
    if (!arquivo) return;
    const leitor = new FileReader();
    leitor.onload = () => {
      let t = String(leitor.result || "");
      // Excel antigo salva em Windows-1252: os acentos viram "�". Relê assim.
      if (t.includes("�")) {
        const outro = new FileReader();
        outro.onload = () => { setTexto(String(outro.result || "")); setEscolhas({}); };
        outro.readAsText(arquivo, "windows-1252");
        return;
      }
      setTexto(t);
      setEscolhas({});
    };
    leitor.readAsText(arquivo, "utf-8");
  };

  const preencher = async () => {
    if (!fornecedor) return;
    setPreenchendo(true);
    try {
      await aoPreencher(
        fornecedor,
        prontas.map((c) => ({
          chave: c.chave!,
          preco: c.orcamento.preco,
          quantidade: c.orcamento.quantidade,
          unidade: c.orcamento.unidade,
          embalagem: c.orcamento.embalagem,
        })),
      );
    } finally {
      setPreenchendo(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(o) => { if (!o) aoFechar(); }}>
      <DialogContent className="sm:max-w-2xl max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Importar orçamento</DialogTitle>
          <DialogDescription className="sr-only">Escolha o fornecedor e cole o orçamento em .csv.</DialogDescription>
        </DialogHeader>
        <div>
          <label htmlFor="orc-fornecedor" className={ROTULO}>Fornecedor</label>
          <select
            id="orc-fornecedor"
            value={fornecedorId}
            onChange={(e) => setFornecedorId(e.target.value)}
            className={`${SELETOR} w-full`}
          >
            {fornecedores.map((f) => (
              <option key={f.id} value={f.id}>{f.nome}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="orc-texto" className={ROTULO}>Orçamento (.csv)</label>
          <textarea
            id="orc-texto"
            value={texto}
            onChange={(e) => { setTexto(e.target.value); setEscolhas({}); }}
            rows={orcamento.length > 0 ? 2 : 5}
            placeholder={"Cole aqui o bloco que o Claude devolveu. Exemplo:\nProduto;Quantidade;Unidade;Preço;Embalagem\nPILHA AAA;2;CX;165,09;CX c/ 24 UN"}
            aria-label="Texto do orçamento"
            className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-teal-500 resize-y"
          />
          <label className="mt-1 inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:underline cursor-pointer">
            <FileUp className="h-3.5 w-3.5" /> ou escolher o arquivo .csv
            <input type="file" accept=".csv,.txt,text/csv,text/plain" className="sr-only" onChange={(e) => lerArquivo(e.target.files?.[0])} />
          </label>
        </div>

        {orcamento.length > 0 && (
          <>
            <p className="text-xs font-semibold text-slate-600">
              {prontas.length} de {orcamento.length} {orcamento.length === 1 ? "linha achada" : "linhas achadas"}
              {ignoradas > 0 && ` · ${ignoradas} sem preço ${ignoradas === 1 ? "ignorada" : "ignoradas"}`}
            </p>
            <div className="flex-1 min-h-0 overflow-y-auto border border-slate-200 rounded-xl divide-y divide-slate-100">
              {final.map((c, i) => (
                <div key={i} className={`flex flex-col sm:flex-row sm:items-center gap-2 px-3 py-2 ${c.chave ? "" : "bg-amber-50/60"}`}>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-800 [overflow-wrap:anywhere]">{c.orcamento.produto}</p>
                    <p className="text-xs font-bold text-slate-600 tabular-nums">
                      {c.orcamento.quantidade && c.orcamento.unidade
                        ? `${formatarQtd(c.orcamento.quantidade)} ${c.orcamento.unidade} × `
                        : ""}
                      {formatarReais(c.orcamento.preco)}
                      {c.orcamento.quantidade && c.orcamento.unidade && (
                        <> = {formatarReais(Math.round(c.orcamento.preco * c.orcamento.quantidade * 100) / 100)}</>
                      )}
                      {c.orcamento.embalagem && <span className="font-medium text-slate-500"> · {c.orcamento.embalagem}</span>}
                    </p>
                  </div>
                  <select
                    value={c.chave || ""}
                    onChange={(e) => setEscolhas((atual) => ({ ...atual, [i]: e.target.value }))}
                    aria-label={`Item da cotação para ${c.orcamento.produto}`}
                    className={`${SELETOR} sm:w-64 ${c.chave ? "" : "border-amber-300"}`}
                  >
                    <option value="">— Não importar —</option>
                    {linhas.map((l) => (
                      <option key={l.chave} value={l.chave}>
                        {l.nome} ({formatarQtd(l.quantidade)} {l.unidadeCompra})
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button variant="outline" onClick={aoFechar} className="h-10 font-bold">Cancelar</Button>
          <Button
            onClick={preencher}
            disabled={preenchendo || prontas.length === 0 || !fornecedor}
            className="h-10 px-4 bg-teal-600 hover:bg-teal-700 text-white font-bold"
          >
            {preenchendo ? "Preenchendo..." : `Preencher ${prontas.length} ${prontas.length === 1 ? "preço" : "preços"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
