import React from "react";
import { useNavigate } from "react-router-dom";
import { ABA, ABA_ATIVA, ABA_INATIVA, ABAS } from "@/lib/estilos";
import { dadosDoTipo, TIPOS, type TipoRequisicao } from "@/lib/especiais";

/**
 * A barra de tipo, igual na lista e na criação: no mesmo lugar, com os mesmos
 * nomes. Na lista ela filtra e ganha "Todos"; na criação, abre a ficha do tipo.
 */
export function BarraDeTipo({ tipo, aoEscolher, comTodos }: {
  /** null = todos. */
  tipo: TipoRequisicao | null;
  aoEscolher: (t: TipoRequisicao | null) => void;
  comTodos?: boolean;
}) {
  const opcoes: { tipo: TipoRequisicao | null; rotulo: string }[] = [...(comTodos ? [{ tipo: null, rotulo: "Todos" }] : []), ...TIPOS];
  return (
    <div role="tablist" aria-label="Tipo de requisição" className={ABAS}>
      {opcoes.map((t) => (
        <button
          key={t.rotulo}
          type="button"
          role="tab"
          aria-selected={t.tipo === tipo}
          onClick={() => { if (t.tipo !== tipo) aoEscolher(t.tipo); }}
          className={`${ABA} !flex-auto sm:!flex-1 !px-1 max-sm:text-[13px] ${t.tipo === tipo ? ABA_ATIVA : ABA_INATIVA}`}
        >
          {t.rotulo}
        </button>
      ))}
    </div>
  );
}

export function TipoDaNova({ tipo }: { tipo: TipoRequisicao }) {
  const navigate = useNavigate();
  // replace: trocar de tipo não enche o "voltar" do celular.
  return <BarraDeTipo tipo={tipo} aoEscolher={(t) => t && navigate(dadosDoTipo(t).href, { replace: true })} />;
}
