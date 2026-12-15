// Janela do "Compartilhar": prévia do comprovante em imagem, fotos tiradas na
// hora (entram na mesma imagem) e Enviar (WhatsApp pelo menu do celular).
// Nada é gravado: as fotos ficam só no aparelho e na mensagem enviada.
import React, { useEffect, useRef, useState } from "react";
import { Camera, Loader2, Send, X } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BOTAO_PRIMARIO, BOTAO_SECUNDARIO } from "@/lib/estilos";
import { gerarImagemComprovante, gerarImagemResumo, reduzirFoto, type DadosImagem } from "@/lib/comprovanteImagem";
import type { ResumoChurrasco } from "@/lib/churrasco";
import { MAX_FOTOS } from "@/lib/arrumarFotos";
import { toast } from "@/lib/toast";

interface Props {
  aberto: boolean;
  onFechar: () => void;
  /** Dados da folha (sem as fotos); as assinaturas já em data URL. */
  carregarDados: () => Promise<DadosImagem>;
  texto: string;
  nomeArquivo: string;
  /** Fim do churrasco: a mesma janela mostra o resumo, sem fotos nem assinaturas. */
  resumo?: { dados: ResumoChurrasco; texto: string; nomeArquivo: string };
}

export function CompartilharEntrega({ aberto, onFechar, carregarDados, texto, nomeArquivo, resumo }: Props) {
  const noResumo = !!resumo;
  const [dados, setDados] = useState<DadosImagem | null>(null);
  const [fotos, setFotos] = useState<Blob[]>([]);
  const [imagem, setImagem] = useState<Blob | null>(null);
  const [previa, setPrevia] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [preparando, setPreparando] = useState(false);
  /** Muda ao abrir e fechar: foto que termina de preparar depois não entra na próxima. */
  const vez = useRef(0);
  const entradaFoto = useRef<HTMLInputElement>(null);

  // Ao abrir: busca os dados (assinaturas) uma vez. Ao fechar: limpa tudo.
  useEffect(() => {
    vez.current += 1;
    setPreparando(false);
    if (!aberto) {
      setDados(null);
      setFotos([]);
      setImagem(null);
      return;
    }
    let vivo = true;
    carregarDados()
      .then((d) => vivo && setDados(d))
      .catch(() => toast.error("Não foi possível montar o comprovante."));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aberto]);

  // Refaz a imagem quando chegam os dados ou muda alguma foto.
  useEffect(() => {
    if (!dados) return;
    let vivo = true;
    setGerando(true);
    (noResumo ? gerarImagemResumo(resumo!.dados) : gerarImagemComprovante({ ...dados, fotos }))
      .then((b) => vivo && setImagem(b))
      .catch(() => toast.error("Não foi possível gerar a imagem."))
      .finally(() => vivo && setGerando(false));
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dados, fotos, noResumo]);

  useEffect(() => {
    if (!imagem) { setPrevia(null); return; }
    const url = URL.createObjectURL(imagem);
    setPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [imagem]);

  const miniaturas = React.useMemo(() => fotos.map((f) => URL.createObjectURL(f)), [fotos]);
  useEffect(() => () => miniaturas.forEach((u) => URL.revokeObjectURL(u)), [miniaturas]);

  const adicionarFotos = async (lista: FileList | null) => {
    const escolhidas = Array.from(lista || []).filter((f) => f.type.startsWith("image/"));
    if (!escolhidas.length) return;
    const cabem = MAX_FOTOS - fotos.length;
    if (escolhidas.length > cabem) toast.info(`No máximo ${MAX_FOTOS} fotos.`);
    const minha = vez.current;
    setPreparando(true);
    const prontas: Blob[] = [];
    let falhas = 0;
    // Uma de cada vez: é o que segura a memória do celular.
    for (const f of escolhidas.slice(0, cabem)) {
      const pronta = await reduzirFoto(f).catch(() => null);
      if (vez.current !== minha) return;
      if (pronta) prontas.push(pronta);
      else falhas += 1;
    }
    if (falhas) toast.error(falhas === 1 ? "Uma foto não abriu e ficou de fora." : `${falhas} fotos não abriram e ficaram de fora.`);
    if (prontas.length) setFotos((atuais) => [...atuais, ...prontas].slice(0, MAX_FOTOS));
    setPreparando(false);
  };

  const enviar = async () => {
    if (!imagem) return;
    const legenda = noResumo ? resumo!.texto : texto;
    const arquivo = new File([imagem], `${noResumo ? resumo!.nomeArquivo : nomeArquivo}.jpg`, { type: "image/jpeg" });
    try {
      if (navigator.canShare?.({ files: [arquivo] })) {
        await navigator.share({ files: [arquivo], text: legenda });
        onFechar();
        return;
      }
    } catch (e: any) {
      if (e?.name === "AbortError") return;
    }
    // Sem compartilhar arquivo (computador): baixa a imagem e copia o texto.
    const url = URL.createObjectURL(arquivo);
    const a = document.createElement("a");
    a.href = url;
    a.download = arquivo.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    try {
      await navigator.clipboard.writeText(legenda);
      toast.success("Imagem baixada e texto copiado. Anexe no WhatsApp.");
    } catch {
      toast.success("Imagem baixada. Anexe no WhatsApp.");
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && onFechar()}>
      <DialogContent className="max-w-lg p-4 gap-3">
        <DialogHeader>
          <DialogTitle className="text-teal-900">{noResumo ? "Compartilhar resumo" : "Compartilhar entrega"}</DialogTitle>
        </DialogHeader>

        <div className="relative max-h-[48vh] overflow-y-auto rounded-xl border border-slate-200 bg-slate-50">
          {previa ? (
            <img src={previa} alt={noResumo ? "Resumo do churrasco" : "Comprovante da entrega"} className="w-full" />
          ) : (
            <div className="h-40 flex items-center justify-center text-slate-400">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          )}
          {(gerando || preparando) && previa && (
            <div className="absolute top-2 right-2 rounded-full bg-white/90 p-1.5 shadow">
              <Loader2 className="h-4 w-4 animate-spin text-teal-700" />
            </div>
          )}
        </div>

        {!noResumo && fotos.length > 0 && (
          <div className="flex gap-2 overflow-x-auto pt-2 pr-2">
            {miniaturas.map((u, i) => (
              <div key={u} className="relative shrink-0">
                <img src={u} alt={`Foto ${i + 1}`} className="h-16 w-auto rounded-lg border border-slate-200" />
                <button
                  type="button"
                  onClick={() => setFotos(fotos.filter((_, k) => k !== i))}
                  aria-label={`Tirar a foto ${i + 1}`}
                  className="absolute -top-1.5 -right-1.5 h-6 w-6 rounded-full bg-white border border-slate-300 text-slate-600 flex items-center justify-center shadow-sm"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        <input
          ref={entradaFoto}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => { adicionarFotos(e.target.files); e.target.value = ""; }}
        />
        <div className={noResumo ? "grid" : "grid grid-cols-2 gap-2"}>
          {!noResumo && (
            <Button
              type="button"
              variant="outline"
              className={BOTAO_SECUNDARIO}
              disabled={preparando || fotos.length >= MAX_FOTOS}
              onClick={() => entradaFoto.current?.click()}
            >
              <Camera className="h-4 w-4 mr-2" /> Foto
            </Button>
          )}
          <Button type="button" className={BOTAO_PRIMARIO} disabled={!imagem || gerando || preparando} onClick={enviar}>
            <Send className="h-4 w-4 mr-2" /> Enviar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
