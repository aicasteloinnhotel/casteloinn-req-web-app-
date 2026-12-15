import React from "react";
import { Minus, Plus } from "lucide-react";
import { rotuloUnidade } from "@/lib/unidades";

/** "2 caixas", "1 quilo", "3 galões": a unidade por extenso, no plural quando precisa. */
export function nomeDaUnidade(unidade: string, quantidade: number): string {
  const nome = rotuloUnidade(unidade);
  if (nome === unidade) return unidade; // unidade fora da lista: fica a sigla
  const n = nome.toLowerCase();
  if (quantidade <= 1) return n;
  if (n.endsWith("ão")) return n.slice(0, -2) + "ões";
  if (/[rz]$/.test(n)) return n + "es";
  return n.endsWith("s") ? n : n + "s";
}

/** − [ 3 ] +  O contador dos itens do pedido (o mesmo nas duas telas). */
export function Contador({
  valor,
  aoMudar,
  rotulo,
  inputRef,
  aoConfirmar,
  minimo = 0,
  aoZerar,
}: {
  valor: number | "";
  aoMudar: (v: number | "") => void;
  rotulo: string;
  inputRef?: React.Ref<HTMLInputElement>;
  aoConfirmar?: () => void;
  minimo?: number;
  /** Tocar no − com 1 (ou menos) tira o item, em vez de parar no zero. */
  aoZerar?: () => void;
}) {
  const atual = typeof valor === "number" ? valor : 0;
  const mudar = (v: number) => aoMudar(Math.max(minimo, Math.round(v * 1000) / 1000));
  return (
    <div className={`flex items-center h-9 shrink-0 rounded-lg border border-slate-200 bg-white shadow-sm overflow-hidden`}>
      <button
        type="button"
        onClick={() => (aoZerar && atual <= 1 ? aoZerar() : mudar(atual - 1))}
        disabled={!aoZerar && atual <= minimo}
        aria-label="Diminuir quantidade"
        className={`h-full w-8 shrink-0 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent touch-manipulation`}
      >
        <Minus className="h-4 w-4" />
      </button>
      <input
        ref={inputRef}
        type="number"
        inputMode="decimal"
        enterKeyHint="done"
        step="any"
        min={0}
        value={valor}
        onChange={(e) => aoMudar(e.target.value === "" ? "" : Number(e.target.value))}
        onFocus={(e) => e.target.select()}
        onKeyDown={(e) => {
          if (e.key === "Enter" && aoConfirmar) {
            e.preventDefault();
            aoConfirmar();
          }
        }}
        aria-label={rotulo}
        className={`h-full w-11 text-base font-bold text-center text-slate-800 border-x border-slate-200 focus:outline-none focus:bg-teal-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`}
      />
      <button
        type="button"
        onClick={() => mudar(atual + 1)}
        aria-label="Aumentar quantidade"
        className={`h-full w-8 shrink-0 flex items-center justify-center text-slate-600 hover:bg-slate-100 touch-manipulation`}
      >
        <Plus className="h-4 w-4" />
      </button>
    </div>
  );
}
