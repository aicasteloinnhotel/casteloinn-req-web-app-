import React from "react";
import { format, parseISO } from "date-fns";
import { UtensilsCrossed } from "lucide-react";
import type { Evento } from "@/types";
import { formatarQtd } from "@/lib/unidades";
import { descricaoDoCorte, rotuloDoTipo, sugestaoKg } from "@/lib/eventos";

/**
 * Jantar ou buffet no topo da requisição: os dados do evento e cada corte com
 * a grama por PAX usada e o sugerido (como uma linha da planilha de eventos).
 */
export function CartaoEvento({ evento }: { evento: Evento }) {
  const total = evento.carnes.reduce((s, c) => s + sugestaoKg(c.pax || evento.pax || 0, c.kg_por_pax), 0);
  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-200/50 overflow-hidden print:hidden">
      <div className="bg-teal-900 text-white p-3 sm:p-4">
        <p className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wider text-teal-100/90">
          <UtensilsCrossed className="h-3.5 w-3.5" /> {rotuloDoTipo(evento.tipo)}
        </p>
        <p className="text-lg font-black leading-tight break-words">{evento.nome}</p>
        <p className="mt-0.5 text-xs text-teal-100/90 tabular-nums">
          {evento.data_evento ? format(parseISO(evento.data_evento), "dd/MM/yyyy") : "sem data"}
          {evento.horario ? ` · ${evento.horario}` : ""}
          {evento.pax ? ` · ${evento.pax} PAX` : ""}
          {total > 0 && ` · carne sugerida: ${formatarQtd(Math.round(total * 100) / 100)} kg`}
        </p>
      </div>
      {evento.carnes.length > 0 && (
        <ul className="divide-y divide-slate-100">
          {evento.carnes.map((c) => {
            const sug = sugestaoKg(c.pax || evento.pax || 0, c.kg_por_pax);
            return (
              <li key={c.item_id} className="flex items-baseline justify-between gap-3 px-3 sm:px-4 py-2 text-sm">
                <span className="min-w-0">
                  <span className="font-bold text-slate-800 [overflow-wrap:anywhere]">{c.nome}</span>
                  <span className="block text-xs text-slate-500">{descricaoDoCorte(c)}</span>
                </span>
                {sug > 0 && <span className="shrink-0 text-xs font-bold text-slate-600 tabular-nums">{formatarQtd(sug)} kg</span>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
