import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { getRegraPedido, type RegraPedido } from "@/services/api";
import { podePedirNoDia, proximoDiaLiberado, resumoDosDias, temRegra } from "@/lib/diasPedido";

/**
 * Se o solicitante logado pode pedir agora (cronograma de requisições):
 * dia da semana liberado e quantidade do dia ainda não atingida.
 * Lê do banco ao abrir e ao voltar para o app (o dia pode ter virado).
 * Almoxarifado e falha de leitura nunca travam.
 */
export function useDiasPedido() {
  const { user } = useAuth();
  const ehSolicitante = user?.perfil === "SOLICITANTE";
  const [regraLida, setRegraLida] = useState<RegraPedido | undefined>(undefined);
  const [, setTique] = useState(0);

  useEffect(() => {
    if (!user?.id || !ehSolicitante) return;
    let vivo = true;
    const ler = () => {
      getRegraPedido(user.id).then((r) => vivo && setRegraLida(r));
      setTique((t) => t + 1);
    };
    ler();
    const aoVoltar = () => document.visibilityState === "visible" && ler();
    document.addEventListener("visibilitychange", aoVoltar);
    return () => {
      vivo = false;
      document.removeEventListener("visibilitychange", aoVoltar);
    };
  }, [user?.id, ehSolicitante]);

  const r = ehSolicitante ? regraLida : undefined;
  const dias = r && temRegra(r.dias) ? r.dias : undefined;
  const limite = r?.limite ?? null;
  const hoje = new Date();
  const diaLiberado = podePedirNoDia(dias, hoje);
  const limiteAtingido = !!limite && (r?.feitasHoje ?? 0) >= limite;
  return {
    temRegra: !!dias || !!limite,
    podeHoje: diaLiberado && !limiteAtingido,
    /** Por que não pode: o dia não é de pedido, ou já fez as do dia. */
    motivo: !diaLiberado ? ("DIA" as const) : limiteAtingido ? ("LIMITE" as const) : null,
    proximo: proximoDiaLiberado(dias, hoje),
    resumo: resumoDosDias(dias),
    limite,
    feitasHoje: r?.feitasHoje ?? 0,
    /** Na hora de enviar: a tela pode ter ficado aberta e o dia virado. */
    podeAgora: () => podePedirNoDia(dias, new Date()) && !limiteAtingido,
  };
}

/** "1 requisição por dia", "2 requisições por dia". */
export const textoDoLimite = (n: number) => `${n} ${n === 1 ? "requisição" : "requisições"} por dia`;
