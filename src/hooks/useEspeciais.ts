import { useEffect, useState } from "react";
import { getFichasEspeciais } from "@/services/api";
import { montarEspeciais, type MapaDeEspeciais } from "@/lib/especiais";

/**
 * Fichas de churrasco, jantar e evento, por requisição. `versao` muda quando a
 * lista é atualizada (lastUpdated), e as fichas acompanham.
 * Enquanto não chegam é null: o tipo sai da observação (ver especiais.ts).
 */
export function useEspeciais(ligado: boolean, versao?: unknown): MapaDeEspeciais | null {
  const [mapa, setMapa] = useState<MapaDeEspeciais | null>(null);
  useEffect(() => {
    if (!ligado) return;
    let vivo = true;
    getFichasEspeciais()
      .then(({ churrascos, eventos }) => { if (vivo) setMapa(montarEspeciais(churrascos, eventos)); })
      .catch((e) => console.warn("Fichas de churrasco e evento indisponíveis:", e));
    return () => { vivo = false; };
  }, [ligado, versao]);
  return mapa;
}

/** Computador: cabe a lista de materiais de um lado e o pedido do outro. */
export function useTelaLarga(): boolean {
  const consulta = "(min-width: 1024px)";
  const [larga, setLarga] = useState(() => typeof window !== "undefined" && window.matchMedia(consulta).matches);
  useEffect(() => {
    const m = window.matchMedia(consulta);
    const mudou = () => setLarga(m.matches);
    m.addEventListener("change", mudou);
    return () => m.removeEventListener("change", mudou);
  }, []);
  return larga;
}
