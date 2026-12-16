/**
 * "O que mudou": o histórico de versões que aparece em Ajuda e Sobre.
 *
 * Escrito para quem USA o app (e para a diretoria). Cada linha diz o que a
 * pessoa passou a conseguir fazer, com o nome do botão ou da tela. O título é o
 * fato principal da versão: nada de "mais fácil", "melhorias", "refeito".
 *
 * Saiu versão nova: acrescente um bloco NO TOPO e mude `APP.versao` em
 * sobre.ts para o mesmo número. A data é a do pacote da atualização.
 *
 * Numeração: a versão muda quando um pacote é PUBLICADO; enquanto não sai,
 * os ajustes entram na mesma versão. Último número (1.2.1) para correções e
 * ajustes pequenos; número do meio (1.3) para um conjunto de novidades.
 */

export interface Mudanca {
  texto: string;
  /** Não aparece para o solicitante. */
  soAlmoxarifado?: boolean;
}

export interface Versao {
  versao: string;
  /** dd/MM/aaaa */
  data: string;
  titulo: string;
  /** Título para o solicitante, quando o geral fala do que ele não vê. */
  tituloTodos?: string;
  mudancas: Mudanca[];
}

/** Mudança que todos veem. */
const todos = (texto: string): Mudanca => ({ texto });
/** Mudança só do almoxarifado. */
const almox = (texto: string): Mudanca => ({ texto, soAlmoxarifado: true });

