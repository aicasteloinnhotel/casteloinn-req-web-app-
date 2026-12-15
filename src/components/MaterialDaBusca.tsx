import React, { useEffect, useRef, useState } from "react";
import { Contador } from "@/components/AdicionarAoPedido";
import type { Item } from "@/types";
import type { LinhaPedido } from "@/lib/pedido";
import { opcoesDeUnidade, rotuloUnidade } from "@/lib/unidades";

interface Props {
  item: Item;
  /** As linhas deste material que já estão no pedido. */
  noPedido: LinhaPedido[];
  /** Quantidade exata numa unidade; null tira do pedido. */
  aoDefinir: (item: Item, unidade: string, quantidade: number | null) => void;
  /** Tocou na unidade: o cursor já vai para a quantidade, com o 1 marcado. */
  digitarQuantidade: boolean;
  /** Enter na quantidade. */
  aoConfirmar: () => void;
}

/**
 * Um material na busca, com tudo na própria linha: tocar em "CX" já põe uma
 * caixa no pedido e o botão vira o contador. Material de mais de uma unidade
 * mostra um botão para cada, então ninguém pede caixa querendo unidade.
 */
export const MaterialDaBusca = React.memo(
  function MaterialDaBusca({ item, noPedido, aoDefinir, digitarQuantidade, aoConfirmar }: Props) {
    const quantidadeRef = useRef<HTMLInputElement>(null);
    const [tocada, setTocada] = useState<string | null>(null);
    useEffect(() => {
      if (!tocada) return;
      quantidadeRef.current?.focus();
      setTocada(null);
    }, [tocada]);
    const unidades = opcoesDeUnidade(item, ...noPedido.map((l) => l.unidade));
    return (
      <div className={`flex flex-wrap items-center justify-end gap-x-2 gap-y-1 pl-3 pr-2 py-1.5 ${noPedido.length ? "bg-teal-50/70" : ""}`}>
        <span className="min-w-[45%] flex-1 text-[13px] sm:text-sm font-bold text-slate-800 leading-tight [overflow-wrap:anywhere]">
          {item.nome}
        </span>
        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {unidades.map((u) => {
            const linha = noPedido.find((l) => l.unidade === u);
            return linha ? (
              <span key={u} className="inline-flex items-center gap-1">
                <Contador
                  valor={linha.quantidade}
                  aoMudar={(v) => aoDefinir(item, u, v === "" ? 0 : v)}
                  aoZerar={() => aoDefinir(item, u, null)}
                  inputRef={tocada === u ? quantidadeRef : undefined}
                  aoConfirmar={aoConfirmar}
                  rotulo={`Quantidade de ${item.nome} em ${rotuloUnidade(u)}`}
                />
                <span className="text-xs font-bold text-teal-800">{u}</span>
              </span>
            ) : (
              <button
                key={u}
                type="button"
                onClick={() => { aoDefinir(item, u, 1); if (digitarQuantidade) setTocada(u); }}
                title={`Pedir 1 ${rotuloUnidade(u)}`}
                aria-label={`Pedir ${item.nome} em ${rotuloUnidade(u)}`}
                className="h-9 min-w-12 px-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-teal-50 hover:text-teal-800 hover:border-teal-200 active:bg-teal-100 focus:outline-none focus:ring-2 focus:ring-teal-500 touch-manipulation"
              >
                {u}
              </button>
            );
          })}
        </div>
      </div>
    );
  },
  // São centenas de materiais: só redesenha o que mudou.
  (a, b) =>
    a.item === b.item &&
    a.aoDefinir === b.aoDefinir &&
    a.digitarQuantidade === b.digitarQuantidade &&
    a.aoConfirmar === b.aoConfirmar &&
    a.noPedido.length === b.noPedido.length &&
    a.noPedido.every((l, i) => l.unidade === b.noPedido[i].unidade && l.quantidade === b.noPedido[i].quantidade),
);
