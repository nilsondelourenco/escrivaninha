// Substituir em todo o projeto (1.14.0; ignorar acentos e abrir a partir da Pesquisa na 1.15.0): troca uma palavra ou nome em todos os textos do projeto,
// com prévia das ocorrências antes de trocar. O app chama window.EscSubstituir.abrir(api),
// e api traz as funções internas do Bonfyre (ver o fim de app.js).
(function () {
  "use strict";

  const RAIZ = { manuscript: "Manuscrito", characters: "Personagens", places: "Lugares", objects: "Objetos", ideas: "Ideias", research: "Pesquisa", trash: "Lixeira" };
  const CENA = [["goal", "Objetivo"], ["conflict", "Conflito"], ["outcome", "Desfecho"]];
  const TEM_TEXTO = ["text", "character", "place", "object"];
  const MAX_TRECHOS = 3;
  const num = (n) => Number(n || 0).toLocaleString("pt-BR");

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

  // ---------- Busca e troca (sem tela) ----------

  // Ignorar acentos (1.15.0): cada letra vira a lista das suas formas com acento ("e" acha é, ê, è…).
  let VARIANTES = null;
  function variantes() {
    if (VARIANTES) return VARIANTES;
    VARIANTES = new Map();
    const faixas = [[0xc0, 0x24f], [0x1e00, 0x1eff]];
    for (const [a, z] of faixas) for (let cp = a; cp <= z; cp++) {
      const ch = String.fromCodePoint(cp), d = ch.normalize("NFD");
      if (d.length < 2 || !/^[A-Za-z]$/.test(d[0]) || !/^\p{M}+$/u.test(d.slice(1))) continue;
      const base = d[0].toLowerCase();
      VARIANTES.set(base, (VARIANTES.get(base) || base + base.toUpperCase()) + ch);
    }
    return VARIANTES;
  }
  // Só as letras latinas perdem o acento (é → e, ç → c, ñ → n). Em japonês, か e が continuam diferentes.
  const semAcento = (s) => [...String(s)].map((ch) => { const d = ch.normalize("NFD"); return /^[A-Za-z]\p{M}+$/u.test(d) ? d[0] : ch; }).join("");
  // Em chinês e japonês não há espaço entre as palavras: "palavra inteira" não olha para esses vizinhos.
  const CJK = "\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}\\p{Script=Hangul}";
  const APOS = "'\u2019\u2018\u02bc"; // apóstrofo reto e curvo (l'homme, l’homme)
  const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function montarBusca(busca, { maiusculas = false, palavra = true, acentos = false, espacos = false } = {}) {
    let src;
    if (acentos) {
      const V = variantes();
      src = [...semAcento(busca)].map((ch) => {
        const lo = ch.toLowerCase();
        if (V.has(lo)) {
          let cls = V.get(lo);
          if (maiusculas) cls = [...cls].filter((x) => (ch === lo ? x === x.toLowerCase() : x === x.toUpperCase())).join("");
          return "[" + cls + "]\\p{M}*";
        }
        if (APOS.includes(ch)) return "[" + APOS + "]";
        return espacos && /\s/.test(ch) ? "\\s+" : escapar(ch);
      }).join("");
    } else src = espacos ? escapar(busca).replace(/\s+/g, "\\s+") : escapar(busca);
    if (espacos) src = src.replace(/(\\s\+)+/g, "\\s+");
    if (palavra) src = "(?<!(?![" + CJK + "])[\\p{L}\\p{N}_])" + src + "(?!(?![" + CJK + "])[\\p{L}\\p{N}_])";
    return new RegExp(src, "gu" + (maiusculas ? "" : "i"));
  }

  const letras = (s) => [...s].filter((ch) => /\p{L}/u.test(ch));

  // Sem "diferenciar maiúsculas": JOSÉ vira MARIA e José vira Maria (se a troca foi escrita em minúsculas).
  function ajustarCaixa(achado, novo, maiusculas) {
    if (maiusculas || !novo) return novo;
    const l = letras(achado);
    if (l.length > 1 && achado === achado.toUpperCase() && achado !== achado.toLowerCase()) return novo.toUpperCase();
    const p = l[0];
    if (p && p === p.toUpperCase() && p !== p.toLowerCase() && novo === novo.toLowerCase()) {
      const i = novo.search(/\p{L}/u);
      if (i >= 0) return novo.slice(0, i) + novo[i].toUpperCase() + novo.slice(i + 1);
    }
    return novo;
  }

  function trocarTexto(txt, re, novo, maiusculas) {
    let n = 0;
    re.lastIndex = 0;
    const out = String(txt).replace(re, (m) => { n++; return ajustarCaixa(m, novo, maiusculas); });
    return { out, n };
  }

  function contar(txt, re) {
    re.lastIndex = 0;
    let n = 0;
    while (re.exec(txt)) n++;
    return n;
  }

  function trechosDe(txt, re, lista) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(txt)) && lista.length < MAX_TRECHOS) {
      const a = Math.max(0, m.index - 40), z = Math.min(txt.length, m.index + m[0].length + 40);
      lista.push({ antes: (a > 0 ? "…" : "") + txt.slice(a, m.index), achado: m[0], depois: txt.slice(m.index + m[0].length, z) + (z < txt.length ? "…" : "") });
    }
    return lista;
  }

  // HTML do texto: troca só dentro do texto, nunca em marcas, atributos ou endereços de imagem.
  function nosDeTexto(html) {
    const t = document.createElement("template");
    t.innerHTML = html || "";
    const nos = [];
    const w = document.createTreeWalker(t.content, NodeFilter.SHOW_TEXT);
    for (let no = w.nextNode(); no; no = w.nextNode()) nos.push(no);
    return { t, nos };
  }

  // Conta nos pedaços de texto (como a troca faz) e tira os trechos do texto corrido de cada parágrafo.
  function analisarHtml(html, re) {
    const { t, nos } = nosDeTexto(html);
    let n = 0;
    for (const no of nos) n += contar(no.data, re);
    const trechos = [];
    if (n) {
      const blocos = t.content.querySelectorAll("p, div, li, h1, h2, h3, h4, h5, h6, blockquote, td, th");
      const textos = blocos.length ? [...blocos].filter((bl) => !bl.querySelector("p, div, li, blockquote, td")).map((bl) => bl.textContent) : [t.content.textContent];
      for (const tx of textos) {
        if (trechos.length >= MAX_TRECHOS) break;
        trechosDe(tx.replace(/\s+/g, " "), re, trechos);
      }
    }
    return { n, trechos };
  }

  function trocarHtml(html, re, novo, maiusculas) {
    const { t, nos } = nosDeTexto(html);
    let n = 0;
    for (const no of nos) {
      if (!contar(no.data, re)) continue;
      const r = trocarTexto(no.data, re, novo, maiusculas);
      n += r.n;
      no.data = r.out;
    }
    return { out: n ? t.innerHTML : html, n };
  }

  // Lista os lugares de um item que têm texto do projeto.
  // Cada lugar: { chave, rotulo, html?, valor } (valor é o texto atual).
  function lugaresDoItem(it, fichas) {
    const L = [];
    if (!it.special) L.push({ chave: "title", rotulo: "Título", valor: it.title || "" });
    if (TEM_TEXTO.includes(it.kind)) L.push({ chave: "content", rotulo: it.kind === "text" ? "Texto" : "Texto da ficha", html: true, valor: it.content || "" });
    L.push({ chave: "synopsis", rotulo: "Sinopse", valor: it.synopsis || "" });
    L.push({ chave: "notes", rotulo: "Notas", valor: it.notes || "" });
    const meta = it.meta || {};
    if (meta.fields && typeof meta.fields === "object") {
      const nomes = new Map((fichas?.[it.kind]?.fields || []).map((f) => [f[0], f[1]]));
      for (const [k, v] of Object.entries(meta.fields)) if (typeof v === "string") L.push({ chave: "fields." + k, rotulo: "Ficha: " + (nomes.get(k) || k), valor: v });
    }
    for (const [k, nome] of CENA) if (typeof meta[k] === "string") L.push({ chave: k, rotulo: "Ficha da cena: " + nome, valor: meta[k] });
    if (Array.isArray(meta.frames)) meta.frames.forEach((f, i) => { if (f && typeof f.txt === "string") L.push({ chave: "frames." + i, rotulo: `Storyboard, quadro ${i + 1}`, valor: f.txt }); });
    return L;
  }

  // Devolve o que mudar num item: { patch (item_update), content (ou null), n }.
  function planejarItem(it, chaves, re, novo, maiusculas) {
    const patch = {}, meta = it.meta || {};
    let content = null, n = 0, fields = null, frames = null;
    for (const lg of lugaresDoItem(it)) {
      if (!chaves.has(lg.chave)) continue;
      const r = lg.html ? trocarHtml(lg.valor, re, novo, maiusculas) : trocarTexto(lg.valor, re, novo, maiusculas);
      if (!r.n || r.out === lg.valor) continue;
      n += r.n;
      if (lg.chave === "content") content = r.out;
      else if (lg.chave.startsWith("fields.")) (fields ||= { ...meta.fields })[lg.chave.slice(7)] = r.out;
      else if (lg.chave.startsWith("frames.")) (frames ||= meta.frames.map((f) => ({ ...f })))[+lg.chave.slice(7)].txt = r.out;
      else if (CENA.some(([k]) => k === lg.chave)) (patch.meta ||= {})[lg.chave] = r.out;
      else patch[lg.chave] = r.out;
    }
    if (fields) (patch.meta ||= {}).fields = fields;
    if (frames) (patch.meta ||= {}).frames = frames;
    if ("title" in patch && !patch.title.trim()) delete patch.title; // título não pode ficar vazio
    return { patch, content, n };
  }

  function trocarBatidas(doc, ids, re, novo, maiusculas) {
    let n = 0;
    for (const bt of doc?.batidas || []) {
      for (const k of ["titulo", "texto"]) {
        if (!ids.has(bt.id + "." + k) || typeof bt[k] !== "string") continue;
        const r = trocarTexto(bt[k], re, novo, maiusculas);
        if (r.n) { n += r.n; bt[k] = r.out; }
      }
    }
    return n;
  }

  // ---------- Tela ----------

  function caminho(api, it) {
    const partes = [];
    let p = it.parent_id ? api.F(it.parent_id) : null, guarda = 0;
    while (p && guarda++ < 50) {
      partes.unshift(p.special ? RAIZ[p.special] || p.title : api.B(p));
      p = p.parent_id ? api.F(p.parent_id) : null;
    }
    return partes.join(" › ");
  }

  function linhaTrecho(t) {
    return el("div", { class: "subst-trecho" }, t.antes, el("mark", null, t.achado), t.depois);
  }

  function abrir(api, pre) {
    if (!api || !api.b?.project) return;
    const { b, X, Qe, me, He, j, J } = api;
    const pid = b.project.id;
    const podeEditar = api.le();

    const campoBusca = el("input", { type: "text", placeholder: "ex.: José", maxlength: 200, autofocus: true, "aria-label": "Procurar" });
    const campoTroca = el("input", { type: "text", placeholder: "ex.: Maria", maxlength: 200, "aria-label": "Trocar por" });
    const opMaiusc = el("input", { type: "checkbox" });
    const opPalavra = el("input", { type: "checkbox", checked: true });
    const opLixeira = el("input", { type: "checkbox" });
    const opAcentos = el("input", { type: "checkbox" });
    pre = pre || {};
    if (pre.busca) campoBusca.value = String(pre.busca).slice(0, 200);
    if ("maiusculas" in pre) opMaiusc.checked = !!pre.maiusculas;
    if ("palavra" in pre) opPalavra.checked = !!pre.palavra;
    if ("lixeira" in pre) opLixeira.checked = !!pre.lixeira;
    if ("acentos" in pre) opAcentos.checked = !!pre.acentos;
    const aceita = typeof pre.aceita === "function" ? pre.aceita : null; // vem da Pesquisa: só os lugares escolhidos lá
    const resumo = el("p", { class: "muted small subst-resumo", "aria-live": "polite" }, "Escreva o que procurar.");
    const lista = el("div", { class: "subst-lista" });
    const todos = el("button", { class: "link", type: "button", hidden: true }, "Desmarcar todos");

    const form = el("form", { class: "form subst-form", onsubmit: (e) => { e.preventDefault(); procurar(); } },
      el("div", { class: "subst-campos" },
        el("label", { class: "field" }, el("span", { class: "field-label" }, "Procurar"), campoBusca),
        el("label", { class: "field" }, el("span", { class: "field-label" }, "Trocar por"), campoTroca)),
      el("div", { class: "subst-opcoes" },
        el("label", { class: "check" }, opPalavra, el("span", null, "Só a palavra inteira (José não pega Josefa)")),
        el("label", { class: "check" }, opMaiusc, el("span", null, "Diferenciar maiúsculas e minúsculas")),
        el("label", { class: "check" }, opAcentos, el("span", null, "Ignorar acentos (voce acha você)")),
        el("label", { class: "check" }, opLixeira, el("span", null, "Procurar também na Lixeira"))),
      pre.nota ? el("p", { class: "help subst-nota" }, pre.nota) : null,
      el("p", { class: "help" }, "Procura nos textos das cenas e capítulos, nos títulos, sinopses e notas, nas fichas de personagens, lugares e objetos, na ficha da cena, no storyboard e no quadro de batidas. Sem diferenciar maiúsculas, JOSÉ vira MARIA e José vira Maria."),
      el("div", { class: "row gap subst-barra" }, el("button", { class: "btn", type: "submit" }, "Procurar"), resumo, todos),
      lista);

    let achados = []; // { tipo: "item"|"batidas", id, it?, chave, rotulo, n, caixa }
    let buscaFeita = null;
    let dados = null; // itens completos, lidos uma vez
    let batidas = null;
    let ocupado = false;

    const jan = me({
      title: "Substituir em todo o projeto",
      wide: true,
      className: "subst-modal",
      body: form,
      actions: [
        { label: "Fechar" },
        { label: "Substituir", primary: true, onClick: async (fechar) => { await substituir(fechar); setTimeout(atualizarBotao); return false; } },
      ],
    });
    const botaoTrocar = [...jan.el.querySelectorAll(".modal-foot .btn")].pop();
    botaoTrocar.disabled = true;

    function marcadas() {
      return achados.filter((a) => a.caixa.checked);
    }
    function atualizarBotao() {
      const sel = marcadas();
      const n = sel.reduce((s, a) => s + a.n, 0);
      botaoTrocar.disabled = !podeEditar || !n || ocupado || !mesmaBusca();
      botaoTrocar.textContent = n ? `Substituir ${num(n)} ${n === 1 ? "ocorrência" : "ocorrências"}` : "Substituir";
      todos.textContent = sel.length === achados.length ? "Desmarcar todos" : "Marcar todos";
    }
    function opcoes() {
      return { busca: campoBusca.value, troca: campoTroca.value, maiusculas: opMaiusc.checked, palavra: opPalavra.checked, lixeira: opLixeira.checked, acentos: opAcentos.checked };
    }
    function mesmaBusca() {
      const o = opcoes();
      return buscaFeita && o.busca === buscaFeita.busca && o.maiusculas === buscaFeita.maiusculas && o.palavra === buscaFeita.palavra && o.lixeira === buscaFeita.lixeira && o.acentos === buscaFeita.acentos;
    }
    for (const c of [campoBusca, opMaiusc, opPalavra, opLixeira, opAcentos]) c.addEventListener(c.type === "checkbox" ? "change" : "input", () => {
      if (buscaFeita && !mesmaBusca()) resumo.textContent = "Mudou a busca: toque em Procurar de novo.";
      atualizarBotao();
    });
    todos.addEventListener("click", () => {
      const marcar = marcadas().length !== achados.length;
      for (const a of achados) a.caixa.checked = marcar;
      atualizarBotao();
    });

    async function carregar() {
      if (dados) return dados;
      const ids = [...b.items.values()].filter((it) => it.kind !== "file" || it.title || it.synopsis).map((it) => it.id);
      const out = new Map();
      let i = 0;
      const trabalhador = async () => {
        while (i < ids.length) {
          const id = ids[i++];
          try { out.set(id, (await Qe("item", { id })).item); } catch (e) { console.warn("Substituir: não li", id, e); }
        }
      };
      await Promise.all(Array.from({ length: Math.min(6, ids.length) }, trabalhador));
      try { batidas = (await Qe("beats", { project_id: pid })).beats; } catch { batidas = null; }
      dados = out;
      return out;
    }

    async function procurar() {
      const o = opcoes();
      if (!o.busca.trim()) { resumo.textContent = "Escreva o que procurar."; return; }
      let re;
      try { re = montarBusca(o.busca, o); } catch { resumo.textContent = "Não consegui usar essa busca."; return; }
      resumo.textContent = "Procurando…";
      lista.replaceChildren();
      achados = [];
      await api.Lt(); // leva para o depósito o que ainda está sendo digitado
      dados = null;
      const itens = await carregar();
      const grupos = [];
      const ordem = [...b.items.values()].filter((it) => itens.has(it.id) && (o.lixeira || !api._n(it.id)));
      const raiz = (it) => api.Rt(it.id)?.special || "";
      const pesoRaiz = ["manuscript", "characters", "places", "objects", "ideas", "research", "trash"];
      ordem.sort((a, z) => pesoRaiz.indexOf(raiz(a)) - pesoRaiz.indexOf(raiz(z)) || caminho(api, a).localeCompare(caminho(api, z), "pt-BR") || (a.pos || 0) - (z.pos || 0));
      for (const meta of ordem) {
        if (aceita && !aceita("item", meta.id, null)) continue;
        const it = itens.get(meta.id);
        const linhas = [];
        for (const lg of lugaresDoItem(it, api.R_)) {
          if (aceita && !aceita("item", meta.id, lg.chave)) continue;
          const r = lg.html ? analisarHtml(lg.valor, re) : { n: contar(lg.valor, re), trechos: trechosDe(lg.valor.replace(/\s+/g, " "), re, []) };
          if (!r.n) continue;
          const caixa = el("input", { type: "checkbox", checked: true, onchange: atualizarBotao, disabled: !podeEditar });
          achados.push({ tipo: "item", id: it.id, chave: lg.chave, rotulo: lg.rotulo, n: r.n, caixa });
          linhas.push(el("label", { class: "subst-linha" }, caixa, el("span", { class: "subst-onde" }, el("strong", null, lg.rotulo), el("span", { class: "muted small" }, ` · ${r.n} ${r.n === 1 ? "vez" : "vezes"}`), ...r.trechos.map(linhaTrecho))));
        }
        if (linhas.length) grupos.push(el("section", { class: "subst-item" }, el("div", { class: "subst-item-cab" }, api.k(api.wo(meta)), el("span", { class: "subst-titulo" }, api.B(meta)), el("span", { class: "muted small" }, caminho(api, meta))), ...linhas));
      }
      const linhasB = [];
      for (const bt of batidas?.batidas || []) {
        for (const [k, nome] of [["titulo", "Título"], ["texto", "Texto"]]) {
          if (aceita && !aceita("batidas", bt.id, k)) continue;
          const v = typeof bt[k] === "string" ? bt[k] : "";
          const n = contar(v, re);
          if (!n) continue;
          const caixa = el("input", { type: "checkbox", checked: true, onchange: atualizarBotao, disabled: !podeEditar });
          achados.push({ tipo: "batidas", id: bt.id + "." + k, rotulo: nome, n, caixa });
          linhasB.push(el("label", { class: "subst-linha" }, caixa, el("span", { class: "subst-onde" }, el("strong", null, `${bt.titulo || "Batida"}: ${nome}`), el("span", { class: "muted small" }, ` · ${n} ${n === 1 ? "vez" : "vezes"}`), ...trechosDe(v.replace(/\s+/g, " "), re, []).map(linhaTrecho))));
        }
      }
      if (linhasB.length) grupos.push(el("section", { class: "subst-item" }, el("div", { class: "subst-item-cab" }, api.k("beats"), el("span", { class: "subst-titulo" }, "Quadro de batidas")), ...linhasB));

      buscaFeita = o;
      const total = achados.reduce((s, a) => s + a.n, 0);
      if (!total) {
        resumo.textContent = `Não achei “${o.busca}” no projeto.`;
        todos.hidden = true;
      } else {
        resumo.textContent = `${num(total)} ${total === 1 ? "ocorrência" : "ocorrências"} em ${achados.length} ${achados.length === 1 ? "lugar" : "lugares"}. Desmarque o que não quer trocar.`;
        todos.hidden = !podeEditar;
        lista.replaceChildren(...grupos);
      }
      if (!podeEditar && total) resumo.textContent += " (Você só pode ler este projeto.)";
      atualizarBotao();
    }

    async function substituir(fechar) {
      if (!mesmaBusca()) { await procurar(); return; }
      const o = buscaFeita, troca = campoTroca.value;
      const sel = marcadas();
      const total = sel.reduce((s, a) => s + a.n, 0);
      if (!total) return;
      const qtd = `${num(total)} ${total === 1 ? "ocorrência" : "ocorrências"}`;
      const texto = troca
        ? `Trocar ${qtd} de “${o.busca}” por “${troca}” em ${sel.length} ${sel.length === 1 ? "lugar" : "lugares"}?`
        : `Apagar ${qtd} de “${o.busca}” em ${sel.length} ${sel.length === 1 ? "lugar" : "lugares"}? A caixa “Trocar por” está vazia.`;
      const ok = await He(texto + "\n\nAntes de mudar, cada texto de cena ou ficha ganha um instantâneo (em Versões), para você poder voltar.", { title: troca ? "Confirmar a substituição" : "Apagar as ocorrências", ok: troca ? "Substituir" : "Apagar", danger: !troca });
      if (!ok) return;

      ocupado = true;
      atualizarBotao();
      const re = montarBusca(o.busca, o);
      const porItem = new Map();
      const idsBatidas = new Set();
      for (const a of sel) {
        if (a.tipo === "batidas") idsBatidas.add(a.id);
        else (porItem.get(a.id) || porItem.set(a.id, new Set()).get(a.id)).add(a.chave);
      }
      let trocas = 0, lugares = 0;
      const falhas = [];
      const mudados = [];
      const titulo = `Antes de trocar “${o.busca.slice(0, 60)}” por “${troca.slice(0, 60)}”`;
      let feitos = 0;
      try {
        await api.Lt();
        for (const [id, chaves] of porItem) {
          resumo.textContent = `Trocando… ${++feitos} de ${porItem.size}`;
          try {
            const it = (await X("item", { id })).item; // lido de novo, para não usar uma versão velha
            const plano = planejarItem(it, chaves, re, troca, o.maiusculas);
            if (!plano.n) continue;
            if (plano.content != null) {
              if (it.content) await X("snapshot_create", { item_id: id, title: titulo });
              const s = await X("save", { id, base_ver: it.ver, content: plano.content });
              mudados.push({ id, content: plano.content, ver: s.ver, words: s.words, notes: plano.patch.notes ?? it.notes });
            }
            if (Object.keys(plano.patch).length) { const r = await X("item_update", { id, ...plano.patch }); if (r?.item) api.xe(r.item); }
            trocas += plano.n;
            lugares++;
          } catch (e) {
            console.error(e);
            falhas.push(api.B(api.F(id)) || "um documento");
          }
        }
        if (idsBatidas.size) {
          try {
            const doc = (await Qe("beats", { project_id: pid })).beats;
            const n = trocarBatidas(doc, idsBatidas, re, troca, o.maiusculas);
            if (n) { await X("beats_save", { project_id: pid, beats: doc }); trocas += n; lugares++; }
          } catch (e) { console.error(e); falhas.push("o quadro de batidas"); }
        }
      } finally {
        ocupado = false;
      }
      // O texto aberto passa a mostrar a versão nova antes de a tela ser montada de novo.
      for (const m of mudados) {
        b.full.set(m.id, { content: m.content, notes: m.notes, ver: m.ver });
        api.xe({ id: m.id, ver: m.ver, words: m.words });
        api.D("content-replaced", { id: m.id, content: m.content, ver: m.ver });
      }
      fechar();
      if (falhas.length) J({ message: `Troquei ${num(trocas)} e não consegui mudar: ${falhas.slice(0, 5).join(", ")}${falhas.length > 5 ? "…" : ""}. Tente de novo.` });
      else j(trocas ? `Pronto: ${num(trocas)} ${trocas === 1 ? "troca" : "trocas"}.` : "Nada mudou: o texto já não tinha essas ocorrências.", { timeout: 6000 });
      if (trocas) api.gE();
    }

    setTimeout(() => campoBusca.focus(), 40);
    if (campoBusca.value.trim()) setTimeout(() => procurar(), 60);
  }

  window.EscSubstituir = { abrir, util: { montarBusca, semAcento, lugaresDoItem, RAIZ, caminho }, _teste: { montarBusca, ajustarCaixa, trocarTexto, trocarHtml, analisarHtml, lugaresDoItem, planejarItem, trocarBatidas } };
})();
