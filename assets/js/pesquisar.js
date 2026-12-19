// Pesquisar no projeto (1.15.0): só procura, sem trocar nada. Painel que fica aberto ao lado do texto,
// com lista de resultados, próxima/anterior e destaque das ocorrências na cena aberta.
// Usa as funções internas do Bonfyre (window.__escInterno e window.__escTela, ver app.js)
// e a lógica de busca e de lugares do Substituir (window.EscSubstituir.util).
(function () {
  "use strict";

  const LUGARES = [
    ["textos", "Texto das cenas e documentos"],
    ["titulos", "Títulos"],
    ["sinopses", "Sinopses"],
    ["notas", "Notas"],
    ["fichas", "Fichas (personagens, lugares, objetos e ficha da cena)"],
    ["comentarios", "Comentários"],
    ["storyboard", "Storyboard"],
    ["batidas", "Quadro de batidas"],
  ];
  const MODOS = [["frase", "Frase exata"], ["todas", "Todas as palavras"], ["qualquer", "Qualquer uma das palavras"]];
  const GUARDA = "esc:pesquisa:opcoes";
  const SEP = "\u0001"; // separa parágrafos no texto corrido: nada acha uma ocorrência que atravesse dois parágrafos
  const BLOCOS = new Set(["P", "DIV", "LI", "UL", "OL", "H1", "H2", "H3", "H4", "H5", "H6", "BLOCKQUOTE", "PRE", "TD", "TH", "TR", "TABLE", "SECTION", "ARTICLE", "FIGURE", "FIGCAPTION", "HR", "BR", "IMG"]);
  const TRECHOS_VISIVEIS = 4;
  const num = (n) => Number(n || 0).toLocaleString("pt-BR");
  const ehMac = /Mac|iPhone|iPad/.test(navigator.platform || "");
  const toque = () => window.matchMedia?.("(pointer: coarse)").matches;
  const estreito = () => window.matchMedia?.("(max-width: 760px)").matches;
  const temRealce = () => typeof Highlight === "function" && !!window.CSS?.highlights;
  const ATALHO = ehMac ? "\u2318\u21e7F" : "Ctrl+Shift+F";

  function el(tag, attrs, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k === "checked") n.checked = !!v;
      else if (k === "value") n.value = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const f of filhos.flat()) if (f != null && f !== false) n.append(f instanceof Node ? f : document.createTextNode(String(f)));
    return n;
  }

  // ---------- Busca (sem tela) ----------

  function padrao() {
    return { onde: "projeto", lixeira: false, lugares: Object.fromEntries(LUGARES.map(([k]) => [k, true])), palavra: false, maiusculas: false, acentos: true, modo: "frase", filtro: false };
  }
  function lerOpcoes() {
    const p = padrao();
    try {
      const o = JSON.parse(localStorage.getItem(GUARDA) || "{}");
      if (["cena", "pasta", "projeto"].includes(o.onde)) p.onde = o.onde;
      for (const k of ["lixeira", "palavra", "maiusculas", "acentos", "filtro"]) if (typeof o[k] === "boolean") p[k] = o[k];
      if (MODOS.some(([m]) => m === o.modo)) p.modo = o.modo;
      if (o.lugares && typeof o.lugares === "object") for (const [k] of LUGARES) if (typeof o.lugares[k] === "boolean") p.lugares[k] = o.lugares[k];
    } catch {}
    return p;
  }
  function guardarOpcoes(o) {
    try { localStorage.setItem(GUARDA, JSON.stringify(o)); } catch {}
  }

  function termosDe(q, modo) {
    const t = String(q || "").trim();
    if (!t) return [];
    if (modo === "frase") return [t];
    return [...new Set(t.split(/\s+/).filter(Boolean))];
  }

  // Uma expressão por termo; usa a mesma montagem do Substituir (palavra inteira, maiúsculas, acentos).
  function montar(q, o) {
    const util = window.EscSubstituir?.util;
    if (!util) throw new Error("Busca indisponível.");
    return termosDe(q, o.modo).map((t) => util.montarBusca(t, { maiusculas: o.maiusculas, palavra: o.palavra, acentos: o.acentos, espacos: true }));
  }

  // Ocorrências num texto: [{ ini, fim, t }] em ordem, sem sobreposição (t = qual termo achou).
  function achar(texto, res) {
    const out = [];
    res.forEach((re, t) => {
      re.lastIndex = 0;
      let m;
      while ((m = re.exec(texto))) {
        if (!m[0].length) { re.lastIndex++; continue; }
        out.push({ ini: m.index, fim: m.index + m[0].length, t });
      }
    });
    out.sort((a, z) => a.ini - z.ini || (z.fim - z.ini) - (a.fim - a.ini));
    const r = [];
    let fim = -1;
    for (const o of out) if (o.ini >= fim) { r.push(o); fim = o.fim; }
    return r;
  }

  // Texto corrido de um HTML (ou de um elemento vivo), com o mapa de volta para os nós de texto.
  function linear(raiz) {
    let texto = "";
    const pedacos = [];
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    for (let no = w.nextNode(); no; no = w.nextNode()) {
      if (no.nodeType === 1) {
        if (BLOCOS.has(no.tagName) && texto && !texto.endsWith(SEP)) texto += SEP;
        continue;
      }
      if (!no.data) continue;
      pedacos.push({ no, ini: texto.length });
      texto += no.data;
    }
    return { texto, pedacos };
  }
  function linearHtml(html) {
    const t = document.createElement("template");
    t.innerHTML = html || "";
    return linear(t.content);
  }
  function posicao(pedacos, idx, fim) {
    let a = 0, z = pedacos.length - 1, achado = -1;
    const alvo = fim ? idx - 1 : idx;
    while (a <= z) {
      const m = (a + z) >> 1;
      if (pedacos[m].ini <= alvo) { achado = m; a = m + 1; } else z = m - 1;
    }
    if (achado < 0) return null;
    const p = pedacos[achado];
    const off = Math.min(p.no.data.length, idx - p.ini);
    return { no: p.no, off };
  }
  function faixa(lin, oc) {
    const a = posicao(lin.pedacos, oc.ini, false), z = posicao(lin.pedacos, oc.fim, true);
    if (!a || !z) return null;
    const r = document.createRange();
    try { r.setStart(a.no, a.off); r.setEnd(z.no, z.off); } catch { return null; }
    return r;
  }

  const limpo = (s) => s.split(SEP).join(" ").replace(/\s+/g, " ");
  function trecho(texto, oc) {
    // o trecho fica dentro do parágrafo da ocorrência
    const pIni = texto.lastIndexOf(SEP, oc.ini - 1) + 1, pFimX = texto.indexOf(SEP, oc.fim), pFim = pFimX < 0 ? texto.length : pFimX;
    const a = Math.max(pIni, oc.ini - 45), z = Math.min(pFim, oc.fim + 45);
    return {
      antes: (a > pIni ? "…" : "") + limpo(texto.slice(a, oc.ini)).trimStart(),
      achado: limpo(texto.slice(oc.ini, oc.fim)),
      depois: limpo(texto.slice(oc.fim, z)).trimEnd() + (z < pFim ? "…" : ""),
      ctx: texto.slice(Math.max(0, oc.ini - 24), oc.ini) + "\u0002" + texto.slice(oc.fim, oc.fim + 24),
    };
  }

  // Qual caixa de "Em quê" cobre um lugar do Substituir.
  function grupoDe(chave, it) {
    if (chave === "content") return it.kind === "text" ? "textos" : "fichas";
    if (chave === "title") return "titulos";
    if (chave === "synopsis") return "sinopses";
    if (chave === "notes") return "notas";
    if (chave.startsWith("frames.")) return "storyboard";
    return "fichas"; // campos da ficha e ficha da cena (objetivo, conflito, desfecho)
  }

  // ---------- Painel ----------

  let painel = null;

  function abrir(pre) {
    const api = window.__escInterno?.();
    const tela = window.__escTela;
    if (!api?.b?.project || !tela || !window.EscSubstituir?.util) return;
    window.EscRevisao?.fechar?.(); // os dois painéis ficam no mesmo lugar
    if (painel && painel.pid === api.b.project.id && painel.el.isConnected) { painel.mostrar(pre); return; }
    painel?.fechar();
    painel = criar(api);
    painel.mostrar(pre);
  }

  function criar(api) {
    const { b, Qe, F, B, k, wo, _n } = api;
    const util = window.EscSubstituir.util;
    const pid = b.project.id;
    let o = lerOpcoes();

    const tela = () => (window.__escTela && window.__escTela.s?.isConnected ? window.__escTela : null);
    const corpoAberto = () => {
      const ed = document.querySelector(".ws-editor > .editor");
      const corpo = ed?.querySelector(".ed-body");
      return ed && corpo && tela()?.a.view === "editor" ? { id: ed.dataset.itemId, corpo, ed } : null;
    };
    const pastaAtual = () => {
      const t = tela();
      if (!t) return null;
      const cur = t.a.view === "cork" ? t.a.folderId : t.ke?.current || t.a.itemId || t.a.folderId;
      const it = cur && F(cur);
      if (!it) return null;
      return it.kind === "folder" ? it : (it.parent_id && F(it.parent_id)) || null;
    };
    const cenaAtual = () => {
      const t = tela();
      return t && t.a.view === "editor" && t.a.itemId && F(t.a.itemId) ? F(t.a.itemId) : null;
    };

    // --- Campos ---
    const campo = el("input", { type: "search", class: "pesq-campo", placeholder: "Procurar no projeto…", maxlength: 200, "aria-label": "Procurar", autocomplete: "off", spellcheck: "false" });
    const btProcurar = el("button", { class: "btn small primary", type: "submit" }, "Procurar");
    const btAnt = el("button", { class: "btn small", type: "button", title: "Anterior (Shift+Enter)", "aria-label": "Ocorrência anterior", disabled: true, onclick: () => passo(-1) }, "\u25B2");
    const btProx = el("button", { class: "btn small", type: "button", title: "Próxima (Enter)", "aria-label": "Próxima ocorrência", disabled: true, onclick: () => passo(1) }, "\u25BC");
    const contador = el("span", { class: "pesq-contador muted small", "aria-live": "polite" }, "");
    const resumo = el("p", { class: "pesq-resumo muted small", "aria-live": "polite" }, `Escreva o que procurar e toque em Procurar. Atalho: ${ATALHO}.`);
    const lista = el("div", { class: "pesq-lista" });
    const btSubst = api.le() ? el("button", { class: "btn small", type: "button", onclick: () => abrirSubstituir() }, "Substituir\u2026") : null;
    const btMin = el("button", { class: "icon-btn small pesq-min", type: "button", title: "Encolher ou abrir o painel", "aria-label": "Encolher ou abrir o painel", "aria-expanded": "true", onclick: () => encolher(!raiz.classList.contains("encolhido")) }, k("down"));
    const btFechar = el("button", { class: "icon-btn small", type: "button", title: "Fechar a pesquisa (Esc)", "aria-label": "Fechar a pesquisa", onclick: () => fechar() }, k("close"));

    const radios = {};
    const rotOnde = { cena: el("span"), pasta: el("span") };
    const linhaOnde = (v, rot) => {
      const r = el("input", { type: "radio", name: "pesq-onde-" + pid, value: v, checked: o.onde === v });
      r.addEventListener("change", () => { if (r.checked) mudou({ onde: v }); });
      radios[v] = r;
      return el("label", { class: "radio pesq-op" }, r, rot);
    };
    const opLixeira = el("input", { type: "checkbox", checked: o.lixeira, onchange: () => mudou({ lixeira: opLixeira.checked }) });
    const caixasLugar = {};
    const lugaresEl = LUGARES.map(([kk, rot]) => {
      const c = el("input", { type: "checkbox", checked: o.lugares[kk], onchange: () => mudou({ lugares: { ...o.lugares, [kk]: c.checked } }) });
      caixasLugar[kk] = c;
      return el("label", { class: "check pesq-op" }, c, el("span", null, rot));
    });
    const btTodosLugares = el("button", { class: "link small", type: "button", onclick: () => {
      const marcar = !LUGARES.every(([kk]) => o.lugares[kk]);
      for (const [kk] of LUGARES) caixasLugar[kk].checked = marcar;
      mudou({ lugares: Object.fromEntries(LUGARES.map(([kk]) => [kk, marcar])) });
    } }, "Marcar ou desmarcar todos");
    const opPalavra = el("input", { type: "checkbox", checked: o.palavra, onchange: () => mudou({ palavra: opPalavra.checked }) });
    const opMaiusc = el("input", { type: "checkbox", checked: o.maiusculas, onchange: () => mudou({ maiusculas: opMaiusc.checked }) });
    const opAcentos = el("input", { type: "checkbox", checked: o.acentos, onchange: () => mudou({ acentos: opAcentos.checked }) });
    const opModo = el("select", { "aria-label": "Como juntar as palavras" }, ...MODOS.map(([v, r]) => el("option", { value: v }, r)));
    opModo.value = o.modo;
    opModo.addEventListener("change", () => mudou({ modo: opModo.value }));
    const opFiltro = el("input", { type: "checkbox", checked: o.filtro, onchange: () => mudou({ filtro: opFiltro.checked }) });
    const filtroBarra = el("div", { class: "pesq-filtro" });

    const opcoesEl = el("details", { class: "pesq-opcoes" },
      el("summary", null, "Opções"),
      el("fieldset", { class: "pesq-grupo" }, el("legend", null, "Onde"),
        linhaOnde("cena", rotOnde.cena), linhaOnde("pasta", rotOnde.pasta), linhaOnde("projeto", el("span", null, "Projeto inteiro")),
        el("label", { class: "check pesq-op" }, opLixeira, el("span", null, "Incluir a Lixeira"))),
      el("fieldset", { class: "pesq-grupo" }, el("legend", null, "Em quê"), ...lugaresEl, btTodosLugares),
      el("fieldset", { class: "pesq-grupo" }, el("legend", null, "Como"),
        el("label", { class: "check pesq-op" }, opPalavra, el("span", null, "Só a palavra inteira (José não acha Josefa)")),
        el("label", { class: "check pesq-op" }, opMaiusc, el("span", null, "Diferenciar maiúsculas e minúsculas")),
        el("label", { class: "check pesq-op" }, opAcentos, el("span", null, "Ignorar acentos (voce acha você)")),
        el("label", { class: "field pesq-op" }, el("span", { class: "field-label" }, "Palavras"), opModo)),
      el("fieldset", { class: "pesq-grupo" }, el("legend", null, "Filtro de cenas"),
        el("label", { class: "check pesq-op" }, opFiltro, el("span", null, "Só nas cenas que passam no filtro de cenas")),
        filtroBarra));
    let abertas = null;
    try { abertas = JSON.parse(localStorage.getItem(GUARDA + ":abertas") || "null"); } catch {}
    opcoesEl.open = typeof abertas === "boolean" ? abertas && !estreito() : !estreito();
    opcoesEl.addEventListener("toggle", () => { try { localStorage.setItem(GUARDA + ":abertas", JSON.stringify(opcoesEl.open)); } catch {} });

    const form = el("form", { class: "pesq-form", role: "search", onsubmit: (e) => { e.preventDefault(); enter(false); } },
      el("div", { class: "pesq-linha" }, campo, btProcurar),
      el("div", { class: "pesq-linha pesq-nav" }, btAnt, btProx, contador, el("span", { class: "grow" }), btSubst));
    const raiz = el("aside", { class: "pesq-painel", "aria-label": "Pesquisar no projeto" },
      el("div", { class: "pesq-cab" }, k("search"), el("strong", { class: "grow" }, "Pesquisar no projeto"), btMin, btFechar),
      el("div", { class: "pesq-corpo" }, form, opcoesEl, resumo, lista));
    document.body.append(raiz);

    campo.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); enter(e.shiftKey); }
    });
    raiz.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); fechar(); }
    });
    campo.addEventListener("input", () => {
      if (feita && campo.value !== feita.q) resumo.textContent = "Mudou o texto: toque em Procurar (ou Enter).";
    });

    // --- Estado ---
    let dados = null; // { itens: Map id → item completo, batidas, comentarios: [] } da última leitura
    let feita = null; // { q, o } da última busca
    let res = null; // { grupos, ocs: [...] }
    let atual = -1;
    let geracao = 0;
    let navVez = 0;

    function atualizarOnde() {
      const cena = cenaAtual(), pasta = pastaAtual();
      rotOnde.cena.replaceChildren("Cena aberta", el("span", { class: "muted" }, cena ? ": " + B(cena) : " (nenhuma)"));
      rotOnde.pasta.replaceChildren("Pasta selecionada", el("span", { class: "muted" }, pasta ? ": " + (pasta.special ? util.RAIZ[pasta.special] || B(pasta) : B(pasta)) : " (nenhuma)"));
    }
    function montarFiltro() {
      filtroBarra.hidden = !o.filtro;
      if (!o.filtro) { filtroBarra.replaceChildren(); return; }
      const barra = api.VT(() => { montarFiltro(); if (feita) buscar(feita.q, false); });
      filtroBarra.replaceChildren(barra || el("span", { class: "muted small" }, "Nada para filtrar ainda."));
    }

    function mudou(parte) {
      o = { ...o, ...parte };
      guardarOpcoes(o);
      if ("filtro" in parte) montarFiltro();
      if (feita) buscar(feita.q, false);
    }

    function enter(voltar) {
      const q = campo.value;
      if (!q.trim()) { resumo.textContent = "Escreva o que procurar."; return; }
      if (!feita || q !== feita.q || !res) buscar(q, true);
      else passo(voltar ? -1 : 1);
    }

    // --- Leitura dos dados ---
    async function carregar(ids) {
      const out = new Map();
      let i = 0;
      const lista = [...ids];
      const trabalhador = async () => {
        while (i < lista.length) {
          const id = lista[i++];
          try { out.set(id, (await Qe("item", { id })).item); } catch (e) { console.warn("Pesquisar: não li", id, e); }
        }
      };
      await Promise.all(Array.from({ length: Math.min(6, lista.length) }, trabalhador));
      return out;
    }

    function noEscopo(meta, oo) {
      if (oo.onde === "cena") return !!cenaAtual() && meta.id === cenaAtual().id;
      const pastaNaLixeira = oo.onde === "pasta" && pastaAtual() && _n(pastaAtual().id);
      if (!oo.lixeira && !pastaNaLixeira && _n(meta.id)) return false;
      if (oo.onde === "pasta") {
        const pasta = pastaAtual();
        if (!pasta) return false;
        let p = meta, guarda = 0;
        while (p && guarda++ < 60) { if (p.id === pasta.id) return true; p = p.parent_id ? F(p.parent_id) : null; }
        return false;
      }
      return true;
    }
    function passaFiltro(meta, oo) {
      if (!oo.filtro) return true;
      return api.nh(meta) && api.GT(meta, api.pp());
    }
    const precisaLer = (oo) => oo.lugares.textos || oo.lugares.fichas || oo.lugares.notas || oo.lugares.storyboard;

    async function buscar(q, ler) {
      const g = ++geracao;
      const oo = { ...o };
      atualizarOnde();
      let res0;
      try { res0 = montar(q, oo); } catch { resumo.textContent = "Não consegui usar essa busca."; return; }
      if (!res0.length) { resumo.textContent = "Escreva o que procurar."; return; }
      if (oo.onde === "cena" && !cenaAtual()) { resumo.textContent = "Abra uma cena ou documento para procurar só nele, ou escolha outro lugar em Opções › Onde."; mostrar0(); return; }
      if (oo.onde === "pasta" && !pastaAtual()) { resumo.textContent = "Selecione uma pasta no fichário, ou escolha outro lugar em Opções › Onde."; mostrar0(); return; }
      if (!LUGARES.some(([kk]) => oo.lugares[kk])) { resumo.textContent = "Marque pelo menos um lugar em Opções › Em quê."; mostrar0(); return; }

      const metas = [...b.items.values()].filter((it) => (it.kind !== "file" || it.title || it.synopsis) && noEscopo(it, oo) && passaFiltro(it, oo));
      btProcurar.disabled = true;
      try {
        if (ler || !dados) {
          resumo.textContent = "Procurando…";
          await api.Lt(); // leva para o depósito o que ainda está sendo digitado
          const novos = { itens: new Map(), batidas: null, comentarios: [] };
          // Lê tudo o que a busca pode precisar, para que mudar as opções depois não precise ler de novo.
          const ids = [...b.items.values()].filter((it) => it.kind !== "file" || it.title || it.synopsis).map((it) => it.id);
          novos.itens = await carregar(ids);
          try { novos.batidas = (await Qe("beats", { project_id: pid })).beats; } catch { novos.batidas = null; }
          try { novos.comentarios = (await Qe("comments_project", { project_id: pid })).comments || []; } catch (e) { console.warn("Pesquisar: comentários", e); novos.comentarios = []; }
          if (g !== geracao) return;
          dados = novos;
        }
      } finally {
        btProcurar.disabled = false;
      }
      if (g !== geracao) return;

      const pesoRaiz = ["manuscript", "characters", "places", "objects", "ideas", "research", "trash"];
      const raizDe = (it) => api.Rt(it.id)?.special || "";
      metas.sort((a, z) => pesoRaiz.indexOf(raizDe(a)) - pesoRaiz.indexOf(raizDe(z)) || util.caminho(api, a).localeCompare(util.caminho(api, z), "pt-BR") || (a.pos || 0) - (z.pos || 0));
      const comPorItem = new Map();
      for (const c of dados.comentarios) (comPorItem.get(c.item_id) || comPorItem.set(c.item_id, []).get(c.item_id)).push(c);

      const grupos = [];
      const exigeTodas = oo.modo === "todas" && res0.length > 1;
      const conferir = (lugares) => {
        if (!lugares.length) return false;
        if (!exigeTodas) return true;
        const vistos = new Set();
        for (const l of lugares) for (const oc of l.ocs) vistos.add(oc.t);
        return vistos.size === res0.length;
      };
      for (const meta of metas) {
        const cheio = dados.itens.get(meta.id);
        if (!cheio && precisaLer(oo)) continue;
        // título, sinopse e ficha vêm do que está na tela agora; texto e notas, do que foi lido
        const it = { ...(cheio || {}), ...meta, content: cheio?.content || "", notes: b.full.get(meta.id)?.notes ?? cheio?.notes ?? "" };
        const lugares = [];
        for (const lg of util.lugaresDoItem(it, api.R_)) {
          const grupo = grupoDe(lg.chave, it);
          if (!oo.lugares[grupo]) continue;
          const texto = lg.html ? linearHtml(lg.valor).texto : String(lg.valor || "");
          const ocs = achar(texto, res0).map((x) => ({ ...x, ...trecho(texto, x) }));
          if (ocs.length) lugares.push({ chave: lg.chave, grupo, rotulo: lg.rotulo, valor: lg.valor, html: !!lg.html, ocs });
        }
        if (oo.lugares.comentarios) {
          for (const c of comPorItem.get(meta.id) || []) {
            const ocs = achar(c.body, res0).map((x) => ({ ...x, ...trecho(c.body, x) }));
            if (ocs.length) lugares.push({ chave: "comment:" + c.id, grupo: "comentarios", rotulo: c.resolved_at ? "Comentário resolvido" : "Comentário", valor: c.body, comentario: c, ocs });
          }
        }
        if (conferir(lugares)) grupos.push({ tipo: "item", id: meta.id, meta, lugares });
      }
      if (oo.lugares.batidas && oo.onde === "projeto" && !oo.filtro) {
        for (const bt of dados.batidas?.batidas || []) {
          const lugares = [];
          for (const [kk, nome] of [["titulo", "Nome"], ["texto", "Texto"]]) {
            const v = typeof bt[kk] === "string" ? bt[kk] : "";
            const ocs = achar(v, res0).map((x) => ({ ...x, ...trecho(v, x) }));
            if (ocs.length) lugares.push({ chave: kk, grupo: "batidas", rotulo: nome, valor: v, ocs });
          }
          if (conferir(lugares)) grupos.push({ tipo: "batida", id: bt.id, titulo: bt.titulo || "Batida", lugares });
        }
      }

      const ocs = [];
      for (const gr of grupos) for (const lg of gr.lugares) lg.ocs.forEach((oc, k2) => { oc.k = k2; oc.n = ocs.length; ocs.push({ gr, lg, oc }); });
      feita = { q, o: oo };
      res = { grupos, ocs, res0 };
      atual = -1;
      desenhar();
      atualizarRealce();
    }

    function mostrar0() {
      res = null;
      atual = -1;
      lista.replaceChildren();
      contador.textContent = "";
      btAnt.disabled = btProx.disabled = true;
      atualizarRealce();
    }

    function desenhar() {
      const total = res.ocs.length;
      btAnt.disabled = btProx.disabled = !total;
      const itens = res.grupos.length;
      const q = feita.q;
      if (!total) {
        resumo.textContent = `Não achei “${q}”${feita.o.onde === "cena" ? " nesta cena" : feita.o.onde === "pasta" ? " nesta pasta" : " no projeto"}.`;
        lista.replaceChildren();
        contador.textContent = "";
        return;
      }
      resumo.textContent = `${num(total)} ${total === 1 ? "ocorrência" : "ocorrências"} em ${num(itens)} ${itens === 1 ? "item" : "itens"}.`;
      const secoes = res.grupos.map((gr) => {
        const cab = gr.tipo === "item"
          ? el("div", { class: "pesq-item-cab" }, k(wo(gr.meta)), el("span", { class: "pesq-titulo" }, B(gr.meta)), el("span", { class: "muted small" }, util.caminho(api, gr.meta)))
          : el("div", { class: "pesq-item-cab" }, k("beats"), el("span", { class: "pesq-titulo" }, gr.titulo), el("span", { class: "muted small" }, "Quadro de batidas"));
        const n = gr.lugares.reduce((s, l) => s + l.ocs.length, 0);
        cab.append(el("span", { class: "pesq-n muted small" }, num(n)));
        const linhas = gr.lugares.map((lg) => {
          const botoes = lg.ocs.map((oc) => el("button", { class: "pesq-trecho", type: "button", "data-n": oc.n, onclick: () => irPara(oc.n, { focar: true }) },
            oc.antes, el("mark", null, oc.achado), oc.depois));
          const visiveis = botoes.slice(0, TRECHOS_VISIVEIS);
          const resto = botoes.slice(TRECHOS_VISIVEIS);
          const mais = resto.length ? el("button", { class: "link small", type: "button", onclick: () => { mais.replaceWith(...resto); } }, `mais ${num(resto.length)}…`) : null;
          return el("div", { class: "pesq-lugar" }, el("div", { class: "pesq-onde small" }, el("strong", null, lg.rotulo), el("span", { class: "muted" }, ` · ${num(lg.ocs.length)} ${lg.ocs.length === 1 ? "vez" : "vezes"}`)), ...visiveis, mais);
        });
        return el("section", { class: "pesq-item" }, cab, ...linhas);
      });
      lista.replaceChildren(...secoes);
      marcarAtual();
    }

    function marcarAtual() {
      const total = res?.ocs.length || 0;
      contador.textContent = total ? (atual >= 0 ? `${num(atual + 1)} de ${num(total)}` : `${num(total)}`) : "";
      for (const bt of lista.querySelectorAll(".pesq-trecho.atual")) bt.classList.remove("atual");
      if (atual < 0) return;
      let bt = lista.querySelector(`.pesq-trecho[data-n="${atual}"]`);
      if (!bt) { // escondido em "mais…": abre
        for (const l of lista.querySelectorAll(".pesq-lugar > .link")) l.click();
        bt = lista.querySelector(`.pesq-trecho[data-n="${atual}"]`);
      }
      if (bt) { bt.classList.add("atual"); bt.scrollIntoView({ block: "nearest" }); }
    }

    function passo(d) {
      if (!res?.ocs.length) return;
      const n = res.ocs.length;
      irPara(atual < 0 ? (d > 0 ? primeiraDepoisDoCursor() : n - 1) : (atual + d + n) % n, { focar: false });
    }
    // A primeira "Próxima" começa na cena aberta, se ela tiver ocorrências.
    function primeiraDepoisDoCursor() {
      const ab = corpoAberto();
      if (ab) { const i = res.ocs.findIndex((x) => x.gr.id === ab.id && x.lg.chave === "content"); if (i >= 0) return i; }
      return 0;
    }

    async function irPara(n, { focar = false } = {}) {
      if (!res?.ocs[n]) return;
      const vez = ++navVez; // um clique novo cancela o anterior que ainda esperava a tela
      const aguarda = async (fn) => { const r = await esperar(fn); return vez === navVez ? r : null; };
      atual = n;
      marcarAtual();
      const { gr, lg, oc } = res.ocs[n];
      const t = tela();
      if (!t) return;
      if (estreito()) encolher(true); // no celular, o painel encolhe para mostrar o texto
      const podeFocar = focar && !toque();
      try {
        if (gr.tipo === "batida") {
          t.N("beats");
          const card = await aguarda(() => document.querySelector(`.ws-beats .beat-card[data-id="${css(gr.id)}"]`));
          const alvo = card?.querySelector(lg.chave === "titulo" ? ".beat-title" : ".beat-text");
          if (alvo) mostrarCampo(alvo, oc, podeFocar);
          return;
        }
        const it = F(gr.id);
        if (!it) return;
        if (lg.chave === "content") {
          t.O(gr.id);
          const ab = await aguarda(() => { const x = corpoAberto(); return x && x.id === gr.id ? x : null; });
          if (!ab) return;
          atualizarRealce();
          const r = acharVivo(ab.corpo, oc);
          if (r) mostrarFaixa(ab, r, podeFocar);
          return;
        }
        if (lg.chave === "title") {
          t.O(gr.id);
          if (it.kind === "folder") { abrirLado(t, "geral"); return; }
          const tit = await aguarda(() => { const x = corpoAberto(); return x && x.id === gr.id ? x.ed.querySelector(".ed-title") : null; });
          if (tit) mostrarCampo(tit, oc, podeFocar);
          return;
        }
        if (lg.chave.startsWith("frames.")) {
          t.O(gr.id);
          t.N("board");
          const i = +lg.chave.slice(7);
          const cap = await aguarda(() => document.querySelectorAll(`.ws-board .sb-scene[data-id="${css(gr.id)}"] .sb-cap`)[i]);
          if (cap) mostrarCampo(cap, oc, podeFocar);
          return;
        }
        if (lg.chave.startsWith("fields.")) {
          t.O(gr.id);
          const f = await aguarda(() => { const x = corpoAberto(); return x && x.id === gr.id ? campoComValor(x.ed, lg.valor) : null; });
          if (f) mostrarCampo(f, oc, podeFocar);
          return;
        }
        if (lg.chave.startsWith("comment:")) {
          t.O(gr.id);
          abrirLado(t, "comentarios");
          const c = lg.comentario;
          const corpoC = await aguarda(() => {
            const lado = document.querySelector(".ws-side .insp-comments");
            if (!lado) return null;
            const achado = [...lado.querySelectorAll(".comment-body")].find((x) => x.textContent === c.body);
            if (achado) return achado;
            const resolvidos = lado.querySelector('label.check input[type="checkbox"]');
            if (c.resolved_at && resolvidos && !resolvidos.checked) { resolvidos.checked = true; resolvidos.dispatchEvent(new Event("change")); }
            return null;
          });
          if (corpoC) {
            const lin = linear(corpoC);
            const r = faixa(lin, oc);
            corpoC.closest(".comment")?.scrollIntoView({ block: "center" });
            piscar(corpoC.closest(".comment") || corpoC);
            if (r && temRealce()) CSS.highlights.set("esc-pesquisa-atual", new Highlight(r));
          }
          return;
        }
        // sinopse, notas, ficha da cena: painel lateral
        t.O(gr.id);
        const aba = ["goal", "conflict", "outcome"].includes(lg.chave) ? "cena" : "geral";
        abrirLado(t, aba);
        const f = await aguarda(() => campoComValor(document.querySelector(".ws-side"), lg.valor));
        if (f) mostrarCampo(f, oc, podeFocar);
      } catch (e) {
        console.warn("Pesquisar: não consegui ir até a ocorrência", e);
      }
    }

    function abrirLado(t, aba) {
      t.En(true);
      if (t.H?.tab !== aba) t.H?.tabbar?.select(aba);
      setTimeout(posicionar, 30);
    }

    // No computador, o painel fica à esquerda do painel lateral, para não cobrir sinopse, notas e comentários.
    function posicionar() {
      if (estreito()) { raiz.style.right = ""; return; }
      const lado = document.querySelector(".ws-side");
      const r = lado?.getBoundingClientRect();
      const aberto = r && r.width > 40 && r.left < innerWidth - 40 && getComputedStyle(lado).display !== "none" && getComputedStyle(lado).visibility !== "hidden";
      const dir = aberto && r.left > 460 ? innerWidth - r.left + 8 : 10;
      raiz.style.right = dir + "px";
    }

    function campoComValor(raizEl, valor) {
      if (!raizEl) return null;
      return [...raizEl.querySelectorAll("textarea, input:not([type]), input[type=text]")].find((x) => x.value === valor) || null;
    }

    function mostrarCampo(alvo, oc, focar) {
      alvo.scrollIntoView({ block: "center" });
      piscar(alvo);
      if ("value" in alvo && typeof alvo.setSelectionRange === "function") {
        if (focar) { try { alvo.focus({ preventScroll: true }); } catch {} }
        try { alvo.setSelectionRange(oc.ini, oc.fim); } catch {}
        if (alvo.tagName === "TEXTAREA" && alvo.scrollHeight > alvo.clientHeight) {
          const prop = oc.ini / Math.max(1, alvo.value.length);
          alvo.scrollTop = Math.max(0, prop * alvo.scrollHeight - alvo.clientHeight / 2);
        }
      } else {
        const r = faixa(linear(alvo), oc);
        if (r && temRealce()) CSS.highlights.set("esc-pesquisa-atual", new Highlight(r));
      }
    }

    function piscar(n) {
      n.classList.remove("pesq-piscar");
      void n.offsetWidth;
      n.classList.add("pesq-piscar");
      setTimeout(() => n.classList.remove("pesq-piscar"), 1600);
    }

    // No texto aberto: procura de novo (o texto pode ter mudado) e escolhe a mesma ocorrência,
    // pelo que vem antes e depois; se não achar igual, a de mesmo número.
    function acharVivo(corpo, oc) {
      const lin = linear(corpo);
      const vivos = achar(lin.texto, res.res0);
      if (!vivos.length) return null;
      let melhor = -1, dist = Infinity;
      vivos.forEach((v, i) => {
        const tv = trecho(lin.texto, v);
        if (tv.ctx === oc.ctx && Math.abs(i - oc.k) < dist) { melhor = i; dist = Math.abs(i - oc.k); }
      });
      if (melhor < 0) melhor = Math.min(oc.k, vivos.length - 1);
      return faixa(lin, vivos[melhor]);
    }

    function mostrarFaixa(ab, r, focar) {
      if (temRealce()) CSS.highlights.set("esc-pesquisa-atual", new Highlight(r));
      const sc = ab.corpo.closest(".ed-scroll") || ab.ed;
      if (typeof r.getBoundingClientRect === "function") {
        const rr = r.getBoundingClientRect(), rs = sc.getBoundingClientRect();
        const cobre = estreito() ? raiz.getBoundingClientRect().height : 0; // no celular o painel fica embaixo, por cima do texto
        const visivelFim = rs.bottom - cobre;
        if (rr.top < rs.top + 24 || rr.bottom > visivelFim - 24) sc.scrollTop += rr.top - rs.top - Math.max(40, (visivelFim - rs.top) / 3);
      }
      if (focar || !temRealce()) {
        const sel = getSelection();
        try {
          if (focar && ab.corpo.getAttribute("contenteditable") !== "true") focar = false; // só leitura: só marca
          if (focar) ab.corpo.focus({ preventScroll: true });
          sel.removeAllRanges();
          sel.addRange(r);
        } catch {}
      }
    }

    // --- Destaque de todas as ocorrências na cena aberta ---
    let ultimoCorpo = null, ultimoTam = -1, espera = null, ultimaOnde = "";
    function atualizarRealce() {
      if (!temRealce()) return;
      const ab = corpoAberto();
      CSS.highlights.delete("esc-pesquisa");
      ultimoCorpo = ab?.corpo || null;
      ultimoTam = ab ? ab.corpo.textContent.length : -1;
      if (!ab || !res?.res0?.length) { CSS.highlights.delete("esc-pesquisa-atual"); return; }
      const it = F(ab.id);
      if (!it) return;
      const grupo = it.kind === "text" ? "textos" : "fichas";
      if (!feita.o.lugares[grupo]) return;
      const lin = linear(ab.corpo);
      const faixas = achar(lin.texto, res.res0).map((x) => faixa(lin, x)).filter(Boolean);
      if (faixas.length) CSS.highlights.set("esc-pesquisa", new Highlight(...faixas));
    }
    const aoDigitar = (e) => {
      const ab = corpoAberto();
      if (!ab || !ab.corpo.contains(e.target)) return;
      clearTimeout(espera);
      espera = setTimeout(atualizarRealce, 250);
    };
    document.addEventListener("input", aoDigitar, true);
    const vigia = setInterval(() => {
      if (!tela() || tela().s.isConnected === false || window.__escInterno?.().b.project?.id !== pid) { fechar(); return; }
      posicionar();
      if (estreito()) folga();
      const chave = (cenaAtual()?.id || "") + "|" + (pastaAtual()?.id || "");
      if (chave !== ultimaOnde) { ultimaOnde = chave; atualizarOnde(); }
      const ab = corpoAberto();
      if ((ab?.corpo || null) !== ultimoCorpo || (ab && ab.corpo.textContent.length !== ultimoTam)) atualizarRealce();
    }, 600);

    // --- Substituir… com a mesma busca ---
    function abrirSubstituir() {
      const q = campo.value.trim() ? campo.value : feita?.q || "";
      const oo = feita && feita.q === q ? feita.o : o;
      const notas = [];
      if (oo.modo !== "frase") notas.push(`A pesquisa estava em “${MODOS.find(([m]) => m === oo.modo)[1]}”; o Substituir troca a frase inteira, como foi escrita.`);
      if (oo.lugares.comentarios) notas.push("Comentários não entram no Substituir.");
      if (oo.onde !== "projeto" || oo.filtro || LUGARES.some(([kk]) => !oo.lugares[kk])) notas.push("Só aparecem os lugares que a pesquisa cobria (onde, em quê e filtro).");
      const aceitaItem = (id, chave) => {
        if (feita && feita.q === q && res) {
          // só o que a pesquisa achou (mesmo escopo, lugares e filtro)
          return res.grupos.some((gr) => gr.tipo === "item" && gr.id === id && (chave == null || gr.lugares.some((l) => l.chave === chave)));
        }
        const meta = F(id);
        if (!meta || !noEscopo(meta, oo) || !passaFiltro(meta, oo)) return false;
        return chave == null || !!oo.lugares[grupoDe(chave, { ...meta })];
      };
      const aceita = (tipo, id, chave) => {
        if (tipo === "batidas") {
          if (!oo.lugares.batidas || oo.onde !== "projeto" || oo.filtro) return false;
          if (feita && feita.q === q && res && oo.modo === "frase") return res.grupos.some((gr) => gr.tipo === "batida" && gr.id === id && gr.lugares.some((l) => l.chave === chave));
          return true;
        }
        if (oo.modo !== "frase" || !feita || feita.q !== q) {
          // a busca do Substituir é outra: limita só por escopo, filtro e lugares
          const meta = F(id);
          if (!meta || !noEscopo(meta, oo) || !passaFiltro(meta, oo)) return false;
          return chave == null || !!oo.lugares[grupoDe(chave, meta)];
        }
        return aceitaItem(id, chave);
      };
      window.EscSubstituir.abrir(api, { busca: q.trim(), maiusculas: oo.maiusculas, palavra: oo.palavra, lixeira: oo.lixeira || oo.onde === "cena", acentos: oo.acentos, aceita, nota: notas.join(" ") || null });
    }

    function encolher(sim) {
      raiz.classList.toggle("encolhido", sim);
      btMin.setAttribute("aria-expanded", sim ? "false" : "true");
      folga();
    }
    // No celular, o texto ganha uma folga embaixo do tamanho do painel, para o fim da cena poder subir acima dele.
    function folga() {
      const h = estreito() && raiz.isConnected ? Math.round(raiz.getBoundingClientRect().height) : 0;
      document.documentElement.style.setProperty("--pesq-h", h + "px");
      document.documentElement.classList.toggle("pesq-aberto", h > 0);
    }

    function mostrar(pre) {
      atualizarOnde();
      montarFiltro();
      raiz.hidden = false;
      encolher(false);
      posicionar();
      const sel = typeof pre === "string" ? pre : textoSelecionado();
      if (sel) campo.value = sel;
      campo.focus();
      campo.select();
      if (sel && (!feita || sel !== feita.q)) buscar(sel, true);
    }

    function fechar() {
      clearInterval(vigia);
      document.removeEventListener("input", aoDigitar, true);
      if (temRealce()) { CSS.highlights.delete("esc-pesquisa"); CSS.highlights.delete("esc-pesquisa-atual"); }
      raiz.remove();
      document.documentElement.classList.remove("pesq-aberto");
      document.documentElement.style.removeProperty("--pesq-h");
      if (painel === api_) painel = null;
    }

    const api_ = { el: raiz, pid, mostrar, fechar, _teste: { buscar: (q, ler = true) => buscar(q, ler), get res() { return res; }, irPara, passo, get atual() { return atual; }, opcoes: () => o, mudou, abrirSubstituir } };
    return api_;
  }

  function textoSelecionado() {
    const s = getSelection?.();
    if (!s || s.isCollapsed || !s.rangeCount) return "";
    const n = s.anchorNode && (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement);
    if (!n?.closest?.(".ws-editor .ed-body")) return "";
    const t = s.toString();
    return t && t.length <= 120 && !/[\r\n]/.test(t) ? t.trim() : "";
  }

  function esperar(fn, ms = 5000) {
    return new Promise((ok) => {
      const t0 = Date.now();
      const tenta = () => {
        let r = null;
        try { r = fn(); } catch {}
        if (r) return ok(r);
        if (Date.now() - t0 > ms) return ok(null);
        setTimeout(tenta, 80);
      };
      tenta();
    });
  }
  const css = (s) => (window.CSS?.escape ? CSS.escape(s) : String(s).replace(/["\\]/g, "\\$&"));

  // Atalho: Ctrl+Shift+F (⌘⇧F no Mac). O Ctrl+F do navegador continua sendo dele.
  document.addEventListener("keydown", (e) => {
    if (e.defaultPrevented || e.altKey || !e.shiftKey || !(ehMac ? e.metaKey : e.ctrlKey) || (e.key || "").toLowerCase() !== "f") return;
    if (!window.__escTela || !window.__escInterno?.().b?.project) return;
    if (document.querySelector(".modal-back")) return; // com uma janela aberta, o atalho não faz nada
    e.preventDefault();
    abrir();
  });

  window.EscPesquisar = { abrir, fechar: () => painel?.fechar(), util: { linear, linearHtml, achar, faixa, SEP }, _teste: { achar, linear, linearHtml, termosDe, montar, trecho, grupoDe, painel: () => painel } };
})();
