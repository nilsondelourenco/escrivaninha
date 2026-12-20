/* Bonfyre — dica ao passar o mouse em todo botão, ícone e controle.
   Cada controle que ainda não tem dica (atributo title) ganha uma, em
   português, dizendo o que ele faz. A tradução para as outras línguas
   fica com o linguas.js, que traduz o title como traduz o resto.
   Não toca no texto que a pessoa escreve: a área do editor fica sem dica,
   para não aparecer um balão por cima do texto enquanto se escreve. */
(function () {
  'use strict';

  // O que o controle mostra (rótulo, aria-label ou texto) -> o que ele faz.
  var D = {
    // Tela de entrada e conta
    'Minha conta': 'Abre o menu da conta: aparência, língua, salvar e sair',
    'Importar do Scrivener': 'Traz um projeto do Scrivener (a pasta .scriv ou um .zip dela) para o Bonfyre',
    'Novo projeto': 'Cria um projeto novo: livro, roteiro, peça de teatro ou em branco',
    'Esconder': 'Esconde esta parte da tela (dá para mostrar de novo depois)',
    'Mostrar': 'Mostra de novo esta parte da tela',
    'Criar uma cópia para explorar': 'Cria uma cópia deste exemplo na sua conta, para você mexer à vontade',
    'Criar o primeiro projeto': 'Cria o seu primeiro projeto',
    'Importar uma cópia de segurança (.json)': 'Abre uma cópia de segurança (.json) baixada antes e a transforma num projeto',
    'Créditos': 'Mostra quem fez o Bonfyre e as licenças das fontes e bibliotecas usadas',
    'Salvar agora (Ctrl+S)': 'Grava agora tudo o que ainda não foi gravado',
    'Salvar como… (Ctrl+Shift+S)': 'Grava uma cópia do projeto com outro nome',
    'Mudar meu nome': 'Muda o nome que aparece na sua conta e como autor nas exportações',
    'Sair da conta Microsoft': 'Sai da sua conta Microsoft neste aparelho',
    'Sair da conta Google': 'Sai da sua conta Google neste aparelho',
    'Claro': 'Usa as cores claras',
    'Escuro': 'Usa as cores escuras',
    'Igual ao do aparelho': 'Segue o modo claro ou escuro do seu aparelho',
    'Pronto': 'Fecha esta janela e mantém o que você escolheu',
    'Fechar': 'Fecha esta janela',
    'Cancelar': 'Fecha sem fazer nada',
    'Criar': 'Cria o projeto com o nome e o modelo escolhidos',
    'Nome do livro ou projeto': 'O nome do projeto. Dá para mudar depois',
    'Escolher a pasta…': 'Escolhe no computador a pasta .scriv do projeto',
    'Escolher um .zip…': 'Escolhe um .zip com a pasta .scriv dentro',
    'Procurar no OneDrive': 'Procura a pasta .scriv no seu OneDrive',
    'Procurar no Google Drive': 'Procura a pasta .scriv no seu Google Drive',
    'Como escolher a pasta (a janela só mostra pastas)': 'Mostra ou esconde a explicação de como escolher a pasta',
    'Arraste para cá a pasta do projeto a que termina em .scriv (por exemplo, Bambolino.scriv), ou um .zip dela': 'Solte aqui a pasta .scriv ou o .zip dela',
    // Fichário e painel lateral
    'Recolher': 'Esconde o que está dentro desta pasta',
    'Expandir': 'Mostra o que está dentro desta pasta',
    'Geral': 'Rótulo, etapa, meta de palavras e notas deste documento',
    'Cena': 'Ficha da cena: ponto de vista, objetivo, conflito, desfecho, personagens e data',
    'Versões': 'Instantâneos guardados deste texto, para comparar ou voltar atrás',
    'Comentários': 'Comentários deixados neste texto',
    'Ao lado': 'Mostra outro documento ao lado, para consultar enquanto escreve',
    'Sinopse': 'Um resumo curto do que acontece neste texto. Aparece no cartão do quadro de cortiça',
    'Rótulo': 'Uma cor e um nome para agrupar textos (por exemplo, por linha da história)',
    'Etapa': 'Em que ponto este texto está: esboço, rascunho, revisão, pronta…',
    'Entra na exportação do livro': 'Desmarque para deixar este texto fora do livro exportado',
    'Meta de palavras deste documento': 'Quantas palavras você quer que este texto tenha',
    'Notas do documento': 'Anotações suas sobre este texto. Não entram no livro',
    'Ponto de vista': 'Quem narra ou por quem vemos a cena',
    'Objetivo': 'O que a personagem quer nesta cena',
    'Conflito': 'O que atrapalha a personagem nesta cena',
    'Desfecho': 'Como a cena termina: consegue, não consegue, ou consegue com um preço',
    'Ligar': 'Liga uma ficha (personagem, lugar ou objeto) a esta cena',
    'Data do calendário': 'Marca a cena com uma data de calendário',
    'Dia da história (1, 2, 3…)': 'Marca a cena pelo dia da história (dia 1, dia 2…)',
    'Data': 'Dia em que a cena acontece',
    'Dia da história': 'Em que dia da história a cena acontece',
    'Hora': 'Hora em que a cena começa',
    'Duração': 'Quanto tempo a cena dura',
    'Unidade da duração': 'Minutos, horas ou dias',
    'Escreva um comentário…': 'Escreva aqui o comentário sobre o trecho selecionado',
    'Comentar': 'Guarda o comentário no trecho selecionado',
    'Mostrar resolvidos': 'Mostra também os comentários já resolvidos',
    'Escolher o que ver ao lado': 'Escolhe o documento que fica aberto ao lado',
    'Tirar instantâneo agora': 'Guarda agora uma cópia deste texto como está, para poder voltar a ela',
    // Vistas
    'Personagem': 'Mostra só as cenas com esta personagem',
    'Lugar': 'Mostra só as cenas neste lugar',
    'Objeto': 'Mostra só as cenas com este objeto',
    'Pela data da história': 'Põe as cenas na ordem em que acontecem na história',
    'Pela ordem do livro': 'Põe as cenas na ordem em que aparecem no livro',
    '· ver um exemplo': 'Abre um exemplo pronto deste quadro',
    'Coluna': 'Acrescenta uma coluna ao quadro de batidas',
    'Mais opções do quadro': 'Mais opções do quadro de batidas: modelos e limpar',
    'Opções da coluna': 'Renomear, mover ou apagar esta coluna',
    'Opções da batida': 'Ligar cenas, mover ou apagar esta batida',
    'Batida': 'Acrescenta uma batida a esta coluna',
    'Nova cena': 'Cria uma cena nova nesta pasta',
    'Opções do mapa': 'Escolher a imagem do mapa e outras opções',
    'Cena anterior': 'Vai para a cena anterior no mapa',
    'Tocar a história': 'Mostra o caminho da história no mapa, cena por cena',
    'Próxima cena': 'Vai para a próxima cena no mapa',
    'Ordem do livro': 'Segue as cenas na ordem do livro',
    'Ordem da história': 'Segue as cenas na ordem em que acontecem',
    'Pôr no mapa': 'Marca no mapa onde fica este lugar',
    // Menu do projeto
    'Todos os projetos': 'Volta para a lista de todos os seus projetos',
    'Modo foco': 'Esconde tudo menos o texto, para escrever sem distração (Esc sai)',
    'Quadro de cortiça': 'Mostra as cenas como cartões num quadro de cortiça',
    'Lista de cenas': 'Mostra as cenas numa tabela, com filtros',
    'Linha do tempo': 'Mostra as cenas na linha do tempo, por personagem',
    'Quadro de batidas': 'Planeja a estrutura da história em colunas e batidas',
    'Storyboard': 'Mostra as cenas como quadros com imagem e legenda',
    'Mapa da história': 'Mostra num mapa por onde a história passa',
    'Pesquisar no projeto…': 'Procura uma palavra ou frase em todo o projeto (Ctrl+Shift+F)',
    'Ler em voz alta…': 'O computador lê o texto em voz alta, para você ouvir como soa',
    'Repetições…': 'Mostra palavras repetidas perto umas das outras',
    'Pendências (ver depois)…': 'Trechos marcados para ver depois',
    'Substituir em todo o projeto…': 'Troca uma palavra por outra em todo o projeto',
    'Guia de escrita': 'Jornada do herói, arquétipos, estruturas e gêneros, com exemplos',
    'Metas e diário': 'Meta do livro, prazo, meta diária e quantas palavras você escreveu por dia',
    'Exportar o livro (Word, EPUB, PDF)': 'Gera o livro em PDF para imprimir, em Word ou em EPUB',
    'Configurações do projeto (rótulos e etapas)': 'Nome e tipo do projeto, e os rótulos e etapas que você usa',
    'Baixar cópia de segurança': 'Baixa para este aparelho um arquivo .json com o projeto inteiro',
    'Mover projeto para a lixeira…': 'Manda o projeto para a lixeira (pede confirmação)',
    // Pesquisa e substituição
    'Procurar': 'Procura o que você escreveu',
    'Substituir…': 'Abre a troca de palavras em todo o projeto',
    'Opções': 'Mostra ou esconde as opções da pesquisa',
    'Projeto inteiro': 'Procura em todo o projeto',
    'Incluir a Lixeira': 'Procura também nos textos que estão na lixeira',
    'Texto das cenas e documentos': 'Procura dentro do texto',
    'Títulos': 'Procura nos títulos',
    'Sinopses': 'Procura nas sinopses',
    'Notas': 'Procura nas notas',
    'Fichas (personagens, lugares, objetos e ficha da cena)': 'Procura nas fichas',
    'Marcar ou desmarcar todos': 'Marca ou desmarca todos os lugares onde procurar',
    'Só a palavra inteira (José não acha Josefa)': 'Acha só a palavra inteira, não pedaços de outras',
    'Diferenciar maiúsculas e minúsculas': 'Trata “Casa” e “casa” como diferentes',
    'Ignorar acentos (voce acha você)': 'Acha a palavra com ou sem acento',
    'Como juntar as palavras': 'Procurar a frase exata, todas as palavras ou qualquer uma delas',
    'Só nas cenas que passam no filtro de cenas': 'Procura só nas cenas que o filtro da lista de cenas deixa ver',
    'Trocar por': 'O texto novo que vai no lugar',
    'Só a palavra inteira (José não pega Josefa)': 'Troca só a palavra inteira, não pedaços de outras',
    'Procurar também na Lixeira': 'Troca também nos textos que estão na lixeira',
    'Substituir': 'Faz a troca (antes mostra quantas vão ser trocadas)',
    // Revisão
    'Ler em voz alta': 'O computador lê o texto em voz alta',
    'Repetições': 'Palavras repetidas perto umas das outras',
    'Pendências': 'Trechos marcados para ver depois',
    'Ler': 'Começa a ler em voz alta a partir do cursor',
    'Pausar': 'Pausa a leitura',
    'Continuar': 'Continua a leitura de onde parou',
    'Parar': 'Para a leitura',
    'Língua da voz': 'A língua em que o texto vai ser lido',
    'Voz': 'Qual voz do aparelho vai ler',
    'Velocidade': 'Mais devagar ou mais depressa',
    'Marcar repetições na cena aberta': 'Sublinha no texto as palavras repetidas',
    'Distância': 'Quão perto as palavras precisam estar para contar como repetição',
    'Tamanho mínimo': 'Palavras menores do que isso não contam',
    'Ignorar os nomes das fichas (personagens, lugares e objetos)': 'Não conta nomes de personagens, lugares e objetos como repetição',
    'Exceções': 'Palavras que nunca contam como repetição, uma por linha',
    'Guardar exceções': 'Guarda a lista de exceções',
    'Mais usadas em': 'Onde contar as palavras mais usadas',
    'Marcar o trecho selecionado': 'Marca o trecho selecionado no texto para ver depois',
    'Mostrar as resolvidas': 'Mostra também as pendências já resolvidas',
    // Guia
    'Anterior': 'Vai para a etapa anterior',
    'Próximo': 'Vai para a próxima etapa',
    'Historinha: Nara e o farol apagado': 'Mostra ou esconde a historinha de exemplo',
    'Arquétipos de Vogler': 'Abre a parte do guia sobre os arquétipos de Vogler',
    // Metas
    'Tamanho do livro (palavras)': 'Quantas palavras você quer que o livro tenha',
    'Prazo': 'Até quando você quer terminar',
    'Meta diária': 'Quantas palavras por dia. Em branco, o Bonfyre calcula pelo prazo',
    'Salvar metas': 'Guarda as metas',
    // Exportação
    'Título': 'O título como vai sair no livro',
    'Subtítulo (opcional)': 'Subtítulo, se houver. Sai na folha de rosto',
    'Autor': 'O nome do autor como vai sair no livro',
    'Idioma': 'A língua do livro. Ajuda a hifenização e o e-book',
    'ISBN (opcional)': 'O ISBN do livro, se tiver. Sai na página de créditos',
    'Folha de rosto (título e autor)': 'Põe uma página com o título e o autor no começo',
    'Página de créditos': 'Põe a página com direitos autorais e ISBN',
    'Dedicatória': 'Põe uma página com a dedicatória',
    'Para…': 'O texto da dedicatória',
    'Título de cada capítulo': 'Como o título de cada capítulo aparece',
    'Palavra antes do número': 'A palavra que vem antes do número, como “Capítulo” ou “Parte”',
    'Números romanos (I, II, III…)': 'Numera os capítulos com números romanos',
    'Separador de cenas': 'O sinal que separa uma cena da outra dentro do capítulo',
    'Tamanho do livro': 'O tamanho da página do livro impresso',
    'Largura (cm)': 'Largura da página',
    'Altura (cm)': 'Altura da página',
    'Fonte': 'A letra do texto',
    'Fonte no Word': 'A letra do texto no Word',
    'Corpo (pt)': 'O tamanho da letra',
    'Entrelinha': 'O espaço entre as linhas',
    'Interna (mm)': 'Margem do lado da costura do livro',
    'Externa (mm)': 'Margem do lado de fora da página',
    'Superior (mm)': 'Margem de cima',
    'Inferior (mm)': 'Margem de baixo',
    'Ajustar a margem interna pela tabela da KDP': 'Calcula a margem interna pelo número de páginas, como a KDP pede',
    'Numerar as páginas': 'Põe o número em cada página',
    'Gerar arquivo': 'Monta o arquivo com as opções escolhidas',
    'Capítulos sempre começam em página ímpar (à direita)': 'Começa cada capítulo numa página da direita, deixando uma em branco se precisar',
    'Sumário com links para os capítulos (sem número de página)': 'Põe um sumário com links para cada capítulo',
    'Contato na folha de rosto (opcional)': 'Seu nome, endereço, telefone e e-mail na folha de rosto',
    'Papel': 'O tamanho do papel',
    'Numerar as cenas': 'Põe o número de cada cena na margem',
    // Opções de exportação (1.19)
    'Opções de exportação (PDF, Word, EPUB)…': 'Abre as opções para exportar e imprimir: manuscrito padrão, livro impresso ou e-book',
    'Manuscrito padrão': 'Para mandar a editoras, agentes e concursos: espaço duplo, folha de rosto com contato e cabeçalho com sobrenome e título',
    'Livro impresso': 'O miolo do livro pronto para imprimir: cabeçalhos correntes, capítulos em página ímpar, versalete e capitular',
    'E-book (EPUB)': 'O livro eletrônico, para a KDP (Kindle) e outras lojas',
    'Formato': 'Em que tipo de arquivo sai',
    'PDF (imprimir ou salvar)': 'Abre a janela de impressão, onde dá para imprimir ou salvar em PDF',
    'Nome e contato (canto superior esquerdo)': 'Nome completo, endereço, telefone e e-mail, um por linha, no alto da folha de rosto',
    'Contagem de palavras no canto superior direito (arredondada)': 'Põe no alto da folha de rosto quantas palavras o livro tem, arredondado',
    'Espaçamento': 'O espaço entre as linhas do manuscrito',
    'Itálico': 'Manuscritos antigos sublinham o que vai em itálico; escolha o que a editora pede',
    'Escrever “FIM” no final': 'Põe “FIM” depois do último capítulo',
    'Primeiras palavras em versalete': 'Quantas palavras do primeiro parágrafo de cada capítulo saem em versalete',
    'Letra capitular': 'Uma letra grande no começo de cada capítulo, ocupando duas ou três linhas',
    'O que aparece nas margens': 'Escolhe o que vai no cabeçalho e no rodapé de cada página',
    'Sobrenome no cabeçalho': 'O sobrenome que vai no cabeçalho. Em branco, o Bonfyre usa a última palavra do nome do autor',
    'Título curto no cabeçalho': 'Uma palavra ou duas do título, para o cabeçalho. Em branco, vai o título inteiro',
    'Nas páginas pares, trocar a esquerda pela direita (espelhado)': 'Nas páginas da esquerda, o que estava à esquerda passa para a direita, como nos livros',
    'Na página de abertura de cada capítulo': 'O que aparece nas margens da primeira página de cada capítulo',
    // Configurações do projeto
    'Nome do projeto': 'O nome do projeto',
    'Tipo de projeto': 'Livro, roteiro ou peça: muda a formatação das linhas e da exportação',
    'Nome do rótulo': 'O nome deste rótulo',
    'Apagar': 'Apaga este item (pede confirmação)',
    '+ Novo rótulo': 'Acrescenta um rótulo novo',
    'Nome da etapa': 'O nome desta etapa',
    '+ Nova situação': 'Acrescenta uma etapa nova',
    'Salvar': 'Guarda as mudanças',
    // Editor: menu Aa
    'Pequena': 'Letra pequena no editor',
    'Média': 'Letra média no editor',
    'Grande': 'Letra grande no editor',
    'Muito grande': 'Letra muito grande no editor',
    'Literata': 'Escreve com a letra Literata',
    'EB Garamond': 'Escreve com a letra EB Garamond',
    'Fonte do sistema': 'Escreve com a letra do seu aparelho',
    'Linhas mais espaçadas': 'Mais espaço entre as linhas do editor',
    'Coluna larga': 'Usa uma coluna de texto mais larga',
    'Máquina de escrever (linha atual no meio)': 'Mantém a linha em que você escreve no meio da tela',
    'Mostrar as marcações (personagens, lugares, objetos)': 'Mostra no texto os nomes marcados como personagem, lugar ou objeto',
    'Entrar com a conta Microsoft': 'Entra com a sua conta Microsoft. Os projetos ficam guardados no seu OneDrive',
    'Entrar com a conta Google': 'Entra com a sua conta Google. Os projetos ficam guardados no seu Google Drive',
    'Seção do guia': 'Escolhe que parte do guia ver',
    // Versões
    'Nome (para lembrar o que esta versão tem)': 'Um nome para esta versão, para você lembrar o que ela tem',
    'Guardar': 'Guarda esta versão',
    // Menus do fichário
    'Nova cena aqui dentro': 'Cria uma cena nova dentro desta pasta',
    'Nova pasta aqui dentro': 'Cria uma pasta nova dentro desta pasta',
    'Novo capítulo (pasta)': 'Cria um capítulo novo: uma pasta para as cenas',
    'Nova cena (documento)': 'Cria uma cena nova',
    // Quadro de batidas
    'Mover para a esquerda': 'Passa esta coluna para a esquerda',
    'Mover para a direita': 'Passa esta coluna para a direita',
    'Apagar a coluna': 'Apaga esta coluna e as batidas dela (pede confirmação)',
    'Sem cor': 'Tira a cor desta batida',
    'Vermelho': 'Pinta esta batida de vermelho',
    'Laranja': 'Pinta esta batida de laranja',
    'Amarelo': 'Pinta esta batida de amarelo',
    'Verde': 'Pinta esta batida de verde',
    'Azul': 'Pinta esta batida de azul',
    'Roxo': 'Pinta esta batida de roxo',
    'Subir': 'Sobe esta batida na coluna',
    'Descer': 'Desce esta batida na coluna',
    'Apagar a batida': 'Apaga esta batida (pede confirmação)',
    'Começar de novo com outro modelo…': 'Troca o quadro por outro modelo de estrutura (pede confirmação)',
    // Mapa
    'Trocar a imagem do mapa…': 'Escolhe outra imagem para este mapa',
    'Renomear o mapa…': 'Muda o nome deste mapa',
    'Novo mapa…': 'Cria outro mapa neste projeto',
    'Apagar este mapa…': 'Apaga este mapa (pede confirmação)',
    // Exportar (como era até a 1.18)
    'PDF para impressão': 'Gera o PDF do miolo do livro, para imprimir ou mandar à KDP',
    'Word (.docx)': 'Gera um arquivo do Word',
    'EPUB': 'Gera o e-book em EPUB',
    'Tipo de projeto': 'Livro, roteiro ou peça: muda a formatação das linhas e da exportação',
    'Mover para a lixeira': 'Manda o projeto para a lixeira. Dá para recuperar depois',
    // Ficha de personagem
    'Papel na história': 'Que papel esta personagem tem na história (protagonista, mentor…)',
    'Idade': 'A idade da personagem',
    'Aparência': 'Como a personagem é por fora',
    'Personalidade': 'Como a personagem é por dentro',
    'O que deseja': 'O que a personagem quer',
    'O que a impede': 'O que fica no caminho do que ela quer',
    'Como muda ao longo da história': 'Como a personagem muda do começo ao fim',
    'Jeito de falar': 'Como a personagem fala: palavras, tiques, sotaque'
  };

  // Frases com uma parte variável: o nome da ficha ou da cena.
  var P = [
    [/^Tirar (.+)$/, 'Tira {1} desta cena'],
    [/^Desligar (.+)$/, 'Desliga {1} desta batida'],
    [/^Etapa de (.+)$/, 'Muda a etapa de {1}'],
    [/^Pasta selecionada: (.+)$/, 'Procura só dentro da pasta {1}'],
    [/^Cena aberta \(nenhuma\)$/, 'Procura só na cena aberta'],
    [/^Cena aberta: (.+)$/, 'Procura só na cena aberta'],
    [/^Legenda do quadro (\d+)$/, 'O que acontece neste quadro'],
    [/^Aparência: .+…$/, 'Escolhe o visual do Bonfyre e o modo claro ou escuro'],
    [/^Sons das teclas: .+…$/, 'Liga ou desliga os sons ao escrever e escolhe o estilo'],
    [/· (Language|Língua): .+…$/, 'Escolhe a língua da interface'],
    [/^Mover para “(.+)”$/, 'Passa esta batida para a coluna {1}'],
    [/^Mapa-múndi: .+$/, 'Liga ou desliga o rastro que atravessa a borda do mapa-múndi']
  ];

  // Controles que mostram coisas da pessoa (títulos, nomes): a dica vem da classe.
  var C = [
    // (as primeiras valem antes da lista de rótulos: são de coisas da pessoa)
    ['.b-row', 'Clique para abrir. Arraste para mudar de lugar. Clique com o botão direito para mais ações'],
    ['.card', 'Clique para escolher; clique duas vezes para abrir. Arraste para mudar a ordem'],
    ['.card-title', 'O título da cena. Clique para mudar'],
    ['.card-syn', 'A sinopse da cena. Clique para escrever'],
    ['.tl-card', 'Clique para ver a ficha; clique duas vezes para abrir a cena'],
    ['.tl-undated .chip', 'Cena sem data. Clique para ver a ficha; clique duas vezes para abrir'],
    ['.beat-card', 'Uma batida da estrutura. Arraste para mudar de lugar'],
    ['.beat-title', 'O nome da batida'],
    ['.beat-text', 'O que acontece nesta batida'],
    ['.beat-col-name', 'O nome da coluna (por exemplo, Ato 1)'],
    ['.sb-cap', 'O que acontece neste quadro'],
    ['.skin-card', 'Usa este visual'],
    ['.gd-nav-item', 'Abre esta parte do guia'],
    ['.pesq-res, .pesq-item, .pesq-trecho', 'Abre este trecho no editor'],
    ['.ed-title', 'O título deste texto. Clique para mudar'],
    ['.scene-table tbody tr', 'Clique para escolher; clique duas vezes para abrir a cena'],
    ['.appears .chip', 'Abre esta cena'],
    ['.crumb', 'Abre esta pasta'],
    ['.export .indent > textarea:not([placeholder]), .export .indent > textarea[placeholder=""]', 'O texto da página de créditos: direitos autorais e outras informações'],
    ['.format-card', 'Escolhe este formato'],
    ['.export input[type="file"]', 'Escolhe a imagem da capa (JPG ou PNG)'],
    ['.exp-ficha', 'Põe este campo onde o cursor estiver'],
    ['.exp-grade input', 'O que vai nesta parte da margem. Pode misturar texto com os campos abaixo'],
    ['.lingua-op input', 'Muda a interface para esta língua'],
    ['.radio-card input', 'Escolhe esta opção']
  ];

  var SEL = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, label.check, label.radio, [role="button"], [role="menuitem"], [role="menuitemradio"], [role="tab"], [role="radio"], [role="checkbox"], [role="switch"], [role="slider"], [role="treeitem"], [draggable="true"], .ed-title';
  // Onde não pôr dica: o texto que a pessoa escreve e a impressão.
  var NAO = '.ed-body, #print-root, [contenteditable="true"]:not(.ed-title), [contenteditable=""]:not(.ed-title), .gd-page';

  function norm(s) { return String(s || '').replace(/\s+/g, ' ').trim(); }

  function ptAttr(el, a) {
    var L = window.EscLingua;
    if (L && L.original) { return L.original(el, a); }
    return el.getAttribute(a);
  }
  function ptTexto(el) {
    var L = window.EscLingua;
    if (L && L.textoOriginal) { return L.textoOriginal(el); }
    return el.textContent;
  }

  function rotuloDe(el) {
    var f = el.closest('.field');
    var fl = f && f.querySelector('.field-label');
    if (fl) { return norm(ptTexto(fl)); }
    var lab = null;
    if (el.labels && el.labels.length) { lab = el.labels[0]; }
    if (!lab) { lab = el.closest('label'); }
    if (lab) { return norm(ptTexto(lab)); }
    return '';
  }

  function chavesDe(el) {
    var tag = el.tagName;
    var r = [];
    var aria = norm(ptAttr(el, 'aria-label'));
    if (aria) { r.push(aria); }
    var campo = tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA';
    if (!campo) {
      var forte = el.querySelector(':scope > strong');
      if (forte) { r.push(norm(ptTexto(forte))); }
      var t = norm(ptTexto(el));
      if (t) { r.push(t); }
    }
    var lab = rotuloDe(el);
    if (lab) { r.push(lab); }
    var ph = norm(ptAttr(el, 'placeholder'));
    if (ph) { r.push(ph); }
    return r;
  }

  var ANTES = 18; // quantas regras de classe vêm antes da lista de rótulos

  function dicaPara(el) {
    var ks = chavesDe(el);
    var i, j;
    for (j = 0; j < ANTES; j++) { if (el.matches(C[j][0])) { return { t: C[j][1], de: 'classe' }; } }
    for (i = 0; i < ks.length; i++) { if (D[ks[i]]) { return { t: D[ks[i]], de: 'lista' }; } }
    for (i = 0; i < ks.length; i++) {
      for (j = 0; j < P.length; j++) {
        var m = P[j][0].exec(ks[i]);
        if (m) { return { t: P[j][1].replace('{1}', m[1] || ''), de: 'lista' }; }
      }
    }
    for (j = ANTES; j < C.length; j++) { if (el.matches(C[j][0])) { return { t: C[j][1], de: 'classe' }; } }
    if (ks.length) { return { t: ks[0], de: 'rotulo' }; }
    return null;
  }

  function cuidar(el) {
    if (el.nodeType !== 1) { return; }
    if (el.closest(NAO)) { return; }
    var auto = el.getAttribute('data-dica');
    if (el.getAttribute('title') && !auto) { return; }
    var d = dicaPara(el);
    if (!d) { return; }
    var L = window.EscLingua;
    var t = d.t;
    var direto = L && L.fora && L.fora(el);
    if (direto) { t = L.t(d.t); }
    if (auto && (direto ? el.getAttribute('title') === t : ptAttr(el, 'title') === d.t)) { return; }
    el.setAttribute('data-dica', d.de);
    if (direto) { el.setAttribute('data-dica-pt', d.t); } else { el.removeAttribute('data-dica-pt'); }
    el.setAttribute('title', t);
    // a caixa de marcar dentro de um rótulo mostra a mesma dica
    if (el.tagName === 'LABEL') {
      var inp = el.querySelector('input');
      if (inp && (!inp.getAttribute('title') || inp.getAttribute('data-dica'))) { inp.setAttribute('data-dica', d.de); inp.setAttribute('title', t); }
    }
  }

  function varrer(raiz) {
    if (!raiz || (raiz.nodeType !== 1 && raiz.nodeType !== 11)) { return; }
    if (raiz.nodeType === 1) {
      if (raiz.closest(NAO)) { return; }
      if (raiz.matches(SEL)) { cuidar(raiz); }
    }
    var l = raiz.querySelectorAll(SEL);
    for (var i = 0; i < l.length; i++) { cuidar(l[i]); }
  }

  var fila = new Set(), marcado = false;
  function agendar(n) {
    fila.add(n);
    if (marcado) { return; }
    marcado = true;
    setTimeout(function () {
      marcado = false;
      var nos = Array.from(fila); fila.clear();
      for (var i = 0; i < nos.length; i++) { if (nos[i].isConnected) { varrer(nos[i]); } }
    }, 0);
  }

  function ligar() {
    varrer(document.body);
    new MutationObserver(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        var m = lista[i];
        var alvo = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (alvo && alvo.closest && alvo.closest('.ed-body')) { continue; }
        if (m.type === 'childList') {
          for (var k = 0; k < m.addedNodes.length; k++) { if (m.addedNodes[k].nodeType === 1) { agendar(m.addedNodes[k]); } }
          // o rótulo de um botão mudou (Ler → Pausar, Recolher → Expandir)
          var c = alvo && alvo.closest && alvo.closest('[data-dica]');
          if (c) { agendar(c); }
        } else if (m.type === 'attributes' && alvo && alvo.hasAttribute('data-dica') && m.attributeName === 'aria-label') {
          agendar(alvo);
        }
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-label'] });
  }

  // Ao trocar de língua, refaz as dicas que o linguas.js não traduz sozinho.
  document.addEventListener('esc-lingua', function () {
    var l = document.querySelectorAll('[data-dica-pt]');
    for (var i = 0; i < l.length; i++) { l[i].setAttribute('title', window.EscLingua.t(l[i].getAttribute('data-dica-pt'))); }
  });

  window.EscDicas = { dicaPara: dicaPara, varrer: varrer, lista: D, frases: P.map(function (x) { return x[1]; }), classes: C.map(function (x) { return x[1]; }) };
  if (document.body) { ligar(); } else { document.addEventListener('DOMContentLoaded', ligar); }
})();
