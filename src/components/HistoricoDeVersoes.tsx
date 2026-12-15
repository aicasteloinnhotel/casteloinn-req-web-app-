import { ChevronDown } from "lucide-react";
import { APP } from "@/lib/sobre";
import { versoesPara, type Mudanca, type Versao } from "@/lib/novidades";

const Mudancas = ({ itens }: { itens: Mudanca[] }) => (
  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-snug text-slate-700 marker:text-slate-400">
    {itens.map((m) => <li key={m.texto}>{m.texto}</li>)}
  </ul>
);

const Cabecalho = ({ v }: { v: Versao }) => (
  <>
    <span className="block text-xs text-slate-500 tabular-nums">Versão {v.versao} · {v.data}</span>
    <span className="block text-sm font-bold leading-snug text-slate-800">{v.titulo}</span>
  </>
);

/**
 * "O que mudou": a versão instalada à vista e as anteriores recolhidas numa
 * linha só. <details>, sem estado: funciona com teclado e leitor de tela.
 */
export function HistoricoDeVersoes({ ehAlmoxarifado }: { ehAlmoxarifado: boolean }) {
  const versoes = versoesPara(ehAlmoxarifado);
  if (versoes.length === 0) return null;
  // A instalada pode não ter nada para o solicitante: mostra a última que teve.
  const atual = versoes.find((v) => v.versao === APP.versao) ?? versoes[0];
  const anteriores = versoes.filter((v) => v !== atual);

  return (
    <section id="novidades" className="scroll-mt-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="mb-2 text-sm font-bold uppercase tracking-wide text-teal-900">O que mudou</h2>
      <Cabecalho v={atual} />
      <Mudancas itens={atual.mudancas} />

      {anteriores.length > 0 && (
        <details className="group/todas mt-4 border-t border-slate-100 pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-bold text-teal-700 [&::-webkit-details-marker]:hidden">
            Versões anteriores
            <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open/todas:rotate-180" />
          </summary>
          <ol className="divide-y divide-slate-100">
            {anteriores.map((v) => (
              <li key={v.versao}>
                <details className="group/uma">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 py-2 [&::-webkit-details-marker]:hidden">
                    <span className="min-w-0 flex-1"><Cabecalho v={v} /></span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open/uma:rotate-180" />
                  </summary>
                  <div className="pb-3"><Mudancas itens={v.mudancas} /></div>
                </details>
              </li>
            ))}
          </ol>
        </details>
      )}
    </section>
  );
}
