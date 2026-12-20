# Bonfyre

Programa de escrita com a estrutura do Scrivener (fichário, cortiça, sinopses, notas, versões, metas)
e do yWriter (ficha da cena, personagens, lugares e objetos por cena, etapas, diário, linha do tempo).
Também tem roteiro de cinema/TV e peça de teatro com formatação automática, marcação de personagens,
lugares e objetos no texto, quadro de batidas, storyboard, mapa da história e uma área de Ideias
com imagens e rabiscos. No texto da cena, Inserir imagem (ou colar e arrastar) coloca JPEG, PNG, GIF,
WebP, SVG, BMP e fotos HEIC do iPhone no meio do texto; HEIC e BMP viram JPEG ou PNG, o SVG é limpo,
e a figura fica no mesmo depósito das outras imagens (`arquivos/`), então entra no Word, no EPUB e no PDF.
Nas fichas de personagem, lugar e objeto, clicar na imagem abre uma visualização ampliada com zoom
(roda do mouse, pinça, + e −; fecha com Esc, clique fora ou ✕), e dá para pôr a imagem colando com Ctrl+V.
No menu do projeto, Substituir em todo o projeto troca um nome ou palavra (ex.: José por Maria) em todos os
textos, títulos, sinopses, notas, fichas, storyboard e quadro de batidas, com prévia das ocorrências antes
de trocar e um instantâneo de cada texto mudado (com a opção de ignorar acentos). Pesquisar no projeto
(menu do projeto, lupa no alto ou Ctrl+Shift+F; ⌘⇧F no Mac) só procura, sem trocar: na cena aberta, na pasta
selecionada ou no projeto inteiro (com ou sem a Lixeira), nos lugares escolhidos (textos, títulos, sinopses,
notas, fichas, comentários, storyboard e batidas), por palavra inteira, com ou sem maiúsculas, ignorando
acentos, por frase exata, todas as palavras ou qualquer uma, e junto com o filtro de cenas. Mostra os trechos
agrupados por item, leva ao ponto exato, tem próxima e anterior, destaca as ocorrências na cena aberta e abre
o Substituir com a mesma busca. Para revisar (menu do projeto): Ler em voz alta (também pelo botão Ler, na barra do texto) lê a cena aberta frase por frase,
com a frase lida destacada, pausar e continuar, com as vozes do aparelho em português do Brasil, inglês, espanhol, francês,
italiano, alemão, chinês, japonês ou russo, e em português europeu; Repetições marca a mesma palavra repetida perto e lista as mais usadas na cena ou no
capítulo, ignorando palavras curtas, os nomes das fichas e as exceções do projeto, sem mudar o texto; Pendências
marca um trecho para ver depois (pelo relógio na barra do texto), com um painel de todas as pendências do projeto,
que ficam na aba Comentários e não saem na exportação do livro. Apagar pede confirmação; apagar um projeto pede duas.
Exporta para Word, EPUB, PDF e Fountain e importa projetos do Scrivener 3.
Na janela Opções de exportação (assets/js/exportar.js) há três modelos: manuscrito padrão (para editoras e concursos:
espaço duplo, Times ou Courier 12, folha de rosto com contato e contagem de palavras, cabeçalho Sobrenome / TÍTULO /
página), livro impresso (cabeçalhos correntes, capítulo sempre em página ímpar também no PDF, versalete e capitular)
e e-book. O cabeçalho e o rodapé podem ser escolhidos à mão, com campos como {título}, {capítulo} e {página}.
A interface pode ficar em português do Brasil (o padrão), português de Portugal, inglês, espanhol, francês, italiano, alemão, chinês, japonês ou russo:
no menu da conta (Língua · Language) ou no link da tela de entrada. Só os textos do programa mudam; o que se
escreve, os nomes das pastas guardados no projeto e o Guia de escrita ficam como estão. A escolha fica no aparelho.

