import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { Plus, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { AbasTipoRequisicao } from "@/components/AbasTipoRequisicao";
import { eventoDisponivel, getEventos } from "@/services/api";
import type { Evento } from "@/types";
import { formatarQtd, quantidadeDevolvida } from "@/lib/unidades";
import { foiEntregue } from "@/lib/utils";
import { rotuloDoTipo, sugestaoKg, TIPOS_EVENTO, type TipoEvento } from "@/lib/eventos";
import { ABA_FILA, ABA_ATIVA, ABA_INATIVA, ABAS_FILA, BOTAO_PRIMARIO, TITULO } from "@/lib/estilos";

/** Borda do cartão pela situação (as mesmas cores dos status do app). */
const borda = (status: string, lancado?: boolean | null) =>
  lancado ? "border-l-emerald-400"
  : status === "CANCELADA" ? "border-l-red-400"
  : foiEntregue(status) ? "border-l-amber-500"
  : status === "SEPARANDO" ? "border-l-teal-500"
  : "border-l-yellow-400";

/** Kg de carne do evento: o que saiu (ou foi pedido) menos o que voltou. */
export function carneDoEvento(e: Evento) {
  const req = e.requisicao;
  const entregue = !!req && foiEntregue(req.status);
  const cortes = new Set(e.carnes.map((c) => c.item_id));
  let kg = 0;
  for (const l of req?.itens || []) {
    if (!cortes.has(l.item_id)) continue;
    const und = ((entregue ? l.unidade_separada || l.unidade : l.unidade) || l.item?.unidade || "").toUpperCase();
    if (und !== "KG") continue;
    const saiu = entregue ? Number(l.quantidade_separada ?? 0) : Number(l.quantidade ?? 0);
    kg += saiu - quantidadeDevolvida(l);
  }
  const sugerido = e.carnes.reduce((s, c) => s + sugestaoKg(c.pax || e.pax || 0, c.kg_por_pax), 0);
  return { entregue, kg: Math.round(kg * 100) / 100, sugerido: Math.round(sugerido * 100) / 100 };
}

export default function ListaEventos() {
  const navigate = useNavigate();
  const [lista, setLista] = useState<Evento[]>([]);
  const [semAjuste, setSemAjuste] = useState(false);
  const [carregando, setCarregando] = useState(true);
  const [filtro, setFiltro] = useState<TipoEvento | "TODOS">("TODOS");

  useEffect(() => {
    let vivo = true;
    (async () => {
      const [ok, es] = await Promise.all([eventoDisponivel(), getEventos()]);
      if (!vivo) return;
      setSemAjuste(!ok);
      setLista(es);
      setCarregando(false);
    })();
    return () => { vivo = false; };
  }, []);

  const visiveis = useMemo(() => (filtro === "TODOS" ? lista : lista.filter((e) => e.tipo === filtro)), [lista, filtro]);
  const contagem = (t: TipoEvento | "TODOS") => (t === "TODOS" ? lista.length : lista.filter((e) => e.tipo === t).length);

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      <div className="flex items-start justify-between gap-3">
        <h1 className={TITULO}>Buffet</h1>
        <Link to="/eventos/novo">
          <Button className={BOTAO_PRIMARIO} disabled={semAjuste}>
            <Plus className="h-4 w-4 mr-1.5" /> Novo
          </Button>
        </Link>
      </div>

      <AbasTipoRequisicao />

      {semAjuste && !carregando && (
        <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-sm text-amber-900">
          <TriangleAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
          O Buffet ainda não existe no banco. Rode o script AJUSTE_15 no Supabase.
        </p>
      )}

      {lista.length > 0 && (
        <div role="tablist" aria-label="Filtrar eventos" className={ABAS_FILA}>
          {([{ tipo: "TODOS", rotulo: "Todos" }, ...TIPOS_EVENTO] as { tipo: TipoEvento | "TODOS"; rotulo: string }[]).map(({ tipo, rotulo }) => (
            <button key={tipo} type="button" role="tab" aria-selected={filtro === tipo} onClick={() => setFiltro(tipo)}
              className={`${ABA_FILA} ${filtro === tipo ? ABA_ATIVA : ABA_INATIVA}`}>
              {rotulo} <span className="text-xs font-semibold text-slate-400 tabular-nums">{contagem(tipo)}</span>
            </button>
          ))}
        </div>
      )}

      {carregando ? (
        <div className="h-20 rounded-xl bg-slate-100 animate-pulse" />
      ) : visiveis.length === 0 ? (
        !semAjuste && (
          <div className="text-center py-10 px-4 bg-slate-50 rounded-xl border border-dashed border-slate-200/80">
            <p className="text-slate-700 font-medium">Nenhum Jantar ou Evento ainda.</p>
          </div>
        )
      ) : (
        <div className="grid gap-2">
          {visiveis.map((e) => {
            const req = e.requisicao;
            const c = carneDoEvento(e);
            return (
              <button
                key={e.requisicao_id}
                type="button"
                onClick={() => navigate(`/requisicoes/${e.requisicao_id}`)}
                className={`w-full text-left rounded-xl bg-white border-l-4 ${borda(req?.status || "PENDENTE", req?.lancado)} px-3.5 py-3 shadow-lg shadow-slate-200/50 hover:ring-2 hover:ring-teal-500/50 transition-all space-y-1`}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="min-w-0 text-sm leading-snug text-slate-800 break-words">
                    <span className="font-black tabular-nums">{e.data_evento ? format(parseISO(e.data_evento), "dd/MM") : "--/--"}</span>
                    <span className="text-slate-300"> · </span>
                    <span className="font-bold">{e.nome}</span>
                    <span className="text-slate-500"> · {rotuloDoTipo(e.tipo)}</span>
                  </p>
                  <span className="shrink-0 flex gap-1">
                    {req?.lancado ? (
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase whitespace-nowrap bg-emerald-600 text-white">Lançado</span>
                    ) : (
                      <StatusBadge status={req?.status || "PENDENTE"} />
                    )}
                  </span>
                </div>
                <p className="text-xs text-slate-600 tabular-nums">
                  #{req?.codigo_requisicao ?? "---"}
                  {e.pax ? ` · ${e.pax} PAX` : ""}
                  {e.horario ? ` · ${e.horario}` : ""}
                  {c.kg > 0 && ` · ${formatarQtd(c.kg)} kg de carne`}
                  {c.sugerido > 0 && <span className="text-slate-400"> (sugerido {formatarQtd(c.sugerido)})</span>}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
