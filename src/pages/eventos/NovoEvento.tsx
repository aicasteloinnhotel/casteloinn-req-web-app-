import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Plus, Search, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/contexts/AuthContext";
import { criarEvento, getItens, getParametrosCarne, getUsuarios, salvarParametrosCarne } from "@/services/api";
import type { Item, Usuario } from "@/types";
import { TipoDaNova } from "@/components/TipoRequisicao";
import { toast } from "@/lib/toast";
import { formatItemName } from "@/lib/utils";
import { formatarQtd, opcoesDeUnidade } from "@/lib/unidades";
import { buscarItens } from "@/lib/pedido";
import { lerQuantidade } from "@/lib/devolucaoEmLote";
import {
  CHAVES_EVENTO, chaveDe, deGramas, kgValido, lerFator, mostrarFator, palpiteDoCorte, PARAMETROS_PADRAO, paraGramas, paxDoJantar, sugestaoKg,
  type CorCarne, type ParametrosCarne, type TipoEvento,
} from "@/lib/eventos";
import { ABA, ABA_ATIVA, ABA_INATIVA, BOTAO_PRIMARIO, CAMPO, SELETOR, TITULO } from "@/lib/estilos";

const LISTA = "bg-white rounded-xl border border-slate-200 shadow-lg shadow-slate-200/50 overflow-hidden divide-y divide-slate-100";
const ROTULO = "text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1 block";
const CAIXA = "rounded-xl border border-slate-200 bg-white p-3 sm:p-4 shadow-lg shadow-slate-200/50";
const RASCUNHO = "evento_rascunho_v1";
const DONO_DO_TIPO = "evento_dono_"; // + JANTAR / BUFFET: quem recebeu da última vez

/** Corte de carne: a quantidade acompanha PAX × gramas até a pessoa digitar outra. */
type Corte = { item: Item; cor: CorCarne; osso: boolean; unidade: string; qtd: string; manual: boolean };
type Outro = { item: Item; unidade: string; qtd: string };
type Gramas = Record<string, string>;
type ChaveFator = "jantar_margem" | "jantar_fracao";
const FATORES: { chave: ChaveFator; rotulo: string }[] = [
  { chave: "jantar_margem", rotulo: "Primeiro fator do jantar" },
  { chave: "jantar_fracao", rotulo: "Segundo fator do jantar" },
];

type Rascunho = {
  tipo: TipoEvento; nome: string; data: string; horario: string; pax: string; donoId: string; gramas: Gramas; fatores?: Gramas;
  cortes: { item_id: string; cor: CorCarne; osso: boolean; unidade: string; qtd: string; manual: boolean }[];
  outros: { item_id: string; unidade: string; qtd: string }[];
};

const hoje = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const lerRascunho = (): Rascunho | null => {
  try {
    const t = localStorage.getItem(RASCUNHO);
    return t ? (JSON.parse(t) as Rascunho) : null;
  } catch {
    return null;
  }
};

const lembrar = (chave: string) => { try { return localStorage.getItem(chave) || ""; } catch { return ""; } };

/** Quem recebe por padrão: o último usado no tipo; senão o setor que combina. */
const donoPadrao = (us: Usuario[], tipo: TipoEvento) => {
  const ultimo = lembrar(DONO_DO_TIPO + tipo);
  if (ultimo && us.some((u) => u.id === ultimo)) return ultimo;
  const padrao = tipo === "JANTAR" ? /jantar|cozinha/i : /evento/i;
  const doSetor = us.filter((u) => padrao.test(u.nome) || padrao.test(u.departamento));
  return (doSetor.find((u) => padrao.test(u.nome)) || doSetor[0])?.id || "";
};

const unidadeKg = (item: Item) => {
  const us = opcoesDeUnidade(item, "");
  return us.includes("KG") ? "KG" : us[0] || item.unidade || "KG";
};