No texto de livro, a barra tem os recursos de parágrafo do Word (assets/js/formatacao.js): alinhar à esquerda,
centralizar, alinhar à direita e justificar (Ctrl+L, Ctrl+E, Ctrl+R e Ctrl+J); recuo do parágrafo inteiro
(Ctrl+M aumenta, Ctrl+Shift+M diminui); espaço entre linhas simples, 1,15, 1,5 ou duplo (Ctrl+1, Ctrl+5 e Ctrl+2)
e espaço antes ou depois do parágrafo de 6, 12 ou 24 pt (Ctrl+0 põe ou tira 12 pt antes). O Tab funciona como
no Word: no começo do parágrafo, põe o recuo da primeira linha e, se ele já existe, recua o parágrafo; no meio
da linha, insere uma tabulação; numa lista, muda o nível. Shift+Tab, e Backspace no começo do parágrafo, desfazem
o recuo. Ctrl+Z desfaz a última formatação, se nada foi digitado depois. Tudo isso sai no Word, no EPUB e no PDF;
o texto colado do Word mantém o justificado e o recuo, e a importação do Scrivener traz o justificado.
Com a máquina de escrever ligada (ou no Modo foco), clicar numa palavra não mexe na página: a linha só vai para
o meio quando se digita ou se usa as setas.

Tamanho da letra em números (assets/js/tamanho.js): no menu "Aa" há uma linha com um campo em pontos (de 8 a 48 pt, como no
Word) e os botões − e +; o tamanho continua guardado em pixels no mesmo lugar de antes (1 pt = 4/3 px). Os botões de
parágrafo da barra (alinhamento, justificar, recuos e espaçamento) são mais estreitos, para caber na mesma barra. "Só o
papel" (botão ao lado do Modo foco, ou no menu do projeto) esconde o fichário e o painel lateral sem apagar a escolha
deles; ao abrir um dos dois, a escolha volta. No visual Máquina de escrever, "Tipo de papel" oferece dez folhas: creme (o
padrão), branco, amarelado, pautado, bloco amarelo, quadriculado, pontilhado, papel-jornal, papel pardo e cópia em
carbono; as linhas e os quadrados acompanham o tamanho da letra.

Sons das teclas (assets/js/sons.js): no menu da conta, "Sons das teclas…" liga ou desliga um som curto a cada
tecla nos campos de escrita e escolhe o estilo: máquina de escrever (com campainha no Enter), máquina de escrever 2
(tons curtos que descem, como o aviso do ICQ de antigamente), teclado mecânico, o clique do ZX Spectrum (só o
clique, baixinho), gotas ou madeira (batidas graves e abafadas). Dá para ajustar o volume e ligar ou desligar
os sons de aviso (sucesso e erro). Os sons são sintetizados na hora pelo navegador (Web Audio): não há arquivos
de som, nada para baixar, e funciona sem internet. A escolha fica no aparelho (localStorage "esc:sons"); os
sons não tocam em campos de senha nem em textos só para leitura. Cada som é desenhado uma vez e tocado sempre igual, sem microvariações de uma tecla para outra.

Todo botão, ícone e controle mostra uma dica ao passar o mouse, dizendo o que faz, na língua escolhida
(assets/js/dicas.js). A área onde se escreve fica sem dica, para não aparecer um balão por cima do texto.