export const VERSOES: Versao[] = [
  {
    versao: "1.21.2",
    data: "16/12/2026",
    titulo: "Carne do jantar calculada por quem deve jantar",
    mudancas: [
      almox("No Jantar, você informa o total de pessoas do dia seguinte e o app calcula o PAX: total × 1,1 × 0,4. O peso das carnes sai desse PAX."),
      almox("Os fatores 1,1 e 0,4 mudam na própria ficha do Jantar, em Mudar. Salvar como padrão vale para os próximos."),
    ],
  },
  {
    versao: "1.21.1",
    data: "15/12/2026",
    titulo: "Fotos da entrega inteiras, até 10 no comprovante",
    tituloTodos: "Textos cabem nos botões com a letra do celular grande",
    mudancas: [
      almox("No Compartilhar, as fotos não são mais cortadas. Com até 4, a imagem aparece inteira na conversa do WhatsApp; de 5 a 10, ela fica mais comprida."),
      todos("No celular com letra ou zoom aumentado, os textos não saem mais dos botões e das caixas."),
      almox("No computador, o menu lateral abre por cima da tela, sem espremer o que está aberto."),
      almox("Jantar cadastrado com \"Jantar\" no nome não repete mais a palavra na etiqueta nem no comprovante do WhatsApp."),
      almox("Na etiqueta, só os títulos, o nome e o peso dos itens ficam em negrito e maiúsculas."),
    ],
  },
  {
    versao: "1.21",
    data: "15/12/2026",
    titulo: "A TV acompanha a entrega até a assinatura",
    mudancas: [
      almox("Na TV, a requisição em separação passa por conferência, assinaturas e entregue junto com o celular. A assinatura em si não aparece."),
      almox("Sem nada para separar, a TV mostra a logo do hotel em movimento."),
      almox("O botão Ligar o som já abre a escolha da TV na primeira vez."),
    ],
  },
  {
    versao: "1.20.2",
    data: "15/12/2026",
    titulo: "O som do app pode sair na TV",
    mudancas: [
      almox("No Modo TV, o ícone de som escolhe por onde sai o som do app. Os outros programas continuam na caixa do computador."),
      almox("A TV toca o alarme de requisição nova mesmo com o app fechado. Com os dois abertos, toca uma vez só."),
    ],
  },
  {
    versao: "1.20.1",
    data: "15/12/2026",
    titulo: "Requisições com uma barra só e TV com quem já pediu",
    tituloTodos: "Filtros de Requisições em um botão só",
    mudancas: [
      todos("Em Requisições, as abas mostram só o que está em andamento e Todas. Situação e período ficam no botão Filtros."),
      almox("Tipo (churrasco, jantar, evento) e ordem da lista também estão em Filtros."),
      almox("Na TV, os setores do dia ficam em uma lista só, com Pediu ou Entregue na frente do nome."),
      almox("Saiu da TV o card de jantar, que aparecia mesmo com o material já entregue."),
      almox("O botão de tela cheia da TV virou um ícone que some com o mouse parado."),
    ],
  },
  {
    versao: "1.20",
    data: "15/12/2026",
    titulo: "A separação aparece na TV do almoxarifado",
    tituloTodos: "Material entra no pedido com um toque",
    mudancas: [
      almox("O ícone de TV, no Painel, abre a tela para a TV: o que chegou para separar, os itens sendo riscados conforme são marcados no celular, quais setores ainda vão pedir hoje e o que já foi entregue."),
      todos("Na Nova Requisição, toque na unidade do material e digite a quantidade. Não abre mais janela a cada item."),
      almox("Em Requisições, escolha Básica, Churrasco, Jantar ou Evento no alto para ver só aquele tipo. A Nova Requisição usa a mesma barra."),
      almox("Churrasco, jantar e evento aparecem na lista com o nome do evento, a data e o PAX, no lugar do setor."),
    ],
  },
  {
    versao: "1.19.1",
    data: "11/12/2026",
    titulo: "O que foi, sobrou e consumiu no churrasco, pelo WhatsApp",
    mudancas: [
      almox("Depois de contar a volta do churrasco, o botão Resumo envia quanto foi, sobrou e consumiu de cada carne e bebida."),
    ],
  },
  {
    versao: "1.19",
    data: "09/12/2026",
    titulo: "Jantar e evento calculam a carne pelo PAX",
    tituloTodos: "O app avisa quando não é seu dia de pedir",
    mudancas: [
      almox("Jantar e evento têm ficha própria: escolha os cortes, informe o PAX e o app calcula os quilos."),
      almox("As gramas de carne por PAX podem ser mudadas em um evento só ou em todos os próximos."),
      almox("O botão Etiqueta imprime uma folha A4 com destino, dia e conteúdo para colar na caixa."),
      almox("Na separação, Remover tira um item pedido por engano sem contar como falta."),
      todos("Fora do seu dia de pedido, a tela inicial avisa em vermelho e mostra quais são os seus dias."),
      todos("No celular, os itens da requisição ficam um por linha e cabem mais na tela."),
    ],
  },
  {
    versao: "1.18.1",
    data: "09/12/2026",
    titulo: "A foto da entrega aparece inteira no WhatsApp",
    mudancas: [
      almox("A imagem do Compartilhar não é mais cortada na conversa, e a mensagem ficou em poucas linhas."),
    ],
  },
  {
    versao: "1.18",
    data: "08/12/2026",
    titulo: "Cada setor pede nos seus dias",
    mudancas: [
      todos("O pedido só abre nos dias do seu setor e até o limite do dia. Em urgência, fale com o almoxarifado."),
      almox("Em Usuários, marque os dias em que cada pessoa pode pedir e quantas requisições por dia."),
      almox("Uma cotação nova já começa com vários fornecedores marcados de uma vez."),
    ],
  },
  {
    versao: "1.17",
    data: "07/12/2026",
    titulo: "Comprovante da entrega com fotos e assinaturas",
    mudancas: [
      almox("O botão Compartilhar junta a requisição, as fotos tiradas na hora e as duas assinaturas em uma imagem para o WhatsApp."),
      almox("A carne que volta do churrasco é pesada e descontada. Só o consumido vai para o TOTVS."),
    ],
  },
  {
    versao: "1.16",
    data: "04/12/2026",
    titulo: "Pedido feito sai da cotação",
    mudancas: [
      almox("Ao fechar com um fornecedor, ele sai da cotação e não disputa mais os itens que sobraram."),
      almox("Fazer pedido mostra os itens, abre o WhatsApp e registra quando chega."),
      almox("Pedido que chegou inteiro é baixado com um toque em Chegou tudo."),
      almox("O botão Salvar padrão guarda os itens com que todo churrasco começa."),
    ],
  },
  {
    versao: "1.15",
    data: "03/12/2026",
    titulo: "Preço de caixa e de unidade comparados pelo total",
    mudancas: [
      almox("A cotação tem uma coluna por fornecedor, com o total, o pedido mínimo e o prazo do boleto de cada um."),
      almox("Cada fornecedor pode cotar em uma embalagem diferente. Ganha o menor total do item."),
      almox("Preço muito diferente da última compra recebe um aviso."),
      almox("Um item pode passar de uma cotação para outra sem perder os preços."),
    ],
  },
  {
    versao: "1.14",
    data: "26/11/2026",
    titulo: "A ficha do churrasco saiu da planilha",
    mudancas: [
      almox("A ficha do churrasco é preenchida no app e vira requisição, com a carne sugerida pelo PAX."),
      almox("A bebida que volta é contada antes de lançar no TOTVS."),
      almox("Várias devoluções são registradas de uma vez."),
    ],
  },
  {
    versao: "1.13.1",
    data: "25/11/2026",
    titulo: "Telas de quem pede iguais às do almoxarifado",
    mudancas: [todos("A lista, os status e os botões voltaram a ser os mesmos do resto do app.")],
  },
  {
    versao: "1.13",
    data: "25/11/2026",
    titulo: "Pedidos em andamento na tela inicial",
    mudancas: [
      todos("A tela inicial mostra as suas requisições em andamento, logo abaixo do botão Nova Requisição."),
      todos("Tirou um item sem querer? Toque em Desfazer."),
      todos("Editar Requisição e Cancelar Pedido ficaram separados, para ninguém cancelar por engano."),
    ],
  },
  {
    versao: "1.12.1",
    data: "18/11/2026",
    titulo: "Orçamento colado preenche os preços",
    mudancas: [
      almox("Importar orçamento acha o produto mesmo com o nome abreviado (CHOC = CHOCOLATE)."),
    ],
  },
  {
    versao: "1.12",
    data: "18/11/2026",
    titulo: "Corrigir o item dentro da cotação",
    mudancas: [
      almox("Toque no nome do item na cotação para mudar produto, marca, unidade ou quantidade."),
      almox("O arquivo do orçamento preenche os preços do fornecedor, com conferência antes."),
    ],
  },
  {
    versao: "1.11",
    data: "18/11/2026",
    titulo: "Pedido mínimo e WhatsApp do fornecedor",
    mudancas: [
      almox("O app abre a conversa do fornecedor com a lista ou o pedido já escrito."),
      almox("Pedido abaixo do mínimo mostra quanto falta. Os itens podem passar para outro fornecedor."),
    ],
  },
  {
    versao: "1.10",
    data: "18/11/2026",
    titulo: "Cotação feita no app, sem planilha",
    mudancas: [
      almox("Digite os preços de cada fornecedor e o app mostra o menor de cada item."),
      almox("O pedido de cada fornecedor sai pronto, com o total."),
      almox("O preço pago fica guardado e aparece na próxima cotação."),
    ],
  },
  {
    versao: "1.9.2",
    data: "18/11/2026",
    titulo: "Título da lista não parece mais item",
    mudancas: [almox("Na Lista de Reposição, os títulos ganharam fundo cinza para não confundir com os materiais.")],
  },
  {
    versao: "1.9.1",
    data: "18/11/2026",
    titulo: "Cada cotação com o seu número",
    mudancas: [almox("As cotações abertas ficam separadas: Cotação 1, Cotação 2.")],
  },
  {
    versao: "1.9",
    data: "18/11/2026",
    titulo: "A comprar, em cotação e aguardando entrega",
    mudancas: [
      almox("A Lista de Reposição segue a ordem da compra, em três blocos."),
      almox("Item urgente fica em vermelho e sobe para o topo do bloco."),
    ],
  },
  {
    versao: "1.8",
    data: "12/11/2026",
    titulo: "O teclado não cobre mais a busca de materiais",
    mudancas: [
      todos("Na Nova Requisição, a busca fica no alto e o botão Enviar, no pé da tela."),
      todos("A complementar diz de qual requisição veio: “Complementar da #368”."),
    ],
  },
  {
    versao: "1.7",
    data: "12/11/2026",
    titulo: "Requisições abre no que está em aberto",
    mudancas: [
      todos("As que aguardam material e as concluídas ficam em abas separadas."),
      almox("As abas mostram quantas há para fazer, aguardando e a lançar."),
      almox("A busca também acha pelo setor e por quem pediu."),
    ],
  },
  {
    versao: "1.6",
    data: "11/11/2026",
    titulo: "Requisições agrupadas por setor",
    mudancas: [almox("O botão de ordenar organiza a lista por data, setor, status ou solicitante.")],
  },
  {
    versao: "1.5.1",
    data: "10/11/2026",
    titulo: "TOTVS com a data da entrega",
    mudancas: [
      almox("O lançamento usa o dia em que o material foi entregue, e não o dia do pedido."),
      almox("No computador, Imprimir abre direto a janela da impressora."),
    ],
  },
  {
    versao: "1.5",
    data: "04/11/2026",
    titulo: "Escolher o que vai para cotação",
    mudancas: [
      almox("Na Lista de Reposição, marque só os itens que quer cotar. Eles ficam separados em Em cotação."),
      almox("Vários itens mudam de situação de uma vez, com Desfazer."),
    ],
  },
  {
    versao: "1.4",
    data: "21/10/2026",
    titulo: "Catálogo de itens em planilha",
    mudancas: [almox("Controle de Itens exporta e importa a planilha do catálogo, mostrando o que vai mudar antes de gravar.")],
  },
  {
    versao: "1.3",
    data: "20/10/2026",
    titulo: "Incluir item depois da entrega",
    tituloTodos: "Nome do item legível quando há devolução",
    mudancas: [
      almox("Até lançar no TOTVS, dá para incluir na requisição o que foi entregue a mais. Fica no histórico com o motivo."),
      todos("O nome do item não quebra mais letra por letra quando tem devolução."),
    ],
  },
  {
    versao: "1.2",
    data: "15/10/2026",
    titulo: "Lançar no TOTVS sem perder a linha",
    tituloTodos: "Anúncio do Netlify saiu da tela",
    mudancas: [
      almox("Toque no item depois de digitá-lo no TOTVS: ele fica riscado e o próximo, destacado."),
      almox("Calculadora ao lado do lançamento, no computador."),
      almox("Requisição pendente pode ser corrigida pelo almoxarifado antes de separar."),
      todos("O anúncio que cobria os botões no canto da tela não aparece mais."),
    ],
  },
  {
    versao: "1.1.8",
    data: "15/10/2026",
    titulo: "Material acabando vai para a reposição na hora",
    tituloTodos: "Aviso quando o app muda",
    mudancas: [
      almox("Na separação, o carrinho do item o coloca na Lista de Reposição."),
      almox("O Painel mostra os últimos 6 meses, o que aguarda material e quem mais pede."),
      almox("No celular, a separação tem caixas maiores e todos os itens em uma lista só."),
      todos("O app avisa uma vez, em cada aparelho, quando sai versão nova."),
    ],
  },
  {
    versao: "1.1.7",
    data: "14/10/2026",
    titulo: "Fila de pedidos por tempo de espera",
    mudancas: [
      almox("O Painel mostra quem está esperando há mais tempo, com a observação do pedido."),
      almox("Tocar em um número do Painel abre a lista já filtrada."),
    ],
  },
  {
    versao: "1.1.6",
    data: "13/10/2026",
    titulo: "Achar a requisição pelo número",
    mudancas: [
      todos("Digite 72 ou #72 na busca para abrir a requisição 72."),
      todos("Os filtros ligados aparecem acima da lista, e Limpar filtros tira todos."),
      todos("Se a internet cair ao atualizar, a lista continua na tela."),
      almox("A lista de usuários pode ser exportada para o RH."),
    ],
  },
  {
    versao: "1.1.5",
    data: "07/10/2026",
    titulo: "A observação do pedido vem no topo",
    mudancas: [
      todos("Quem separa vê a observação antes dos itens. Ela também sai no PDF e pode ser editada."),
      todos("No PDF de várias páginas, o cabeçalho não cobre mais os itens."),
    ],
  },
  {
    versao: "1.1.4",
    data: "07/10/2026",
    titulo: "Devolução ao almoxarifado",
    mudancas: [almox("O que volta é descontado do TOTVS, do consumo e dos relatórios.")],
  },
  {
    versao: "1.1.3",
    data: "07/10/2026",
    titulo: "Quais requisições pediram um material",
    mudancas: [todos("Busque pelo nome do item para ver todas as requisições em que ele aparece.")],
  },
  {
    versao: "1.1.2",
    data: "07/10/2026",
    titulo: "Ver a requisição sem sair da lista",
    mudancas: [
      todos("O botão do olho mostra os itens ali mesmo."),
      todos("Os filtros continuam ligados ao abrir uma requisição e voltar."),
    ],
  },
  {
    versao: "1.1.1",
    data: "06/10/2026",
    titulo: "Pedir em quilo, unidade ou pacote",
    mudancas: [todos("Cada material pode ter até três medidas para escolher no pedido.")],
  },
  {
    versao: "1.1",
    data: "06/10/2026",
    titulo: "Pausar os pedidos durante o inventário",
    tituloTodos: "Atualizar sem reinstalar o app",
    mudancas: [
      almox("Com a pausa ligada, ninguém cria requisição nova e todos veem o aviso."),
      almox("A entrega pode ser registrada em outra medida: pedido 5 UN de carne, entregue 6,2 KG."),
      almox("Se a complementar for entregue pela metade, o que falta vai para outra."),
      todos("Quando sai versão nova, basta tocar em Atualizar."),
    ],
  },
  {
    versao: "1.0",
    data: "25/09/2026",
    titulo: "Fim do pedido em papel",
    mudancas: [
      todos("Pedido pelo celular, entrega conferida e assinada na tela, com comprovante em PDF."),
      almox("O que falta na entrega vira requisição complementar e entra na Lista de Reposição."),
      almox("O app mostra o que já foi lançado no TOTVS."),
    ],
  },
];

/** As versões com só o que interessa a esse perfil (versão vazia some). */
export const versoesPara = (ehAlmoxarifado: boolean): Versao[] =>
  VERSOES.map((v) => ({
    ...v,
    titulo: ehAlmoxarifado ? v.titulo : v.tituloTodos ?? v.titulo,
    mudancas: v.mudancas.filter((m) => ehAlmoxarifado || !m.soAlmoxarifado),
  })).filter((v) => v.mudancas.length > 0);