export default function NovoEvento() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [catalogo, setCatalogo] = useState<Item[]>([]);
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  // O tipo vem do seletor do topo (?tipo=JANTAR ou BUFFET).
  const [consulta] = useSearchParams();
  const tipo: TipoEvento = consulta.get("tipo") === "JANTAR" ? "JANTAR" : "BUFFET";
  const [nome, setNome] = useState("");
  const [data, setData] = useState(hoje());
  const [horario, setHorario] = useState("");
  const [pax, setPax] = useState("");
  const [donoId, setDonoId] = useState("");
  const [params, setParams] = useState<ParametrosCarne>(PARAMETROS_PADRAO);
  // Gramas mudadas só neste evento (vazio = segue o padrão).
  const [gramas, setGramas] = useState<Gramas>({});
  // Fatores do jantar mudados só nesta ficha (vazio = segue o padrão).
  const [fatores, setFatores] = useState<Gramas>({});
  const [fatoresAbertos, setFatoresAbertos] = useState(false);
  const [salvandoGramas, setSalvandoGramas] = useState(false);
  const [cortes, setCortes] = useState<Corte[]>([]);
  const [outros, setOutros] = useState<Outro[]>([]);
  const [buscaCarne, setBuscaCarne] = useState("");
  const [buscaOutro, setBuscaOutro] = useState("");
  const [outrosAberto, setOutrosAberto] = useState(false);
  const [gramasAbertas, setGramasAbertas] = useState(false);

  useEffect(() => {
    let vivo = true;
    Promise.all([getItens(), getUsuarios(), getParametrosCarne().catch(() => PARAMETROS_PADRAO)])
      .then(([itens, us, ps]) => {
        if (!vivo) return;
        const ativos = itens.filter((i) => i.ativo);
        const ativosUs = us.filter((u) => u.ativo);
        setCatalogo(ativos);
        setUsuarios(ativosUs);
        setParams(ps);
        const r = lerRascunho();
        if (r) {
          setNome(r.nome || ""); setData(r.data || hoje()); setHorario(r.horario || ""); setPax(r.pax || "");
          setGramas(r.gramas || {});
          setFatores(r.fatores || {});
          const porId = new Map(ativos.map((i) => [i.id, i]));
          setCortes((r.cortes || []).flatMap((c) => {
            const item = porId.get(c.item_id);
            return item ? [{ item, cor: c.cor, osso: c.osso, unidade: c.unidade, qtd: c.qtd, manual: c.manual }] : [];
          }));
          const os = (r.outros || []).flatMap((o) => {
            const item = porId.get(o.item_id);
            return item ? [{ item, unidade: o.unidade, qtd: o.qtd }] : [];
          });
          setOutros(os);
          setOutrosAberto(os.length > 0);
        }
        setDonoId(r?.donoId && r.tipo === tipo && ativosUs.some((u) => u.id === r.donoId) ? r.donoId : donoPadrao(ativosUs, tipo));
      })
      .catch(() => toast.error("Não foi possível carregar os materiais."))
      .finally(() => vivo && setCarregando(false));
    return () => { vivo = false; };
  }, []);

  // Rascunho: sair no meio não perde o evento.
  useEffect(() => {
    if (carregando) return;
    try {
      const r: Rascunho = {
        tipo, nome, data, horario, pax, donoId, gramas, fatores,
        cortes: cortes.map((c) => ({ item_id: c.item.id, cor: c.cor, osso: c.osso, unidade: c.unidade, qtd: c.qtd, manual: c.manual })),
        outros: outros.map((o) => ({ item_id: o.item.id, unidade: o.unidade, qtd: o.qtd })),
      };
      localStorage.setItem(RASCUNHO, JSON.stringify(r));
    } catch { /* sem armazenamento: segue sem rascunho */ }
  }, [carregando, tipo, nome, data, horario, pax, donoId, gramas, fatores, cortes, outros]);

  const digitado = Math.max(0, Math.floor(Number(pax) || 0));
  // No jantar a pessoa informa o total do dia seguinte; o PAX sai da conta.
  const fatorDe = (chave: ChaveFator) => {
    const f = lerFator(fatores[chave] ?? "");
    return Number.isNaN(f) ? params[chave] : f;
  };
  const fatorErrado = (chave: ChaveFator) => !!fatores[chave]?.trim() && Number.isNaN(lerFator(fatores[chave]));
  const fatoresMudados = FATORES.filter(({ chave }) => fatorDe(chave) !== params[chave]);
  const paxNum = tipo === "JANTAR" ? paxDoJantar(digitado, fatorDe("jantar_margem"), fatorDe("jantar_fracao")) : digitado;
  /** kg por PAX valendo neste evento: o digitado, ou o padrão. */
  const kgDe = (chave: keyof ParametrosCarne) => {
    const g = gramas[chave];
    const kg = g ? deGramas(Number(g)) : NaN;
    return kgValido(kg) ? kg : params[chave];
  };
  const gramasMudadas = CHAVES_EVENTO.filter(({ chave }) => paraGramas(kgDe(chave)) !== paraGramas(params[chave]));
  const sugestaoDo = (c: Corte) => (c.unidade === "KG" ? sugestaoKg(paxNum, kgDe(chaveDe(c.cor, c.osso))) : 0);
  const num = (s: string) => { const n = lerQuantidade(s); return Number.isFinite(n) && n > 0 ? n : 0; };
  /** Quantidade do corte: a digitada, ou a sugerida enquanto ninguém mexeu. */
  const qtdDoCorte = (c: Corte) => (c.manual ? num(c.qtd) : sugestaoDo(c));
  const cortesValendo = cortes.filter((c) => qtdDoCorte(c) > 0);
  const outrosValendo = outros.filter((o) => num(o.qtd) > 0);
  const kgTotal = Math.round(cortesValendo.filter((c) => c.unidade === "KG").reduce((s, c) => s + qtdDoCorte(c), 0) * 100) / 100;
  const nomeFinal = nome.trim() || (tipo === "JANTAR" ? "JANTAR" : "");
  const dono = usuarios.find((u) => u.id === donoId);
  const podeCriar = !!nomeFinal && !!dono && cortesValendo.length + outrosValendo.length > 0 && !enviando;

  // Trocou Jantar ↔ Evento no topo: quem recebe acompanha; o resto fica.
  const tipoAnterior = useRef(tipo);
  useEffect(() => {
    if (tipoAnterior.current === tipo) return;
    tipoAnterior.current = tipo;
    setDonoId(donoPadrao(usuarios, tipo));
  }, [tipo, usuarios]);

  const mudarCorte = (itemId: string, mudanca: Partial<Corte>) =>
    setCortes((cs) => cs.map((c) => (c.item.id === itemId ? { ...c, ...mudanca } : c)));

  const adicionarCorte = (item: Item) => {
    const { cor, osso } = palpiteDoCorte(item.nome);
    setCortes((cs) => (cs.some((c) => c.item.id === item.id) ? cs : [...cs, { item, cor, osso, unidade: unidadeKg(item), qtd: "", manual: false }]));
    setBuscaCarne("");
  };

  const adicionarOutro = (item: Item) => {
    setOutros((os) => (os.some((o) => o.item.id === item.id) ? os : [...os, { item, unidade: opcoesDeUnidade(item, "")[0] || item.unidade || "UN", qtd: "" }]));
    setBuscaOutro("");
    setTimeout(() => (document.getElementById(`outro-${item.id}`) as HTMLInputElement | null)?.focus(), 50);
  };

  const jaNoEvento = new Set([...cortes.map((c) => c.item.id), ...outros.map((o) => o.item.id)]);
  const achar = (t: string) => (t.trim().length < 2 ? [] : buscarItens(catalogo, t.trim()).filter((i) => !jaNoEvento.has(i.id)).slice(0, 6));

  /** As gramas deste evento viram o padrão dos próximos. */
  const salvarGramas = async () => {
    if (!user) return;
    setSalvandoGramas(true);
    try {
      const mudancas: Partial<ParametrosCarne> = {};
      for (const { chave } of gramasMudadas) mudancas[chave] = kgDe(chave);
      setParams(await salvarParametrosCarne(mudancas, user.id));
      setGramas({});
      toast.success("Gramas salvas: os próximos Eventos começam com elas.");
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível salvar as gramas.");
    } finally {
      setSalvandoGramas(false);
    }
  };

  /** Os fatores desta ficha viram o padrão dos próximos jantares. */
  const salvarFatores = async () => {
    if (!user) return;
    setSalvandoGramas(true);
    try {
      const mudancas: Partial<ParametrosCarne> = {};
      for (const { chave } of fatoresMudados) mudancas[chave] = fatorDe(chave);
      setParams(await salvarParametrosCarne(mudancas, user.id));
      setFatores({});
      setFatoresAbertos(false);
      toast.success("Fatores salvos: os próximos jantares começam com eles.");
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível salvar os fatores.");
    } finally {
      setSalvandoGramas(false);
    }
  };

  const criar = async () => {
    if (!user || !dono || !podeCriar) return;
    setEnviando(true);
    try {
      const criada = await criarEvento(
        {
          tipo, nome: nomeFinal, data_evento: data || null, horario, pax: paxNum || null,
          carnes: cortesValendo.map((c) => ({
            item_id: c.item.id, nome: formatItemName(c.item.nome), cor: c.cor, osso: c.osso, pax: paxNum, kg_por_pax: kgDe(chaveDe(c.cor, c.osso)),
          })),
        },
        { id: dono.id, departamento: dono.departamento },
        [
          ...cortesValendo.map((c) => ({ item_id: c.item.id, quantidade: qtdDoCorte(c), unidade: c.unidade, nome: formatItemName(c.item.nome) })),
          ...outrosValendo.map((o) => ({ item_id: o.item.id, quantidade: num(o.qtd), unidade: o.unidade, nome: formatItemName(o.item.nome) })),
        ],
        user.id,
      );
      try {
        localStorage.removeItem(RASCUNHO);
        localStorage.setItem(DONO_DO_TIPO + tipo, dono.id);
      } catch { /* ok */ }
      toast.success(`${tipo === "JANTAR" ? "Jantar" : "Evento"} criado: REQ #${criada.codigo_requisicao ?? ""}.`);
      navigate(`/requisicoes/${criada.id}`);
    } catch (e: any) {
      toast.error(e?.message || "Não foi possível criar o Evento.");
    } finally {
      setEnviando(false);
    }
  };

  if (carregando) {
    return <div className="py-20 text-center text-slate-600 font-medium">Carregando materiais...</div>;
  }

  const achadosCarne = achar(buscaCarne);
  const achadosOutro = achar(buscaOutro);

  return (
    <div className="max-w-3xl lg:max-w-5xl mx-auto space-y-4 pb-4">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate("/requisicoes")} aria-label="Voltar"
          className="rounded-full bg-slate-100 hover:bg-slate-200 text-teal-900 shrink-0">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <h1 className={`${TITULO} min-w-0 flex-1`}>Nova requisição</h1>
      </div>

      <TipoDaNova tipo={tipo} />

      {/* Computador: o evento à esquerda, sempre à vista, e os itens à direita. */}
      <div className="space-y-4 lg:space-y-0 lg:grid lg:grid-cols-[20rem_minmax(0,1fr)] lg:gap-5 lg:items-start">
      <div className="space-y-4 lg:sticky lg:top-4">
      {/* EVENTO */}
      <section className={`${CAIXA} space-y-3`}>
        <div>
          <label htmlFor="ev-nome" className={ROTULO}>{tipo === "JANTAR" ? "Nome" : "Nome do Evento"}</label>
          <input id="ev-nome" value={nome} onChange={(e) => setNome(e.target.value)}
            placeholder={tipo === "JANTAR" ? "JANTAR" : "Ex.: Ouro Fino · Sala Tulipa"}
            className={`${CAMPO} w-full px-3 text-base sm:text-sm`} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ev-data" className={ROTULO}>Data</label>
            <input id="ev-data" type="date" value={data} onChange={(e) => setData(e.target.value)} className={`${CAMPO} w-full px-3`} />
          </div>
          <div>
            <label htmlFor="ev-horario" className={ROTULO}>Horário</label>
            <input id="ev-horario" value={horario} onChange={(e) => setHorario(e.target.value)}
              placeholder="19h" className={`${CAMPO} w-full px-3 text-base sm:text-sm`} />
          </div>
        </div>
        <div className={`grid gap-3 items-end ${tipo === "JANTAR" ? "grid-cols-2" : "grid-cols-[minmax(0,1fr)_minmax(0,2fr)]"}`}>
          <div>
            <label htmlFor="ev-pax" className={ROTULO}>{tipo === "JANTAR" ? "Total dia seguinte" : "PAX"}</label>
            <input id="ev-pax" type="text" inputMode="numeric" value={pax}
              onChange={(e) => setPax(e.target.value.replace(/\D/g, ""))}
              placeholder="0" className={`${CAMPO} w-full px-3 text-base font-black`} />
          </div>
          {tipo === "JANTAR" && (
            <button type="button" onClick={() => setFatoresAbertos((a) => !a)} aria-expanded={fatoresAbertos || fatoresMudados.length > 0}
              className="min-h-11 text-left text-xs leading-tight text-slate-600 tabular-nums">
              <strong aria-live="polite" className="block text-base font-black leading-tight text-teal-900">{paxNum} PAX</strong>
              total × {mostrarFator(fatorDe("jantar_margem"))} × {mostrarFator(fatorDe("jantar_fracao"))}{" "}
              <span className="font-bold text-teal-700">Mudar</span>
            </button>
          )}
          {tipo === "JANTAR" && (fatoresAbertos || fatoresMudados.length > 0 || FATORES.some(({ chave }) => fatorErrado(chave))) && (
            <div className="col-span-2 space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                Total
                {FATORES.map(({ chave, rotulo }) => (
                  <React.Fragment key={chave}>
                    <span aria-hidden="true">×</span>
                    <input type="text" inputMode="decimal" autoComplete="off" value={fatores[chave] ?? ""}
                      onChange={(e) => setFatores((f) => ({ ...f, [chave]: e.target.value.replace(/[^\d.,]/g, "").slice(0, 6) }))}
                      placeholder={mostrarFator(params[chave])} aria-label={rotulo} aria-invalid={fatorErrado(chave)}
                      className={`${CAMPO} !h-9 w-16 min-w-0 px-2 text-center text-base font-black placeholder:text-slate-500 tabular-nums ${fatorErrado(chave) ? "!border-red-400" : ""}`} />
                  </React.Fragment>
                ))}
              </div>
              {FATORES.some(({ chave }) => fatorErrado(chave)) ? (
                <p className="text-xs font-semibold text-red-600">O fator precisa ser maior que 0 e até 5. Ex.: 0,4</p>
              ) : fatoresMudados.length > 0 && (
                <Button variant="outline" onClick={salvarFatores} disabled={salvandoGramas}
                  className="h-9 px-3 text-xs font-bold text-teal-700 border-teal-200 bg-white hover:bg-teal-50 shadow-none">
                  {salvandoGramas ? "Salvando..." : "Salvar como padrão"}
                </Button>
              )}
            </div>
          )}
          <div className={tipo === "JANTAR" ? "col-span-2" : ""}>
            <label htmlFor="ev-dono" className={ROTULO}>Quem recebe</label>
            <select id="ev-dono" value={donoId} onChange={(e) => setDonoId(e.target.value)} className={`${SELETOR} w-full`}>
              <option value="" disabled>Escolha...</option>
              {usuarios.slice().sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")).map((u) => (
                <option key={u.id} value={u.id}>{u.nome} · {u.departamento}</option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* GRAMAS POR PAX: quase nunca mudam, ficam recolhidas. */}
      {gramasAbertas || gramasMudadas.length > 0 ? (
      <section className={`${CAIXA} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-black uppercase tracking-wider text-slate-600">Carne por PAX</h2>
          {gramasMudadas.length > 0 && (
            <Button variant="outline" onClick={salvarGramas} disabled={salvandoGramas}
              className="h-8 px-3 text-xs font-bold text-teal-700 border-teal-200 bg-white hover:bg-teal-50 shadow-none">
              {salvandoGramas ? "Salvando..." : "Salvar como padrão"}
            </Button>
          )}
        </div>
        <div className="grid grid-cols-2 gap-x-3 gap-y-2">
          {CHAVES_EVENTO.map(({ chave, rotulo }) => (
            <label key={chave} className="flex items-center justify-between gap-2 min-w-0">
              <span className="text-sm font-semibold text-slate-700 min-w-0 leading-tight">{rotulo}</span>
              <span className="relative w-20 shrink-0">
                <input type="text" inputMode="numeric" value={gramas[chave] ?? ""}
                  onChange={(e) => setGramas((g) => ({ ...g, [chave]: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
                  placeholder={String(paraGramas(params[chave]))}
                  aria-label={`${rotulo}: gramas por PAX`}
                  className={`${CAMPO} !h-9 w-full pl-2 pr-6 text-right text-base font-black placeholder:text-slate-500 tabular-nums`} />
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">g</span>
              </span>
            </label>
          ))}
        </div>
      </section>
      ) : (
        <button type="button" onClick={() => setGramasAbertas(true)}
          className="w-full min-h-9 px-1 flex items-center gap-2 text-left text-xs text-slate-600 hover:text-teal-800">
          <span className="min-w-0 truncate">
            Por PAX: vermelha <strong>{paraGramas(params.vermelha_sem_osso)} g</strong>, branca <strong>{paraGramas(params.branca_sem_osso)} g</strong>
          </span>
          <span className="ml-auto shrink-0 font-bold text-teal-700">Mudar</span>
        </button>
      )}

      </div>

      <div className="space-y-4 min-w-0">
      {/* CARNES */}
      <section className="space-y-2">
        <h2 className="flex items-baseline gap-1.5 px-1 text-xs font-black uppercase tracking-wider text-slate-600">
          Carnes
          {kgTotal > 0 && <span className="font-semibold text-slate-500">· {formatarQtd(kgTotal)} kg</span>}
        </h2>
        <div className={LISTA}>
          {cortes.map((c) => {
            const sug = sugestaoDo(c);
            const g = paraGramas(kgDe(chaveDe(c.cor, c.osso)));
            const nomeCorte = formatItemName(c.item.nome);
            return (
              <div key={c.item.id} className={`px-3 py-1.5 space-y-1.5 ${qtdDoCorte(c) > 0 ? "bg-teal-50/50" : ""}`}>
                <div className="flex items-start gap-2">
                  <p className="flex-1 min-w-0 pt-1.5 text-sm font-bold text-slate-800 [overflow-wrap:anywhere]">{nomeCorte}</p>
                  <Button variant="ghost" size="icon" onClick={() => setCortes((cs) => cs.filter((x) => x.item.id !== c.item.id))}
                    aria-label={`Tirar ${nomeCorte}`} title="Tirar do Evento"
                    className="h-8 w-8 shrink-0 text-red-500 hover:text-red-700 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div role="radiogroup" aria-label={`Tipo de carne de ${nomeCorte}`} className="flex h-8 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                    {(["VERMELHA", "BRANCA"] as CorCarne[]).map((cor) => (
                      <button key={cor} type="button" role="radio" aria-checked={c.cor === cor} onClick={() => mudarCorte(c.item.id, { cor })}
                        className={`${ABA} px-1 text-xs whitespace-nowrap ${c.cor === cor ? ABA_ATIVA : ABA_INATIVA}`}>
                        {cor === "VERMELHA" ? "Vermelha" : "Branca"}
                      </button>
                    ))}
                  </div>
                  <div role="radiogroup" aria-label={`Osso de ${nomeCorte}`} className="flex h-8 p-0.5 bg-slate-100 rounded-lg border border-slate-200">
                    {[false, true].map((osso) => (
                      <button key={String(osso)} type="button" role="radio" aria-checked={c.osso === osso} onClick={() => mudarCorte(c.item.id, { osso })}
                        className={`${ABA} px-1 text-xs whitespace-nowrap ${c.osso === osso ? ABA_ATIVA : ABA_INATIVA}`}>
                        {osso ? "C/ osso" : "S/ osso"}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <p className="flex-1 min-w-0 text-xs text-slate-500 tabular-nums">
                    {c.unidade === "KG" && paxNum > 0 ? (
                      <>
                        {paxNum} PAX × {g} g = {formatarQtd(sug)} kg
                        {c.manual && num(c.qtd) !== sug && (
                          <button type="button" onClick={() => mudarCorte(c.item.id, { manual: false, qtd: "" })}
                            className="block font-bold text-teal-700 hover:underline">usar o sugerido</button>
                        )}
                      </>
                    ) : c.unidade === "KG" ? (tipo === "JANTAR" ? "Informe o total de pessoas" : "Informe o PAX para calcular") : ""}
                  </p>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="text" inputMode="decimal" autoComplete="off"
                      value={c.manual ? c.qtd : sug > 0 ? formatarQtd(sug) : ""}
                      onChange={(e) => mudarCorte(c.item.id, { qtd: e.target.value.replace(/[^\d.,]/g, ""), manual: true })}
                      onFocus={(e) => e.target.select()}
                      placeholder="0"
                      aria-label={`Quantidade de ${nomeCorte}`}
                      className={`${CAMPO} !h-9 w-20 px-2 text-center text-base font-black tabular-nums`}
                    />
                    <select value={c.unidade} onChange={(e) => mudarCorte(c.item.id, { unidade: e.target.value })}
                      aria-label={`Unidade de ${nomeCorte}`} className={`${SELETOR} !h-9 w-[4.25rem] !px-2`}>
                      {opcoesDeUnidade(c.item, c.unidade).map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
          <div className="relative px-3 py-2 bg-slate-50/60">
            <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input value={buscaCarne} onChange={(e) => setBuscaCarne(e.target.value)}
              placeholder="Adicionar carne..." aria-label="Adicionar carne"
              className={`${CAMPO} w-full pl-9 pr-3 text-base sm:text-sm font-medium placeholder:font-normal placeholder:text-slate-400`} />
          </div>
          {achadosCarne.map((i) => (
            <button key={i.id} type="button" onClick={() => adicionarCorte(i)}
              className="w-full text-left px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-teal-50">
              {formatItemName(i.nome)}
            </button>
          ))}
        </div>
      </section>

      {/* OUTROS ITENS: a exceção. Fica fechado até precisar. */}
      {outrosAberto ? (
        <section className="space-y-2">
          <h2 className="px-1 text-xs font-black uppercase tracking-wider text-slate-600">Outros itens</h2>
          <div className={LISTA}>
            {outros.map((o) => {
              const nomeItem = formatItemName(o.item.nome);
              return (
                <div key={o.item.id} className="grid grid-cols-[minmax(0,1fr)_4.5rem_4.25rem_2.25rem] items-center gap-1.5 pl-3 pr-1 py-1 sm:py-1.5">
                  <label htmlFor={`outro-${o.item.id}`} className="min-w-0 text-[13px] sm:text-sm leading-tight font-bold text-slate-800 [overflow-wrap:anywhere]">{nomeItem}</label>
                  <input id={`outro-${o.item.id}`} type="text" inputMode="decimal" autoComplete="off" value={o.qtd}
                    onChange={(e) => setOutros((os) => os.map((x) => (x.item.id === o.item.id ? { ...x, qtd: e.target.value.replace(/[^\d.,]/g, "") } : x)))}
                    onFocus={(e) => e.target.select()} placeholder="0" aria-label={`Quantidade de ${nomeItem}`}
                    className={`${CAMPO} !h-9 w-full px-1 text-center text-base font-black tabular-nums`} />
                  <select value={o.unidade}
                    onChange={(e) => setOutros((os) => os.map((x) => (x.item.id === o.item.id ? { ...x, unidade: e.target.value } : x)))}
                    aria-label={`Unidade de ${nomeItem}`} className={`${SELETOR} !h-9 w-full !px-1.5`}>
                    {opcoesDeUnidade(o.item, o.unidade).map((u) => <option key={u} value={u}>{u}</option>)}
                  </select>
                  <Button variant="ghost" size="icon" onClick={() => setOutros((os) => os.filter((x) => x.item.id !== o.item.id))}
                    aria-label={`Tirar ${nomeItem}`} className="h-9 w-9 shrink-0 text-red-500 hover:text-red-700 hover:bg-red-50">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              );
            })}
            <div className="relative px-3 py-2 bg-slate-50/60">
              <Search className="absolute left-6 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
              <input value={buscaOutro} onChange={(e) => setBuscaOutro(e.target.value)} autoFocus={outros.length === 0}
                placeholder="Buscar item..." aria-label="Adicionar outro item"
                className={`${CAMPO} w-full pl-9 pr-3 text-base sm:text-sm font-medium placeholder:font-normal placeholder:text-slate-400`} />
            </div>
            {achadosOutro.map((i) => (
              <button key={i.id} type="button" onClick={() => adicionarOutro(i)}
                className="w-full text-left px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-teal-50">
                {formatItemName(i.nome)}
                <span className="ml-2 text-xs font-normal text-slate-500">{(i.unidades?.length ? i.unidades : [i.unidade]).join(" · ")}</span>
              </button>
            ))}
          </div>
        </section>
      ) : (
        <button type="button" onClick={() => setOutrosAberto(true)}
          className="flex items-center gap-1.5 px-1 text-sm font-bold text-teal-700 hover:underline">
          <Plus className="h-4 w-4" /> Outro item
        </button>
      )}

      {/* Criar: preso no pé da tela, como o do churrasco. */}
      <div className="sticky bottom-3 z-20 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-1.5 pl-4 shadow-md">
        <p className="flex-1 min-w-0 text-sm font-bold text-slate-700 truncate">
          {cortesValendo.length + outrosValendo.length} {cortesValendo.length + outrosValendo.length === 1 ? "item" : "itens"}
          {kgTotal > 0 && <span className="font-medium text-slate-500"> · {formatarQtd(kgTotal)} kg de carne</span>}
        </p>
        <Button onClick={criar} disabled={!podeCriar} className={`${BOTAO_PRIMARIO} shadow-none`}
          title={!nomeFinal ? "Informe o nome do Evento" : !dono ? "Escolha quem recebe" : cortesValendo.length + outrosValendo.length === 0 ? "Adicione uma carne" : undefined}>
          <Send className="h-4 w-4" /> {enviando ? "Criando..." : tipo === "JANTAR" ? "Criar Jantar" : "Criar Evento"}
        </Button>
      </div>
      </div>
      </div>
    </div>
  );
}