Funciona sem internet: o programa fica guardado no aparelho, cada aparelho guarda uma cópia dos
projetos, e o que se escreve offline vai para a nuvem (OneDrive ou Google Drive) quando a conexão volta (se o mesmo texto
mudou em outro aparelho, a outra versão fica guardada). O botão Salvar (ou Ctrl+S) leva tudo na hora
para a nuvem e diz a hora em que salvou, ou o que impediu; o texto tem zoom (− e + no rodapé), e as divisas entre o fichário,
o texto e o painel lateral podem ser arrastadas. O Salvar como guarda mais uma cópia de todos os
projetos numa pasta do computador (que pode estar dentro do Google Drive ou do Dropbox) ou num .zip. Traz um Guia de escrita com a jornada do
herói desenhada, arquétipos de Vogler, de Mark e Pearson e de Propp, estruturas, os 7 enredos de
Booker, os 10 tipos do Save the Cat! e gêneros, com historinhas de exemplo. O visual pode ser
escolhido: Clássico, Relevo, Madeira, Metal, Máquina de escrever, ZX Spectrum 8-bit, Macintosh de 1984,
DOS, Windows 3.11, QBasic, Anos 90, Mac clássico (anos 90), Windows XP, Blade Runner, Cabine do capitão,
Camões (pergaminho e letra de pena), Word, Minimalista, Commodore Amiga, Sam Coupé, Taberna Medieval,
Noite de Tempestade, Forest (floresta onírica, com pinheiros na névoa e vaga-lumes), Mar (uma manhã no mar, com ondas em camadas, espuma e o brilho do sol na água; só na tela inicial as ondas se mexem, bem devagar), Scary Nights e Commodore 64 / MSX (um visual só, com os dois nas cores à escolha). Alguns têm cores à escolha: no ZX Spectrum, a borda, o papel e a tinta (as oito
cores do BASIC); no DOS, o PC XT com monitor CGA (preto e verde, o padrão), a tela azul ou um monitor de fósforo âmbar ou branco; no Commodore 64 / MSX, um ou outro; no Windows XP,
azul, verde-oliva ou prateado; no Windows 3.11, cinco esquemas de cores do Windows 3.1 (Hotdog Stand,
Bordeaux, Designer, Ocean e Arizona). Os visuais só imitam o jeito dos sistemas e programas e o clima
do filme e das cenas: não usam logotipos, imagens nem arquivos deles, e os nomes são marcas dos seus donos.

Na tela inicial há três projetos de exemplo para explorar, todos de domínio público: o romance
*A volta ao mundo em 80 dias* (Júlio Verne), com o mapa-múndi e o trajeto, a linha do tempo, o quadro
de batidas e o storyboard; o roteiro de *A Cartomante* (Machado de Assis); e a peça *Auto da Barca do
Inferno* (Gil Vicente). Os textos das cenas são adaptações novas.

Abra em https://nilsondelourenco.github.io/escrivaninha/ e entre com uma conta pessoal da Microsoft
(os projetos ficam no OneDrive) ou com uma conta Google (ficam no Google Drive). Com a Microsoft, se o
navegador já estiver conectado à conta, o Bonfyre entra sozinho. Com o Google, a autorização vale cerca
de uma hora e se renova com um clique (um site sem servidor não consegue renová-la sozinho); o que se
escreve enquanto isso fica guardado no aparelho.
Cada publicação tem um número de versão (o atual aparece nos Créditos e no fim da lista de projetos).
O programa teve outro nome no começo: o endereço do GitHub e a pasta do OneDrive continuam com o nome antigo.

**Privacidade:** este repositório guarda só o programa. Os textos de cada pessoa ficam na nuvem dela:
no OneDrive, na pasta *Aplicativos › Escrivaninha*, com permissão só para essa pasta; ou no Google Drive,
na pasta *Meu Drive › Bonfire*, com a permissão `drive.file`, que só dá acesso aos arquivos que o
próprio Bonfyre criou.

## Créditos

- Nilson De Lourenço's Bonfyre. Criado por Nilson De Lourenço. Programação: Claude, da Anthropic. Colaboração: Duet e Grokbot.
- Guia de escrita: resumos e historinhas originais, com ideias de Aristóteles (*Poética*),
  Joseph Campbell (*O herói de mil faces*), Christopher Vogler (*A jornada do escritor*),
  Margaret Mark e Carol S. Pearson (*O herói e o fora da lei*), Vladimir Propp (*Morfologia do
  conto maravilhoso*), Christopher Booker (*The Seven Basic Plots*) e Blake Snyder (*Save the Cat!*).
- Inspirações: Scrivener, yWriter e Celtx; os visuais lembram sistemas antigos, o Word e o filme
  Blade Runner (1982). Esses nomes são marcas dos seus donos; o Bonfyre não tem ligação com eles.

Mapa do exemplo: dados de domínio público do Natural Earth (via world-atlas, licença ISC).

Letras: Literata, EB Garamond, Courier Prime, VT323, Press Start 2P, Pixelify Sans, Share Tech Mono,
Chakra Petch, Monoton, IM Fell English, IM Fell English SC, Fondamento e Inter (SIL Open Font License 1.1) e Special Elite (Licença
Apache 2.0); as licenças estão em `assets/fonts/`.
