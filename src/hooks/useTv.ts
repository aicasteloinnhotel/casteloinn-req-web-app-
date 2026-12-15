import { useCallback, useEffect, useRef, useState } from "react";
import { getFichasEspeciais, getRequisicoesDaTv, getUsuarios } from "@/services/api";
import { montarEspeciais, type MapaDeEspeciais } from "@/lib/especiais";
import { inicioDoDia } from "@/lib/tv";
import { supabase } from "@/lib/supabase";
import type { Requisicao, Usuario } from "@/types";

/** Confere de tempos em tempos mesmo sem aviso: a conexão em tempo real cai sem dizer nada. */
const CONFERIR_A_CADA = 60_000;
/** Com alguém separando, confere mais: a TV acompanha item por item. */
const CONFERIR_SEPARANDO = 10_000;

/**
 * Dados da TV: o que está em aberto, o que foi pedido hoje e os setores do dia. Se
 * a internet cair, o quadro que estava na tela fica, e `atualizadoEm` diz de
 * quando ele é.
 */
export function useTv() {
  const [reqs, setReqs] = useState<Requisicao[] | null>(null);
  const [especiais, setEspeciais] = useState<MapaDeEspeciais | null>(null);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [atualizadoEm, setAtualizadoEm] = useState<number | null>(null);
  const [falhou, setFalhou] = useState(false);
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const vivo = useRef(true);
  const pedido = useRef(0);
  // O banco devolve o item recém-marcado em outra posição. Aqui cada um fica
  // onde apareceu primeiro, que é a ordem do celular de quem separa.
  const ordem = useRef(new Map<string, number>());

  const buscar = useCallback(async () => {
    const meu = ++pedido.current;
    try {
      const dados = await getRequisicoesDaTv(new Date(inicioDoDia(Date.now())));
      // Só vale a resposta mais nova: uma lenta não desfaz o quadro atual.
      if (!vivo.current || meu !== pedido.current) return;
      const lugar = ordem.current;
      for (const r of dados) for (const l of r.itens || []) if (!lugar.has(l.id)) lugar.set(l.id, lugar.size);
      setReqs(dados.map((r) => ({ ...r, itens: [...(r.itens || [])].sort((a, b) => lugar.get(a.id)! - lugar.get(b.id)!) })));
      setAtualizadoEm(Date.now());
      setFalhou(false);
    } catch (e) {
      console.error("TV sem atualizar:", e);
      if (vivo.current && meu === pedido.current) setFalhou(true);
    }
  }, []);

  const buscarFichas = useCallback(() => {
    getFichasEspeciais()
      .then(({ churrascos, eventos }) => vivo.current && setEspeciais(montarEspeciais(churrascos, eventos)))
      .catch(() => { /* sem as fichas, o nome sai da observação */ });
    getUsuarios().then((us) => vivo.current && setUsuarios(us)).catch(() => { /* fica a lista que estava */ });
  }, []);

  useEffect(() => {
    vivo.current = true;
    buscar();
    buscarFichas();
    const avisar = () => {
      if (espera.current) clearTimeout(espera.current);
      espera.current = setTimeout(buscar, 500);
    };
    const canal = supabase
      .channel(`tv-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "requisicoes" }, (p) => {
        avisar();
        if (p.eventType === "INSERT") setTimeout(buscarFichas, 3000);
      })
      // Item marcado no celular: muda aqui na hora, sem esperar a consulta.
      .on("postgres_changes", { event: "*", schema: "public", table: "requisicao_itens" }, (p) => {
        if (p.eventType === "UPDATE") {
          const novo = p.new as { id: string; quantidade: number; quantidade_separada: number | null; unidade_separada: string | null };
          pedido.current++; // uma consulta que saiu antes não desmarca o item
          setReqs((rs) => rs && rs.map((r) => (r.itens?.some((l) => l.id === novo.id)
            ? { ...r, itens: r.itens.map((l) => (l.id === novo.id
              ? { ...l, quantidade: novo.quantidade, quantidade_separada: novo.quantidade_separada, unidade_separada: novo.unidade_separada } : l)) }
            : r)));
        }
        avisar();
      })
      .subscribe();
    const fichas = setInterval(buscarFichas, 15 * 60_000);
    window.addEventListener("online", avisar);
    return () => {
      vivo.current = false;
      if (espera.current) clearTimeout(espera.current);
      clearInterval(fichas);
      window.removeEventListener("online", avisar);
      supabase.removeChannel(canal);
    };
  }, [buscar, buscarFichas]);

  const separando = !!reqs?.some((r) => r.status === "SEPARANDO" || (r.status === "AGUARDANDO" && r.locked_by));
  useEffect(() => {
    const relogio = setInterval(buscar, separando ? CONFERIR_SEPARANDO : CONFERIR_A_CADA);
    return () => clearInterval(relogio);
  }, [buscar, separando]);

  return { reqs, especiais, usuarios, atualizadoEm, falhou };
}
