import React, { useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import {
  ArrowLeft,
  Bell,
  Building2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Download,
  ExternalLink,
  FilePlus2,
  HelpCircle,
  Info,
  KeyRound,
  ListChecks,
  MapPin,
  MessageCircle,
  Package,
  PackageCheck,
  PenLine,
  Phone,
  ShoppingCart,
  Smartphone,
  TriangleAlert,
  Users,
  Eye,
  PauseCircle,
  PackageMinus,
  Flame,
  UtensilsCrossed,
  Tag, Tv,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { useInstallApp } from "@/hooks/useInstallApp";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/StatusBadge";
import { HistoricoDeVersoes } from "@/components/HistoricoDeVersoes";
import { toast } from "@/lib/toast";
import { estadoDosAvisos, pedirPermissaoDeAvisos, type EstadoAviso } from "@/lib/notificacoes";
import { ABA, ABA_ATIVA, ABA_INATIVA, ABAS, TITULO } from "@/lib/estilos";
import {
  APP,
  DATA_DA_PUBLICACAO,
  HOTEL,
  SUPORTE,
  linkLigar,
  linkMapa,
  linkWhatsApp,
} from "@/lib/sobre";

type Aba = "ajuda" | "sobre";

/** Um tópico do guia rápido: fecha e abre com um toque, sem biblioteca. */
function Topico({
  icone,
  titulo,
  children,
}: {
  icone: React.ReactNode;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <details className="group rounded-xl border border-slate-200 bg-white shadow-sm open:shadow-md">
      <summary className="flex cursor-pointer list-none items-center gap-3 p-4 select-none [&::-webkit-details-marker]:hidden">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700 [&_svg]:h-5 [&_svg]:w-5">
          {icone}
        </span>
        <span className="min-w-0 flex-1 font-bold text-slate-800 leading-snug">{titulo}</span>
        <ChevronDown className="h-5 w-5 shrink-0 text-slate-400 transition-transform group-open:rotate-180" />
      </summary>
      <div className="space-y-3 border-t border-slate-100 px-4 pb-4 pt-3 text-sm leading-relaxed text-slate-700">
        {children}
      </div>
    </details>
  );
}

/** Lista numerada de passos. */
const Passos = ({ children }: { children: React.ReactNode }) => (
  <ol className="list-decimal space-y-1.5 pl-5 marker:font-bold marker:text-teal-700">{children}</ol>
);

/** Observação curta em destaque no fim de um tópico. */
const Dica = ({ children }: { children: React.ReactNode }) => (
  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
    {children}
  </p>
);

/** Linha rótulo / valor dos cartões da aba Sobre. */
const Linha = ({ rotulo, children }: { rotulo: string; children: React.ReactNode }) => (
  <div className="grid grid-cols-1 gap-0.5 py-2.5 sm:grid-cols-[11rem_1fr] sm:gap-4">
    <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{rotulo}</dt>
    <dd className="min-w-0 break-words text-sm font-medium text-slate-800">{children}</dd>
  </div>
);

const Cartao = ({
  icone,
  titulo,
  children,
}: {
  icone: React.ReactNode;
  titulo: string;
  children: React.ReactNode;
}) => (
  <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
    <h2 className="mb-1 flex items-center gap-2 text-sm font-bold uppercase tracking-wide text-teal-900 [&_svg]:h-4 [&_svg]:w-4">
      {icone}
      {titulo}
    </h2>
    {children}
  </section>
);

/** Botões de contato com o almoxarifado: WhatsApp e ligação. */
function BotoesDeContato() {
  const { user } = useAuth();
  return (
    <div className="flex flex-col gap-2 sm:flex-row">
      <a
        href={linkWhatsApp(user)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 sm:w-auto sm:flex-1"
      >
        <MessageCircle className="h-4 w-4" /> Chamar no WhatsApp
      </a>
      <a
        href={linkLigar()}
        className="flex h-11 w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-bold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 sm:w-auto"
      >
        <Phone className="h-4 w-4" /> Ligar
      </a>
    </div>
  );
}

/** Pílulas do lançamento no TOTVS, iguais às da lista de requisições. */
const PilulaLancamento = ({ lancada }: { lancada: boolean }) =>
  lancada ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-600 px-2 py-0.5 text-[10px] font-bold text-white">
      <ClipboardCheck className="h-3 w-3 shrink-0" /> LANÇADA
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
      <ClipboardList className="h-3 w-3 shrink-0" /> A LANÇAR
    </span>
  );

const ROTULO_AVISOS: Record<EstadoAviso, string> = {
  granted: "Ligados",
  default: "Ainda não ligados",
  denied: "Bloqueados no navegador",
  indisponivel: "Este navegador não tem avisos",
};

export default function AjudaSobre() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const aba: Aba = params.get("aba") === "sobre" ? "sobre" : "ajuda";
  const trocarAba = (nova: Aba) => setParams(nova === "sobre" ? { aba: "sobre" } : {}, { replace: true });

  const ehAlmoxarifado = user?.perfil === "ALMOXARIFADO";
  const location = useLocation();

  // Chegou pelo aviso de versão nova (#novidades): abre já em "O que mudou"
  // (rolagem instantânea; a suave às vezes não anda com a tela em segundo plano).
  useEffect(() => {
    if (aba !== "sobre" || location.hash !== "#novidades") return;
    const t = setTimeout(() => document.getElementById("novidades")?.scrollIntoView({ block: "start" }), 150);
    return () => clearTimeout(t);
  }, [aba, location.hash]);

  const { instalado, podeInstalar, precisaInstrucaoIOS, promptInstall } = useInstallApp();
  const [avisos, setAvisos] = useState<EstadoAviso>(() => estadoDosAvisos());

  const instalar = async () => {
    const resposta = await promptInstall();
    if (resposta === "aceito") toast.success("App instalado! Ele aparece na tela inicial do aparelho.");
  };

  const ligarAvisos = async () => {
    const resposta = await pedirPermissaoDeAvisos();
    setAvisos(resposta);
    if (resposta === "granted") toast.success("Avisos ligados neste aparelho.");
    if (resposta === "denied") toast.info("Avisos bloqueados. Dá para liberar nas configurações do site, no navegador.");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-10">
      {!ehAlmoxarifado && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate("/")}
          className="h-9 rounded-lg px-3 font-bold text-teal-950 hover:bg-teal-50 hover:text-teal-900"
        >
          <ArrowLeft className="mr-2 h-4 w-4" /> Voltar ao Início
        </Button>
      )}

      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className={TITULO}>Ajuda e Sobre</h1>
        </div>
        <div className={`${ABAS} w-full shrink-0 sm:w-64`} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={aba === "ajuda"}
            onClick={() => trocarAba("ajuda")}
            className={`${ABA} ${aba === "ajuda" ? ABA_ATIVA : ABA_INATIVA}`}
          >
            <HelpCircle className="h-4 w-4 shrink-0" /> Ajuda
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={aba === "sobre"}
            onClick={() => trocarAba("sobre")}
            className={`${ABA} ${aba === "sobre" ? ABA_ATIVA : ABA_INATIVA}`}
          >
            <Info className="h-4 w-4 shrink-0" /> Sobre
          </button>
        </div>
      </div>

      {aba === "ajuda" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          {/* Contato primeiro: é o que resolve qualquer dúvida que o guia não cobre. */}
          <section className="rounded-xl border border-teal-200 bg-teal-50 p-4 sm:p-5">
            <p className="text-base font-bold text-teal-950">Precisa de ajuda?</p>
            <p className="mb-3 text-sm text-teal-900">
              Fale com o <strong>{SUPORTE.setor}</strong> pelo {SUPORTE.telefone} — dúvidas,
              problemas no app, senha esquecida ou pedido urgente.
            </p>
            <BotoesDeContato />
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-teal-900">Guia rápido</h2>

            <Topico icone={<FilePlus2 />} titulo="Como fazer um pedido">
              <Passos>
                <li>
                  {ehAlmoxarifado ? (
                    <>No menu, toque em <strong>Nova Requisição</strong>.</>
                  ) : (
                    <>Na tela inicial, toque em <strong>Nova Requisição</strong>.</>
                  )}
                </li>
                <li>
                  Tem algo importante (prazo, evento, cuidado com algum item)? Toque em{" "}
                  <strong>+ Observação</strong>, logo no começo. Ela aparece em destaque,
                  no topo, para quem separa.
                </li>
                <li>
                  Digite o nome do material na busca — não precisa de acento — ou toque no ícone de
                  lista para ver todos.
                </li>
                <li>
                  Ao lado do material, toque na unidade que quer (UN, CX, KG…): já entra 1 no pedido.
                  Digite a quantidade e confirme (Enter): a busca fica pronta para o próximo.
                </li>
                <li>
                  Confira a lista (dá para mudar a quantidade e a unidade ali mesmo) e toque em{" "}
                  <strong>Enviar requisição</strong>, no pé da tela.
                </li>
              </Passos>
              <p>
                Esqueceu de avisar algo? Abra o pedido e toque em <strong>Editar</strong> na
                caixa de observação (ou <strong>Adicionar observação</strong>), enquanto o
                almoxarifado ainda não começou. Para mudar os itens, <strong>Editar Requisição</strong>;
                para desistir, <strong>Cancelar Pedido</strong>, no fim da tela.
              </p>
              <Dica>
                Se sair da tela no meio do pedido, os itens ficam guardados neste aparelho até você
                voltar e enviar. Se aparecer “Novas requisições suspensas”, o almoxarifado está em
                inventário: espere liberar.
              </Dica>
            </Topico>

            <Topico icone={<Eye />} titulo="Como acompanhar o pedido">
              <Passos>
                <li>
                  {ehAlmoxarifado ? (
                    <>Toque em <strong>Requisições</strong>. A lista se atualiza sozinha.</>
                  ) : (
                    <>
                      As requisições em andamento já aparecem na tela inicial. Para ver todas,
                      toque em <strong>Ver todas</strong> ou em <strong>Requisições</strong> no menu.
                    </>
                  )}
                </li>
                <li>
                  Toque num pedido para ver os itens, o que foi separado e o histórico com cada
                  passo.
                </li>
              </Passos>
              <p>
                A lista abre em <strong>Em aberto</strong> (no almoxarifado, <strong>A fazer</strong>);
                as outras abas mostram as que aguardam material e todas. Procurando uma requisição?
                Digite na <strong>busca</strong> o número, um item, o setor ou o nome de quem pediu: ela
                procura em todas as abas. Em <strong>Filtros</strong> ficam a situação (entregues,
                canceladas) e o período; o que estiver ligado aparece acima da lista, com um X para tirar. O botão de seta circular
                atualiza a lista na hora.
              </p>
              <p>O significado de cada cor está em “O que significa cada status”, mais abaixo.</p>
            </Topico>

            <Topico icone={<PenLine />} titulo="Como corrigir ou cancelar um pedido">
              <p>
                {ehAlmoxarifado ? (
                  <>
                    Enquanto o pedido estiver <StatusBadge status="PENDENTE" />, abra-o e toque em{" "}
                    <strong>Editar Requisição</strong> ou <strong>Cancelar</strong>.
                  </>
                ) : (
                  <>
                    Enquanto o pedido estiver <StatusBadge status="PENDENTE" />, abra-o: em{" "}
                    <strong>Ações</strong>, no fim da tela, ficam <strong>Editar Requisição</strong> e,
                    separado, <strong>Cancelar Pedido</strong>, que pede confirmação.
                  </>
                )}
              </p>
              <p>
                Depois que a separação começa, só o almoxarifado consegue alterar. Fale com ele pelo
                WhatsApp.
              </p>
            </Topico>

            <Topico icone={<PackageCheck />} titulo="Na hora de receber o material">
              <Passos>
                <li>Confira item por item com o almoxarifado: quantidade, validade e embalagem.</li>
                <li>
                  Leia o termo de recebimento, marque <strong>Li e concordo</strong> e assine na
                  tela.
                </li>
              </Passos>
              <Dica>
                Achou alguma diferença? Avise <strong>antes</strong> de assinar. Se faltou material,
                ele vai numa requisição complementar e chega depois.
              </Dica>
            </Topico>

            <Topico icone={<Bell />} titulo="Receber avisos no celular">
              <p>
                {ehAlmoxarifado
                  ? "O aparelho avisa quando chega uma requisição nova."
                  : "O aparelho avisa quando o almoxarifado começa a separar o seu pedido."}{" "}
                O aviso chega com o app aberto ou minimizado.
              </p>
              <p>
                Neste aparelho: <strong>{ROTULO_AVISOS[avisos]}</strong>.
              </p>
              {avisos === "default" && (
                <Button onClick={ligarAvisos} className="h-10 bg-teal-600 font-bold text-white hover:bg-teal-700">
                  <Bell className="mr-2 h-4 w-4" /> Ligar avisos
                </Button>
              )}
              {avisos === "denied" && (
                <Dica>
                  Para liberar: toque no cadeado ao lado do endereço do site → Permissões →
                  Notificações → Permitir.
                </Dica>
              )}
            </Topico>

            <Topico icone={<Smartphone />} titulo="Instalar o app no celular">
              {instalado ? (
                <p className="font-semibold text-emerald-700">O app já está instalado neste aparelho. ✓</p>
              ) : podeInstalar ? (
                <>
                  <p>Um toque instala o app na tela inicial, como qualquer outro aplicativo.</p>
                  <Button onClick={instalar} className="h-10 bg-teal-600 font-bold text-white hover:bg-teal-700">
                    <Download className="mr-2 h-4 w-4" /> Instalar agora
                  </Button>
                </>
              ) : precisaInstrucaoIOS ? (
                <Passos>
                  <li>No Safari, toque em <strong>Compartilhar</strong> (o quadrado com a seta para cima).</li>
                  <li>Role e toque em <strong>Adicionar à Tela de Início</strong>.</li>
                  <li>Confirme em <strong>Adicionar</strong>.</li>
                </Passos>
              ) : (
                <Passos>
                  <li>Abra o menu do navegador (os três pontinhos ⋮).</li>
                  <li>Toque em <strong>Instalar app</strong> ou <strong>Adicionar à tela inicial</strong>.</li>
                </Passos>
              )}
            </Topico>

            <Topico icone={<KeyRound />} titulo="Esqueci minha senha">
              <p>
                Por segurança, a senha não pode ser vista nem recuperada pelo app. O almoxarifado
                cria uma nova para você.
              </p>
            </Topico>

            {ehAlmoxarifado && (
              <>
                <h3 className="pt-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Só para o almoxarifado
                </h3>

                <Topico icone={<ListChecks />} titulo="Separar e entregar">
                  <Passos>
                    <li>
                      Pedido com medida errada ou item trocado? Antes de separar, toque em{" "}
                      <strong>Editar Requisição</strong> e corrija. O pedido continua de quem pediu, e a
                      correção fica no histórico com o seu nome.
                    </li>
                    <li>
                      Abra a requisição e toque em <strong>Iniciar Separação</strong>. O solicitante
                      é avisado.
                    </li>
                    <li>
                      Toque em cada item para marcar como separado. O lápis ajusta a quantidade e a{" "}
                      <strong>unidade entregue</strong> (pedido 5 UN de carne, entregue 6,2 KG);{" "}
                      <strong>Em falta</strong> zera o item (vira ruptura) e <strong>Remover</strong> tira um item
                      pedido por engano, sem ruptura. O que fica registrado é o entregue.
                    </li>
                    <li><strong>+ Item</strong> inclui um material que não estava no pedido.</li>
                    <li>
                      Viu que um material está acabando? Toque no <strong>carrinho</strong> do item: ele
                      vai para a <strong>Lista de Reposição</strong> (como item adicionado manualmente),
                      sem sair da separação. Item que já está na lista aparece com{" "}
                      <strong>Na reposição</strong>.
                    </li>
                    <li>
                      <strong>Finalizar Requisição</strong> → confira os itens com o solicitante →
                      termo e assinatura dele → assinatura do almoxarifado.
                    </li>
                    <li>
                      Pronto: aparece “finalizada com sucesso”. Lançar no TOTVS e imprimir ficam para
                      depois, quando der tempo (veja abaixo).
                    </li>
                  </Passos>
                  <Dica>
                    Só um operador separa cada pedido por vez. Para desistir, use{" "}
                    <strong>Cancelar</strong>: o pedido volta para PENDENTE. Se sair sem cancelar, a
                    separação fica presa com você por até 30 minutos.
                  </Dica>
                </Topico>

                <Topico icone={<TriangleAlert />} titulo="Quando falta material">
                  <p>
                    Se você separa menos do que foi pedido, a requisição é finalizada com{" "}
                    <strong>ruptura</strong> e o sistema cria sozinho uma{" "}
                    <strong>requisição complementar</strong> (AGUARDANDO) com o que faltou. O mesmo
                    material entra na <strong>Lista de Reposição</strong>.
                  </p>
                  <p>
                    Quando chegar, abra a complementar — ou toque em <strong>Chegou</strong> na
                    Lista de Reposição — e separe normalmente.
                  </p>
                  <p>
                    Chegou só parte? Separe o que tem e finalize: a complementar fecha com o que
                    foi entregue (e pode ser lançada no TOTVS), e o sistema cria outra só com o que
                    ainda falta. Urgência e “já pedido” passam junto para a nova.
                  </p>
                </Topico>

                <Topico icone={<ClipboardList />} titulo="Lançar no TOTVS">
                  <Passos>
                    <li>
                      Na requisição entregue, toque em <strong>Lançar</strong>. Os dados aparecem
                      na ordem da Requisição Manual do TOTVS: Destino, Nº, Data, Descrição, Unid. e
                      Qtde.
                    </li>
                    <li>
                      Lista grande? Toque em cada item <strong>depois de digitá-lo no TOTVS</strong>: ele
                      fica riscado e o próximo fica destacado em amarelo, para você não se perder no
                      ALT+TAB. As marcas ficam guardadas até marcar como lançada.
                    </li>
                    <li>
                      No computador, o botão <strong>Calculadora</strong> abre uma calculadora ao lado
                      da janela: dá para fazer a conta pelo teclado (Enter dá o resultado, Esc zera) e{" "}
                      <strong>Copiar resultado</strong> para colar no TOTVS, sem abrir a do Windows.
                    </li>
                    <li>Depois de lançar lá, toque em <strong>Marcar como lançada</strong>.</li>
                    <li>
                      Só então o app libera o <strong>Imprimir</strong>. O comprovante sai com o nome
                      de quem lançou e de quem imprimiu.
                    </li>
                  </Passos>
                  <p>
                    A aba <strong>A lançar</strong>, na lista de Requisições, mostra o que ainda
                    falta. Marcou por engano? Abra de novo e toque em{" "}
                    <strong>Desfazer lançamento</strong>.
                  </p>
                  <p>
                    Para lançar setor por setor, toque em <strong>Filtros</strong> e, em{" "}
                    <strong>Ordem</strong>, escolha <strong>Por setor</strong>: a lista fica agrupada, com um
                    título por setor.
                  </p>
                </Topico>

                <Topico icone={<Flame />} titulo="Churrasco">
                  <Passos>
                    <li>
                      <strong>Nova Requisição</strong> → <strong>Churrasco</strong>:
                      empresa, data, horário, PAX e tipo. O app sugere quanto de carne levar (padrão: 500 g por
                      PAX no pequeno, 470 g no grande). Em <strong>Mudar</strong>, altere quem recebe ou as gramas só neste
                      churrasco, ou toque em <strong>Padrão do pequeno/grande</strong> para valer nos próximos.
                    </li>
                    <li>
                      A ficha já vem com os itens de sempre. Preencha a quantidade de cada um (o que ficar em
                      branco não vai). Cada churrasco é de um jeito: tire o que não vai usar na{" "}
                      <strong>lixeira</strong> e inclua o que faltar na busca <strong>Adicionar…</strong> de cada
                      grupo. Toque em <strong>Criar churrasco</strong>: vira uma requisição do setor Eventos.
                    </li>
                    <li>
                      Os itens de sempre mudaram? Deixe a ficha como quer que ela comece e toque em{" "}
                      <strong>Salvar padrão</strong>, no topo. Os próximos churrascos já abrem com esses itens,
                      grupos e unidades (as quantidades não entram).
                    </li>
                    <li>
                      <strong>Separação</strong> normal: o peso real é o separado. O gerente confere os itens e
                      assina como quem recebe.
                    </li>
                    <li>
                      Na requisição aparece a <strong>ficha do churrasco</strong>, com as tarefas de antes e
                      depois do evento para marcar.
                    </li>
                    <li>
                      Depois do evento: <strong>Contar a volta</strong> das carnes (pesadas, na unidade em que
                      saíram) e das bebidas. Hortifruti e outros são consumidos. Em branco = não voltou nada.
                    </li>
                    <li>
                      Só então o <strong>Lançar</strong> libera, e vai para o TOTVS só o consumido. Contou
                      errado? <strong>Reabrir contagem</strong> (antes de lançar).
                    </li>
                  </Passos>
                  <p>
                    Em <strong>Requisições</strong>, toque em <strong>Filtros</strong> e escolha o tipo <strong>Churrasco</strong>: aparecem só eles, pela data do evento, com a média real de carne por PAX (o que saiu menos o que voltou). Material
                    que não aparece na busca precisa ser cadastrado antes em Controle de Itens.
                  </p>
                </Topico>

                <Topico icone={<UtensilsCrossed />} titulo="Jantar e Evento">
                  <Passos>
                    <li>
                      <strong>Nova Requisição</strong> → <strong>Jantar</strong> ou <strong>Evento</strong>: nome, data, horário, PAX e quem recebe.
                    </li>
                    <li>
                      Em <strong>Carnes</strong>, busque cada corte. Marque <strong>Vermelha/Branca</strong> e{" "}
                      <strong>S/ osso / C/ osso</strong> (o app já tenta acertar pelo nome). A quantidade vem
                      pronta: PAX × gramas por PAX (padrão: vermelha 270 g s/ osso e 320 g c/ osso; branca
                      170 g s/ osso e 220 g c/ osso). Pode digitar outra.
                    </li>
                    <li>
                      No <strong>Jantar</strong>, informe o total de pessoas do dia seguinte. O PAX sai da conta
                      total × 1,1 × 0,4 (49 pessoas = 22 PAX), e as carnes seguem esse PAX. Para trocar os fatores, toque em{" "}
                      <strong>Mudar</strong>; com <strong>Salvar como padrão</strong>, valem nos próximos jantares.
                    </li>
                    <li>
                      As gramas podem mudar só neste evento, em <strong>Mudar</strong>, na linha “Por PAX”. Para valer nos
                      próximos, toque em <strong>Salvar como padrão</strong>.
                    </li>
                    <li>
                      Precisa mandar algo além de carne? <strong>Outro item</strong>, no fim.
                    </li>
                    <li>
                      Separação, entrega e lançamento normais. Sobrou carne? <strong>Registrar devolução</strong>{" "}
                      na requisição entregue.
                    </li>
                  </Passos>
                  <p>
                    Em <strong>Requisições</strong>, toque em <strong>Jantar</strong> ou <strong>Evento</strong>, no
                    alto: aparecem só eles, com os próximos em cima.
                  </p>
                </Topico>

                <Topico icone={<Tv />} titulo="Modo TV">
                  <p>
                    No Painel, toque no ícone de <strong>TV</strong>, arraste a janela para a TV e toque no
                    ícone de tela cheia, ao lado da hora (ele some com o mouse parado; mexa o mouse para voltar).
                    À esquerda, as requisições que chegaram para separar. No meio, a que está sendo separada,
                    passo a passo como no celular: itens, conferência, assinaturas e entregue (a assinatura
                    em si não aparece). À direita, os setores que pedem
                    hoje, pelos dias marcados em Usuários, com <strong>Pediu</strong> ou{" "}
                    <strong>Entregue</strong> na frente. Sem nada na frente, ainda não pediu.
                  </p>
                  <p>
                    Para o som do app sair na TV, toque no <strong>ícone de som</strong>, ao lado da tela
                    cheia, e escolha a TV. Vale para todo o app neste computador; os outros programas
                    continuam na caixa de som. Com a TV desligada, o som volta para o computador.
                  </p>
                </Topico>

                <Topico icone={<Tag />} titulo="Etiqueta da caixa (A4)">
                  <Passos>
                    <li>
                      Na requisição, toque em <strong>Etiqueta</strong> (aparece do pedido até depois da entrega).
                    </li>
                    <li>
                      Confira <strong>Destino</strong>, <strong>Quando</strong> e <strong>Informações</strong>{" "}
                      (cliente, empresa: vêm da observação da requisição) e desmarque o que não vai nesta caixa.
                    </li>
                    <li>
                      <strong>Uma folha por item</strong> imprime uma folha para cada caixa.{" "}
                      <strong>Manter refrigerado</strong> já vem marcado para carnes e frios.
                    </li>
                  </Passos>
                  <p>Folha deitada, só contorno (gasta pouca tinta). É só imprimir e colar com fita.</p>
                </Topico>

                <Topico icone={<PackageMinus />} titulo="Devolução e item a mais depois da entrega">
                  <p>
                    Entregou a mais e buscou de volta no setor? Abra a requisição entregue e toque em{" "}
                    <strong>Registrar devolução</strong>: aparecem todos os itens; preencha só o que
                    voltou (o resto fica em branco), escolha o motivo e confirme uma vez.
                  </p>
                  <p>
                    O entregue (o que foi assinado) continua registrado, e o que voltou aparece
                    embaixo do item. O lançamento no TOTVS, o comprovante e os relatórios passam a
                    usar o que ficou no setor (entregue 5 KG, voltou 1,2 KG → saída de 3,8 KG).
                  </p>
                  <p>
                    Só antes de lançar no TOTVS. Já lançou? Toque em{" "}
                    <strong>Desfazer lançamento</strong>, registre a devolução e lance de novo.
                    Registrou errado? Toque em <strong>Desfazer</strong> ao lado da devolução.
                  </p>
                  <p>
                    Entregou um item que não estava no pedido? Ao lado da devolução, toque em{" "}
                    <strong>Adicionar item</strong>: escolha o material, quanto saiu e o motivo. Ele entra
                    na requisição como entregue e vai para o TOTVS. Para <strong>trocar</strong> um item,
                    devolva o errado e adicione o certo. Tudo fica no histórico.
                  </p>
                </Topico>

                <Topico icone={<ShoppingCart />} titulo="Lista de Reposição (compras)">
                  <p>
                    Reúne o que precisa ser comprado: as faltas das requisições e o que você incluir
                    em <strong>Adicionar item</strong>.
                  </p>
                  <p>
                    Os itens seguem as etapas da compra, em três blocos (no celular, em abas):{" "}
                    <strong>A comprar</strong> → <strong>Em cotação</strong> →{" "}
                    <strong>Aguardando entrega</strong>. Quando chega, toque em{" "}
                    <strong>Chegou</strong> e o item vai para o histórico (ícone de relógio). Dá para
                    dar baixa de parte da quantidade. Chegou o pedido inteiro? No título do pedido,{" "}
                    <strong>Chegou tudo</strong> dá baixa em todos os itens dele.
                  </p>
                  <p>
                    Para cotar, marque os itens em A comprar e toque em <strong>Nova cotação</strong>{" "}
                    (ou, em <strong>Mais</strong>, ponha numa cotação já aberta). Na lista, cada cotação
                    mostra quantos itens já têm preço e quantos pedidos foram feitos; os itens ficam
                    recolhidos em <strong>Ver os itens</strong>.
                    A cotação abre com uma coluna por fornecedor. No nome de cada um, toque em{" "}
                    <strong>Pedir preço no WhatsApp</strong> (abre a conversa com a lista escrita).
                    Conforme os preços chegam, digite cada um na coluna dele; o Enter desce para o
                    próximo item. No celular, um fornecedor por vez.
                  </p>
                  <p>
                    Digite o preço como o fornecedor mandou. Se ele cotou em outra embalagem (o preço
                    da caixa, e não da unidade), toque na quantidade embaixo do preço (ex.: “20 UN”) e
                    troque para o que ele cotou (ex.: “2 CX”). Vale só para aquele fornecedor. Ganha
                    quem tiver o menor <strong>total</strong> do item, com o círculo verde. Para levar
                    de outro, toque no círculo dele; tocando de novo, volta ao menor total.
                  </p>
                  <p>
                    No pé de cada coluna fica o pedido daquele fornecedor: o total só dos itens que
                    ele ganhou, quanto falta para o pedido mínimo e o prazo do boleto.{" "}
                    <strong>Fazer pedido</strong> fica cinza até atingir o mínimo. Ele mostra o que
                    vai, abre o WhatsApp com o pedido escrito e, ao escolher quando chega, deixa o
                    pedido feito: os itens vão para Aguardando entrega e o fornecedor sai das colunas
                    (fica no topo, em <strong>Pedido feito</strong>, de onde dá para voltar a cotar com
                    ele). Abaixo do mínimo, <strong>Passar os itens para outros</strong> manda cada item
                    para o próximo de menor total.
                  </p>
                  <p>
                    Antes de fechar, no <strong>⋯</strong> do topo, <strong>Copiar para o Claude
                    (conferência)</strong> copia todos os preços de uma vez para uma última conferência.
                    Itens que ninguém cotou aparecem embaixo, com os botões para uma cotação nova ou
                    de volta para A comprar.
                  </p>
                  <p>
                    Preço com aviso amarelo está muito longe da última compra (mais de 50%): confira
                    se ele cotou em outra embalagem. O preço do pedido fica guardado e aparece como
                    “Última” na próxima cotação.
                  </p>
                  <p>
                    Para mudar como o item vai na cotação para todos (produto, marca, unidade,
                    quantidade), toque no nome dele. O cadastro não muda. Na mesma janela, em{" "}
                    <strong>Mover para</strong>, o item vai para outra cotação (os preços já
                    digitados vão junto) ou volta para A comprar. Na Lista de Reposição, isso fica no ⋯
                    do item ou em <strong>Mover</strong>, depois de marcar vários.
                  </p>
                  <p>
                    Orçamento que chega em foto ou PDF: no nome do fornecedor, toque em{" "}
                    <strong>Copiar para o Claude</strong> e cole no Claude junto com a foto ou o PDF.
                    Ele lê a embalagem do fornecedor (caixa com 24, pacote de 2,5 kg) e devolve um
                    bloco com quanto pedir, o preço e a embalagem. Toque em{" "}
                    <strong>Importar orçamento</strong>, no topo, escolha o fornecedor e cole: o app
                    preenche o preço e a embalagem, mostra o preço verdadeiro por unidade
                    (“≈ R$ 6,88/UN”) e escolhe pelo total. Antes de preencher ele mostra o que achou;
                    o que não achou dá para escolher na lista.
                  </p>
                  <p>
                    WhatsApp, pedido mínimo, prazo do boleto e excluir fornecedor: no ícone de loja da
                    Lista de Reposição, ou no nome do fornecedor dentro da cotação.
                  </p>
                  <p>
                    <strong>Urgente</strong> é uma marca, não uma etapa: o item fica em vermelho no
                    topo do bloco. Ela, voltar de etapa, corrigir e remover ficam no{" "}
                    <strong>⋯</strong> de cada item. <strong>Desfazer</strong> aparece logo depois
                    de cada mudança.
                  </p>
                </Topico>

                <Topico icone={<Package />} titulo="Cadastro de itens">
                  <p>
                    Em <strong>Controle de Itens</strong>, cadastre em <strong>Novo item</strong> e
                    marque <strong>todas as unidades</strong> em que o material pode ser pedido (carne:
                    UN e KG). Só essas aparecem para quem pede.
                  </p>
                  <p>
                    Planilha do catálogo: <strong>Importar / Exportar</strong>. Para{" "}
                    <strong>exportar</strong>, escolha as colunas (nome, medidas, situação) e quais itens,
                    e copie ou baixe. Para <strong>importar</strong>, use a mesma planilha (Nome, Medidas
                    como <code>UN/KG</code>, Situação Ativo/Inativo), escolha o que aplicar e confira a{" "}
                    <strong>prévia</strong> antes de confirmar. Nada é apagado: medida só é acrescentada, e
                    a situação só muda se você marcar essa opção.
                  </p>
                  <p>
                    Material que já saiu em alguma requisição não é apagado: é arquivado e continua
                    aparecendo no histórico.
                  </p>
                </Topico>

                <Topico icone={<PauseCircle />} titulo="Pausar requisições (inventário)">
                  <p>
                    No Início, toque em <strong>Pausar requisições</strong> e confirme. Enquanto
                    estiver pausado, ninguém cria requisição nova — os pedidos que já existem
                    continuam: dá para separar, entregar e lançar.
                  </p>
                  <p>
                    Todos veem uma faixa amarela no topo. Para voltar ao normal, toque em{" "}
                    <strong>Liberar requisições</strong> nessa faixa.
                  </p>
                </Topico>

                <Topico icone={<Users />} titulo="Cadastro de usuários">
                  <p>
                    Em <strong>Usuários → Novo usuário</strong>. O nome é o login, e a senha precisa
                    de pelo menos 4 caracteres. Para trocar a senha de alguém, edite o usuário e
                    digite a nova.
                  </p>
                  <p>
                    Prefira <strong>Desativar</strong> a excluir: a pessoa perde o acesso, mas o nome
                    continua nos pedidos antigos. O sistema nunca fica sem um usuário do
                    Almoxarifado ativo.
                  </p>
                  <p>
                    O ícone de <strong>planilha</strong> exporta todos os usuários (login,
                    departamento, perfil e se está ativo) para copiar ou baixar e mandar ao RH. A
                    senha não vai junto: o sistema não guarda as senhas.
                  </p>
                </Topico>
              </>
            )}
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-teal-900">O que significa cada status</h2>
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4 shadow-sm">
              {[
                { status: "PENDENTE", texto: "Pedido enviado, esperando o almoxarifado começar. Ainda dá para editar ou cancelar." },
                { status: "SEPARANDO", texto: "O almoxarifado está separando o material." },
                { status: "FINALIZADA", texto: "Material entregue e assinado." },
                { status: "RUPTURA_PARCIAL", texto: "Entregue, mas faltou parte. O que faltou vai numa requisição complementar." },
                { status: "RUPTURA_TOTAL", texto: "Nenhum item estava disponível. Tudo vai na requisição complementar." },
                { status: "AGUARDANDO", texto: "Requisição complementar: esperando o material chegar para ser entregue." },
                { status: "CANCELADA", texto: "Pedido cancelado. Se ainda precisar, faça um novo." },
              ].map(({ status, texto }) => (
                <div key={status} className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4">
                  <div className="flex shrink-0 flex-wrap gap-1 sm:w-56">
                    <StatusBadge status={status} />
                  </div>
                  <p className="text-sm text-slate-700">{texto}</p>
                </div>
              ))}
              {ehAlmoxarifado && (
                <>
                  <div className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4">
                    <div className="shrink-0 sm:w-56"><PilulaLancamento lancada={false} /></div>
                    <p className="text-sm text-slate-700">Entregue, falta dar baixa no TOTVS.</p>
                  </div>
                  <div className="flex flex-col gap-1.5 py-3 sm:flex-row sm:items-center sm:gap-4">
                    <div className="shrink-0 sm:w-56"><PilulaLancamento lancada /></div>
                    <p className="text-sm text-slate-700">Já baixada no TOTVS.</p>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      )}

      {aba === "sobre" && (
        <div className="space-y-4 animate-in fade-in duration-200">
          <section className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
            <img src="/icon-192x192.png" alt="" className="h-16 w-16 object-contain" />
            <div>
              <p className="text-xl font-bold text-teal-900">{APP.nome}</p>
              <p className="text-sm font-medium text-slate-600">{HOTEL.nome} · Almoxarifado</p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-bold text-teal-800">
              Versão {APP.versao} · publicada em {format(DATA_DA_PUBLICACAO, "dd/MM/yyyy")}
            </span>
            <p className="text-sm text-slate-600">{APP.descricao}</p>

          </section>

          <HistoricoDeVersoes ehAlmoxarifado={ehAlmoxarifado} />

          <Cartao icone={<Info />} titulo="O aplicativo">
            <dl className="divide-y divide-slate-100">
              <Linha rotulo="Versão">
                {APP.versao} <span className="text-slate-500">(publicada em {format(DATA_DA_PUBLICACAO, "dd/MM/yyyy 'às' HH:mm")})</span>
              </Linha>
              <Linha rotulo="Desenvolvido por">{APP.desenvolvedor}</Linha>
              <Linha rotulo="Uso">Interno e exclusivo dos colaboradores do {HOTEL.nome}.</Linha>
            </dl>
          </Cartao>

          <Cartao icone={<Building2 />} titulo="O hotel">
            <dl className="divide-y divide-slate-100">
              <Linha rotulo="Nome">{HOTEL.nome}</Linha>
              <Linha rotulo="CNPJ"><span className="tabular-nums">{HOTEL.cnpj}</span></Linha>
              <Linha rotulo="Data de abertura"><span className="tabular-nums">{HOTEL.abertura}</span></Linha>
              <Linha rotulo="Endereço">
                {HOTEL.enderecoLinha1}
                <br />
                {HOTEL.enderecoLinha2}
                <a
                  href={linkMapa()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 flex w-fit items-center gap-1 text-xs font-bold text-teal-700 underline underline-offset-2 hover:text-teal-900"
                >
                  <MapPin className="h-3.5 w-3.5" /> Ver no mapa <ExternalLink className="h-3 w-3" />
                </a>
              </Linha>
            </dl>
          </Cartao>

          <Cartao icone={<MessageCircle />} titulo="Suporte">
            <dl className="mb-3 divide-y divide-slate-100">
              <Linha rotulo="Setor">{SUPORTE.setor}</Linha>
              <Linha rotulo="WhatsApp e telefone"><span className="tabular-nums">{SUPORTE.telefone}</span></Linha>
            </dl>
            <BotoesDeContato />
          </Cartao>

          {/* O que o suporte pergunta primeiro: quem é, e em que aparelho. */}
          <Cartao icone={<Smartphone />} titulo="Neste aparelho">
            <dl className="divide-y divide-slate-100">
              <Linha rotulo="Conectado como">
                {user?.nome}
                <span className="text-slate-500"> · {user?.departamento}</span>
              </Linha>
              <Linha rotulo="Perfil">{ehAlmoxarifado ? "Almoxarifado" : "Solicitante"}</Linha>
              <Linha rotulo="App instalado">{instalado ? "Sim" : "Não (aberto pelo navegador)"}</Linha>
              <Linha rotulo="Avisos">{ROTULO_AVISOS[avisos]}</Linha>
            </dl>
          </Cartao>

          <p className="pt-2 text-center text-xs text-slate-500">
            {APP.nome} {APP.versao} · {HOTEL.nome}
          </p>
        </div>
      )}
    </div>
  );
}
