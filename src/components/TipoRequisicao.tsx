import { useNavigate } from "react-router-dom";
import { ABA, ABA_ATIVA, ABA_INATIVA, ABAS } from "@/lib/estilos";
import { dadosDoTipo, TIPOS, type TipoRequisicao } from "@/lib/especiais";

/** O que vai ser criado: cada tipo abre a sua ficha. */
export function TipoDaNova({ tipo }: { tipo: TipoRequisicao }) {
  const navigate = useNavigate();
  return (
    <div role="tablist" aria-label="Tipo de requisição" className={ABAS}>
      {TIPOS.map((t) => (
        <button
          key={t.tipo}
          type="button"
          role="tab"
          aria-selected={t.tipo === tipo}
          // replace: trocar de tipo não enche o "voltar" do celular.
          onClick={() => { if (t.tipo !== tipo) navigate(dadosDoTipo(t.tipo).href, { replace: true }); }}
          className={`${ABA} !flex-auto sm:!flex-1 !px-1 max-sm:text-[13px] ${t.tipo === tipo ? ABA_ATIVA : ABA_INATIVA}`}
        >
          {t.rotulo}
        </button>
      ))}
    </div>
  );
}
