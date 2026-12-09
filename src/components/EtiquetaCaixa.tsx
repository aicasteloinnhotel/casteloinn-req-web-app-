import React, { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/lib/toast";
import { imprimirPdf } from "@/lib/imprimir";
import { gerarEtiqueta, type DadosEtiqueta } from "@/lib/etiqueta";
import { BOTAO_PRIMARIO, CAMPO } from "@/lib/estilos";

const ROTULO = "text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 block";

/**
 * Etiqueta A4 da caixa: destino e quando já vêm da requisição (dá para mudar),
 * marca os itens que vão nesta caixa e imprime. Não grava nada.
 */
export function EtiquetaCaixa({ aberto, onFechar, dados }: { aberto: boolean; onFechar: () => void; dados: DadosEtiqueta }) {
  const [destino, setDestino] = useState("");
  const [uso, setUso] = useState("");
  const [info, setInfo] = useState("");
  const [marcados, setMarcados] = useState<boolean[]>([]);
  const [umaPorItem, setUmaPorItem] = useState(false);
  const [refrigerado, setRefrigerado] = useState(false);
  const [gerando, setGerando] = useState(false);

  // Cada vez que abre, recomeça com o que a requisição tem.
  useEffect(() => {
    if (!aberto) return;
    setDestino(dados.destino);
    setUso(dados.uso || "");
    setInfo(dados.info || "");
    setMarcados(dados.itens.map(() => true));
    setUmaPorItem(false);
    setRefrigerado(!!dados.refrigerado);
  }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

  const itens = dados.itens.filter((_, i) => marcados[i]);

  const imprimir = async () => {
    if (itens.length === 0) return;
    setGerando(true);
    try {
      const doc = await gerarEtiqueta({ ...dados, destino, uso, info, refrigerado, itens }, umaPorItem);
      imprimirPdf(doc);
    } catch {
      toast.error("Não foi possível gerar a etiqueta.");
    } finally {
      setGerando(false);
    }
  };

  const opcao = (ligado: boolean, mudar: (v: boolean) => void, texto: string) => (
    <label className="flex items-center gap-2 text-sm font-semibold text-slate-700">
      <input type="checkbox" checked={ligado} onChange={(e) => mudar(e.target.checked)} className="h-4 w-4 accent-teal-600" />
      {texto}
    </label>
  );

  return (
    <Dialog open={aberto} onOpenChange={(o) => { if (!o) onFechar(); }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Etiqueta da caixa</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div>
            <label htmlFor="et-destino" className={ROTULO}>Destino</label>
            <input id="et-destino" value={destino} onChange={(e) => setDestino(e.target.value)}
              className={`${CAMPO} w-full px-3 text-base sm:text-sm uppercase`} />
          </div>
          <div>
            <label htmlFor="et-uso" className={ROTULO}>Quando</label>
            <input id="et-uso" value={uso} onChange={(e) => setUso(e.target.value)} placeholder="Ex.: QUA 10/12 · 19H"
              className={`${CAMPO} w-full px-3 text-base sm:text-sm uppercase`} />
          </div>
          <div>
            <label htmlFor="et-info" className={ROTULO}>Informações</label>
            <textarea id="et-info" value={info} onChange={(e) => setInfo(e.target.value)} rows={3}
              placeholder="Cliente, empresa, observação..."
              className={`${CAMPO.replace("h-11", "")} w-full px-3 py-2 text-base sm:text-sm uppercase resize-none`} />
          </div>
          <div>
            <span className={ROTULO}>Nesta caixa</span>
            <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-56 overflow-y-auto">
              {dados.itens.map((it, i) => (
                <label key={i} className="flex items-center gap-2.5 px-3 py-2 text-sm">
                  <input type="checkbox" checked={!!marcados[i]}
                    onChange={(e) => setMarcados((m) => m.map((v, j) => (j === i ? e.target.checked : v)))}
                    className="h-4 w-4 shrink-0 accent-teal-600" />
                  <span className="font-black tabular-nums text-slate-800 shrink-0">{it.qtd}</span>
                  <span className="min-w-0 font-medium text-slate-700 [overflow-wrap:anywhere]">{it.nome}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-1.5">
            {itens.length > 1 && opcao(umaPorItem, setUmaPorItem, `Uma folha por item (${itens.length} folhas)`)}
            {opcao(refrigerado, setRefrigerado, "Manter refrigerado")}
          </div>
          <Button onClick={imprimir} disabled={gerando || itens.length === 0} className={`${BOTAO_PRIMARIO} w-full`}>
            <Printer className="h-4 w-4" /> {gerando ? "Gerando..." : "Imprimir"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
