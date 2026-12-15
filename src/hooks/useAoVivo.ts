import { useEffect, useRef, useState } from "react";
import { hasSupabaseKeys, supabase } from "@/lib/supabase";
import { CANAL_AO_VIVO, EVENTO_PASSO, lerAoVivo, REPETE_MS, VALE_MS, type AoVivo } from "@/lib/aoVivo";

/** No celular de quem separa: conta à TV em que passo está. Falhar não atrapalha a separação. */
export function useContarPasso(atual: AoVivo | null) {
  const ultimo = useRef(atual);
  ultimo.current = atual;
  const enviar = useRef<() => void>(() => {});
  const ligado = !!atual;

  useEffect(() => {
    if (!hasSupabaseKeys || !ligado) return;
    let pronto = false;
    const canal = supabase.channel(CANAL_AO_VIVO);
    enviar.current = () => {
      if (pronto && ultimo.current) canal.send({ type: "broadcast", event: EVENTO_PASSO, payload: ultimo.current }).catch(() => {});
    };
    canal.subscribe((s) => { pronto = s === "SUBSCRIBED"; enviar.current(); });
    const t = setInterval(() => enviar.current(), REPETE_MS);
    return () => { clearInterval(t); enviar.current = () => {}; supabase.removeChannel(canal); };
  }, [ligado]);

  const chave = JSON.stringify(atual);
  useEffect(() => { enviar.current(); }, [chave]);
}

/** Na TV: o passo de cada requisição que está sendo separada agora. */
export function usePassos(): Map<string, AoVivo> {
  const [passos, setPassos] = useState<Map<string, AoVivo & { em: number }>>(new Map());
  useEffect(() => {
    if (!hasSupabaseKeys) return;
    const canal = supabase
      .channel(CANAL_AO_VIVO)
      .on("broadcast", { event: EVENTO_PASSO }, ({ payload }) => {
        const p = lerAoVivo(payload);
        if (p) setPassos((m) => new Map(m).set(p.id, { ...p, em: Date.now() }));
      })
      .subscribe();
    const limpar = setInterval(() => setPassos((m) => {
      const vivos = [...m].filter(([, p]) => Date.now() - p.em < VALE_MS);
      return vivos.length === m.size ? m : new Map(vivos);
    }), 5000);
    return () => { clearInterval(limpar); supabase.removeChannel(canal); };
  }, []);
  return passos;
}
