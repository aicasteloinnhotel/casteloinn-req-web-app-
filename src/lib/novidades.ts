/**
 * "O que mudou" — o histórico de versões que aparece em Ajuda e Sobre.
 *
 * Escrito para quem USA o app (e para a diretoria), não para quem programa:
 * uma linha por mudança, dizendo o que a pessoa ganha. O detalhe técnico fica
 * no STATUS.md.
 *
 * Saiu versão nova: acrescente um bloco NO TOPO e mude `APP.versao` em
 * sobre.ts para o mesmo número. A data é a do pacote da atualização.
 *
 * Numeração: a versão muda quando um pacote é PUBLICADO; enquanto não sai,
 * os ajustes entram na mesma versão. Último número (1.2.1) para correções e
 * ajustes pequenos; número do meio (1.3) para um conjunto de novidades.
 */

export type TipoMudanca = "novo" | "melhoria" | "correcao";

/** Quem é afetado. "almoxarifado" não aparece para o solicitante. */
export type Publico = "todos" | "almoxarifado";

export interface Mudanca {
  tipo: TipoMudanca;
  texto: string;
  publico?: Publico; // padrão: todos
}

export interface Versao {
  versao: string;
  /** dd/MM/aaaa */
  data: string;
  /** O resumo da versão numa frase curta. */
  titulo: string;
  /** Título para o solicitante, quando o geral fala do que ele não vê. */
  tituloTodos?: string;
  mudancas: Mudanca[];
}

export const ROTULO_TIPO: Record<TipoMudanca, string> = {
  novo: "Novo",
  melhoria: "Melhoria",
  correcao: "Correção",
};

