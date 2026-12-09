import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { FileText, Flame, UtensilsCrossed } from "lucide-react";
import { ABA, ABA_ATIVA, ABA_INATIVA, ABAS } from "@/lib/estilos";

/**
 * Tipo de requisição que o almoxarifado vai criar: Básica (igual à do
 * solicitante), Evento (jantar/buffet) ou Churrasco. As abas de Evento e
 * Churrasco abrem a lista dos já feitos, com o botão de criar um novo.
 * Todos aparecem também nas Requisições (a fazer, lançar...).
 */
const ABAS_TIPO = [
  { rotulo: "Básica", href: "/requisicoes/nova", icone: FileText },
  { rotulo: "Eventos", href: "/eventos", icone: UtensilsCrossed },
  { rotulo: "Churrasco", href: "/churrascos", icone: Flame },
];

export function AbasTipoRequisicao() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <div role="tablist" aria-label="Tipo de requisição" className={ABAS}>
      {ABAS_TIPO.map(({ rotulo, href, icone: Icone }) => {
        const ativa = pathname === href || pathname.startsWith(href + "/");
        return (
          <button
            key={href}
            type="button"
            role="tab"
            aria-selected={ativa}
            onClick={() => !ativa && navigate(href)}
            className={`${ABA} px-2 ${ativa ? ABA_ATIVA : ABA_INATIVA}`}
          >
            <Icone className="h-4 w-4 shrink-0" />
            {rotulo}
          </button>
        );
      })}
    </div>
  );
}
