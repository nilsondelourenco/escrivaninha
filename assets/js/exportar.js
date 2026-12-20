/* Bonfyre — Opções de exportação (1.19.0)
 *
 * Uma janela só para exportar e imprimir o livro, com três modelos:
 *  - Manuscrito padrão (para editoras, agentes e concursos), em PDF ou Word;
 *  - Livro impresso (miolo caprichado: cabeçalhos correntes, capítulo sempre
 *    em página ímpar, versaletes e letra capitular), em PDF ou Word;
 *  - E-book (EPUB), como antes.
 * E cabeçalho e rodapé à escolha (esquerda, centro e direita), com campos
 * como {título}, {capítulo} e {página}.
 *
 * Usa as funções internas que o app.js expõe em window.__escExportar().
 */
(function () {
  "use strict";

  const I = () => window.__escExportar ? window.__escExportar() : null;
  const T = s => (window.EscLingua && EscLingua.t ? EscLingua.t(s) : s);

  /* ---------- Padrões das opções novas ---------- */

  const CAB_LIVRO = { modo: "padrao", topo: ["", "", ""], base: ["", "{página}", ""], espelhar: true, abertura: "numero" };
  const CAB_MS = { modo: "padrao", topo: ["", "", "{sobrenome} / {TÍTULO CURTO} / {página}"], base: ["", "", ""] };

  const NOVOS = {
    versalete: 3,
    capitular: 0,
    msContato: "",
    msContagem: true,
    msFonte: "times",
    msEspaco: 2,
    msPapel: "a4",
    msItalico: "manter",
    msSep: "#",
    msFim: true,
    msSobrenome: "",
    msTituloCurto: ""
  };

  function carregar(x) {
    const n = x.Q_();
    for (const [k, v] of Object.entries(NOVOS)) if (n[k] === undefined) n[k] = v;
    n.cabLivro = { ...CAB_LIVRO, ...(n.cabLivro || {}) };
    n.cabMs = { ...CAB_MS, ...(n.cabMs || {}) };
    n.cabLivro.topo = [0, 1, 2].map(i => (n.cabLivro.topo || [])[i] || "");
    n.cabLivro.base = [0, 1, 2].map(i => (n.cabLivro.base || [])[i] || "");
    n.cabMs.topo = [0, 1, 2].map(i => (n.cabMs.topo || [])[i] || "");
    n.cabMs.base = [0, 1, 2].map(i => (n.cabMs.base || [])[i] || "");
    if (!n.modelo) n.modelo = n.format === "epub" ? "ebook" : "livro";
    if (!n.msFormato) n.msFormato = "docx";
    if (n.modelo === "livro" && n.format === "epub") n.format = "pdf";
    // Antes, "Numerar as páginas" desligado queria dizer sem número nenhum.
    if (n.pageNumbers === false && !(x.b.project.settings?.compile || {}).cabLivro) n.cabLivro.modo = "nenhum";
    return n;
  }

  /* ---------- Campos do cabeçalho e do rodapé ---------- */

  const tira = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const CHAVES = {
    "titulo": "titulo", "title": "titulo", "titre": "titulo", "titolo": "titulo", "标题": "titulo", "タイトル": "titulo",
    "titulo curto": "curto", "short title": "curto", "titulo corto": "curto", "titre court": "curto", "titolo breve": "curto",
    "autor": "autor", "author": "autor", "auteur": "autor", "autore": "autor", "作者": "autor", "著者": "autor",
    "sobrenome": "sobrenome", "surname": "sobrenome", "last name": "sobrenome", "apellido": "sobrenome", "nom": "sobrenome", "cognome": "sobrenome", "姓": "sobrenome",
    "capitulo": "capitulo", "chapter": "capitulo", "chapitre": "capitulo", "capitolo": "capitulo", "章": "capitulo",
    "pagina": "pagina", "page": "pagina", "页": "pagina", "ページ": "pagina",
    "total": "total", "pages": "total", "totale": "total", "paginas": "total", "总页数": "total", "総ページ": "total",
    "data": "data", "date": "data", "fecha": "data", "日期": "data", "日付": "data"
  };
  const NOMES = {
    pt: { titulo: "título", curto: "título curto", autor: "autor", sobrenome: "sobrenome", capitulo: "capítulo", pagina: "página", total: "total", data: "data" },
    en: { titulo: "title", curto: "short title", autor: "author", sobrenome: "surname", capitulo: "chapter", pagina: "page", total: "pages", data: "date" },
    es: { titulo: "título", curto: "título corto", autor: "autor", sobrenome: "apellido", capitulo: "capítulo", pagina: "página", total: "total", data: "fecha" },
    fr: { titulo: "titre", curto: "titre court", autor: "auteur", sobrenome: "nom", capitulo: "chapitre", pagina: "page", total: "total", data: "date" },
    it: { titulo: "titolo", curto: "titolo breve", autor: "autore", sobrenome: "cognome", capitulo: "capitolo", pagina: "pagina", total: "totale", data: "data" }
  };
  const nomesAtuais = () => NOMES[(window.EscLingua && EscLingua.atual && EscLingua.atual()) || "pt"] || NOMES.en;

  // Troca os nomes dos campos pelos da língua da interface: "{página}" vira "{page}".
  function traduzirCampos(texto) {
    const nm = nomesAtuais();
    return String(texto || "").replace(/\{([^{}]+)\}/g, (m, k) => {
      const id = CHAVES[tira(k)];
      if (!id) return m;
      const maius = /\p{L}/u.test(k) && k === k.toUpperCase() && k !== k.toLowerCase();
      return "{" + (maius ? nm[id].toUpperCase() : nm[id]) + "}";
    });
  }

  // "Lourenço / {TÍTULO CURTO} / {página}" → partes de texto e de número.
  function partes(texto, ctx) {
    const out = [];
    let txt = "";
    const re = /\{([^{}]+)\}/g;
    let i = 0, m;
    const s = String(texto || "");
    while ((m = re.exec(s))) {
      txt += s.slice(i, m.index);
      i = re.lastIndex;
      const id = CHAVES[tira(m[1])];
      if (!id) { txt += m[0]; continue; }
      if (id === "pagina" || id === "total") {
        if (txt) out.push({ t: txt });
        txt = "";
        out.push({ n: id });
        continue;
      }
      let v = ctx[id] || "";
      const k = m[1];
      if (/\p{L}/u.test(k) && k === k.toUpperCase() && k !== k.toLowerCase()) v = v.toLocaleUpperCase(ctx.lang || "pt-BR");
      txt += v;
    }
    txt += s.slice(i);
    if (txt) out.push({ t: txt });
    return out;
  }

  // O que vai em cada página: { topo:[e,c,d], base:[e,c,d] } por tipo de página.
  function layoutLivro(cab) {
    const v = ["", "", ""];
    if (cab.modo === "nenhum") return { par: { topo: v, base: v }, impar: { topo: v, base: v }, abre: { topo: v, base: v }, estilo: "" };
    if (cab.modo === "numero") {
      const p = { topo: v, base: ["", "{página}", ""] };
      return { par: p, impar: p, abre: p, estilo: "" };
    }
    if (cab.modo === "padrao") {
      return {
        par: { topo: ["", "{título}", ""], base: ["", "{página}", ""] },
        impar: { topo: ["", "{capítulo}", ""], base: ["", "{página}", ""] },
        abre: { topo: v, base: ["", "{página}", ""] },
        estilo: "versal"
      };
    }
    const impar = { topo: cab.topo.slice(), base: cab.base.slice() };
    const par = cab.espelhar ? { topo: impar.topo.slice().reverse(), base: impar.base.slice().reverse() } : impar;
    const abre = cab.abertura === "igual" ? impar : cab.abertura === "nada" ? { topo: v, base: v } : { topo: v, base: ["", "{página}", ""] };
    return { par, impar, abre, estilo: "" };
  }

  function layoutMs(cab) {
    const v = ["", "", ""];
    if (cab.modo === "nenhum") return { topo: v, base: v };
    if (cab.modo === "numero") return { topo: ["", "", "{página}"], base: v };
    if (cab.modo === "padrao") return { topo: ["", "", "{sobrenome} / {TÍTULO CURTO} / {página}"], base: v };
    return { topo: cab.topo.slice(), base: cab.base.slice() };
  }

  /* ---------- CSS das margens (PDF) ---------- */

  const cssStr = s => '"' + String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/[\r\n]+/g, " ") + '"';
  function cssConteudo(texto, ctx) {
    const ps = partes(texto, ctx);
    if (!ps.length) return "none";
    return ps.map(p => p.t !== undefined ? cssStr(p.t) : p.n === "pagina" ? "counter(page)" : "counter(pages)").join(" ");
  }
  const CAIXAS = { topo: ["top-left", "top-center", "top-right"], base: ["bottom-left", "bottom-center", "bottom-right"] };
  function cssCaixas(pag, ctx, fonte, tam, estilo) {
    let s = "";
    for (const lado of ["topo", "base"]) {
      pag[lado].forEach((campo, i) => {
        const c = cssConteudo(campo, ctx);
        const extra = lado === "topo" ? "vertical-align: bottom; padding-bottom: 5mm;" : "vertical-align: top; padding-top: 4mm;";
        const al = i === 0 ? "left" : i === 1 ? "center" : "right";
        const ver = estilo === "versal" && lado === "topo" ? "font-variant: small-caps; letter-spacing: .06em;" : "";
        s += `@${CAIXAS[lado][i]} { content: ${c}; font-family: ${fonte}; font-size: ${tam}pt; color: #000; text-align: ${al}; ${extra} ${ver} }\n`;
      });
    }
    return s;
  }
  const NADA = "@top-left{content:none}@top-center{content:none}@top-right{content:none}@bottom-left{content:none}@bottom-center{content:none}@bottom-right{content:none}";

  /* ---------- Contexto dos campos ---------- */

  function sobrenomeDe(nome) {
    const p = String(nome || "").trim().split(/\s+/).filter(Boolean);
    if (!p.length) return "";
    const pequenas = /^(jr\.?|júnior|junior|filho|neto|sobrinho|sr\.?)$/i;
    let u = p[p.length - 1];
    if (p.length > 1 && pequenas.test(u)) u = p[p.length - 2] + " " + u;
    return u;
  }
  function dataHoje(lang) {
    try { return new Date().toLocaleDateString(lang || "pt-BR", { day: "numeric", month: "long", year: "numeric" }); }
    catch { return new Date().toLocaleDateString(); }
  }
  function ctxBase(n, livro) {
    const autor = (n.author || "").trim();
    return {
      titulo: livro.title || "",
      curto: (n.msTituloCurto || "").trim() || livro.title || "",
      autor,
      sobrenome: (n.msSobrenome || "").trim() || sobrenomeDe(autor),
      capitulo: "",
      data: dataHoje(n.lang),
      lang: n.lang || "pt-BR"
    };
  }

  /* ---------- Textos que dependem da língua do livro ---------- */

  const LING = l => (/^pt/.test(l) ? "pt" : /^es/.test(l) ? "es" : /^fr/.test(l) ? "fr" : /^it/.test(l) ? "it" : "en");
  const FIM = { pt: "FIM", en: "THE END", es: "FIN", fr: "FIN", it: "FINE" };
  function contagemTexto(palavras, lang) {
    const r = palavras < 10000 ? Math.max(100, Math.round(palavras / 100) * 100) : Math.round(palavras / 1000) * 1000;
    let num;
    try { num = new Intl.NumberFormat(lang || "pt-BR").format(r); } catch { num = String(r); }
    const l = LING(lang);
    return { pt: `cerca de ${num} palavras`, en: `about ${num} words`, es: `unas ${num} palabras`, fr: `environ ${num} mots`, it: `circa ${num} parole` }[l];
  }

  /* ---------- Versalete e capitular no HTML ---------- */

  const TRAVESSAO = /^[\s\u00a0]*[\u2010-\u2015\-–—]/;
  function textosDe(el) {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const r = [];
    let t;
    while ((t = w.nextNode())) r.push(t);
    return r;
  }
  function primeiraLinhaHtml(p, palavras, capitular) {
    const texto = p.textContent || "";
    if (!texto.trim()) return;
    if (palavras > 0) {
      let conta = 0, fim = null;
      const re = /[^\s\u00a0]+/g;
      for (const t of textosDe(p)) {
        let m;
        re.lastIndex = 0;
        while ((m = re.exec(t.nodeValue))) {
          // palavra que continua no próximo nó de texto (ex.: <em>) conta uma vez só
          conta++;
          if (conta === palavras) { fim = { t, o: m.index + m[0].length }; break; }
        }
        if (fim) break;
      }
      if (!fim) { const ts = textosDe(p); const u = ts[ts.length - 1]; fim = { t: u, o: u.nodeValue.length }; }
      const r = document.createRange();
      r.setStart(p, 0);
      r.setEnd(fim.t, fim.o);
      const frag = r.extractContents();
      const span = document.createElement("span");
      span.className = "pp-versal";
      span.append(frag);
      p.insertBefore(span, p.firstChild);
    }
    if (capitular && !TRAVESSAO.test(texto) && /^[\s\u00a0"“«‘'(]*[\p{L}\p{N}]/u.test(texto)) p.classList.add("pp-capitular" + capitular);
  }

  /* ---------- Paginação (só o que o Chrome não faz sozinho) ---------- */

  const TOL = 3;

  function caixaMedida(root, W) {
    const c = document.createElement("div");
    c.style.cssText = `width:${W}px;position:relative;display:flow-root;`;
    root.append(c);
    return c;
  }

  function contarPaginas(root, nos, W, H) {
    if (!nos.length) return 0;
    const G = 48;
    const m = document.createElement("div");
    m.style.cssText = `width:${W}px;height:${H}px;column-width:${W}px;column-gap:${G}px;column-fill:auto;position:relative;`;
    for (const n of nos) m.append(n.cloneNode(true));
    root.append(m);
    const q = Math.max(1, Math.round((m.scrollWidth + G) / (W + G)));
    m.remove();
    return q;
  }

  // Corta um parágrafo no ponto em que ele passa do fim da página.
  // Devolve o pedaço que vai para a página seguinte, "tudo" se o parágrafo
  // inteiro deve ir, ou null se ele cabe.
  function partir(p, topo, limite) {
    const ts = textosDe(p);
    if (!ts.length) return "tudo";
    const lens = ts.map(t => t.nodeValue.length);
    const total = lens.reduce((a, b) => a + b, 0);
    if (!total) return "tudo";
    const rg = document.createRange();
    const pos = g => { let i = 0; while (i < ts.length - 1 && g >= lens[i]) { g -= lens[i]; i++; } return [ts[i], Math.min(g, lens[i] - 1)]; };
    const fundo = g => {
      const [t, o] = pos(g);
      rg.setStart(t, o); rg.setEnd(t, o + 1);
      const rs = rg.getClientRects();
      const r = rs.length ? rs[rs.length - 1] : rg.getBoundingClientRect();
      return r.bottom - topo;
    };
    const ch = g => { const [t, o] = pos(g); return t.nodeValue[o]; };
    if (fundo(0) > limite) return "tudo";
    if (fundo(total - 1) <= limite) return null;
    // primeiro caractere que passa do limite
    let lo = 0, hi = total - 1;
    while (lo < hi) { const md = (lo + hi) >> 1; if (fundo(md) > limite) hi = md; else lo = md + 1; }
    let g = lo;
    const lh = parseFloat(getComputedStyle(p).lineHeight) || 16;
    const linhaDe = g2 => Math.round((fundo(g2) - fundo(0)) / lh);
    const inicioDaPalavra = g2 => { while (g2 > 0 && !/[\s\u00a0]/.test(ch(g2 - 1))) g2--; return g2; };
    g = inicioDaPalavra(g);
    if (g <= 0) return "tudo";
    const linhasTotal = linhaDe(total - 1) + 1;
    let linhasAntes = linhaDe(g - 1) + 1;
    if (linhasTotal - linhasAntes < 2 && linhasAntes > 2) {
      // viúva: leva também a última linha da página para a seguinte
      const alvo = fundo(g - 1) - lh / 2;
      let a = 0, z = g - 1;
      while (a < z) { const md = (a + z) >> 1; if (fundo(md) >= alvo) z = md; else a = md + 1; }
      g = inicioDaPalavra(a);
      if (g <= 0) return "tudo";
      linhasAntes = linhaDe(g - 1) + 1;
    }
    if (linhasAntes < 2) return "tudo";
    const [t, o] = pos(g);
    const r = document.createRange();
    r.setStart(t, o);
    r.setEnd(p, p.childNodes.length);
    const frag = r.extractContents();
    const p2 = p.cloneNode(false);
    p2.classList.remove("pp-capitular2", "pp-capitular3");
    p2.classList.add("pp-cont");
    p2.append(frag);
    p.classList.add("pp-quebra");
    return p2;
  }

  // Separa a página de abertura do capítulo do resto, para que ela tenha
  // cabeçalho e rodapé próprios (o Chrome não tem ":first" por capítulo).
  function dividir(root, sec, i, W, H) {
    const lugar = document.createComment("cap");
    sec.before(lugar);
    const caixa = caixaMedida(root, W);
    const abre = document.createElement("div");
    abre.className = "pp-abre";
    abre.setAttribute("style", `page: abre${i}`);
    caixa.append(abre);
    const filhos = [...sec.children];
    // a caixa sobe quando os filhos saem do capítulo, então o topo é medido de novo a cada vez
    const topo = () => abre.getBoundingClientRect().top;
    const limite = H - TOL;
    const cabe = el => el.getBoundingClientRect().bottom - topo() <= limite;
    let k = 0;
    for (; k < filhos.length; k++) {
      abre.append(filhos[k]);
      if (!cabe(filhos[k])) break;
    }
    const resto = [];
    if (k < filhos.length) {
      const el = filhos[k];
      resto.push(...filhos.slice(k + 1));
      const fixo = el.matches("h1, .pp-rotulo");
      if (!fixo && el.tagName === "P" && !el.classList.contains("pp-cena") && !el.querySelector("img")) {
        const r = partir(el, topo(), limite);
        if (r === "tudo") { el.remove(); resto.unshift(el); }
        else if (r) resto.unshift(r);
      } else if (!fixo) { el.remove(); resto.unshift(el); }
      // título ou separador de cena sozinho no pé da página vai junto
      let u = abre.lastElementChild;
      while (u && u.matches("h2, h3, .pp-cena") && abre.children.length > 1) { u.remove(); resto.unshift(u); u = abre.lastElementChild; }
    }
    const novo = [abre];
    if (resto.length) {
      const d = document.createElement("div");
      d.className = "pp-resto";
      d.setAttribute("style", `page: cap${i}`);
      d.append(...resto);
      novo.push(d);
    }
    sec.replaceChildren(...novo);
    lugar.replaceWith(sec);
    caixa.remove();
    return { paginas: 1 + (resto.length ? medir(root, novo[1], W, H) : 0) };
  }
  function medir(root, el, W, H) { return contarPaginas(root, [...el.children], W, H); }

  function paginar(root, o) {
    const caps = [...root.querySelectorAll("section.pp-cap")];
    let pagina = root.querySelectorAll(".pp-front").length;
    caps.forEach((sec, idx) => {
      const i = idx + 1;
      let paginas = 0;
      if (o.dividir) paginas = dividir(root, sec, i, o.W, o.H).paginas;
      else {
        sec.setAttribute("style", `page: cap${i}`);
        if (o.recto) {
          const caixa = caixaMedida(root, o.W);
          const c = sec.cloneNode(true);
          c.removeAttribute("style");
          caixa.append(c);
          paginas = contarPaginas(caixa, [c], o.W, o.H);
          caixa.remove();
        }
      }
      if (o.recto && pagina % 2 === 1) {
        const br = document.createElement("section");
        br.className = "pp-branca2";
        br.setAttribute("style", "page: branca");
        sec.before(br);
        pagina++;
      }
      pagina += paginas;
    });
  }

  /* ---------- Impressão (PDF) ---------- */

  async function imprimir(html, css, lang, titulo, depois) {
    document.getElementById("print-root")?.remove();
    document.getElementById("print-style")?.remove();
    const st = document.createElement("style");
    st.id = "print-style";
    st.textContent = css;
    const root = document.createElement("div");
    root.id = "print-root";
    root.lang = lang || "pt-BR";
    root.innerHTML = html;
    document.head.append(st);
    document.body.append(root);
    document.documentElement.classList.add("imprimindo");
    const antes = document.title;
    document.title = titulo || "livro";
    const limpar = () => {
      document.documentElement.classList.remove("imprimindo");
      document.title = antes;
      root.remove(); st.remove();
      if (window.EscExportar._ultimo && window.EscExportar._ultimo.root === root) window.EscExportar._ultimo = null;
      window.removeEventListener("afterprint", limpar);
    };
    window.addEventListener("afterprint", limpar);
    root.style.display = "block";
    root.style.position = "absolute";
    root.style.left = "-99999px";
    root.style.top = "0";
    void root.offsetHeight;
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    await window.EscImagem?.esperarImagens(root);
    if (depois) { try { depois(root); } catch (e) { console.warn("Paginação:", e); } }
    root.removeAttribute("style");
    window.EscExportar._ultimo = { root, css };
    if (window.EscExportar._semImprimir) return root;
    setTimeout(() => window.print(), 60);
    return root;
  }

  const PX_MM = 96 / 25.4;

  function cssLivroExtra(x, n, ae, livro, lay) {
    const fonte = x.tE[n.printFont] || x.tE.garamond;
    const tam = (n.size * 0.8).toFixed(1);
    const base = ctxBase(n, livro);
    let s = `\n@page frente { counter-reset: page 0; ${NADA} }\n@page branca { ${NADA} }\n`;
    livro.chapters.forEach((cap, idx) => {
      const i = idx + 1;
      const lr = x.Lr(cap, ae);
      const ctx = { ...base, capitulo: (lr.title || lr.label || "").trim() };
      s += `@page cap${i}:right { ${cssCaixas(lay.impar, ctx, fonte, tam, lay.estilo)} }\n`;
      s += `@page cap${i}:left { ${cssCaixas(lay.par, ctx, fonte, tam, lay.estilo)} }\n`;
      s += `@page abre${i} { ${cssCaixas(lay.abre, ctx, fonte, tam, lay.estilo)} }\n`;
    });
    s += `
#print-root .pp-cap { padding-top: 0; }
#print-root .pp-cap:not(:has(> .pp-abre)) { padding-top: 22%; }
#print-root .pp-abre { padding-top: 22%; }
#print-root .pp-branca2 { break-after: page; height: 20mm; }
#print-root .pp-cena { break-after: auto; }
#print-root .pp-cena + p { break-before: avoid; }
#print-root p.pp-cont { text-indent: 0; }
#print-root p.pp-quebra { text-align-last: justify; }
#print-root .pp-versal { font-variant: small-caps; letter-spacing: .03em; }
#print-root p.pp-capitular2::first-letter, #print-root p.pp-capitular3::first-letter { font-variant: normal; letter-spacing: 0; }
@supports (initial-letter: 3) {
  #print-root p.pp-capitular2::first-letter { initial-letter: 2; margin-right: .08em; }
  #print-root p.pp-capitular3::first-letter { initial-letter: 3; margin-right: .1em; }
}
@supports not (initial-letter: 3) {
  #print-root p.pp-capitular2::first-letter { float: left; font-size: 2.6em; line-height: .85; margin: .04em .08em 0 0; }
  #print-root p.pp-capitular3::first-letter { float: left; font-size: 3.7em; line-height: .82; margin: .04em .1em 0 0; }
}
`;
    return s;
  }

  function pdfLivro(x, n, ae, livro) {
    const lay = layoutLivro(n.cabLivro);
    const ae2 = { ...ae, pageNumbers: false, recto: false };
    let html = x.V_(livro, ae2);
    const css = x.W_(ae2) + cssLivroExtra(x, n, ae2, livro, lay);
    const W = (ae.trim.w * 96) - (ae.margins.inside + ae.margins.outside) * PX_MM;
    const H = (ae.trim.h * 96) - (ae.margins.top + ae.margins.bottom) * PX_MM;
    const precisaAbertura = JSON.stringify(lay.abre) !== JSON.stringify(lay.impar) || JSON.stringify(lay.abre) !== JSON.stringify(lay.par);
    return imprimir(html, css, livro.lang, livro.title, root => {
      for (const sec of root.querySelectorAll("section.pp-cap")) {
        const p = [...sec.children].find(e => !e.matches(".pp-rotulo, h1"));
        if (p && p.tagName === "P" && !p.className && !p.querySelector("img")) primeiraLinhaHtml(p, +n.versalete || 0, +n.capitular || 0);
      }
      paginar(root, { W, H, dividir: precisaAbertura, recto: !!n.recto });
    });
  }

  /* ---------- Manuscrito em PDF ---------- */

  const PAPEL = { a4: { w: 210, h: 297, css: "A4" }, carta: { w: 215.9, h: 279.4, css: "letter" } };
  const FONTE_MS_PDF = { times: "'Times New Roman', Tinos, 'Liberation Serif', Times, serif", courier: "'Courier Prime', 'Courier New', Courier, monospace" };
  const FONTE_MS_DOCX = { times: "Times New Roman", courier: "Courier New" };

  function blocosHtml(x, cap, ae, sep, cls) {
    let o = "";
    for (const s of cap.blocks) {
      if (s.type === "scene") o += `<p class="${cls}">${sep}</p>`;
      else if (s.type === "heading") o += `<h${s.level}>${x.yt(s.text)}</h${s.level}>`;
      else o += x.Pt(s.html).replace(/<hr>/g, `<p class="${cls}">${sep}</p>`);
    }
    return o;
  }

  function htmlManuscrito(x, n, ae, livro) {
    const sep = n.msSep === "branco" ? "&#160;" : x.yt(n.msSep || "#");
    let o = '<section class="ms-rosto"><div class="ms-topo"><div class="ms-contato">' +
      x.yt((n.msContato || "").trim() || n.author || "") + "</div>" +
      (n.msContagem ? `<div class="ms-contagem">${x.yt(contagemTexto(x.nv(livro), livro.lang))}</div>` : "") +
      '</div><div class="ms-meio"><div class="ms-titulo">' + x.yt(livro.title || "") + "</div>" +
      (livro.subtitle ? `<div class="ms-sub">${x.yt(livro.subtitle)}</div>` : "") +
      (n.author ? `<div class="ms-autor">${x.yt(n.author)}</div>` : "") + "</div></section>";
    livro.chapters.forEach((cap, idx) => {
      const lr = x.Lr(cap, ae);
      o += '<section class="ms-cap">' + (lr.label ? `<div class="ms-rotulo">${x.yt(lr.label)}</div>` : "") + `<h1>${x.yt(lr.title)}</h1>`;
      o += blocosHtml(x, cap, ae, sep, "ms-cena");
      if (n.msFim && idx === livro.chapters.length - 1) o += `<p class="ms-fim">${FIM[LING(livro.lang)]}</p>`;
      o += "</section>";
    });
    if (!livro.chapters.length) o += `<section class="ms-cap"><p>${x.yt("(O manuscrito est\u00e1 vazio ou nada foi marcado para entrar na exporta\u00e7\u00e3o.)")}</p></section>`;
    return o;
  }

  function cssManuscrito(x, n, livro) {
    const pp = PAPEL[n.msPapel] || PAPEL.a4;
    const fonte = FONTE_MS_PDF[n.msFonte] || FONTE_MS_PDF.times;
    const lay = layoutMs(n.cabMs);
    const ctx = ctxBase(n, livro);
    const alturaUtil = pp.h - 50.8;
    const lh = +n.msEspaco || 2;
    const sublinhar = n.msItalico === "sublinhar";
    return `
@page { size: ${pp.css}; margin: 25.4mm; ${cssCaixas(lay, ctx, fonte, 12, "")} }
@page msrosto { counter-reset: page 0; ${NADA} }
@media print {
  html.imprimindo, html.imprimindo body { background: #fff !important; margin: 0 !important; padding: 0 !important; height: auto !important; overflow: visible !important; }
  html.imprimindo body > *:not(#print-root) { display: none !important; }
  #print-root { display: block !important; }
}
#print-root { display: none; color: #000; font-family: ${fonte}; font-size: 12pt; line-height: ${lh}; }
#print-root p { margin: 0; text-indent: 12.7mm; text-align: left; hyphens: manual; orphans: 2; widows: 2; }
#print-root p.centro { text-align: center; text-indent: 0; }
#print-root p.direita { text-align: right; text-indent: 0; }
#print-root .ms-rosto { page: msrosto; break-after: page; height: ${alturaUtil - 4}mm; position: relative; overflow: hidden; }
#print-root .ms-topo { display: flex; justify-content: space-between; gap: 12mm; line-height: 1.25; }
#print-root .ms-contato { white-space: pre-line; }
#print-root .ms-contagem { white-space: nowrap; text-align: right; }
#print-root .ms-meio { position: absolute; left: 0; right: 0; top: 38%; text-align: center; line-height: 2; }
#print-root .ms-titulo { font-size: 1.15em; }
#print-root .ms-sub { font-style: italic; }
#print-root .ms-autor { margin-top: 1em; }
#print-root .ms-cap { break-before: page; padding-top: ${(alturaUtil * 0.3).toFixed(1)}mm; }
#print-root .ms-rosto + .ms-cap { break-before: auto; }
#print-root .ms-rotulo { text-align: center; }
#print-root h1 { font-size: 1em; font-weight: normal; text-align: center; margin: 0 0 ${lh}em; break-after: avoid; }
#print-root h2, #print-root h3 { font-size: 1em; font-weight: normal; text-align: center; margin: ${lh}em 0 0; break-after: avoid; }
#print-root h3 { font-style: italic; }
#print-root .ms-cena { text-align: center; text-indent: 0; }
#print-root .ms-cena + p { break-before: avoid; }
#print-root .ms-fim { text-align: center; text-indent: 0; margin-top: ${lh}em; }
#print-root blockquote { margin: 0 0 0 12.7mm; }
#print-root blockquote p { text-indent: 0; }
#print-root ul, #print-root ol { margin: 0 0 0 12.7mm; padding-left: 1em; }
${sublinhar ? "#print-root em, #print-root i { font-style: normal; text-decoration: underline; }" : ""}
#print-root img.esc-img { max-width: 100%; height: auto; }
#print-root img.esc-img.centro { display: block; margin: .6em auto; }
#print-root img.esc-img.direita { display: block; margin: .6em 0 .6em auto; }
#print-root img.esc-sm { max-width: 40%; }
#print-root img.esc-md { max-width: 70%; }
#print-root p:has(> img.esc-img) { text-indent: 0; }
`;
  }

  function pdfManuscrito(x, n, ae, livro) {
    return imprimir(htmlManuscrito(x, n, ae, livro), cssManuscrito(x, n, livro), livro.lang, livro.title, null);
  }

  /* ---------- Word: pedaços comuns ---------- */

  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';

  function runsDeCampo(x, texto, ctx, rPr) {
    const pr = rPr ? `<w:rPr>${rPr}</w:rPr>` : "";
    return partes(texto, ctx).map(p => {
      if (p.t !== undefined) return `<w:r>${pr}<w:t xml:space="preserve">${x.ge(p.t)}</w:t></w:r>`;
      const f = p.n === "pagina" ? "PAGE" : "NUMPAGES";
      return `<w:r>${pr}<w:fldChar w:fldCharType="begin"/></w:r><w:r>${pr}<w:instrText xml:space="preserve"> ${f} </w:instrText></w:r><w:r>${pr}<w:fldChar w:fldCharType="separate"/></w:r><w:r>${pr}<w:t>1</w:t></w:r><w:r>${pr}<w:fldChar w:fldCharType="end"/></w:r>`;
    }).join("");
  }
  function paraCampos(x, campos, ctx, largura, rPr) {
    if (!campos.some(c => partes(c, ctx).length)) return "";
    const tab = '<w:r><w:tab/></w:r>';
    return `<w:p><w:pPr><w:pStyle w:val="CabRod"/><w:tabs><w:tab w:val="center" w:pos="${Math.round(largura / 2)}"/><w:tab w:val="right" w:pos="${largura}"/></w:tabs></w:pPr>` +
      runsDeCampo(x, campos[0], ctx, rPr) + tab + runsDeCampo(x, campos[1], ctx, rPr) + tab + runsDeCampo(x, campos[2], ctx, rPr) + "</w:p>";
  }
  const parteXml = (tag, corpo) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:${tag} ${NS}>${corpo || '<w:p><w:pPr><w:pStyle w:val="CabRod"/></w:pPr></w:p>'}</w:${tag}>`;

  // Guarda cabeçalhos e rodapés sem repetir arquivos iguais.
  function fabricaPartes() {
    const porConteudo = new Map();
    const lista = [];
    return {
      lista,
      id(tag, xml) {
        const chave = tag + "|" + xml;
        if (porConteudo.has(chave)) return porConteudo.get(chave);
        const n = lista.length + 1;
        const nome = (tag === "hdr" ? "cabecalho" : "rodape") + n + ".xml";
        const rel = "rIdEsc" + (tag === "hdr" ? "H" : "F") + n;
        lista.push({ tag, nome, rel, xml: parteXml(tag, xml) });
        porConteudo.set(chave, rel);
        return rel;
      }
    };
  }
  function anexarPartes(arquivos, fab) {
    if (!fab.lista.length) return;
    const ct = arquivos.find(a => a.name === "[Content_Types].xml");
    ct.data = ct.data.replace("</Types>", fab.lista.map(p => `<Override PartName="/word/${p.nome}" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${p.tag === "hdr" ? "header" : "footer"}+xml"/>`).join("") + "</Types>");
    const rels = arquivos.find(a => a.name === "word/_rels/document.xml.rels");
    rels.data = rels.data.replace("</Relationships>", fab.lista.map(p => `<Relationship Id="${p.rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${p.tag === "hdr" ? "header" : "footer"}" Target="${p.nome}"/>`).join("") + "</Relationships>");
    for (const p of fab.lista) arquivos.push({ name: "word/" + p.nome, data: p.xml });
  }

  // Reescreve as propriedades de um trecho (negrito, itálico…) na ordem que o Word exige.
  function rPrCanon(rpr, extra) {
    const f = {
      b: /<w:b\/>/.test(rpr), i: /<w:i\/>/.test(rpr), sc: /<w:smallCaps\/>/.test(rpr) || !!(extra && extra.sc),
      s: /<w:strike\/>/.test(rpr), u: /<w:u /.test(rpr) || !!(extra && extra.u), pos: (rpr.match(/<w:position [^>]*\/>/) || [""])[0],
      sz: (rpr.match(/<w:sz [^>]*\/><w:szCs [^>]*\/>/) || [""])[0]
    };
    if (extra && extra.semI) { if (f.i) f.u = true; f.i = false; }
    const s = (f.b ? "<w:b/>" : "") + (f.i ? "<w:i/>" : "") + (f.sc ? "<w:smallCaps/>" : "") + (f.s ? "<w:strike/>" : "") + f.pos + f.sz + (f.u ? '<w:u w:val="single"/>' : "");
    return s ? `<w:rPr>${s}</w:rPr>` : "";
  }

  // Versalete nas primeiras palavras e capitular num parágrafo do Word.
  function abrirParagrafoDocx(x, pxml, palavras, capitular, n) {
    const m = pxml.match(/^<w:p>(<w:pPr>[\s\S]*?<\/w:pPr>)?([\s\S]*)<\/w:p>$/);
    if (!m) return pxml;
    const ppr = m[1] || "";
    let corpo = m[2];
    if (/<w:drawing>|<w:bookmarkStart/.test(corpo)) return pxml;
    const reRun = /<w:r>(<w:rPr>[\s\S]*?<\/w:rPr>)?<w:t xml:space="preserve">([\s\S]*?)<\/w:t><\/w:r>/g;
    const textoTodo = [...corpo.matchAll(reRun)].map(r => r[2]).join("");
    if (!textoTodo.trim()) return pxml;
    let antes = "";
    if (capitular && !TRAVESSAO.test(textoTodo) && /^[\p{L}\p{N}]/u.test(textoTodo)) {
      const r1 = /^<w:r>(<w:rPr>[\s\S]*?<\/w:rPr>)?<w:t xml:space="preserve">([\s\S]*?)<\/w:t><\/w:r>/.exec(corpo);
      if (r1 && r1[2]) {
        const letra = Array.from(r1[2])[0];
        const resto = r1[2].slice(letra.length);
        const linhaPt = n.size * n.leading;
        const linhas = capitular;
        const tam = Math.round(linhaPt * (linhas - 0.25) * 1.38 * 2);
        const exato = Math.round(linhaPt * linhas * 20);
        const rpr = rPrCanon((r1[1] || "") + `<w:position w:val="0"/><w:sz w:val="${tam}"/><w:szCs w:val="${tam}"/>`, {});
        antes = `<w:p><w:pPr><w:pStyle w:val="PrimeiroParagrafo"/><w:keepNext/><w:framePr w:dropCap="drop" w:lines="${linhas}" w:wrap="around" w:vAnchor="text" w:hAnchor="text"/><w:spacing w:before="0" w:after="0" w:line="${exato}" w:lineRule="exact"/><w:ind w:firstLine="0"/><w:jc w:val="left"/><w:textAlignment w:val="baseline"/></w:pPr><w:r>${rpr}<w:t>${letra}</w:t></w:r></w:p>`;
        corpo = corpo.replace(r1[0], `<w:r>${r1[1] || ""}<w:t xml:space="preserve">${resto}</w:t></w:r>`);
      }
    }
    if (palavras > 0) {
      let conta = 0, feito = false, dentro = false;
      corpo = corpo.replace(reRun, (todo, rpr, txt) => {
        if (feito) return todo;
        // separa o texto deste trecho em parte em versalete e parte normal
        const pedacos = txt.split(/(\s+)/);
        let cabeca = "", cauda = "";
        for (const pd of pedacos) {
          if (feito) { cauda += pd; continue; }
          if (pd && !/^\s+$/.test(pd)) {
            if (!dentro) { conta++; dentro = true; }
            cabeca += pd;
          } else {
            if (pd) dentro = false;
            if (conta >= palavras) { feito = true; cauda += pd; continue; }
            cabeca += pd;
          }
        }
        let s = "";
        if (cabeca) s += `<w:r>${rPrCanon(rpr || "", { sc: true })}<w:t xml:space="preserve">${cabeca}</w:t></w:r>`;
        if (cauda) s += `<w:r>${rpr || ""}<w:t xml:space="preserve">${cauda}</w:t></w:r>`;
        return s;
      });
    }
    return antes + `<w:p>${ppr}${corpo}</w:p>`;
  }

  /* ---------- Word do livro: ajustes depois que ele é montado ---------- */

  function ajustarDocx(arquivos, livro, e) {
    const o = e && e.__escx;
    if (!o) return arquivos;
    const x = I();
    const docA = arquivos.find(a => a.name === "word/document.xml");
    let xml = docA.data;
    const ini = xml.indexOf("<w:body>") + 8, fim = xml.lastIndexOf("</w:body>");
    const corpo = xml.slice(ini, fim);
    const ultP = corpo.lastIndexOf("</w:p>") + 6;
    const paras = corpo.slice(0, ultP).split(/(?=<w:p>)/);
    let sectFinal = corpo.slice(ultP);
    const cw = Math.round(e.trim.w * x.YT) - Math.round(e.margins.inside * x.cl) - Math.round(e.margins.outside * x.cl);
    const fab = fabricaPartes();
    const lay = o.lay;
    const base = ctxBase(o.n, livro);
    const rprCab = lay.estilo === "versal" ? "<w:smallCaps/>" : "";
    const refsCap = idx => {
      const cap = livro.chapters[idx];
      const lr = x.Lr(cap, e);
      const ctx = { ...base, capitulo: (lr.title || lr.label || "").trim() };
      const h = (pg, lado) => paraCampos(x, pg[lado], ctx, cw, lado === "topo" ? rprCab : "");
      return `<w:headerReference w:type="default" r:id="${fab.id("hdr", h(lay.impar, "topo"))}"/>` +
        `<w:headerReference w:type="even" r:id="${fab.id("hdr", h(lay.par, "topo"))}"/>` +
        `<w:headerReference w:type="first" r:id="${fab.id("hdr", h(lay.abre, "topo"))}"/>` +
        `<w:footerReference w:type="default" r:id="${fab.id("ftr", h(lay.impar, "base"))}"/>` +
        `<w:footerReference w:type="even" r:id="${fab.id("ftr", h(lay.par, "base"))}"/>` +
        `<w:footerReference w:type="first" r:id="${fab.id("ftr", h(lay.abre, "base"))}"/>`;
    };
    const vazio = () => `<w:headerReference w:type="default" r:id="${fab.id("hdr", "")}"/><w:headerReference w:type="even" r:id="${fab.id("hdr", "")}"/><w:headerReference w:type="first" r:id="${fab.id("hdr", "")}"/><w:footerReference w:type="default" r:id="${fab.id("ftr", "")}"/><w:footerReference w:type="even" r:id="${fab.id("ftr", "")}"/><w:footerReference w:type="first" r:id="${fab.id("ftr", "")}"/>`;
    let primeiro = true;
    const novoSect = (sect, capIdx) => {
      let s = sect.replace(/<w:(header|footer)Reference [^>]*\/>/g, "");
      s = s.replace("<w:sectPr>", "<w:sectPr>" + (capIdx === null ? vazio() : refsCap(capIdx)));
      if (capIdx !== null) {
        if (primeiro && !/<w:pgNumType/.test(s)) s = s.replace(/(<w:pgMar [^>]*\/>)/, '$1<w:pgNumType w:start="1"/>');
        primeiro = false;
        s = s.replace("</w:sectPr>", "<w:titlePg/></w:sectPr>");
      }
      return s;
    };
    let capAtual = null, viuTitulo = false, esperando = false;
    const saida = [];
    for (let p of paras) {
      const bm = p.match(/w:name="cap(\d+)"/);
      if (bm) { capAtual = +bm[1] - 1; viuTitulo = false; esperando = false; }
      if (capAtual !== null && /<w:pStyle w:val="Heading1"\/>/.test(p) && !viuTitulo) { viuTitulo = true; esperando = true; saida.push(trataSect(p)); continue; }
      if (esperando && capAtual !== null) {
        esperando = false;
        if (/<w:pStyle w:val="PrimeiroParagrafo"\/>/.test(p) && !/<w:jc /.test(p)) p = abrirParagrafoDocx(x, p, +o.n.versalete || 0, +o.n.capitular || 0, o.n);
      }
      saida.push(trataSect(p));
    }
    function trataSect(p) {
      const sm = p.match(/<w:sectPr>[\s\S]*?<\/w:sectPr>/);
      if (!sm) return p;
      const r = p.replace(sm[0], novoSect(sm[0], capAtual));
      capAtual = null;
      return r;
    }
    sectFinal = sectFinal.replace(/<w:sectPr>[\s\S]*?<\/w:sectPr>/, s => novoSect(s, capAtual));
    docA.data = xml.slice(0, ini) + saida.join("") + sectFinal + xml.slice(fim);
    // pares e ímpares diferentes
    const set = arquivos.find(a => a.name === "word/settings.xml");
    if (set && !/evenAndOddHeaders/.test(set.data)) set.data = set.data.replace("<w:characterSpacingControl", "<w:evenAndOddHeaders/><w:characterSpacingControl");
    const sty = arquivos.find(a => a.name === "word/styles.xml");
    if (sty && !/w:styleId="CabRod"/.test(sty.data)) {
      const t = Math.round(e.size * 2 * 0.82);
      sty.data = sty.data.replace("</w:styles>", `<w:style w:type="paragraph" w:styleId="CabRod"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="left"/></w:pPr><w:rPr><w:sz w:val="${t}"/><w:szCs w:val="${t}"/></w:rPr></w:style></w:styles>`);
    }
    anexarPartes(arquivos, fab);
    return arquivos;
  }

  /* ---------- Word do manuscrito (montado do zero) ---------- */

  function docxManuscrito(x, n, ae, livro) {
    const pp = PAPEL[n.msPapel] || PAPEL.a4;
    const W = Math.round(pp.w * x.cl), Hh = Math.round(pp.h * x.cl), M = 1440;
    const cw = W - 2 * M;
    const fonte = x.ge(FONTE_MS_DOCX[n.msFonte] || "Times New Roman");
    const linha = Math.round(240 * (+n.msEspaco || 2));
    const lang = x.ge(livro.lang || "pt-BR");
    const ctx = ctxBase(n, livro);
    const lay = layoutMs(n.cabMs);
    const fab = fabricaPartes();
    window.EscImagem && EscImagem.docxInicio(cw * 635, (Hh - 2 * M) * 635);
    const s = [];
    const l = (c, o = {}) => s.push({ c, o });
    const espaco = tw => l("", { spacing: `w:before="0" w:after="0" w:line="${Math.max(20, Math.round(tw))}" w:lineRule="exact"`, ind: 'w:firstLine="0"' });
    const fimSecao = sect => { s.length || l(""); s[s.length - 1].o.sect = sect; };
    const sectPr = ({ cab = true, inicio = null } = {}) => {
      let refs = "";
      if (cab) {
        const h = paraCampos(x, lay.topo, ctx, cw, "");
        const f = paraCampos(x, lay.base, ctx, cw, "");
        if (h) refs += `<w:headerReference w:type="default" r:id="${fab.id("hdr", h)}"/>`;
        if (f) refs += `<w:footerReference w:type="default" r:id="${fab.id("ftr", f)}"/>`;
      }
      return `<w:sectPr>${refs}<w:type w:val="nextPage"/><w:pgSz w:w="${W}" w:h="${Hh}"/><w:pgMar w:top="${M}" w:right="${M}" w:bottom="${M}" w:left="${M}" w:header="720" w:footer="720" w:gutter="0"/>${inicio ? `<w:pgNumType w:start="${inicio}"/>` : ""}</w:sectPr>`;
    };
    // folha de rosto
    const contato = ((n.msContato || "").trim() || n.author || "").split(/\n/);
    const contagem = n.msContagem ? contagemTexto(x.nv(livro), livro.lang) : "";
    contato.forEach((t, i) => {
      let c = x.Bo(t);
      if (i === 0 && contagem) c += '<w:r><w:tab/></w:r>' + x.Bo(contagem);
      l(c, { style: "Contato" });
    });
    if (!contato.length && contagem) l('<w:r><w:tab/></w:r>' + x.Bo(contagem), { style: "Contato" });
    espaco((Hh - 2 * M) * 0.32);
    l(x.Bo(livro.title || ""), { style: "TituloMs" });
    if (livro.subtitle) l(x.Bo(livro.subtitle), { style: "SubtituloMs" });
    if (n.author) l(x.Bo(n.author), { style: "AutorMs" });
    fimSecao(sectPr({ cab: false }));
    // capítulos
    const ae2 = { ...ae, sceneSep: n.msSep || "#" };
    let final = sectPr({ inicio: 1 });
    livro.chapters.forEach((cap, idx) => {
      const lr = x.Lr(cap, ae2);
      espaco((Hh - 2 * M) * 0.28);
      if (lr.label) l(x.Bo(lr.label), { style: "RotuloCapitulo", keepNext: true });
      l(x.Bo(lr.title), { style: "Heading1" });
      const st = { first: true };
      for (const b of cap.blocks) {
        if (b.type === "scene") { s.push(x.XT(ae2)); st.first = true; }
        else if (b.type === "heading") { l(x.Bo(b.text), { style: b.level <= 2 ? "Heading2" : "Heading3", keepNext: true }); st.first = true; }
        else x.K_(b.html, st, ae2, s);
      }
      if (n.msFim && idx === livro.chapters.length - 1) l(x.Bo(FIM[LING(livro.lang)]), { style: "Fim" });
      const sp = sectPr({ inicio: idx === 0 ? 1 : null });
      if (idx === livro.chapters.length - 1) final = sp; else fimSecao(sp);
    });
    if (!livro.chapters.length) l(x.Bo("(O manuscrito est\u00e1 vazio ou nada foi marcado para entrar na exporta\u00e7\u00e3o.)"));
    let corpo = s.map(p => x.H_(p.c, p.o)).join("");
    const semI = n.msItalico === "sublinhar";
    if (semI) corpo = corpo.replace(/<w:rPr>([\s\S]*?)<\/w:rPr>/g, (t, r) => rPrCanon(r, { semI: true }));
    const documento = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<w:document ${NS}><w:body>${corpo}${final}</w:body></w:document>`;
    const sz = 24, ind = 720;
    const st = (id, nome, ppr, rpr, extra = "") => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${nome}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/>${extra}<w:qFormat/>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ""}${rpr ? `<w:rPr>${rpr}</w:rPr>` : ""}</w:style>`;
    const estilos = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${fonte}" w:hAnsi="${fonte}" w:eastAsia="${fonte}" w:cs="${fonte}"/><w:sz w:val="${sz}"/><w:szCs w:val="${sz}"/><w:lang w:val="${lang}"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:widowControl/><w:spacing w:after="0" w:line="${linha}" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:widowControl/><w:spacing w:after="0" w:line="${linha}" w:lineRule="auto"/><w:ind w:firstLine="${ind}"/><w:jc w:val="left"/></w:pPr></w:style>
${st("PrimeiroParagrafo", "Primeiro parágrafo", "", "")}
${st("Heading1", "heading 1", `<w:keepNext/><w:spacing w:before="0" w:after="${linha}"/><w:ind w:firstLine="0"/><w:jc w:val="center"/><w:outlineLvl w:val="0"/>`, "")}
${st("Heading2", "heading 2", `<w:keepNext/><w:spacing w:before="${linha}" w:after="0"/><w:ind w:firstLine="0"/><w:jc w:val="center"/><w:outlineLvl w:val="1"/>`, "")}
${st("Heading3", "heading 3", `<w:keepNext/><w:spacing w:before="${linha}" w:after="0"/><w:ind w:firstLine="0"/><w:jc w:val="center"/><w:outlineLvl w:val="2"/>`, semI ? '<w:u w:val="single"/>' : "<w:i/>")}
${st("RotuloCapitulo", "Número do capítulo", '<w:keepNext/><w:ind w:firstLine="0"/><w:jc w:val="center"/>', "")}
${st("Cena", "Separador de cena", '<w:keepNext/><w:ind w:firstLine="0"/><w:jc w:val="center"/>', "")}
${st("Citacao", "Citação do livro", `<w:ind w:left="${ind * 2}" w:firstLine="0"/>`, "")}
${st("Lista", "Lista do livro", `<w:ind w:left="${ind * 2}" w:hanging="${ind}"/><w:jc w:val="left"/>`, "")}
${st("Contato", "Contato", `<w:tabs><w:tab w:val="right" w:pos="${cw}"/></w:tabs><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="left"/>`, "")}
${st("TituloMs", "Título do manuscrito", '<w:ind w:firstLine="0"/><w:jc w:val="center"/>', "")}
${st("SubtituloMs", "Subtítulo do manuscrito", '<w:ind w:firstLine="0"/><w:jc w:val="center"/>', semI ? '<w:u w:val="single"/>' : "<w:i/>")}
${st("AutorMs", "Autor do manuscrito", `<w:spacing w:before="${linha}" w:after="0"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>`, "")}
${st("Fim", "Fim", `<w:spacing w:before="${linha}" w:after="0"/><w:ind w:firstLine="0"/><w:jc w:val="center"/>`, "")}
<w:style w:type="paragraph" w:styleId="CabRod"><w:name w:val="header"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="left"/></w:pPr></w:style>
</w:styles>`;
    const numeracao = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:numbering xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:abstractNum w:abstractNumId="1"><w:multiLevelType w:val="hybridMultilevel"/>
<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2022"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${ind * 2}" w:hanging="${ind}"/></w:pPr></w:lvl>
<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="bullet"/><w:lvlText w:val="\u2013"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${ind * 3}" w:hanging="${ind}"/></w:pPr></w:lvl>
</w:abstractNum>
<w:abstractNum w:abstractNumId="2"><w:multiLevelType w:val="hybridMultilevel"/>
<w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/><w:lvlText w:val="%1."/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${ind * 2}" w:hanging="${ind}"/></w:pPr></w:lvl>
<w:lvl w:ilvl="1"><w:start w:val="1"/><w:numFmt w:val="lowerLetter"/><w:lvlText w:val="%2)"/><w:lvlJc w:val="left"/><w:pPr><w:ind w:left="${ind * 3}" w:hanging="${ind}"/></w:pPr></w:lvl>
</w:abstractNum>
<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num>
<w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>
</w:numbering>`;
    const ajustes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:settings xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:defaultTabStop w:val="720"/><w:characterSpacingControl w:val="doNotCompress"/><w:compat><w:compatSetting w:name="compatibilityMode" w:uri="http://schemas.microsoft.com/office/word" w:val="15"/></w:compat></w:settings>`;
    const agora = new Date().toISOString().replace(/\.\d+Z$/, "Z");
    const nucleo = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${x.ge(livro.title || "")}</dc:title><dc:creator>${x.ge(n.author || "")}</dc:creator><dc:language>${lang}</dc:language><dcterms:created xsi:type="dcterms:W3CDTF">${agora}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${agora}</dcterms:modified></cp:coreProperties>`;
    const arquivos = [
      { name: "[Content_Types].xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/settings.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.settings+xml"/><Override PartName="/word/numbering.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.numbering+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
      { name: "_rels/.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>` },
      { name: "word/_rels/document.xml.rels", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rIdSettings" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/settings" Target="settings.xml"/><Relationship Id="rIdNumbering" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/numbering" Target="numbering.xml"/></Relationships>` },
      { name: "word/document.xml", data: documento },
      { name: "word/styles.xml", data: estilos },
      { name: "word/settings.xml", data: ajustes },
      { name: "word/numbering.xml", data: numeracao },
      { name: "docProps/core.xml", data: nucleo },
      { name: "docProps/app.xml", data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Bonfyre</Application></Properties>` }
    ];
    anexarPartes(arquivos, fab);
    return x.Nr(window.EscImagem?.anexarDocx(arquivos) || arquivos);
  }

  /* ---------- A janela ---------- */

  function abrir() {
    const x = I();
    if (!x) return;
    const { c, Pe, k, me, j, J, oe } = x;
    const n = carregar(x);
    const palavras = x.Kr();
    const caps = x.Ee(x.Ye("manuscript")?.id).filter(z => z.meta?.include !== false).length;

    const cartoes = (lista, chave, aoMudar) => {
      const g = c("div", { class: "format-cards", role: "radiogroup" });
      const pinta = () => g.replaceChildren(...lista.map(([v, tit, txt, ico]) => c("button", {
        class: "format-card" + (n[chave] === v ? " on" : ""), type: "button", role: "radio", "aria-checked": String(n[chave] === v),
        onclick: () => { n[chave] = v; pinta(); aoMudar(); }
      }, k(ico), c("strong", null, tit), c("span", null, txt))));
      pinta();
      return g;
    };
    const ent = (chave, at = {}) => {
      const el = c("input", { value: n[chave] ?? "", ...at });
      el.addEventListener("input", () => { n[chave] = at.type === "number" ? parseFloat(el.value) : el.value; atualizar(); });
      return el;
    };
    const marca = (chave, rot) => {
      const el = c("input", { type: "checkbox", checked: !!n[chave] });
      el.addEventListener("change", () => { n[chave] = el.checked; atualizar(); });
      return c("label", { class: "check" }, el, rot);
    };
    const escolha = (chave, ops, conv = v => v) => {
      const el = c("select", null, ...ops.map(([v, t]) => c("option", { value: String(v) }, t)));
      el.value = String(n[chave]);
      el.addEventListener("change", () => { n[chave] = conv(el.value); atualizar(); });
      return el;
    };
    const area = (chave, at = {}) => {
      const el = c("textarea", { rows: at.rows || 2, placeholder: at.placeholder || "" });
      el.value = n[chave] || "";
      el.addEventListener("input", () => { n[chave] = el.value; atualizar(); });
      return el;
    };

    /* Modelo e formato */
    const modelos = cartoes([
      ["manuscrito", "Manuscrito padrão", "Para editoras, agentes e concursos: espaço duplo, Times ou Courier 12, folha de rosto com contato.", "doc"],
      ["livro", "Livro impresso", "Miolo do livro (KDP): cabeçalhos correntes, capítulo em página ímpar, versalete e capitular.", "book"],
      ["ebook", "E-book (EPUB)", "Para a KDP (Kindle) e outras lojas.", "file"]
    ], "modelo", () => { if (n.modelo === "ebook") n.format = "epub"; else if (n.format === "epub") n.format = "pdf"; mostrar(); atualizar(); });

    const fmtSel = c("div", { class: "seg exp-seg", role: "radiogroup", "aria-label": "Formato" });
    const pintaFmt = () => {
      const atual = n.modelo === "manuscrito" ? n.msFormato : n.format;
      fmtSel.replaceChildren(...[["pdf", "PDF (imprimir ou salvar)"], ["docx", "Word (.docx)"]].map(([v, t]) => c("button", {
        type: "button", class: "seg-btn" + (atual === v ? " on" : ""), role: "radio", "aria-checked": String(atual === v),
        onclick: () => { if (n.modelo === "manuscrito") n.msFormato = v; else n.format = v; pintaFmt(); mostrar(); }
      }, t)));
    };
    const blocoFmt = c("div", { class: "exp-fmt" }, c("span", { class: "field-label" }, "Formato"), fmtSel);

    /* Livro (comum) */
    const fsLivro = c("fieldset", null, c("legend", null, "Livro"),
      c("div", { class: "grid2" }, Pe("Título", ent("title")), Pe("Subtítulo (opcional)", ent("subtitle"))),
      c("div", { class: "grid3" }, Pe("Autor", ent("author")), Pe("Idioma", escolha("lang", x.J_)), c("div", { class: "so-livro-ebook" }, Pe("ISBN (opcional)", ent("isbn", { inputmode: "numeric" })))));

    /* Manuscrito */
    const fsRosto = c("fieldset", { class: "so-ms" }, c("legend", null, "Folha de rosto"),
      Pe("Nome e contato (canto superior esquerdo)", area("msContato", { rows: 4, placeholder: "Nome completo\nEndereço\nTelefone\nE-mail" }), "Se ficar em branco, vai só o nome do autor."),
      marca("msContagem", "Contagem de palavras no canto superior direito (arredondada)"));
    const fsTexto = c("fieldset", { class: "so-ms" }, c("legend", null, "Texto do manuscrito"),
      c("div", { class: "grid2" },
        Pe("Fonte", escolha("msFonte", [["times", "Times New Roman 12"], ["courier", "Courier 12"]])),
        Pe("Espaçamento", escolha("msEspaco", [["2", "Duplo"], ["1.5", "Um e meio"]], parseFloat))),
      c("div", { class: "grid2" },
        Pe("Papel", escolha("msPapel", [["a4", "A4 (21 × 29,7 cm)"], ["carta", "Carta (21,6 × 27,9 cm)"]])),
        Pe("Itálico", escolha("msItalico", [["manter", "Manter o itálico"], ["sublinhar", "Sublinhar no lugar do itálico"]]))),
      c("p", { class: "muted small" }, "Margens de 2,5 cm, parágrafos com recuo e texto alinhado à esquerda, sem hifenização. Cada capítulo começa numa página nova, a um terço da altura."));

    /* Capítulos (comum) */
    const sepOps = [["* * *", "* * *"], ["\u2022  \u2022  \u2022", "\u2022  \u2022  \u2022"], ["#", "#"], ["~", "~"], ["branco", "Uma linha em branco"]];
    const fsCaps = c("fieldset", null, c("legend", null, "Capítulos"),
      c("div", { class: "grid2" },
        Pe("Título de cada capítulo", escolha("headingStyle", [["numero-titulo", "Capítulo 1 + nome do capítulo"], ["titulo", "Só o nome do capítulo"], ["numero", "Só “Capítulo 1”"], ["so-numero-titulo", "1 + nome do capítulo"]])),
        Pe("Palavra antes do número", ent("chapterWord", { placeholder: "Capítulo" }))),
      marca("roman", "Números romanos (I, II, III…)"),
      c("div", { class: "nao-ms" }, Pe("Separador de cenas", escolha("sceneSep", sepOps))),
      c("div", { class: "so-ms" }, Pe("Separador de cenas", escolha("msSep", sepOps))),
      c("div", { class: "so-ms" }, marca("msFim", "Escrever “FIM” no final")),
      c("div", { class: "so-livro" }, marca("recto", "Capítulos sempre começam em página ímpar (à direita)")),
      c("p", { class: "muted small" }, "Cada pasta do Manuscrito vira um capítulo, e os documentos dentro dela viram cenas, separadas pelo sinal acima. Documentos soltos no Manuscrito viram capítulos de uma cena só. Para deixar algo de fora, desmarque “Entra na exportação do livro” na aba Geral do painel lateral."));

    /* Abertura do capítulo (livro) */
    const fsAbre = c("fieldset", { class: "so-livro" }, c("legend", null, "Abertura de capítulo"),
      c("div", { class: "grid2" },
        Pe("Primeiras palavras em versalete", escolha("versalete", [["0", "Não"], ["1", "A primeira palavra"], ["3", "As três primeiras"], ["5", "As cinco primeiras"]], v => +v)),
        Pe("Letra capitular", escolha("capitular", [["0", "Não"], ["2", "Em duas linhas"], ["3", "Em três linhas"]], v => +v))),
      c("p", { class: "muted small" }, "Versalete são as letras maiúsculas pequenas que abrem o primeiro parágrafo. A capitular fica de fora quando o parágrafo começa com travessão."));

    /* Páginas iniciais (livro e e-book) */
    const direitos = area("rights");
    const dedic = area("dedication", { placeholder: "Para…" });
    const fsInicio = c("fieldset", { class: "nao-ms" }, c("legend", null, "Páginas iniciais"),
      marca("titlePage", "Folha de rosto (título e autor)"), marca("copyrightPage", "Página de créditos"), c("div", { class: "indent" }, direitos),
      marca("dedicationOn", "Dedicatória"), c("div", { class: "indent" }, dedic),
      c("div", { class: "so-ebook" }, marca("toc", "Sumário com links para os capítulos (sem número de página)")));

    /* Cabeçalho e rodapé */
    const camposBox = c("div", { class: "exp-campos" });
    const exemplo = c("div", { class: "exp-exemplo" });
    const cabAtual = () => n.modelo === "manuscrito" ? n.cabMs : n.cabLivro;
    const modoSel = c("select");
    const espelhar = c("input", { type: "checkbox" });
    const abertura = c("select", null, c("option", { value: "numero" }, "Só o número da página"), c("option", { value: "nada" }, "Nada"), c("option", { value: "igual" }, "Igual às outras páginas"));
    let ultimoCampo = null;
    const campos = { topo: [], base: [] };
    for (const lado of ["topo", "base"]) for (let i = 0; i < 3; i++) {
      const el = c("input", { "data-sem-traducao": "" });
      el.addEventListener("focus", () => { ultimoCampo = el; });
      el.addEventListener("input", () => { cabAtual()[lado][i] = el.value; atualizar(); });
      campos[lado].push(el);
    }
    const fichas = c("div", { class: "exp-fichas" });
    const pintaFichas = () => {
      const nm = nomesAtuais();
      fichas.replaceChildren(c("span", { class: "muted small" }, "Campos:"), ...["titulo", "curto", "autor", "sobrenome", "capitulo", "pagina", "total", "data"].map(id => c("button", {
        type: "button", class: "chip exp-ficha", "data-sem-traducao": "",
        onmousedown: ev => ev.preventDefault(),
        onclick: () => {
          const el = ultimoCampo || campos.topo[1];
          const tok = "{" + nm[id] + "}";
          const a = el.selectionStart ?? el.value.length, z = el.selectionEnd ?? el.value.length;
          el.value = el.value.slice(0, a) + tok + el.value.slice(z);
          el.dispatchEvent(new Event("input"));
          el.focus();
          el.setSelectionRange(a + tok.length, a + tok.length);
        }
      }, "{" + nm[id] + "}")));
    };
    const pintaModo = () => {
      const ms = n.modelo === "manuscrito";
      const ops = ms
        ? [["padrao", "Padrão do manuscrito: Sobrenome / TÍTULO / página, no alto à direita"], ["numero", "Só o número da página"], ["nenhum", "Nenhum"], ["personalizado", "Personalizado…"]]
        : [["padrao", "Padrão do livro: título na página par, capítulo na ímpar, número embaixo"], ["numero", "Só o número da página, embaixo"], ["nenhum", "Nenhum"], ["personalizado", "Personalizado…"]];
      modoSel.replaceChildren(...ops.map(([v, t]) => c("option", { value: v }, t)));
      modoSel.value = cabAtual().modo;
      espelhar.checked = !!n.cabLivro.espelhar;
      abertura.value = n.cabLivro.abertura || "numero";
      for (const lado of ["topo", "base"]) campos[lado].forEach((el, i) => { el.value = traduzirCampos(cabAtual()[lado][i] || ""); });
      camposBox.hidden = cabAtual().modo !== "personalizado";
    };
    modoSel.addEventListener("change", () => {
      const cab = cabAtual();
      if (modoSel.value === "personalizado" && cab.modo !== "personalizado") {
        // começa do que estava valendo
        const lay = n.modelo === "manuscrito" ? layoutMs(cab) : layoutLivro(cab).impar;
        cab.topo = lay.topo.slice(); cab.base = lay.base.slice();
        if (n.modelo !== "manuscrito" && cab.modo === "padrao") { cab.topo = ["{título}", "", "{capítulo}"]; cab.espelhar = false; }
      }
      cab.modo = modoSel.value;
      pintaModo(); atualizar();
    });
    espelhar.addEventListener("change", () => { n.cabLivro.espelhar = espelhar.checked; atualizar(); });
    abertura.addEventListener("change", () => { n.cabLivro.abertura = abertura.value; atualizar(); });
    camposBox.append(
      c("div", { class: "exp-grade" },
        c("span", null), c("span", { class: "field-label" }, "Esquerda"), c("span", { class: "field-label" }, "Centro"), c("span", { class: "field-label" }, "Direita"),
        c("span", { class: "field-label" }, "Cabeçalho"), ...campos.topo,
        c("span", { class: "field-label" }, "Rodapé"), ...campos.base),
      fichas,
      c("div", { class: "so-livro" }, c("label", { class: "check" }, espelhar, "Nas páginas pares, trocar a esquerda pela direita (espelhado)")),
      c("div", { class: "so-livro" }, Pe("Na página de abertura de cada capítulo", abertura)));
    const msNomes = c("div", { class: "grid2 so-ms" },
      Pe("Sobrenome no cabeçalho", ent("msSobrenome", { placeholder: "" })),
      Pe("Título curto no cabeçalho", ent("msTituloCurto", { placeholder: "" })));
    const fsCab = c("fieldset", { class: "nao-ebook" }, c("legend", null, "Cabeçalho e rodapé"), Pe("O que aparece nas margens", modoSel), msNomes, camposBox, exemplo);

    /* Página do livro impresso (como antes) */
    const h = c("div", { class: "grid2" }, Pe("Largura (cm)", ent("customW", { type: "number", step: "0.1", min: 8 })), Pe("Altura (cm)", ent("customH", { type: "number", step: "0.1", min: 10 })));
    const mI = c("input", { type: "number", step: "0.1", min: 0, value: n.margins.inside });
    const mE = c("input", { type: "number", step: "0.1", min: 0, value: n.margins.outside });
    const mS = c("input", { type: "number", step: "0.1", min: 0, value: n.margins.top });
    const mF = c("input", { type: "number", step: "0.1", min: 0, value: n.margins.bottom });
    const auto = c("input", { type: "checkbox", checked: n.autoGutter });
    for (const [el, kk] of [[mI, "inside"], [mE, "outside"], [mS, "top"], [mF, "bottom"]]) el.addEventListener("input", () => {
      n.margins[kk] = parseFloat(el.value) || 0;
      if (kk === "inside") { n.autoGutter = false; auto.checked = false; }
      atualizar();
    });
    auto.addEventListener("change", () => { n.autoGutter = auto.checked; atualizar(); });
    const estimativa = c("div", { class: "estimate" });
    const tamanho = c("p", { class: "muted small" });
    const fsPagina = c("fieldset", { class: "so-livro" }, c("legend", null, "Página (impresso)"),
      Pe("Tamanho do livro", escolha("trim", x.wv.map(z => [z.id, z.label]))), h,
      c("div", { class: "grid2" },
        c("div", { class: "so-pdf" }, Pe("Fonte", escolha("printFont", [["garamond", "EB Garamond (vai junto no PDF)"], ["literata", "Literata (vai junto no PDF)"], ["georgia", "Georgia"], ["times", "Times New Roman"]]))),
        c("div", { class: "so-docx" }, Pe("Fonte no Word", escolha("docxFont", [["Garamond", "Garamond"], ["Georgia", "Georgia"], ["Times New Roman", "Times New Roman"], ["Palatino Linotype", "Palatino Linotype"], ["Book Antiqua", "Book Antiqua"]]), "Precisa estar instalada no computador que abrir o arquivo.")),
        c("div", { class: "grid2" },
          Pe("Corpo (pt)", escolha("size", [["10", "10"], ["10.5", "10,5"], ["11", "11"], ["11.5", "11,5"], ["12", "12"], ["13", "13"]], parseFloat)),
          Pe("Entrelinha", escolha("leading", [["1.2", "Justa (1,2)"], ["1.35", "Normal (1,35)"], ["1.5", "Folgada (1,5)"]], parseFloat)))),
      c("div", { class: "grid4" }, Pe("Interna (mm)", mI), Pe("Externa (mm)", mE), Pe("Superior (mm)", mS), Pe("Inferior (mm)", mF)),
      c("label", { class: "check" }, auto, "Ajustar a margem interna pela tabela da KDP"), estimativa, tamanho);

    /* Capa do EPUB */
    let capa = null;
    const capaNome = c("span", { class: "muted small" }, "Nenhuma imagem escolhida.");
    const capaArq = c("input", { type: "file", accept: "image/jpeg,image/png" });
    capaArq.addEventListener("change", async () => {
      const f = capaArq.files?.[0];
      if (!f) { capa = null; capaNome.textContent = "Nenhuma imagem escolhida."; return; }
      capa = { type: f.type === "image/png" ? "image/png" : "image/jpeg", data: new Uint8Array(await f.arrayBuffer()) };
      capaNome.textContent = f.name;
    });
    const fsCapa = c("fieldset", { class: "so-ebook" }, c("legend", null, "Capa dentro do EPUB (opcional)"), capaArq, capaNome,
      c("p", { class: "muted small" }, "Na KDP a capa do e-book também é enviada à parte, na tela de publicação."));

    const resumo = c("p", { class: "muted small exp-resumo" });
    const corpo = c("div", { class: "export exp-opcoes" },
      c("div", { class: "exp-passo" }, c("span", { class: "field-label" }, "Modelo"), modelos),
      blocoFmt, fsLivro, fsRosto, fsTexto, fsInicio, fsCaps, fsAbre, fsCab, fsPagina, fsCapa, resumo);

    function mostrar() {
      const m = n.modelo;
      const f = m === "manuscrito" ? n.msFormato : n.format;
      corpo.dataset.modelo = m;
      corpo.dataset.formato = f;
      blocoFmt.hidden = m === "ebook";
      pintaFmt(); pintaModo(); pintaFichas();
    }

    function atualizar() {
      // estimativa de páginas e margens da KDP (livro impresso)
      const z = x.bv(n);
      let est = x.X_(palavras, caps, n), faixa = x.aE(est);
      if (est > faixa.max * 0.9) faixa = x.aE(faixa.max + 1);
      if (n.autoGutter) { n.margins.inside = Math.round((faixa.mm + 6) * 10) / 10; mI.value = n.margins.inside; }
      const baixaI = n.margins.inside < faixa.mm, baixaE = n.margins.outside < x.rE;
      estimativa.replaceChildren(...[
        c("div", null, `Estimativa: cerca de ${oe(est)} páginas (${oe(palavras)} palavras). `, `Para ${faixa.label}, a KDP pede margem interna de pelo menos ${String(faixa.mm).replace(".", ",")} mm e externa de pelo menos ${String(x.rE).replace(".", ",")} mm.`),
        baixaI ? c("div", { class: "warn" }, k("warn"), "A margem interna está abaixo do mínimo da KDP para esse tamanho.") : null,
        baixaE ? c("div", { class: "warn" }, k("warn"), "A margem externa está abaixo do mínimo da KDP (6,4 mm).") : null,
        c("div", { class: "muted small" }, "A estimativa é aproximada: confira o número real de páginas no PDF. Se ele cair em outra faixa da tabela, ajuste a margem interna.")
      ].filter(Boolean));
      h.style.display = n.trim === "custom" ? "" : "none";
      tamanho.textContent = `Tamanho da página: ${(z.w * 2.54).toFixed(2).replace(".", ",")} × ${(z.h * 2.54).toFixed(2).replace(".", ",")} cm.`;
      // exemplo do cabeçalho
      const ctx = { ...ctxBase(n, { title: n.title || x.b.project.title }), capitulo: T("Nome do capítulo") };
      const txt = campos3 => campos3.map(cc => partes(cc, ctx).map(p => p.t !== undefined ? p.t : p.n === "pagina" ? "12" : "240").join("")).filter(Boolean).join("   ·   ");
      if (n.modelo === "manuscrito") {
        const lay = layoutMs(n.cabMs);
        const a = txt(lay.topo), b2 = txt(lay.base);
        exemplo.replaceChildren(c("span", { class: "muted small" }, "Exemplo:"), " ", c("span", { "data-sem-traducao": "" }, [a, b2].filter(Boolean).join("  |  ") || "—"));
      } else {
        const lay = layoutLivro(n.cabLivro);
        const par = txt(lay.par.topo), imp = txt(lay.impar.topo);
        exemplo.replaceChildren(c("span", { class: "muted small" }, "Exemplo:"), " ",
          c("span", null, "página par"), " ", c("span", { "data-sem-traducao": "" }, par || "—"), " · ",
          c("span", null, "página ímpar"), " ", c("span", { "data-sem-traducao": "" }, imp || "—"));
      }
      resumo.textContent = "";
    }

    mostrar(); atualizar();

    me({
      title: "Opções de exportação",
      wide: true,
      className: "export-modal",
      body: corpo,
      actions: [{ label: "Fechar" }, {
        label: "Gerar arquivo", primary: true,
        onClick: async (fechar, botao) => {
          botao.textContent = "Montando o livro…";
          try {
            await gerar(x, n, capa, fechar, botao);
          } catch (err) { J(err); }
          finally { botao.textContent = "Gerar arquivo"; }
          return false;
        }
      }]
    });
  }

  async function gerar(x, n, capa, fechar, botao) {
    await x.Y_(n);
    const livro = await x.nl({
      title: n.title || x.b.project.title, subtitle: n.subtitle, author: n.author, lang: n.lang, year: n.year,
      isbn: (n.isbn || "").trim(), rights: (n.rights || "").trim(),
      dedication: n.dedicationOn ? (n.dedication || "").trim() : "", uuid: x.b.project.settings?.uuid
    });
    const nome = x.Fa(livro.title);
    const palavras = x.oe(x.nv(livro));
    if (n.modelo === "manuscrito") {
      const ae = { ...n, dedication: false, trim: x.bv(n), toc: false, recto: false };
      if (n.msFormato === "docx") {
        await window.EscImagem?.prepararCache(livro);
        const blob = docxManuscrito(x, n, ae, livro);
        x.An(blob, nome + " (manuscrito).docx");
        botao.textContent = `Guardando ${x.Ie()}…`;
        await x.nE(blob, nome + " (manuscrito).docx", `Manuscrito em Word gerado: ${livro.chapters.length} capítulos, ${palavras} palavras.`);
      } else {
        fechar();
        await pdfManuscrito(x, n, ae, livro);
        x.j("Na janela de impressão, escolha “Salvar como PDF”, deixe as margens no padrão e desmarque “Cabeçalhos e rodapés”.", { timeout: 12e3 });
      }
      return;
    }
    const lay = layoutLivro(n.cabLivro);
    const ae = { ...n, dedication: n.dedicationOn, trim: x.bv(n), toc: n.toc && n.format === "epub", recto: !!n.recto && n.format === "docx" };
    if (n.format === "docx") {
      await window.EscImagem?.prepararCache(livro);
      const blob = x.ZT(livro, { ...ae, pageNumbers: false, __escx: { n, lay } });
      x.An(blob, nome + ".docx");
      botao.textContent = `Guardando ${x.Ie()}…`;
      await x.nE(blob, nome + ".docx", `Arquivo Word gerado: ${livro.chapters.length} capítulos, ${palavras} palavras.`);
    } else if (n.format === "epub") {
      await window.EscImagem?.prepararCache(livro);
      const blob = x.eE(livro, ae, capa);
      x.An(blob, nome + ".epub");
      botao.textContent = `Guardando ${x.Ie()}…`;
      await x.nE(blob, nome + ".epub", `EPUB gerado: ${livro.chapters.length} capítulos, ${palavras} palavras.`);
    } else {
      fechar();
      await pdfLivro(x, n, ae, livro);
      x.j("Na janela de impressão, escolha “Salvar como PDF”, deixe as margens no padrão e desmarque “Cabeçalhos e rodapés”.", { timeout: 12e3 });
    }
  }

  window.EscExportar = {
    abrir, ajustarDocx,
    // para os testes
    _partes: partes, _layoutLivro: layoutLivro, _layoutMs: layoutMs, _contagem: contagemTexto, _traduzir: traduzirCampos,
    _gerar: gerar, _carregar: () => carregar(I()), _docxManuscrito: (n, livro) => { const x = I(); return docxManuscrito(x, n, { ...n, trim: x.bv(n) }, livro); }
  };
})();