export const VERSOES: Versao[] = [
  {
    versao: "1.19.1",
    data: "11/12/2026",
    titulo: "Resumo do churrasco",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Churrasco com a volta contada: o botão Resumo manda pelo WhatsApp o que foi, o que sobrou e o que consumiu de cada bebida e carne.",
      },
    ],
  },
  {
    versao: "1.19",
    data: "09/12/2026",
    titulo: "Buffet e gramas por PAX",
    tituloTodos: "Aviso do dia de pedido",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Nova Requisição com três tipos: Básica, Buffet (Jantar e Eventos) e Churrasco. As abas Buffet e Churrasco mostram só os já feitos e o botão de criar; todos continuam nas Requisições. O menu Churrascos saiu.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Buffet: escolha os cortes como carne vermelha ou branca, com ou sem osso, e o app calcula PAX × gramas por PAX (como na planilha de eventos). Dá para incluir outro item quando precisar.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Gramas de carne por PAX editáveis no evento e no churrasco, só naquele ou como padrão dos próximos.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Botão Etiqueta na requisição: imprime uma folha A4 com destino, dia e conteúdo em letras grandes para colar na caixa. Pode ser uma folha com tudo ou uma por item.",
      },
      {
        tipo: "melhoria",
        texto:
          "Fora do seu dia de pedido, o início mostra em vermelho que hoje você não pode pedir e quais são os seus dias. Se tentar, o app apita.",
      },
      {
        tipo: "melhoria",
        texto:
          "No celular, criar, editar e ver a requisição ficou em forma de lista, com uma linha por item.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Na separação, o lápis do item ganhou o botão Remover: tira o que foi pedido por engano, sem contar como ruptura.",
      },
    ],
  },
  {
    versao: "1.18.1",
    data: "09/12/2026",
    titulo: "Comprovante da entrega mais limpo",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Compartilhar entrega: a mensagem ficou curta e alinhada (requisição, setor, entrega e observação) e a imagem nunca passa do tamanho que o WhatsApp mostra inteiro, sem precisar abrir. Com 3 fotos, elas ficam lado a lado.",
      },
    ],
  },
  {
    versao: "1.18",
    data: "08/12/2026",
    titulo: "Dias de pedido",
    mudancas: [
      {
        tipo: "novo",
        texto:
          "Cronograma de requisições: a tela inicial avisa se hoje é dia de pedido do seu setor. Fora dos seus dias, ou depois de fazer as requisições do dia, o pedido fica bloqueado. Urgência: fale com o almoxarifado.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Gerenciar Usuários: em cada solicitante, marque os dias da semana em que ele pode pedir e quantas requisições por dia. Sem nada marcado, continua livre como antes. O almoxarifado não tem trava e pode lançar pela pessoa.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Cotação nova: marque de uma vez todos os fornecedores que vão cotar (ou só um) e toque em “Cotar com N fornecedores”. O “Incluir fornecedores” da cotação aberta funciona igual.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Compartilhar: a imagem ficou compacta e aparece inteira no WhatsApp — fotos, itens entregues, hora da entrega e as assinaturas. O evento e a observação vão no texto da mensagem.",
      },
    ],
  },
  {
    versao: "1.17",
    data: "07/12/2026",
    titulo: "Volta das carnes e comprovante da entrega",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Requisição entregue tem o botão “Compartilhar”: monta uma imagem com a requisição, as fotos que você tirar na hora e as duas assinaturas, e manda pelo WhatsApp. No churrasco, diz quantos dias antes do evento foi entregue. Não precisa lançar no TOTVS antes.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Churrasco: a volta agora conta as carnes também (pesadas, na unidade em que saíram), junto com as bebidas. Vai para o TOTVS só o consumido, e a média de carne por PAX passa a descontar o que voltou.",
      },
    ],
  },
  {
    versao: "1.16",
    data: "04/12/2026",
    titulo: "Cotação mais direta e padrão do churrasco",
    mudancas: [
      {
        tipo: "correcao",
        publico: "almoxarifado",
        texto:
          "Pedido feito tira o fornecedor da cotação: ele sai das colunas, não disputa mais o que sobrou e aparece no topo como “Pedido feito”, com itens e valor. Dá para voltar a cotar com ele. Saiu da Lista de Reposição o “pedido feito” da cotação inteira, que levava até os itens sem preço.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Um botão só para o pedido: “Fazer pedido” mostra o que vai, abre o WhatsApp e, ao escolher quando chega, deixa o pedido feito.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "“Copiar para o Claude (conferência)”, no ⋯ da cotação: todos os preços de uma vez, para uma última conferência antes de fechar. Itens sem preço podem ir para uma cotação nova ou voltar para A comprar num toque.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Lista de Reposição: cada cotação mostra onde está (itens com preço, fornecedores, pedidos feitos) com os itens recolhidos; o pedido que chegou inteiro tem “Chegou tudo”; a previsão mostra a data; e item novo pode entrar numa cotação já aberta.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Padrão do churrasco: monte a ficha como quer que ela comece (tire e inclua itens, troque grupo e unidade) e toque em “Salvar padrão”. Os próximos churrascos já abrem assim.",
      },
    ],
  },
  {
    versao: "1.15",
    data: "03/12/2026",
    titulo: "Cotação por fornecedor",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Cotação refeita: uma coluna por fornecedor, com o pedido dele no pé (total só do que ele ganhou, mínimo e prazo do boleto). “Enviar pedido” fica cinza até atingir o mínimo.",
      },
      {
        tipo: "correcao",
        publico: "almoxarifado",
        texto:
          "Preço de caixa × preço de unidade: cada fornecedor pode ter a própria quantidade e unidade, e ganha o menor total do item. Preço muito longe da última compra ganha um aviso.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "“Copiar para o Claude”: a lista vai junto com a foto do orçamento, e o bloco que volta já traz a embalagem de cada fornecedor e o preço verdadeiro por unidade.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "Prazo do boleto no cadastro do fornecedor; ele aparece na cotação e vai no texto do pedido.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Mover item entre cotações: na cotação, toque no nome do item; na Lista de Reposição, use o ⋯ ou marque vários e toque em “Mover”. Os preços já digitados vão junto. Dali também dá para devolver o item para A comprar.",
      },
    ],
  },
  {
    versao: "1.14",
    data: "26/11/2026",
    titulo: "Churrasco no app",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Churrascos (menu): a ficha do churrasco no app, no lugar da planilha. Empresa, PAX e carne sugerida; vira requisição, com tarefas de antes e depois do evento.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Depois do evento, conte a volta das bebidas: só então o lançamento libera, com o que foi consumido.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "“Registrar devolução” mostra todos os itens de uma vez: preencha só o que voltou e confirme uma vez.",
      },
    ],
  },
  {
    versao: "1.13.1",
    data: "25/11/2026",
    titulo: "Visual de sempre",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "As telas de quem pede voltaram ao visual do app: a mesma lista, os mesmos status e os mesmos botões do almoxarifado. A janela de unidade e quantidade continua.",
      },
    ],
  },
  {
    versao: "1.13",
    data: "25/11/2026",
    titulo: "Pedir ficou mais fácil",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Tela inicial: “Nova Requisição” no alto e, logo abaixo, as suas requisições em andamento.",
      },
      {
        tipo: "melhoria",
        texto:
          "Ao tocar no material, abre uma janela para escolher a unidade e a quantidade, com um botão que diz o que vai entrar (“Adicionar 2 caixas”). Tirou um item sem querer? “Desfazer”.",
      },
      {
        tipo: "melhoria",
        texto:
          "Na requisição aberta, “Editar Requisição” e “Cancelar Pedido” ficaram grandes e separados, no fim da tela.",
      },
    ],
  },
  {
    versao: "1.12.1",
    data: "18/11/2026",
    titulo: "Importar orçamento mais simples",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Um botão só, “Importar orçamento”, ao lado de Preços: escolha o fornecedor e cole. Acha o produto mesmo com nome abreviado (CHOC = CHOCOLATE) e entende preço com ponto ou vírgula.",
      },
    ],
  },
  {
    versao: "1.12",
    data: "18/11/2026",
    titulo: "Editar itens e importar orçamento na cotação",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Na cotação, toque no nome do item para mudar produto, marca, unidade e quantidade. Vale para todos os fornecedores e vai na lista e no pedido do WhatsApp.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Importar orçamento (.csv): no nome do fornecedor, escolha o arquivo e o app acha cada produto e preenche os preços, com uma prévia antes. “Modelo .csv” baixa a planilha da cotação.",
      },
    ],
  },
  {
    versao: "1.11",
    data: "18/11/2026",
    titulo: "Fornecedores com WhatsApp e pedido mínimo",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Cadastre o WhatsApp do fornecedor: o app abre a conversa direto, já com a lista para pedir preço ou com o pedido escrito.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Pedido mínimo: o pedido que não alcança fica amarelo, diz quanto falta e passa os itens para os outros fornecedores num toque.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto: "Cada item do pedido troca de fornecedor pelo ⇄, também no celular. Fornecedores: cadastrar, editar e excluir pela Lista de Reposição.",
      },
    ],
  },
  {
    versao: "1.10",
    data: "18/11/2026",
    titulo: "Cotação dentro do app",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "A cotação agora é feita no app, sem planilha: escolha os fornecedores, copie a lista para o WhatsApp, digite os preços e o app mostra o menor de cada item.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Sai o pedido de cada fornecedor, com o total, pronto para copiar no WhatsApp. Em Aguardando, os itens ficam agrupados por pedido.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "O app guarda o preço pago: na próxima cotação aparece a última compra de cada item.",
      },
    ],
  },
  {
    versao: "1.9.2",
    data: "18/11/2026",
    titulo: "Títulos da Lista de Reposição",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto: "Os títulos dos blocos e das cotações não se confundem mais com os itens: fundo cinza e “Marcar todos” em texto.",
      },
    ],
  },
  {
    versao: "1.9.1",
    data: "18/11/2026",
    titulo: "Cotações separadas",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto: "Em cotação, cada cotação fica no seu cartão, numerada (Cotação 1, Cotação 2), uma embaixo da outra.",
      },
    ],
  },
  {
    versao: "1.9",
    data: "18/11/2026",
    titulo: "Lista de Reposição por etapas",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Lista de Reposição em três blocos, na ordem da compra: A comprar, Em cotação e Aguardando entrega. Cada bloco tem o seu próximo passo: Copiar para cotação, Pedido feito e Chegou.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto: "Urgente agora é uma marca vermelha no item, que sobe para o topo do bloco.",
      },
    ],
  },
  {
    versao: "1.8",
    data: "12/11/2026",
    titulo: "Nova Requisição mais fácil no celular",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Tela de Nova Requisição refeita: a busca fica no alto e o teclado não cobre mais os resultados. Toque no material, escolha a unidade e a quantidade ali mesmo e adicione. O botão Enviar fica sempre no pé da tela.",
      },
      {
        tipo: "melhoria",
        texto:
          "A observação das complementares ficou curta: “Complementar da #368” no lugar do texto comprido de antes.",
      },
      {
        tipo: "melhoria",
        texto: "Telas mais limpas: saíram textos de explicação que só repetiam o óbvio.",
      },
    ],
  },
  {
    versao: "1.7",
    data: "12/11/2026",
    titulo: "Lista de Requisições mais prática",
    mudancas: [
      {
        tipo: "melhoria",
        texto:
          "Requisições abre no que está em aberto, com abas para as que aguardam, as concluídas e todas. Uma busca só acha pelo número ou pelo item.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Abas com contagem: A fazer, Aguardando e A lançar. A busca também acha pelo setor e por quem pediu. No computador a lista virou uma tabela: cabem bem mais requisições na tela.",
      },
    ],
  },
  {
    versao: "1.6",
    data: "11/11/2026",
    titulo: "Ordenar a lista de Requisições",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Requisições: botão de ordenar ao lado do funil. Mais recentes, mais antigas, por setor, por status ou por solicitante; nos três últimos a lista ganha um título por grupo. Não esconde nada e vale junto com os filtros.",
      },
    ],
  },
  {
    versao: "1.5.1",
    data: "10/11/2026",
    titulo: "Data certa no Lançar no TOTVS e impressão direta",
    mudancas: [
      {
        tipo: "correcao",
        publico: "almoxarifado",
        texto:
          "Lançar no TOTVS: a data é a da entrega (quando a requisição foi finalizada), não a do pedido. Se forem diferentes, a data do pedido aparece embaixo, menor.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Imprimir no computador abre direto a janela da impressora, sem passar pela aba do PDF. Vale para a requisição, a Lista de Reposição e o painel.",
      },
    ],
  },
  {
    versao: "1.5",
    data: "04/11/2026",
    titulo: "Itens “Em cotação” e vários itens de uma vez na Lista de Reposição",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Lista de Reposição: marque só os itens que quer cotar e copie. Eles vão para a nova seção “Em cotação”, em um subgrupo por cópia, e voltam ao estado anterior quando quiser.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Mudar o estado ficou mais rápido: marque vários itens (ou uma seção inteira) e escolha urgente, aguardando entrega ou normal de uma vez. Toda mudança tem “Desfazer”.",
      },
    ],
  },
  {
    versao: "1.4",
    data: "21/10/2026",
    titulo: "Importar e exportar a planilha de itens",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Controle de Itens: um botão “Importar / Exportar”. Exporta o catálogo escolhendo as colunas (nome, medidas, situação) e quais itens; importa a mesma planilha com prévia do que vai mudar antes de gravar. Nada é apagado.",
      },
    ],
  },
  {
    versao: "1.3",
    data: "20/10/2026",
    titulo: "Adicionar item depois da entrega",
    tituloTodos: "Correção na tela do pedido",
    mudancas: [
      {
        tipo: "correcao",
        texto:
          "Na tela do pedido, o nome do item não fica mais espremido, quebrando letra por letra, quando o item tem devolução.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Requisição entregue e ainda não lançada no TOTVS: o botão “Adicionar item”, ao lado da devolução, inclui o que foi entregue a mais. Fica no histórico com quem incluiu e o motivo. Para trocar um item, devolva o errado e adicione o certo.",
      },
    ],
  },
  {
    versao: "1.2",
    data: "15/10/2026",
    titulo: "Calculadora e marcação de itens no lançamento do TOTVS",
    tituloTodos: "Tela sem o anúncio do Netlify",
    mudancas: [
      {
        tipo: "correcao",
        texto: "Some o anúncio “Com tecnologia Netlify” que tinha aparecido no canto da tela, por cima dos botões.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "O almoxarifado pode corrigir uma requisição pendente (medida, item trocado ou errado) antes de separar. O pedido continua de quem pediu, e a correção fica no histórico.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto: "“Quem mais pede” mostra os 5 que mais pedem, com a posição, e só os setores (sem o próprio almoxarifado).",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Na janela “Lançar no TOTVS”, toque em cada item depois de digitá-lo: ele fica riscado e o próximo fica destacado. Na volta do ALT+TAB você sabe onde parou, mesmo em lista grande.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Calculadora ao lado da janela “Lançar no TOTVS” (no computador): conta pelo teclado e copia o resultado com vírgula, pronto para colar no TOTVS, sem sair do ALT+TAB para abrir a do Windows.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto: "Janela de lançamento mais limpa: saiu o botão “Copiar lista”, que não era usado.",
      },
    ],
  },  {
    versao: "1.1.8",
    data: "15/10/2026",
    titulo: "Painel numa tela só e separação mais fácil no celular",
    tituloTodos: "Tela de novidades do app",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Na separação, o carrinho de cada item manda para a Lista de Reposição o material que está acabando, sem sair da tela.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Tela de separação maior no celular: caixas e botões grandes, barra de progresso e todos os itens numa lista só.",
      },
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Painel cabe numa tela só: saudação, entregues hoje, a lançar no TOTVS, reposição e a fila de atendimento em destaque.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "No painel: gráfico dos últimos 6 meses, o que está aguardando material (com os itens que faltam) e quem mais pede no mês.",
      },
      {
        tipo: "novo",
        texto: "Esta tela de novidades, que avisa uma vez em cada aparelho quando sai versão nova.",
      },
    ],
  },
  {
    versao: "1.1.7",
    data: "14/10/2026",
    titulo: "Painel do almoxarifado refeito",
    mudancas: [
      {
        tipo: "melhoria",
        publico: "almoxarifado",
        texto:
          "Os números do painel abrem a lista já filtrada, e o gráfico de requisições e rupturas passou a ser por dia.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "Fila de atendimento por tempo de espera, com a observação de cada pedido.",
      },
    ],
  },
  {
    versao: "1.1.6",
    data: "13/10/2026",
    titulo: "Busca pelo número e exportação para o RH",
    tituloTodos: "Busca pelo número e filtros mais claros",
    mudancas: [
      { tipo: "novo", texto: "Buscar uma requisição pelo número (ex.: 72 ou #72)." },
      {
        tipo: "melhoria",
        texto: "Os filtros ligados aparecem acima da lista, cada um com um X, e há o botão “Limpar filtros”.",
      },
      {
        tipo: "correcao",
        texto: "Atualizar a lista confirma a hora; se a internet falhar, a lista não some mais.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "Exportar os usuários (login, setor, perfil, situação) em planilha para o RH.",
      },
    ],
  },
  {
    versao: "1.1.5",
    data: "07/10/2026",
    titulo: "Observação em destaque e planilha de cotação",
    tituloTodos: "Observação em destaque",
    mudancas: [
      {
        tipo: "novo",
        texto: "A observação do pedido aparece em destaque no topo, na separação e no PDF, e pode ser editada.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "Copiar a Lista de Reposição direto para a planilha de cotação.",
      },
      { tipo: "correcao", texto: "PDF com mais de uma página não sobrepõe mais o cabeçalho." },
    ],
  },
  {
    versao: "1.1.4",
    data: "07/10/2026",
    titulo: "Devolução ao almoxarifado",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto:
          "Registrar devolução quando foi mandado a mais. TOTVS, consumo e relatórios passam a contar só o que saiu de fato.",
      },
    ],
  },
  {
    versao: "1.1.3",
    data: "07/10/2026",
    titulo: "Busca por item",
    mudancas: [{ tipo: "novo", texto: "Encontrar as requisições que pediram um material específico." }],
  },
  {
    versao: "1.1.2",
    data: "07/10/2026",
    titulo: "Filtros que não se perdem e prévia",
    mudancas: [
      { tipo: "melhoria", texto: "Os filtros continuam ligados ao abrir uma requisição e voltar." },
      { tipo: "novo", texto: "Prévia da requisição sem sair da lista." },
    ],
  },
  {
    versao: "1.1.1",
    data: "06/10/2026",
    titulo: "Três medidas por item",
    mudancas: [
      { tipo: "melhoria", texto: "Cada material tem três medidas para escolher no pedido (ex.: KG, UN, PCT)." },
      { tipo: "correcao", texto: "Ajustes de tela no celular, tablet e notebook." },
    ],
  },
  {
    versao: "1.1",
    data: "06/10/2026",
    titulo: "Pausa para inventário e medida da entrega",
    tituloTodos: "Atualizar o app sem reinstalar",
    mudancas: [
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "Pausar novas requisições durante o inventário, com aviso para todos.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "Registrar a entrega em outra medida (pedido 5 UN de carne, entregue 6,2 KG).",
      },
      {
        tipo: "correcao",
        publico: "almoxarifado",
        texto: "Complementar entregue pela metade fecha e gera outra só com o que ainda falta.",
      },
      { tipo: "melhoria", texto: "Aviso de versão nova com botão “Atualizar”, sem reinstalar o app." },
    ],
  },
  {
    versao: "1.0",
    data: "25/09/2026",
    titulo: "Lançamento: fim do pedido em papel",
    mudancas: [
      {
        tipo: "novo",
        texto: "Pedido pelo celular, separação, conferência e assinatura na tela, com comprovante em PDF.",
      },
      {
        tipo: "novo",
        publico: "almoxarifado",
        texto: "O que falta vira requisição complementar e entra na Lista de Reposição sozinho.",
      },
      { tipo: "novo", publico: "almoxarifado", texto: "Controle do que já foi lançado no TOTVS." },
    ],
  },
];

/** As versões com só o que interessa a esse perfil (versão vazia some). */
export const versoesPara = (ehAlmoxarifado: boolean): Versao[] =>
  VERSOES.map((v) => ({
    ...v,
    titulo: ehAlmoxarifado ? v.titulo : v.tituloTodos ?? v.titulo,
    mudancas: v.mudancas.filter((m) => ehAlmoxarifado || (m.publico ?? "todos") === "todos"),
  })).filter((v) => v.mudancas.length > 0);
