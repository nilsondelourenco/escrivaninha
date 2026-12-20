/* Bonfyre — língua da interface.
   O programa é escrito em português. Este módulo troca, só na tela, os textos
   fixos da interface (botões, menus, avisos, dicas) pela língua escolhida.
   Não toca no que a pessoa escreve: o texto das cenas, títulos, fichas,
   comentários e nomes de projeto ficam como estão. Os dados guardados também
   não mudam. A escolha fica neste aparelho (localStorage "esc:lingua"). */
(function () {
  'use strict';

  var LINGUAS = [
    { id: 'pt', nome: 'Português do Brasil', pt: 'português do Brasil', html: 'pt-BR' },
    { id: 'pt-pt', nome: 'Português (Portugal)', pt: 'português europeu', html: 'pt-PT' },
    { id: 'en', nome: 'English', pt: 'inglês', html: 'en' },
    { id: 'es', nome: 'Español', pt: 'espanhol', html: 'es' },
    { id: 'fr', nome: 'Français', pt: 'francês', html: 'fr' },
    { id: 'it', nome: 'Italiano', pt: 'italiano', html: 'it' },
    { id: 'de', nome: 'Deutsch', pt: 'alemão', html: 'de' },
    { id: 'zh', nome: '中文', pt: 'chinês', html: 'zh-CN' },
    { id: 'ja', nome: '日本語', pt: 'japonês', html: 'ja' },
    { id: 'ru', nome: 'Русский', pt: 'russo', html: 'ru' }
  ];
  var CHAVE = 'esc:lingua';
  var ATTRS = ['title', 'aria-label', 'placeholder'];
  // Onde mora o que a pessoa escreveu: nada aqui dentro é traduzido.
  var FORA = '[contenteditable=""],[contenteditable="true"],#print-root,.ed-body,.ed-title,' +
    '.proj-name,.cork-title,.card-title,.comment-body,.pesq-trecho,.pesq-titulo,.rev-citacao,' +
    '.rev-w,textarea,script,style,noscript,[data-sem-traducao]';

  function ler() {
    try {
      var v = localStorage.getItem(CHAVE);
      if (v) { v = v.replace(/"/g, ''); }
      return LINGUAS.some(function (l) { return l.id === v; }) ? v : 'pt';
    } catch (e) { return 'pt'; }
  }

  var atual = ler();
  var dicionarios = {};
  var exatos = null;       // Map: texto em português -> tradução
  var modelos = [];        // frases com partes variáveis ({1}, {#1})
  var cache = new Map();
  var originais = new WeakMap(); // nó de texto -> {pt, tr}
  var attrOrig = new WeakMap();  // elemento -> {attr: {pt, tr}}
  var observador = null;
  var versao = '';
  try {
    var src = (document.currentScript && document.currentScript.src) || '';
    var m = src.match(/[?&]v=([\w.-]+)/);
    versao = m ? m[1] : '';
  } catch (e) { /* sem versão */ }

  function norm(s) { return s.replace(/\s+/g, ' ').trim(); }
  function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  var NUM = '(\\d(?:[\\d.,:/\\s]*\\d)?%?)';

  function compilar(dic) {
    exatos = new Map();
    modelos = [];
    cache = new Map();
    Object.keys(dic).forEach(function (pt) {
      var tr = dic[pt];
      if (!/\{#?\d\}/.test(pt)) { exatos.set(pt, tr); return; }
      var partes = pt.split(/(\{#?\d\})/);
      var re = '^', tipos = [], literal = '', maior = '';
      partes.forEach(function (p) {
        var mm = p.match(/^\{(#?)(\d)\}$/);
        if (mm) {
          tipos.push({ n: mm[2], num: !!mm[1] });
          re += mm[1] ? NUM : '(.+?)';
        } else if (p) {
          re += esc(p);
          literal += p;
          if (p.trim().length > maior.length) { maior = p.trim(); }
        }
      });
      re += '$';
      var letras = (literal.match(/\p{L}/gu) || []).length;
      var temNum = tipos.some(function (t) { return t.num; });
      // Frase quase sem letras fixas (como "{1} {2} em {3} {4}."): só vale se
      // cada parte variável for número ou também tiver tradução. Assim um título
      // escrito pela pessoa nunca é "traduzido" por engano.
      var estrito = !temNum && letras < 5;
      modelos.push({ re: new RegExp(re, 'u'), tipos: tipos, tr: tr, maior: maior, peso: letras, fixo: literal.length, estrito: estrito });
    });
    // Mais letras fixas primeiro; no empate, a frase com mais partes fixas (a mais
    // específica) vem antes. Assim "{1} palavras" não engole "{1} {2} · {3} palavras"
    // (ex.: "7 cartões · 228 palavras" ficava "7 cartões · 228 words").
    modelos.sort(function (a, b) { return b.peso - a.peso || b.fixo - a.fixo; });
  }

  // Línguas com três formas de plural (russo): o dicionário escreve "{1|forma1|forma2|forma5}"
  // dentro das frases (a forma vem do número da variável 1) e, nos substantivos soltos
  // que vêm depois de um número, "forma1|forma2|forma5" (com uma quarta forma, opcional,
  // para quando o substantivo aparece sem número). As outras línguas não usam o "|".
  function numeroDe(v) {
    var s = String(v).replace(/\s/g, '').replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s);
    return isNaN(n) ? null : Math.abs(n);
  }
  function indiceForma(n) {
    if (n % 1 !== 0) { return 1; }
    var d = n % 10, c = n % 100;
    if (d === 1 && c !== 11) { return 0; }
    if (d >= 2 && d <= 4 && (c < 12 || c > 14)) { return 1; }
    return 2;
  }
  function escolherForma(t, n) {
    if (typeof t !== 'string' || t.indexOf('|') < 0) { return t; }
    var p = t.split('|');
    if (p.length < 3) { return t; }
    if (n === null || n === undefined) { return p.length > 3 ? p[3] : p[2]; }
    return p[indiceForma(n)];
  }

  function traduzirChave(k, fundo) {
    if (!exatos || !k) { return null; }
    var t = exatos.get(k);
    if (t !== undefined) { return t; }
    if (cache.has(k)) { return cache.get(k); }
    var res = null;
    if (fundo < 3 && /\p{L}/u.test(k)) {
      for (var i = 0; i < modelos.length; i++) {
        var md = modelos[i];
        if (md.maior && k.indexOf(md.maior) < 0) { continue; }
        var mm = md.re.exec(k);
        if (!mm) { continue; }
        var vals = {}, falhou = false;
        md.tipos.forEach(function (tp, j) {
          var v = mm[j + 1];
          if (tp.num) { vals[tp.n] = v; return; }
          var tv = traduzirChave(v, fundo + 1);
          if (tv === null && md.estrito && !/^[\d.,:/\s%≈−+-]+$/.test(v)) { falhou = true; }
          if (tv && tv.indexOf('|') >= 0) {
            // substantivo com formas de plural: vale o número da variável de antes
            var antes = j > 0 ? mm[j] : null;
            tv = escolherForma(tv, antes !== null && /^\d[\d.,\s]*$/.test(antes) ? numeroDe(antes) : null);
          }
          vals[tp.n] = tv || v;
        });
        if (falhou) { continue; }
        res = md.tr.replace(/\{#?(\d)\|([^|{}]*)\|([^|{}]*)\|([^|{}]*)\}/g, function (_, n, a, b, c) {
          var q = vals[n] !== undefined ? numeroDe(vals[n]) : null;
          return [a, b, c][q === null ? 2 : indiceForma(q)];
        }).replace(/\{#?(\d)\}/g, function (_, n) { return vals[n] !== undefined ? vals[n] : ''; });
        break;
      }
      // "3 textos", "12 fichas": número e depois um substantivo que tem tradução própria
      if (res === null) {
        var mc = /^(\d[\d.,]*) (\p{L}.*)$/u.exec(k);
        var rr = mc ? exatos.get(mc[2]) : undefined;
        if (rr !== undefined) { res = mc[1] + ' ' + escolherForma(rr, numeroDe(mc[1])); }
      }
    }
    if (cache.size > 5000) { cache.clear(); }
    cache.set(k, res);
    return res;
  }

  function traduzir(s) {
    if (atual === 'pt' || !exatos || typeof s !== 'string') { return null; }
    var k = norm(s);
    if (!k) { return null; }
    var t = traduzirChave(k, 0);
    if (t !== null) { t = escolherForma(t, null); }
    if (t === null || t === k) { return null; }
    var ini = s.match(/^\s*/)[0], fim = s.match(/\s*$/)[0];
    return ini + t + fim;
  }

  function foraDaTraducao(el) {
    if (!el || el.nodeType !== 1) { return false; }
    if (el.closest(FORA)) { return true; }
    var t = el.closest('.b-title');
    if (t) { var row = t.closest('.b-row'); if (row && !row.classList.contains('root')) { return true; } }
    return false;
  }

  function texto(n) {
    var el = n.parentElement;
    if (!el || foraDaTraducao(el)) { return; }
    var r = originais.get(n);
    if (r && n.data === r.tr) { return; }
    var pt = n.data;
    var tr = traduzir(pt);
    if (tr === null) { if (r) { originais.delete(n); } return; }
    originais.set(n, { pt: pt, tr: tr });
    n.data = tr;
  }

  function atributos(el) {
    if (foraDaTraducao(el) && el.tagName !== 'TEXTAREA') { return; }
    var mapa = attrOrig.get(el);
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) { continue; }
      var v = el.getAttribute(a);
      if (mapa && mapa[a] && mapa[a].tr === v) { continue; }
      var tr = traduzir(v);
      if (tr === null) { continue; }
      if (!mapa) { mapa = {}; attrOrig.set(el, mapa); }
      mapa[a] = { pt: v, tr: tr };
      el.setAttribute(a, tr);
    }
  }

  function percorrer(raiz) {
    if (!raiz) { return; }
    if (raiz.nodeType === 3) { texto(raiz); return; }
    if (raiz.nodeType !== 1 && raiz.nodeType !== 11) { return; }
    if (raiz.nodeType === 1) {
      if (foraDaTraducao(raiz)) {
        if (raiz.tagName === 'TEXTAREA' || raiz.tagName === 'INPUT') { atributos(raiz); }
        return;
      }
      atributos(raiz);
    }
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
      acceptNode: function (n) {
        if (n.nodeType === 1) {
          if (foraDaTraducao(n)) {
            if (n.tagName === 'TEXTAREA' || n.tagName === 'INPUT') { atributos(n); }
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var lista = [];
    for (var n = w.nextNode(); n; n = w.nextNode()) { lista.push(n); }
    for (var i = 0; i < lista.length; i++) {
      if (lista[i].nodeType === 3) { texto(lista[i]); } else { atributos(lista[i]); }
    }
  }

  var pendentes = new Set(), agendado = false;
  function agendar(n) {
    pendentes.add(n);
    if (agendado) { return; }
    agendado = true;
    Promise.resolve().then(function () {
      agendado = false;
      var nos = Array.from(pendentes); pendentes.clear();
      for (var i = 0; i < nos.length; i++) { if (nos[i].isConnected) { percorrer(nos[i]); } }
      extras();
    });
  }

  function ligar() {
    if (observador || !document.body) { return; }
    observador = new MutationObserver(function (lista) {
      for (var i = 0; i < lista.length; i++) {
        var m = lista[i];
        if (m.type === 'childList') { m.addedNodes.forEach(agendar); }
        else if (m.type === 'characterData') { agendar(m.target); }
        else if (m.type === 'attributes') { agendar(m.target); }
      }
    });
    observador.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  }

  function desfazer(raiz) {
    var w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (var n = w.currentNode; n; n = w.nextNode()) {
      if (n.nodeType === 3) {
        var r = originais.get(n);
        if (r && n.data === r.tr) { n.data = r.pt; }
        originais.delete(n);
      } else if (n.nodeType === 1) {
        var mapa = attrOrig.get(n);
        if (mapa) {
          Object.keys(mapa).forEach(function (a) { if (n.getAttribute(a) === mapa[a].tr) { n.setAttribute(a, mapa[a].pt); } });
          attrOrig.delete(n);
        }
      }
    }
  }

  function info(id) { return LINGUAS.filter(function (l) { return l.id === id; })[0] || LINGUAS[0]; }

  function marcarHtml() {
    try { document.documentElement.lang = info(atual).html; } catch (e) { /* nada */ }
  }

  function carregar(id) {
    if (id === 'pt' || dicionarios[id]) { return Promise.resolve(); }
    return new Promise(function (ok) {
      var s = document.createElement('script');
      s.src = 'assets/js/linguas/' + id + '.js' + (versao ? '?v=' + versao : '');
      s.onload = function () { ok(); };
      s.onerror = function () { ok(); };
      (document.head || document.documentElement).appendChild(s);
    });
  }

  function aplicar() {
    marcarHtml();
    if (atual === 'pt') { exatos = null; modelos = []; cache = new Map(); return; }
    var d = dicionarios[atual];
    if (!d) { return; }
    compilar(d);
    if (document.body) { percorrer(document.body); ligar(); extras(); }
  }

  function definir(id) {
    if (!LINGUAS.some(function (l) { return l.id === id; })) { return Promise.resolve(); }
    try { localStorage.setItem(CHAVE, id); } catch (e) { /* sem espaço */ }
    if (id === atual) { return Promise.resolve(); }
    if (document.body) { desfazer(document.body); }
    // até o dicionário novo chegar, nada é traduzido (senão volta a língua antiga)
    exatos = null; modelos = []; cache = new Map();
    atual = id;
    return carregar(id).then(aplicar).then(function () {
      try { document.dispatchEvent(new CustomEvent('esc-lingua', { detail: atual })); } catch (e) { /* nada */ }
    });
  }

  // Palavras da própria escolha de língua, já na língua escolhida.
  var ROTULO = { pt: 'Língua · Language', 'pt-pt': 'Língua · Language', en: 'Language · Língua', es: 'Idioma · Language', fr: 'Langue · Language', it: 'Lingua · Language', de: 'Sprache · Language', zh: '语言 · Language', ja: '言語 · Language', ru: 'Язык · Language' };
  var AVISO = {
    pt: 'Muda só os textos do programa. O que você escreve não é traduzido. A escolha fica neste aparelho.',
    en: 'Changes only the program’s own texts. What you write is not translated. The choice is kept on this device.',
    es: 'Cambia solo los textos del programa. Lo que escribes no se traduce. La elección queda en este dispositivo.',
    fr: 'Change seulement les textes du programme. Ce que vous écrivez n’est pas traduit. Le choix reste sur cet appareil.',
    it: 'Cambia solo i testi del programma. Quello che scrivi non viene tradotto. La scelta resta su questo dispositivo.',
    zh: '只更改程序本身的文字。你写的内容不会被翻译。此选择保存在本设备上。',
    ja: '変わるのはプログラムの表示だけです。あなたが書いた文章は翻訳されません。選択はこの端末に保存されます。',
    'pt-pt': 'Muda só os textos do programa. O que escreve não é traduzido. A escolha fica neste aparelho.',
    de: 'Ändert nur die Texte des Programms. Was du schreibst, wird nicht übersetzt. Die Auswahl wird auf diesem Gerät gespeichert.',
    ru: 'Меняет только тексты самой программы. Написанное вами не переводится. Выбор сохраняется на этом устройстве.'
  };

  var DICA = {
    pt: 'Escolhe a língua da interface', en: 'Choose the interface language', es: 'Elige el idioma de la interfaz',
    fr: 'Choisit la langue de l’interface', it: 'Sceglie la lingua dell’interfaccia', zh: '选择界面语言', ja: '画面の言語を選びます',
    'pt-pt': 'Escolhe a língua da interface', ru: 'Выбор языка интерфейса', de: 'Wählt die Sprache der Oberfläche'
  };

  // Dica de cada língua, escrita na própria língua.
  var TROCA = {
    pt: 'Usar o Bonfyre em português', en: 'Use Bonfyre in English', es: 'Usar Bonfyre en español',
    fr: 'Utiliser Bonfyre en français', it: 'Usare Bonfyre in italiano', zh: '用中文使用 Bonfyre', ja: 'Bonfyre を日本語で使う',
    'pt-pt': 'Usar o Bonfyre em português europeu', ru: 'Использовать Bonfyre на русском', de: 'Bonfyre auf Deutsch verwenden'
  };

  function rotuloMenu() { return ROTULO[atual] + ': ' + info(atual).nome + '…'; }

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    if (attrs) { Object.keys(attrs).forEach(function (k) { if (k === 'class') { e.className = attrs[k]; } else { e.setAttribute(k, attrs[k]); } }); }
    (filhos || []).forEach(function (f) { if (f != null) { e.append(f); } });
    return e;
  }

  function escolher() {
    var corpo = el('div', { class: 'lingua-escolha', 'data-sem-traducao': '' });
    var aviso = el('p', { class: 'muted small' }, [AVISO[atual]]);
    var lista = el('div', { class: 'lingua-lista', role: 'radiogroup' });
    LINGUAS.forEach(function (l) {
      var inp = el('input', { type: 'radio', name: 'esc-lingua', value: l.id, title: TROCA[l.id] });
      inp.checked = l.id === atual;
      var lab = el('label', { class: 'radio-card lingua-op', lang: l.html, title: TROCA[l.id] }, [inp, el('span', null, [el('strong', null, [l.nome]), l.id === 'pt' ? null : el('small', { class: 'muted' }, [l.pt])])]);
      inp.addEventListener('change', function () {
        definir(l.id).then(function () { aviso.textContent = AVISO[atual]; titulo(); });
      });
      lista.append(lab);
    });
    corpo.append(aviso, lista);
    var api = window.__escInterno && window.__escInterno();
    function titulo() {
      var caixa = corpo.closest('.modal');
      var h = caixa && caixa.querySelector('.modal-head h2');
      if (h) { h.textContent = ROTULO[atual]; h.setAttribute('data-sem-traducao', ''); }
    }
    if (api && api.me) {
      api.me({ title: ROTULO[atual], body: corpo, actions: [{ label: 'Pronto', primary: true }] });
      titulo();
    } else {
      var id = window.prompt(ROTULO[atual] + ' (pt, pt-pt, en, es, fr, it, de, zh, ja, ru)', atual);
      if (id) { definir(id.trim().toLowerCase()); }
    }
  }

  // Um botão discreto na tela de entrada, para quem ainda não entrou na conta.
  function extras() {
    var boxes = document.querySelectorAll('.welcome-box');
    for (var i = 0; i < boxes.length; i++) {
      var b = boxes[i];
      var p = b.querySelector(':scope > .lingua-welcome');
      if (!p) {
        p = el('p', { class: 'lingua-welcome muted small', 'data-sem-traducao': '' });
        var bt = el('button', { type: 'button', class: 'linkish small' });
        bt.addEventListener('click', escolher);
        p.append(bt);
        b.append(p);
      } else if (p !== b.lastElementChild) {
        b.append(p);
      }
      var btn = p.querySelector('button');
      var txt = '🌐 ' + rotuloMenu().replace(/…$/, '');
      if (btn && btn.textContent !== txt) { btn.textContent = txt; }
      if (btn && btn.title !== DICA[atual]) { btn.title = DICA[atual]; }
    }
  }

  // Caixas do próprio navegador (alert, confirm, prompt) também passam pela tradução.
  ['alert', 'confirm', 'prompt'].forEach(function (f) {
    var orig = window[f];
    if (typeof orig !== 'function') { return; }
    window[f] = function (msg) {
      var args = Array.prototype.slice.call(arguments);
      if (typeof msg === 'string') {
        var t = traduzir(msg);
        if (t === null && msg.indexOf('\n') >= 0) {
          t = msg.split(/(\n+)/).map(function (p) { return /^\n+$/.test(p) ? p : (traduzir(p) || p); }).join('');
        }
        if (t !== null) { args[0] = t; }
      }
      return orig.apply(window, args);
    };
  });

  window.EscLingua = {
    lista: LINGUAS.map(function (l) { return { id: l.id, nome: l.nome }; }),
    atual: function () { return atual; },
    nomeAtual: function () { return info(atual).nome; },
    rotuloMenu: rotuloMenu,
    definir: definir,
    escolher: escolher,
    t: function (s) { var r = traduzir(s); return r === null ? s : r; },
    // O texto em português de um atributo ou de um elemento já traduzido.
    fora: foraDaTraducao,
    original: function (el, a) {
      var v = el.getAttribute(a);
      var mapa = attrOrig.get(el);
      return mapa && mapa[a] && mapa[a].tr === v ? mapa[a].pt : v;
    },
    textoOriginal: function (el) {
      var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), s = '';
      for (var n = w.nextNode(); n; n = w.nextNode()) {
        var r = originais.get(n);
        s += r && n.data === r.tr ? r.pt : n.data;
      }
      return s;
    },
    registrar: function (id, dic) {
      dicionarios[id] = dic;
      if (id === atual) {
        if (document.body) { aplicar(); } else { document.addEventListener('DOMContentLoaded', aplicar); }
      }
    }
  };

  marcarHtml();
  if (atual !== 'pt') { carregar(atual); }
  document.addEventListener('DOMContentLoaded', function () { if (atual !== 'pt') { aplicar(); } ligarExtras(); });
  function ligarExtras() {
    // a tela de entrada aparece antes de escolher língua; observa só para pôr o botão
    if (atual === 'pt' && !observador && document.body) {
      new MutationObserver(function () { extras(); }).observe(document.body, { childList: true, subtree: true });
      extras();
    }
  }
})();
