/* Bonfyre — formatação de parágrafo como no Word, no texto de livro.
   Alinhamento (esquerda, centro, direita, justificado), Tab e recuos, espaçamento
   entre linhas e antes ou depois do parágrafo. Fica guardado como classes no
   parágrafo (do mesmo jeito do "centro" e do "direita" que já existiam), passa pela
   limpeza do texto e vai para o Word, o PDF e o EPUB.
   Sem classe, o parágrafo segue o padrão do livro: na tela, alinhado à esquerda;
   no livro exportado, justificado e com recuo na primeira linha, como antes.
   No roteiro e na peça nada muda: lá o Tab continua trocando o tipo da linha. */
(function () {
  'use strict';

  var GRUPOS = {
    alinha: /^(esquerda|centro|direita|justificado)$/,
    primeira: /^(com-recuo|sem-recuo)$/,
    recuo: /^recuo-[1-6]$/,
    linhas: /^linhas-(1|115|15|2)$/,
    antes: /^antes-(6|12|24)$/,
    depois: /^depois-(6|12|24)$/
  };
  var ORDEM = ['alinha', 'primeira', 'recuo', 'linhas', 'antes', 'depois'];
  var RECUO_MAX = 6;
  var TWIPS_RECUO = 709;                 // 1,25 cm por nível, como o Word
  var LINHA_CSS = { 'linhas-1': 1.2, 'linhas-115': 1.38, 'linhas-15': 1.8, 'linhas-2': 2.4 };
  var LINHA_DOCX = { 'linhas-1': 240, 'linhas-115': 276, 'linhas-15': 360, 'linhas-2': 480 };
  var ESPACOS = [6, 12, 24];

  function grupoDe(c) {
    for (var i = 0; i < ORDEM.length; i++) { if (GRUPOS[ORDEM[i]].test(c)) { return ORDEM[i]; } }
    return null;
  }
  function classeDoGrupo(el, g) {
    var l = el.classList || [];
    for (var i = 0; i < l.length; i++) { if (GRUPOS[g].test(l[i])) { return l[i]; } }
    return null;
  }
  function emCm(v, u) {
    u = (u || 'px').toLowerCase();
    return u === 'cm' ? v : u === 'mm' ? v / 10 : u === 'in' ? v * 2.54 : u === 'pt' ? v / 28.35 : u === 'em' || u === 'rem' ? v * 0.42 : v / 37.8;
  }

  // ---------- Limpeza do texto (chamada pelo app.js ao salvar e ao colar) ----------
  // Devolve as classes de formatação que o bloco pode manter. "ja" é o alinhamento
  // que o app.js já reconheceu (centro ou direita).
  function classes(el, ja) {
    if (!el || el.nodeType !== 1) { return ''; }
    var out = {}, l = el.classList || [];
    for (var i = 0; i < l.length; i++) {
      var g = grupoDe(l[i]);
      if (g && !out[g] && !(g === 'alinha' && (ja || l[i] === 'centro' || l[i] === 'direita'))) { out[g] = l[i]; }
    }
    var st = el.getAttribute('style') || '';
    if (!ja && !out.alinha && (/text-align\s*:\s*justify/i.test(st) || /^justify$/i.test(el.getAttribute('align') || ''))) {
      out.alinha = 'justificado';
    }
    // Texto colado do Word ou do Google Docs com recuo à esquerda (só parágrafo comum).
    if (!out.recuo && el.tagName === 'P') {
      var m = st.match(/margin-left\s*:\s*([\d.]+)\s*(px|pt|cm|mm|in|em|rem)?/i);
      if (m) {
        var cm = emCm(parseFloat(m[1]), m[2]), n = Math.round(cm / 1.25);
        if (cm >= 0.6 && n >= 1) { out.recuo = 'recuo-' + Math.min(RECUO_MAX, n); }
      }
    }
    return ORDEM.map(function (g) { return out[g]; }).filter(Boolean).join(' ');
  }

  // A tabulação no meio da linha é um <span class="tab">, para não sumir como espaço.
  function ehTab(el) {
    if (!el || el.nodeType !== 1 || el.tagName !== 'SPAN') { return false; }
    return el.classList.contains('tab') || /mso-tab-count/i.test(el.getAttribute('style') || '');
  }
  function tab(doc) {
    var s = (doc || document).createElement('span');
    s.className = 'tab';
    s.textContent = '\t';
    return s;
  }

  // ---------- Word (chamado pelo app.js ao montar cada parágrafo do livro) ----------
  function docx(el, primeiro) {
    var c = el.classList || { contains: function () { return false; } };
    var jc = c.contains('centro') ? 'center' : c.contains('direita') ? 'right' : c.contains('justificado') ? 'both' : c.contains('esquerda') ? 'left' : null;
    var estilo = c.contains('com-recuo') ? null :
      (primeiro || c.contains('sem-recuo') || jc === 'center' || jc === 'right') ? 'PrimeiroParagrafo' : null;
    var n = nivel(el), sp = [];
    var lin = classeDoGrupo(el, 'linhas'); if (lin) { sp.push('w:line="' + LINHA_DOCX[lin] + '" w:lineRule="auto"'); }
    var an = classeDoGrupo(el, 'antes'); if (an) { sp.push('w:before="' + (+an.split('-')[1]) * 20 + '"'); }
    var de = classeDoGrupo(el, 'depois'); if (de) { sp.push('w:after="' + (+de.split('-')[1]) * 20 + '"'); }
    return { jc: jc, estilo: estilo, ind: n ? 'w:left="' + n * TWIPS_RECUO + '"' : undefined, spacing: sp.length ? sp.join(' ') : undefined };
  }

  // ---------- PDF e EPUB (o app.js acrescenta isto ao estilo do livro) ----------
  function css(alvo) {
    var pre = alvo === 'pdf' ? '#print-root ' : '', r = [];
    var sel = function (cl) { return ['p', 'li', 'h2', 'h3'].map(function (t) { return pre + t + '.' + cl; }).join(', '); };
    r.push(sel('esquerda') + ' { text-align: left; }');
    r.push(sel('justificado') + ' { text-align: justify; }');
    r.push(pre + 'p.com-recuo { text-indent: ' + (alvo === 'pdf' ? '1.5em' : '1.4em') + '; }');
    r.push(pre + 'p.sem-recuo { text-indent: 0; }');
    for (var i = 1; i <= RECUO_MAX; i++) {
      r.push(pre + '.recuo-' + i + ' { margin-left: ' + (alvo === 'pdf' ? (i * 1.25).toFixed(2) + 'cm' : (i * 2) + 'em') + '; }');
    }
    Object.keys(LINHA_CSS).forEach(function (k) { r.push(pre + 'p.' + k + ' { line-height: ' + LINHA_CSS[k] + '; }'); });
    ESPACOS.forEach(function (pt) {
      r.push(pre + 'p.antes-' + pt + ' { margin-top: ' + pt + 'pt; }');
      r.push(pre + 'p.depois-' + pt + ' { margin-bottom: ' + pt + 'pt; }');
    });
    r.push(pre + 'span.tab { display: inline-block; width: 2em; }');
    return '\n' + r.join('\n') + '\n';
  }

  // ---------- Editor ----------
  var CSS_EDITOR = [
    '.ed-body.manuscript .esquerda { text-align: left; }',
    '.ed-body.manuscript .justificado { text-align: justify; }',
    '.ed-body.manuscript p.com-recuo { text-indent: 1.6em; }',
    '.ed-body.manuscript p.sem-recuo { text-indent: 0; }'
  ];
  (function () {
    for (var i = 1; i <= RECUO_MAX; i++) { CSS_EDITOR.push('.ed-body.manuscript .recuo-' + i + ' { margin-left: ' + (i * 2) + 'em; }'); }
    Object.keys(LINHA_CSS).forEach(function (k) { CSS_EDITOR.push('.ed-body.manuscript p.' + k + ' { line-height: ' + LINHA_CSS[k] + '; }'); });
    ESPACOS.forEach(function (pt) {
      CSS_EDITOR.push('.ed-body.manuscript p.antes-' + pt + ' { margin-top: ' + pt + 'pt; }');
      CSS_EDITOR.push('.ed-body.manuscript p.depois-' + pt + ' { margin-bottom: ' + pt + 'pt; }');
    });
    CSS_EDITOR.push('.ed-body span.tab { display: inline-block; width: 2em; white-space: pre; }');
    CSS_EDITOR.push('.esc-fmt-menu .menu-item .ico { width: 1.1em; }');
    // Em tela larga, a barra quebra em duas linhas em vez de esconder botões à direita
    // (antes já escondia Comentar, Ver depois, Instantâneo e Aparência a 1366 px).
    CSS_EDITOR.push('@media (min-width: 861px) { .ed-tools { flex-wrap: wrap; row-gap: 2px; } }');
  })();

  function corpoDe(no) {
    var el = no && (no.nodeType === 1 ? no : no.parentElement);
    var c = el && el.closest ? el.closest('.ed-body') : null;
    return c && c.classList.contains('manuscript') && !c.classList.contains('script') ? c : null;
  }
  function editavel(corpo) { return !!corpo && corpo.isContentEditable; }
  function blocoDe(no, corpo) {
    var el = no && (no.nodeType === 1 ? no : no.parentElement);
    var b = el && el.closest ? el.closest('p, li, h2, h3') : null;
    return b && corpo.contains(b) ? b : null;
  }
  function blocosSelecionados(corpo) {
    var sel = getSelection();
    if (!sel.rangeCount) { return []; }
    var r = sel.getRangeAt(0);
    if (!corpo.contains(r.startContainer)) { return []; }
    if (r.collapsed) { var b0 = blocoDe(r.startContainer, corpo); return b0 ? [b0] : []; }
    var out = [], todos = corpo.querySelectorAll('p, li, h2, h3');
    for (var i = 0; i < todos.length; i++) {
      var b = todos[i];
      if (!r.intersectsNode(b)) { continue; }
      // a seleção que termina bem no começo de um parágrafo não leva esse parágrafo
      if (b.contains(r.endContainer) && r.endOffset === 0 && !b.contains(r.startContainer) && antesDe(b, r.endContainer, 0) === '') { continue; }
      out.push(b);
    }
    if (!out.length) { var b1 = blocoDe(r.startContainer, corpo); if (b1) { out.push(b1); } }
    return out;
  }
  function antesDe(b, no, off) {
    var pre = document.createRange();
    pre.setStart(b, 0);
    try { pre.setEnd(no, off); } catch (e) { return 'x'; }
    var frag = pre.cloneContents();
    return frag.querySelector && frag.querySelector('img, span.tab') ? 'x' : pre.toString().replace(/\u200b/g, '');
  }
  function noInicio(b, r) { return antesDe(b, r.startContainer, r.startOffset) === ''; }
  function nivel(b) { var c = classeDoGrupo(b, 'recuo'); return c ? +c.split('-')[1] : 0; }
  function trocar(b, g, nova) {
    var velha = classeDoGrupo(b, g);
    if (velha) { b.classList.remove(velha); }
    if (nova) { b.classList.add(nova); }
    if (!b.className) { b.removeAttribute('class'); }
  }
  function recuoPrimeiraNaTela(b) { return parseFloat(getComputedStyle(b).textIndent) > 0.5; }

  // Desfazer: as mudanças de formatação ficam numa pilha própria, porque o Ctrl+Z
  // do navegador só desfaz o que foi digitado.
  var pilha = [], refeitos = [], editado = false, sintetico = false;
  function rolador(el) {
    for (var e = el; e && e !== document.documentElement; e = e.parentElement) {
      if (e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY)) { return e; }
    }
    return null;
  }
  function salvar(corpo) {
    // O evento de digitação avisa o app que há o que salvar, mas com a máquina de
    // escrever ligada ele também levaria a linha para o meio. Formatar não rola a página.
    var rol = rolador(corpo), y = rol ? rol.scrollTop : 0;
    sintetico = true;
    try { corpo.dispatchEvent(new Event('input', { bubbles: true })); } finally {
      sintetico = false;
      if (rol && rol.scrollTop !== y) { rol.scrollTop = y; }
    }
    try { document.dispatchEvent(new Event('selectionchange')); } catch (e) { /* nada */ }
    atualizarBotoes();
  }
  function operacao(corpo, blocos, fn) {
    if (!blocos.length) { return false; }
    var antes = blocos.map(function (b) { return b.getAttribute('class') || ''; });
    fn();
    var mud = [];
    blocos.forEach(function (b, i) { var d = b.getAttribute('class') || ''; if (d !== antes[i]) { mud.push([b, antes[i], d]); } });
    if (!mud.length) { return false; }
    // Se houve digitação depois da última formatação, o Ctrl+Z desfaz a digitação
    // primeiro (pelo navegador); as formatações de antes dela saem da pilha.
    if (editado) { pilha = []; }
    pilha.push({ corpo: corpo, mud: mud });
    if (pilha.length > 200) { pilha.shift(); }
    refeitos = [];
    editado = false;
    salvar(corpo);
    return true;
  }
  function aplicarClasses(mud, idx) {
    mud.forEach(function (m) { if (m[idx]) { m[0].setAttribute('class', m[idx]); } else { m[0].removeAttribute('class'); } });
  }
  function desfazer(corpo) {
    var op = pilha[pilha.length - 1];
    if (editado || !op || op.corpo !== corpo || !op.mud.every(function (m) { return m[0].isConnected; })) { return false; }
    pilha.pop(); aplicarClasses(op.mud, 1); refeitos.push(op); salvar(corpo);
    return true;
  }
  function refazer(corpo) {
    var op = refeitos[refeitos.length - 1];
    if (editado || !op || op.corpo !== corpo || !op.mud.every(function (m) { return m[0].isConnected; })) { return false; }
    refeitos.pop(); aplicarClasses(op.mud, 2); pilha.push(op); salvar(corpo);
    return true;
  }

  // ---------- As ações ----------
  function alinhar(corpo, cl) {
    var bl = blocosSelecionados(corpo);
    var todos = bl.length && bl.every(function (b) { return b.classList.contains(cl); });
    return operacao(corpo, bl, function () { bl.forEach(function (b) { trocar(b, 'alinha', todos ? null : cl); }); });
  }
  function mudarRecuo(corpo, d, bl) {
    bl = (bl || blocosSelecionados(corpo)).filter(function (b) { return b.tagName === 'P'; });
    return operacao(corpo, bl, function () {
      bl.forEach(function (b) { var n = Math.max(0, Math.min(RECUO_MAX, nivel(b) + d)); trocar(b, 'recuo', n ? 'recuo-' + n : null); });
    });
  }
  function espacar(corpo, g, cl) {
    var bl = blocosSelecionados(corpo).filter(function (b) { return b.tagName === 'P'; });
    return operacao(corpo, bl, function () { bl.forEach(function (b) { trocar(b, g, cl); }); });
  }
  function recuoPrimeira(corpo, b, quer) {
    return operacao(corpo, [b], function () {
      var tem = recuoPrimeiraNaTela(b);
      if (quer && !tem) { trocar(b, 'primeira', b.classList.contains('sem-recuo') ? null : 'com-recuo'); }
      if (!quer && tem) { trocar(b, 'primeira', b.classList.contains('com-recuo') ? null : 'sem-recuo'); }
    });
  }
  function diminuir(corpo, b) {
    if (nivel(b)) { return mudarRecuo(corpo, -1, [b]); }
    return recuoPrimeira(corpo, b, false);
  }
  function inserirTab(corpo) {
    var ok = false, s = null;
    // insertHTML entra no Ctrl+Z do navegador; a marca serve para achar a tabulação nova.
    try { ok = document.execCommand('insertHTML', false, '<span class="tab" contenteditable="false" data-esc-novo="1">\t</span>'); } catch (e) { ok = false; }
    if (ok) { s = corpo.querySelector('span.tab[data-esc-novo]'); }
    if (!s) {
      var sel0 = getSelection(); if (!sel0.rangeCount) { return; }
      var r0 = sel0.getRangeAt(0); r0.deleteContents();
      s = tab(document); s.setAttribute('contenteditable', 'false'); r0.insertNode(s);
      salvar(corpo);
    }
    s.removeAttribute('data-esc-novo');
    // o cursor fica logo depois da tabulação, e não dentro dela (lá não dá para digitar)
    var r = document.createRange(); r.setStartAfter(s); r.collapse(true);
    var sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  }
  function teclaTab(corpo, shift) {
    var sel = getSelection(); if (!sel.rangeCount) { return; }
    var r = sel.getRangeAt(0), bl = blocosSelecionados(corpo);
    if (!bl.length) { return; }
    if (bl[0].closest('li')) { document.execCommand(shift ? 'outdent' : 'indent'); return; }
    if (bl.length > 1) { mudarRecuo(corpo, shift ? -1 : 1, bl); return; }
    var b = bl[0];
    if (/^H[23]$/.test(b.tagName)) { return; }
    if (shift) { diminuir(corpo, b); return; }
    if (r.collapsed && noInicio(b, r)) {
      if (recuoPrimeiraNaTela(b)) { mudarRecuo(corpo, 1, [b]); } else { recuoPrimeira(corpo, b, true); }
      return;
    }
    inserirTab(corpo);
  }
  function backspaceNoInicio(corpo) {
    var sel = getSelection(); if (!sel.rangeCount) { return false; }
    var r = sel.getRangeAt(0); if (!r.collapsed) { return false; }
    var b = blocoDe(r.startContainer, corpo);
    if (!b || b.tagName !== 'P' || !noInicio(b, r)) { return false; }
    if (nivel(b)) { return mudarRecuo(corpo, -1, [b]); }
    if (b.classList.contains('com-recuo')) { return operacao(corpo, [b], function () { trocar(b, 'primeira', null); }); }
    return false;
  }

  // ---------- Teclas ----------
  document.addEventListener('keydown', function (e) {
    var corpo = corpoDe(e.target);
    if (!editavel(corpo) || e.isComposing) { return; }
    var mod = e.ctrlKey || e.metaKey, k = (e.key || '').toLowerCase(), feito = false;
    if (mod && !e.altKey) {
      if (k === 'z' && !e.shiftKey) { feito = desfazer(corpo); }
      else if ((k === 'y' && !e.shiftKey) || (k === 'z' && e.shiftKey)) { feito = refazer(corpo); }
      else if (!e.shiftKey && ({ l: 'esquerda', e: 'centro', r: 'direita', j: 'justificado' })[k]) {
        alinhar(corpo, ({ l: 'esquerda', e: 'centro', r: 'direita', j: 'justificado' })[k]); feito = true;
      } else if (k === 'm') { mudarRecuo(corpo, e.shiftKey ? -1 : 1); feito = true; }
      else if (!e.shiftKey && ({ 1: 'linhas-1', 2: 'linhas-2', 5: 'linhas-15' })[e.key]) { espacar(corpo, 'linhas', ({ 1: 'linhas-1', 2: 'linhas-2', 5: 'linhas-15' })[e.key]); feito = true; }
      else if (!e.shiftKey && e.key === '0') {
        var b0 = blocosSelecionados(corpo)[0];
        espacar(corpo, 'antes', b0 && b0.classList.contains('antes-12') ? null : 'antes-12'); feito = true;
      }
    } else if (e.key === 'Tab' && !mod && !e.altKey) {
      teclaTab(corpo, e.shiftKey); feito = true;
    } else if (e.key === 'Backspace' && !mod && !e.altKey && !e.shiftKey) {
      feito = backspaceNoInicio(corpo);
    }
    if (feito) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  document.addEventListener('input', function (e) {
    if (!sintetico && corpoDe(e.target)) { editado = true; }
  }, true);

  // ---------- Barra do editor ----------
  var ICONES = {
    esquerda: 'M4 6h16M4 12h10M4 18h14',
    justificado: 'M4 6h16M4 12h16M4 18h16',
    menos: 'M10 6h10M10 12h10M4 18h16M7 8.5 4 12l3 3.5',
    mais: 'M10 6h10M10 12h10M4 18h16M4 8.5 7 12l-3 3.5',
    espaco: 'M11 6h9M11 12h9M11 18h9M6 4v16M3.5 6.5 6 4l2.5 2.5M3.5 17.5 6 20l2.5-2.5'
  };
  var barras = [];

  function textoPt(el, a) {
    try { return window.EscLingua && EscLingua.original ? EscLingua.original(el, a) : el.getAttribute(a); } catch (e) { return el.getAttribute(a); }
  }
  function acharBotao(tb, pt) {
    var bs = tb.querySelectorAll('button.tool');
    for (var i = 0; i < bs.length; i++) { if (textoPt(bs[i], 'aria-label') === pt || textoPt(bs[i], 'title') === pt) { return bs[i]; } }
    return null;
  }
  function botao(titulo, icone, acao) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool esc-fmt';
    b.title = titulo;
    b.setAttribute('aria-label', titulo);
    b.innerHTML = '<span class="ico" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' + icone + '"></path></svg></span>';
    b.addEventListener('mousedown', function (e) { e.preventDefault(); });
    b.addEventListener('click', function (e) { e.preventDefault(); acao(b); });
    return b;
  }
  function renomear(b, titulo) { b.title = titulo; b.setAttribute('aria-label', titulo); }

  function prepararBarra(tb) {
    if (tb.__escFormato || tb.querySelector('.script-sel')) { return; }
    var bC = acharBotao(tb, 'Centralizar'), bD = acharBotao(tb, 'Alinhar à direita');
    if (!bC || !bD) { return; }
    var corpo = tb.parentElement && tb.parentElement.querySelector('.ed-body');
    if (!corpo) { return; }
    tb.__escFormato = true;
    var cp = function () { return corpo; };
    var bE = botao('Alinhar à esquerda (Ctrl+L)', ICONES.esquerda, function () { alinhar(cp(), 'esquerda'); });
    var bJ = botao('Justificar (Ctrl+J)', ICONES.justificado, function () { alinhar(cp(), 'justificado'); });
    var bMenos = botao('Diminuir recuo (Ctrl+Shift+M)', ICONES.menos, function () { mudarRecuo(cp(), -1); });
    var bMais = botao('Aumentar recuo (Ctrl+M)', ICONES.mais, function () { mudarRecuo(cp(), 1); });
    var bEsp = botao('Espaçamento entre linhas e parágrafos', ICONES.espaco, function (b) { abrirMenu(b, cp()); });
    bEsp.setAttribute('aria-haspopup', 'menu');
    renomear(bC, 'Centralizar (Ctrl+E)');
    renomear(bD, 'Alinhar à direita (Ctrl+R)');
    // o grupo de parágrafo (esquerda, centro, direita, justificar, recuos, espaço) é mais estreito, para caber na barra
    bC.classList.add('esc-fmt');
    bD.classList.add('esc-fmt');
    bC.before(bE);
    bD.after(bJ, bMenos, bMais, bEsp);
    // Centralizar e direita passam a usar a mesma ação (com desfazer); desfazer e
    // refazer da barra também desfazem a formatação, quando ela foi a última coisa feita.
    var bDesf = acharBotao(tb, 'Desfazer (Ctrl+Z)'), bRef = acharBotao(tb, 'Refazer (Ctrl+Y)');
    tb.addEventListener('click', function (e) {
      var alvo = e.target.closest && e.target.closest('button');
      if (!alvo) { return; }
      var feito = alvo === bC ? (alinhar(corpo, 'centro'), true) : alvo === bD ? (alinhar(corpo, 'direita'), true) :
        alvo === bDesf ? desfazer(corpo) : alvo === bRef ? refazer(corpo) : false;
      if (feito) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    barras.push({ tb: tb, corpo: corpo, bE: bE, bJ: bJ });
    atualizarBotoes();
  }

  function atualizarBotoes() {
    barras = barras.filter(function (x) { return x.tb.isConnected; });
    var sel = getSelection(), no = sel.rangeCount ? sel.getRangeAt(0).startContainer : null;
    barras.forEach(function (x) {
      var b = no && x.corpo.contains(no) ? blocoDe(no, x.corpo) : null;
      x.bE.classList.toggle('on', !!b && b.classList.contains('esquerda'));
      x.bJ.classList.toggle('on', !!b && b.classList.contains('justificado'));
    });
  }
  document.addEventListener('selectionchange', atualizarBotoes);

  // Menu do espaçamento, com o visual dos outros menus do Bonfyre.
  var menu = null;
  function fecharMenu() {
    if (!menu) { return; }
    menu.remove(); menu = null;
    document.removeEventListener('mousedown', foraDoMenu, true);
    document.removeEventListener('keydown', escMenu, true);
    window.removeEventListener('resize', fecharMenu);
  }
  function foraDoMenu(e) { if (menu && !menu.contains(e.target)) { fecharMenu(); } }
  function escMenu(e) { if (e.key === 'Escape') { e.preventDefault(); fecharMenu(); } }
  function abrirMenu(btn, corpo) {
    if (menu) { fecharMenu(); return; }
    var b = blocosSelecionados(corpo)[0] || null;
    var atual = function (g) { return b ? classeDoGrupo(b, g) : null; };
    menu = document.createElement('div');
    menu.className = 'menu esc-fmt-menu';
    menu.setAttribute('role', 'menu');
    var cabeca = function (t) { var h = document.createElement('div'); h.className = 'menu-head'; h.textContent = t; menu.append(h); };
    var sep = function () { var s = document.createElement('div'); s.className = 'menu-sep'; menu.append(s); };
    var item = function (rotulo, g, cl) {
      var it = document.createElement('button');
      var marcado = atual(g) === cl;
      it.type = 'button';
      it.className = 'menu-item' + (marcado ? ' checked' : '');
      it.setAttribute('role', 'menuitemradio');
      it.setAttribute('aria-checked', marcado ? 'true' : 'false');
      var ic = document.createElement('span'); ic.className = 'ico';
      var lb = document.createElement('span'); lb.className = 'menu-label'; lb.textContent = rotulo;
      it.append(ic, lb);
      if (marcado) {
        var ck = document.createElement('span'); ck.className = 'ico menu-check'; ck.setAttribute('aria-hidden', 'true');
        ck.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5 10 17 19 7"></path></svg>';
        it.append(ck);
      }
      it.addEventListener('mousedown', function (e) { e.preventDefault(); });
      it.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); fecharMenu(); espacar(corpo, g, cl); });
      menu.append(it);
    };
    cabeca('Entre linhas');
    item('Simples (1,0)', 'linhas', 'linhas-1');
    item('1,15', 'linhas', 'linhas-115');
    item('1,5', 'linhas', 'linhas-15');
    item('Duplo (2,0)', 'linhas', 'linhas-2');
    item('Padrão do texto', 'linhas', null);
    sep(); cabeca('Espaço antes do parágrafo');
    item('Nenhum', 'antes', null);
    ESPACOS.forEach(function (pt) { item(pt + ' pt', 'antes', 'antes-' + pt); });
    sep(); cabeca('Espaço depois do parágrafo');
    item('Nenhum', 'depois', null);
    ESPACOS.forEach(function (pt) { item(pt + ' pt', 'depois', 'depois-' + pt); });
    document.body.append(menu);
    var rr = btn.getBoundingClientRect(), w = menu.offsetWidth, h = menu.offsetHeight;
    var x = Math.max(8, Math.min(rr.left, window.innerWidth - w - 8));
    var y = rr.bottom + 4 + h > window.innerHeight - 8 ? Math.max(8, rr.top - h - 4) : rr.bottom + 4;
    menu.style.position = 'fixed'; menu.style.left = x + 'px'; menu.style.top = y + 'px';
    document.addEventListener('mousedown', foraDoMenu, true);
    document.addEventListener('keydown', escMenu, true);
    window.addEventListener('resize', fecharMenu);
  }

  // A tabulação não deve ser editada por dentro: vira um bloco só, como uma imagem.
  function marcarTabs(raiz) {
    var dentro = raiz.closest && raiz.closest('.ed-body');
    if (dentro && raiz.matches('span.tab') && !raiz.hasAttribute('contenteditable')) { raiz.setAttribute('contenteditable', 'false'); }
    var ts = raiz.querySelectorAll(dentro ? 'span.tab:not([contenteditable])' : '.ed-body span.tab:not([contenteditable])');
    for (var i = 0; i < ts.length; i++) { ts[i].setAttribute('contenteditable', 'false'); }
  }
  function olhar(raiz) {
    if (!raiz || !raiz.querySelectorAll) { return; }
    var tbs = raiz.matches && raiz.matches('.ed-tools') ? [raiz] : raiz.querySelectorAll('.ed-tools');
    for (var i = 0; i < tbs.length; i++) { prepararBarra(tbs[i]); }
    marcarTabs(raiz);
  }
  function iniciar() {
    var st = document.createElement('style');
    st.id = 'esc-formato';
    st.textContent = CSS_EDITOR.join('\n');
    document.head.append(st);
    olhar(document.body);
    new MutationObserver(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        var ns = lista[i].addedNodes;
        for (var j = 0; j < ns.length; j++) { if (ns[j].nodeType === 1) { olhar(ns[j]); } }
      }
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) { iniciar(); } else { document.addEventListener('DOMContentLoaded', iniciar); }

  window.EscFormato = { classes: classes, ehTab: ehTab, tab: tab, docx: docx, css: css };
})();
