// Ferramentas de revisão (1.17.0): ler em voz alta, repetições e pendências ("ver depois").
// Nada aqui muda o texto: as marcas são só destaques na tela (CSS Custom Highlight API).
// Usa as funções internas do Bonfyre (window.__escInterno e window.__escTela, ver app.js)
// e o texto corrido da Pesquisa (window.EscPesquisar.util).
(function () {
  "use strict";

  const LINGUAS = [
    ["pt", "Português do Brasil"], ["pt-pt", "Português europeu"], ["en", "English (inglês)"], ["es", "Español (espanhol)"], ["fr", "Français (francês)"],
    ["it", "Italiano"], ["de", "Deutsch (alemão)"], ["zh", "中文 (chinês)"], ["ja", "日本語 (japonês)"], ["ru", "Русский (russo)"],
  ];
  const NOME_LINGUA = { pt: "português", "pt-pt": "português europeu", ru: "russo", en: "inglês", es: "espanhol", fr: "francês", it: "italiano", de: "alemão", zh: "chinês", ja: "japonês" };
  const DISTANCIAS = [5, 10, 15, 20, 30, 50];
  const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
  const num = (n) => Number(n || 0).toLocaleString("pt-BR");
  const temRealce = () => typeof Highlight === "function" && !!window.CSS?.highlights;
  const estreito = () => window.matchMedia?.("(max-width: 760px)").matches;
  const U = () => window.EscPesquisar?.util;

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
  const ler = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k) || "null"); return v == null ? d : v; } catch { return d; } };
  const gravar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
  const api = () => window.__escInterno?.();
  const tela = () => (window.__escTela && window.__escTela.s?.isConnected ? window.__escTela : null);
  const pid = () => api()?.b?.project?.id || "";

  // O texto aberto no editor principal: { id, corpo, ed }
  function aberto() {
    const ed = document.querySelector(".ws-editor > .editor");
    const corpo = ed?.querySelector(".ed-body");
    return ed && corpo && tela()?.a.view === "editor" ? { id: ed.dataset.itemId, corpo, ed } : null;
  }

  function rolarAte(ab, r) {
    if (!r || typeof r.getBoundingClientRect !== "function") return;
    const sc = ab.corpo.closest(".ed-scroll") || ab.ed;
    const rr = r.getBoundingClientRect(), rs = sc.getBoundingClientRect();
    const p = document.querySelector(".pesq-painel");
    const cobre = estreito() && p ? p.getBoundingClientRect().height : 0;
    const fim = rs.bottom - cobre;
    if (rr.top < rs.top + 24 || rr.bottom > fim - 24) sc.scrollTop += rr.top - rs.top - Math.max(40, (fim - rs.top) / 3);
  }
  function realce(nome, faixas) {
    if (!temRealce()) return;
    if (faixas && faixas.length) CSS.highlights.set(nome, new Highlight(...faixas));
    else CSS.highlights.delete(nome);
  }
  const esperar = (fn, ms = 5000) => new Promise((ok) => {
    const t0 = Date.now();
    const tenta = () => { let r = null; try { r = fn(); } catch {} if (r) return ok(r); if (Date.now() - t0 > ms) return ok(null); setTimeout(tenta, 80); };
    tenta();
  });

  // ---------- Frases e palavras ----------

  function frases(texto, lingua) {
    const out = [];
    const SEP = U()?.SEP || "\u0001";
    let base = 0;
    const seg = typeof Intl?.Segmenter === "function" ? new Intl.Segmenter(lingua || "pt", { granularity: "sentence" }) : null;
    for (const par of texto.split(SEP)) {
      if (seg) {
        for (const s of seg.segment(par)) {
          const t = s.segment, a = t.search(/\S/);
          if (a < 0) continue;
          const z = t.replace(/\s+$/, "").length;
          out.push({ ini: base + s.index + a, fim: base + s.index + z, texto: t.slice(a, z) });
        }
      } else {
        const re = /[^.!?…。！？]+[.!?…。！？]*["»”’)]*\s*/gu;
        let m;
        while ((m = re.exec(par))) {
          const t = m[0], a = t.search(/\S/);
          if (a < 0) continue;
          const z = t.replace(/\s+$/, "").length;
          out.push({ ini: base + m.index + a, fim: base + m.index + z, texto: t.slice(a, z) });
        }
      }
      base += par.length + SEP.length;
    }
    return out;
  }

  function palavras(texto, lingua) {
    const out = [];
    if (typeof Intl?.Segmenter === "function") {
      const seg = new Intl.Segmenter(lingua || "pt", { granularity: "word" });
      for (const s of seg.segment(texto)) if (s.isWordLike) out.push({ w: s.segment, ini: s.index, fim: s.index + s.segment.length });
    } else {
      const re = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu;
      let m;
      while ((m = re.exec(texto))) out.push({ w: m[0], ini: m.index, fim: m.index + m[0].length });
    }
    return out;
  }
  const chave = (w) => w.toLocaleLowerCase().replace(/[’]/g, "'");
  function curta(w, min) {
    const n = [...w].length;
    return CJK.test(w) ? n < 2 : n <= min;
  }

  // A aba Comentários do painel lateral mostra as pendências: redesenha quando uma muda aqui.
  function refazerComentarios(id) {
    const h = tela()?.H;
    if (h && h.tab === "comentarios" && (!id || h.itemId === id)) h.render();
  }

  // ---------- Estado guardado ----------

  const opLeitura = () => ({ lingua: "pt", voz: "", velocidade: 1, ...ler("esc:leitura:" + pid(), {}) });
  const opRepet = () => ({ ligado: false, distancia: 15, minimo: 3, fichas: true, ...ler("esc:repeticoes:" + pid(), {}) });

  // ---------- Pendências (comentários marcados "ver depois") ----------

  let pendencias = []; // [{ id, item_id, quote, body, resolved_at, created_at }]
  let pendPid = "";
  async function lerPendencias() {
    const a = api();
    if (!a?.b?.project) return [];
    try {
      const r = await a.Qe("comments_project", { project_id: a.b.project.id });
      pendencias = (r.comments || []).filter((c) => c.pend);
      pendPid = a.b.project.id;
    } catch (e) { console.warn("Revisão: não li as pendências", e); }
    return pendencias;
  }

  function trechoAtual(corpo) {
    const s = getSelection();
    if (s.rangeCount && corpo.contains(s.anchorNode) && !s.isCollapsed) return s.toString().replace(/\s+/g, " ").trim().slice(0, 500);
    if (s.rangeCount && corpo.contains(s.anchorNode)) {
      let n = s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement;
      while (n && n !== corpo && !/^(P|DIV|LI|H[1-6]|BLOCKQUOTE)$/.test(n.tagName)) n = n.parentElement;
      if (n && n !== corpo) return n.textContent.replace(/\s+/g, " ").trim().slice(0, 300);
    }
    return "";
  }

  async function marcar() {
    const a = api(), ab = aberto();
    if (!a || !ab) { a?.j?.("Abra uma cena ou documento para marcar um trecho."); return; }
    const quote = trechoAtual(ab.corpo);
    if (!quote) { a.j("Selecione um trecho do texto (ou ponha o cursor num parágrafo) para marcar."); return; }
    const nota = el("input", { type: "text", maxlength: 300, placeholder: "ex.: conferir a data", "aria-label": "Nota" });
    const corpo = el("div", { class: "form" },
      el("p", { class: "rev-citacao" }, "“" + (quote.length > 220 ? quote.slice(0, 220) + "…" : quote) + "”"),
      el("label", { class: "field" }, el("span", { class: "field-label" }, "Nota (se quiser)"), nota),
      el("p", { class: "help" }, "Fica na lista de Pendências e na aba Comentários. Não muda o texto e não sai na exportação do livro."));
    let feito = false;
    const salvar = async (fechar) => {
      if (feito) return;
      feito = true;
      try {
        await a.X("comment_add", { item_id: ab.id, body: nota.value.trim() || "Ver depois", quote, pend: true });
        a.b.counts[ab.id] = (a.b.counts[ab.id] || 0) + 1;
        a.D("counts-changed");
        await lerPendencias();
        pintar(true);
        painel?.atualizar();
        refazerComentarios(ab.id);
        a.j("Marcado para ver depois.", { timeout: 3500 });
      } catch (e) { feito = false; a.J(e); return false; }
      fechar && fechar();
    };
    const jan = a.me({ title: "Ver depois", body: corpo, actions: [{ label: "Cancelar" }, { label: "Marcar", primary: true, onClick: async (fechar) => { await salvar(fechar); return false; } }] });
    nota.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); salvar(jan.close); } });
    setTimeout(() => nota.focus(), 40);
  }

  // ---------- Marcas no texto aberto (repetições e pendências) ----------

  let marcas = null; // { id, corpo, tam, rep: { porChave } }
  let foco = null; // palavra destacada a partir da lista
  function pintar(forcar) {
    const ab = aberto();
    if (!temRealce()) return;
    if (!ab) { realce("esc-repeticao"); realce("esc-repeticao-foco"); realce("esc-pendencia"); marcas = null; return; }
    const tam = ab.corpo.textContent.length;
    if (!forcar && marcas && marcas.corpo === ab.corpo && marcas.tam === tam) return;
    const u = U();
    if (!u) return;
    const lin = u.linear(ab.corpo);
    marcas = { id: ab.id, corpo: ab.corpo, tam, lin };
    // pendências
    if (pendPid !== pid()) { pendencias = []; pendPid = pid(); lerPendencias().then(() => pintar(true)); }
    const faixasP = [];
    for (const p of pendencias) {
      if (p.item_id !== ab.id || p.resolved_at || !p.quote) continue;
      const i = acharCitacao(lin.texto, p.quote);
      if (i) { const r = u.faixa(lin, i); if (r) faixasP.push(r); }
    }
    realce("esc-pendencia", faixasP);
    // repetições
    const o = opRepet();
    if (!o.ligado) { realce("esc-repeticao"); realce("esc-repeticao-foco"); return; }
    const an = analisar(lin.texto, o);
    marcas.rep = an;
    realce("esc-repeticao", an.perto.map((t) => u.faixa(lin, t)).filter(Boolean));
    if (foco) realce("esc-repeticao-foco", (an.porChave.get(foco) || []).map((t) => u.faixa(lin, t)).filter(Boolean));
    else realce("esc-repeticao-foco");
  }

  // A citação no texto corrido: igual, sem ligar para espaços repetidos.
  function acharCitacao(texto, quote) {
    const q = quote.replace(/\s+/g, " ").trim();
    if (!q) return null;
    const esc = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[\\s\\u0001]+");
    let re;
    try { re = new RegExp(esc, "u"); } catch { return null; }
    const m = re.exec(texto);
    return m ? { ini: m.index, fim: m.index + m[0].length } : null;
  }

  function excecoes(o) {
    const a = api();
    const set = new Set();
    for (const w of a?.b?.project?.settings?.revisao?.excecoes || []) set.add(chave(w));
    if (o.fichas && a) for (const kind of ["character", "place", "object"]) for (const it of a.to(kind)) for (const p of palavras(a.B(it), lingua())) set.add(chave(p.w));
    return set;
  }
  const lingua = () => opLeitura().lingua;

  function analisar(texto, o) {
    const exc = excecoes(o);
    const toks = palavras(texto, lingua()).filter((t) => !curta(t.w, o.minimo) && !exc.has(chave(t.w)) && !/^\p{N}+$/u.test(t.w));
    const porChave = new Map(), ultimo = new Map(), perto = new Set(), nPerto = new Map();
    toks.forEach((t, i) => {
      const k = chave(t.w);
      (porChave.get(k) || porChave.set(k, []).get(k)).push(t);
      if (ultimo.has(k) && i - ultimo.get(k) <= o.distancia) {
        const ant = toks[ultimo.get(k)];
        if (!perto.has(ant)) { perto.add(ant); nPerto.set(k, (nPerto.get(k) || 0) + 1); }
        perto.add(t); nPerto.set(k, (nPerto.get(k) || 0) + 1);
      }
      ultimo.set(k, i);
    });
    return { porChave, perto: [...perto], nPerto, total: toks.length };
  }

  // ---------- Painel ----------

  let painel = null;

  function abrir(aba) {
    const a = api();
    if (!a?.b?.project || !tela()) return;
    window.EscPesquisar?.fechar?.();
    if (painel && painel.pid === a.b.project.id && painel.el.isConnected) { painel.mostrar(aba); return; }
    painel?.fechar();
    painel = criar(a);
    painel.mostrar(aba);
  }

  function criar(a) {
    const { k } = a;
    const meuPid = a.b.project.id;
    const abas = {};
    const corpoAbas = {};
    const tabs = el("div", { class: "rev-abas", role: "tablist" });
    for (const [id, rot, ico] of [["ler", "Ler em voz alta", "play"], ["repet", "Repetições", "lines"], ["pend", "Pendências", "clock"]]) {
      const bt = el("button", { class: "rev-aba", type: "button", role: "tab", "aria-selected": "false", onclick: () => mostrar(id) }, k(ico), el("span", null, rot));
      abas[id] = bt;
      tabs.append(bt);
      corpoAbas[id] = el("div", { class: "rev-conteudo", role: "tabpanel", hidden: true });
    }
    const btMin = el("button", { class: "icon-btn small pesq-min", type: "button", title: "Encolher ou abrir o painel", "aria-label": "Encolher ou abrir o painel", onclick: () => raiz.classList.toggle("encolhido") }, k("down"));
    const btFechar = el("button", { class: "icon-btn small", type: "button", title: "Fechar (Esc)", "aria-label": "Fechar a revisão", onclick: () => fechar() }, k("close"));
    const raiz = el("aside", { class: "pesq-painel rev-painel", "aria-label": "Revisão" },
      el("div", { class: "pesq-cab" }, k("eye"), el("strong", { class: "grow" }, "Revisão"), btMin, btFechar),
      el("div", { class: "pesq-corpo" }, el("div", { class: "pesq-form" }, tabs), ...Object.values(corpoAbas)));
    document.body.append(raiz);
    raiz.addEventListener("keydown", (e) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); fechar(); } });
    let atual = null;

    // ===== Ler em voz alta =====
    const sint = window.speechSynthesis;
    const selLingua = el("select", { "aria-label": "Língua da voz" }, ...LINGUAS.map(([v, r]) => el("option", { value: v }, r)));
    const selVoz = el("select", { "aria-label": "Voz" });
    const velocidade = el("input", { type: "range", min: "0.6", max: "1.6", step: "0.1", "aria-label": "Velocidade" });
    const rotVel = el("span", { class: "muted small" });
    const aviso = el("p", { class: "rev-aviso", hidden: true });
    const btLer = el("button", { class: "btn small primary", type: "button", onclick: () => lerOuContinuar() }, k("play"), el("span", null, "Ler"));
    const btPausa = el("button", { class: "btn small", type: "button", disabled: true, onclick: () => pausar() }, k("pause"), el("span", null, "Pausar"));
    const btParar = el("button", { class: "btn small", type: "button", disabled: true, onclick: () => parar() }, "Parar");
    const estado = el("p", { class: "muted small", "aria-live": "polite" }, "Lê a cena aberta a partir do cursor (ou do começo), frase por frase.");
    corpoAbas.ler.append(
      el("div", { class: "rev-linha" }, btLer, btPausa, btParar),
      estado, aviso,
      el("label", { class: "field" }, el("span", { class: "field-label" }, "Língua"), selLingua),
      el("label", { class: "field" }, el("span", { class: "field-label" }, "Voz"), selVoz),
      el("label", { class: "field" }, el("span", { class: "field-label" }, "Velocidade ", rotVel), velocidade),
      el("p", { class: "help" }, "Usa as vozes que o próprio aparelho tem, então funciona sem internet quando a voz é do sistema. Cada aparelho tem as suas."));
    let ol = opLeitura();
    selLingua.value = ol.lingua;
    velocidade.value = String(ol.velocidade);
    rotVel.textContent = `(${String(ol.velocidade).replace(".", ",")}×)`;
    const guardarLeitura = () => { ol = { lingua: selLingua.value, voz: selVoz.value, velocidade: +velocidade.value }; gravar("esc:leitura:" + meuPid, ol); };
    function vozes() {
      const todas = sint?.getVoices?.() || [];
      const quer = selLingua.value;
      // "Português do Brasil" só mostra voz do Brasil; o português de Portugal tem a sua própria escolha.
      return todas.filter((v) => { const l = (v.lang || "").toLowerCase().replace("_", "-"); return quer === "pt" ? (l === "pt" || l.startsWith("pt-br")) : l.startsWith(quer); });
    }
    function encherVozes() {
      const vs = vozes();
      const quer = ol.voz;
      selVoz.replaceChildren(...vs.map((v) => el("option", { value: v.voiceURI || v.name }, `${v.name} (${v.lang})${v.localService === false ? " · pela internet" : ""}`)));
      if (vs.some((v) => (v.voiceURI || v.name) === quer)) selVoz.value = quer;
      else if (vs.length) {
        const pref = selLingua.value === "pt" ? vs.find((v) => /pt-BR/i.test(v.lang)) : null;
        selVoz.value = (pref || vs.find((v) => v.default) || vs[0]).voiceURI || vs[0].name;
      }
      selVoz.disabled = !vs.length;
      if (!sint) { aviso.hidden = false; aviso.textContent = "Este navegador não tem leitura em voz alta."; btLer.disabled = true; return; }
      btLer.disabled = !vs.length && !leitura;
      aviso.hidden = !!vs.length;
      if (!vs.length) aviso.textContent = `Este aparelho não tem voz em ${NOME_LINGUA[selLingua.value]}. Instale uma voz nessa língua nas configurações de fala (texto para voz) do sistema e abra o Bonfyre de novo, ou escolha outra língua.`;
    }
    selLingua.addEventListener("change", () => { guardarLeitura(); encherVozes(); guardarLeitura(); pintar(true); });
    selVoz.addEventListener("change", guardarLeitura);
    velocidade.addEventListener("input", () => { rotVel.textContent = `(${velocidade.value.replace(".", ",")}×)`; guardarLeitura(); });
    if (sint && "onvoiceschanged" in sint) sint.addEventListener?.("voiceschanged", encherVozes);
    let leitura = null; // { id, pos, vez, pausado }
    function atualizarBotoes() {
      const lendo = !!leitura && !leitura.pausado;
      btLer.querySelector("span").textContent = leitura?.pausado ? "Continuar" : "Ler";
      btLer.disabled = lendo || (!vozes().length);
      btPausa.disabled = !lendo;
      btParar.disabled = !leitura;
    }
    function inicioNoCursor(ab, lin) {
      const s = getSelection();
      if (!s.rangeCount || !ab.corpo.contains(s.anchorNode)) return 0;
      const r = s.getRangeAt(0);
      for (const p of lin.pedacos) if (p.no === r.startContainer) return p.ini + r.startOffset;
      return 0;
    }
    function lerOuContinuar() {
      const ab = aberto();
      if (!ab) { estado.textContent = "Abra uma cena ou documento para ouvir."; return; }
      if (leitura && leitura.pausado && leitura.id === ab.id) { leitura.pausado = false; falar(); return; }
      const lin = U().linear(ab.corpo);
      const ini = inicioNoCursor(ab, lin);
      const fs = frases(lin.texto, selLingua.value);
      const primeira = fs.find((f) => f.fim > ini) || fs[0];
      if (!primeira) { estado.textContent = "A cena está vazia."; return; }
      leitura = { id: ab.id, pos: primeira.ini, vez: 0, pausado: false };
      falar();
    }
    function falar() {
      if (!leitura) return;
      const ab = aberto();
      if (!ab || ab.id !== leitura.id) { parar("Você saiu da cena; a leitura parou."); return; }
      const lin = U().linear(ab.corpo);
      const fs = frases(lin.texto, selLingua.value);
      const f = fs.find((x) => x.ini >= leitura.pos);
      if (!f) { parar("Fim da cena."); return; }
      const vez = ++leitura.vez;
      const r = U().faixa(lin, f);
      realce("esc-leitura", r ? [r] : []);
      rolarAte(ab, r);
      const n = fs.indexOf(f) + 1;
      estado.textContent = `Lendo a frase ${num(n)} de ${num(fs.length)}.`;
      const u = new SpeechSynthesisUtterance(f.texto);
      const v = vozes().find((x) => (x.voiceURI || x.name) === selVoz.value);
      if (v) { u.voice = v; u.lang = v.lang; } else u.lang = selLingua.value;
      u.rate = +velocidade.value || 1;
      u.onend = () => {
        if (!leitura || leitura.vez !== vez || leitura.pausado) return;
        leitura.pos = f.fim;
        falar();
      };
      u.onerror = (e) => {
        if (!leitura || leitura.vez !== vez || leitura.pausado) return;
        if (e?.error === "interrupted" || e?.error === "canceled") return;
        parar("A voz parou com um erro (" + (e?.error || "desconhecido") + ").");
      };
      sint.cancel();
      sint.speak(u);
      atualizarBotoes();
    }
    function pausar() {
      if (!leitura) return;
      leitura.pausado = true;
      leitura.vez++;
      sint.cancel(); // pausar de verdade falha em alguns aparelhos: para e retoma da mesma frase
      estado.textContent = "Pausado. Toque em Continuar para seguir desta frase.";
      atualizarBotoes();
    }
    function parar(msg) {
      if (leitura) { leitura.vez++; leitura = null; }
      try { sint?.cancel(); } catch {}
      realce("esc-leitura");
      estado.textContent = typeof msg === "string" ? msg : "Parado.";
      atualizarBotoes();
    }

    // ===== Repetições =====
    let or = opRepet();
    const opLigado = el("input", { type: "checkbox", checked: or.ligado });
    const selDist = el("select", { "aria-label": "Distância" }, ...DISTANCIAS.map((d) => el("option", { value: d }, `${d} palavras`)));
    selDist.value = String(or.distancia);
    const selMin = el("select", { "aria-label": "Tamanho mínimo" }, ...[2, 3, 4, 5].map((d) => el("option", { value: d }, `${d} letras ou menos`)));
    selMin.value = String(or.minimo);
    const opFichas = el("input", { type: "checkbox", checked: or.fichas });
    const selEscopo = el("select", { "aria-label": "Mais usadas em" }, el("option", { value: "cena" }, "na cena aberta"), el("option", { value: "capitulo" }, "no capítulo (a pasta da cena)"));
    const excArea = el("textarea", { rows: 3, placeholder: "uma por linha ou separadas por vírgula", "aria-label": "Exceções", disabled: !a.le() });
    const btExc = a.le() ? el("button", { class: "btn small", type: "button", onclick: () => salvarExcecoes() }, "Guardar exceções") : null;
    const listaRep = el("div", { class: "rev-lista" });
    const resumoRep = el("p", { class: "muted small", "aria-live": "polite" });
    corpoAbas.repet.append(
      el("label", { class: "check" }, opLigado, el("span", null, "Marcar repetições na cena aberta")),
      el("p", { class: "help" }, "Marca a mesma palavra repetida perto. Não muda o texto; desligue quando quiser."),
      el("div", { class: "grid2" },
        el("label", { class: "field" }, el("span", { class: "field-label" }, "Perto é até"), selDist),
        el("label", { class: "field" }, el("span", { class: "field-label" }, "Ignorar palavras com"), selMin)),
      el("label", { class: "check" }, opFichas, el("span", null, "Ignorar os nomes das fichas (personagens, lugares e objetos)")),
      el("label", { class: "field" }, el("span", { class: "field-label" }, "Outras exceções deste projeto"), excArea),
      btExc,
      el("div", { class: "rev-linha" }, el("strong", null, "Mais usadas"), selEscopo),
      resumoRep, listaRep);
    const guardarRep = () => { or = { ligado: opLigado.checked, distancia: +selDist.value, minimo: +selMin.value, fichas: opFichas.checked }; gravar("esc:repeticoes:" + meuPid, or); pintar(true); listarRepeticoes(); };
    for (const c of [opLigado, selDist, selMin, opFichas]) c.addEventListener("change", guardarRep);
    selEscopo.addEventListener("change", () => listarRepeticoes());
    function encherExcecoes() { excArea.value = (a.b.project.settings?.revisao?.excecoes || []).join("\n"); }
    async function salvarExcecoes() {
      const lista = [...new Set(excArea.value.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean))].slice(0, 1000);
      try {
        const r = await a.X("project_update", { id: meuPid, settings: { revisao: { excecoes: lista } } });
        if (r?.project) a.b.project = r.project;
        a.j("Exceções guardadas neste projeto.", { timeout: 3000 });
        pintar(true);
        listarRepeticoes();
      } catch (e) { a.J(e); }
    }
    let geracaoRep = 0;
    async function listarRepeticoes() {
      const g = ++geracaoRep;
      const ab = aberto();
      const o = opRepet();
      if (!ab) { resumoRep.textContent = "Abra uma cena para ver as palavras mais usadas."; listaRep.replaceChildren(); return; }
      let texto = U().linear(ab.corpo).texto;
      let onde = "na cena";
      if (selEscopo.value === "capitulo") {
        const it = a.F(ab.id);
        const pasta = it?.parent_id && a.F(it.parent_id);
        if (pasta) {
          onde = "em “" + a.B(pasta) + "”";
          resumoRep.textContent = "Lendo o capítulo…";
          const ids = [];
          const desce = (id) => { for (const f of a.Ee(id)) { if (f.kind === "text") ids.push(f.id); if (f.kind === "folder") desce(f.id); } };
          desce(pasta.id);
          const partes = [];
          for (const id of ids) {
            if (id === ab.id) { partes.push(texto); continue; }
            try { partes.push(U().linearHtml((await a.Qe("item", { id })).item.content || "").texto); } catch {}
          }
          if (g !== geracaoRep) return;
          texto = partes.join(U().SEP);
        }
      }
      const an = analisar(texto, o);
      const top = [...an.porChave.entries()].map(([kk, ts]) => ({ kk, n: ts.length, perto: an.nPerto.get(kk) || 0, w: ts[0].w })).filter((x) => x.n > 1).sort((x, z) => z.n - x.n || z.perto - x.perto).slice(0, 25);
      resumoRep.textContent = an.total ? `${num(an.total)} palavras contadas ${onde}; ${num(an.perto.length)} marcadas por estarem perto de outra igual.` : "Nada para contar.";
      listaRep.replaceChildren(...top.map((x) => el("button", { class: "rev-palavra" + (foco === x.kk ? " atual" : ""), type: "button", title: "Destacar esta palavra na cena aberta", onclick: () => { foco = foco === x.kk ? null : x.kk; pintar(true); listarRepeticoes(); } },
        el("span", { class: "rev-w" }, x.kk), el("span", { class: "muted small" }, `${num(x.n)}×` + (x.perto ? ` · ${num(x.perto)} perto` : "")))));
    }

    // ===== Pendências =====
    const opResolvidas = el("input", { type: "checkbox" });
    const listaPend = el("div", { class: "rev-lista rev-pend" });
    const resumoPend = el("p", { class: "muted small", "aria-live": "polite" });
    const btMarcar = el("button", { class: "btn small primary", type: "button", onmousedown: (e) => e.preventDefault(), onclick: () => marcar() }, k("clock"), el("span", null, "Marcar o trecho selecionado"));
    corpoAbas.pend.append(
      el("div", { class: "rev-linha" }, btMarcar),
      el("p", { class: "help" }, "Também pelo relógio na barra do texto. A pendência fica com o trecho e não sai na exportação do livro."),
      el("label", { class: "check" }, opResolvidas, el("span", null, "Mostrar as resolvidas")),
      resumoPend, listaPend);
    opResolvidas.addEventListener("change", () => desenharPendencias());
    async function atualizarPendencias() { resumoPend.textContent = "Lendo…"; await lerPendencias(); desenharPendencias(); pintar(true); }
    function desenharPendencias() {
      const abertas = pendencias.filter((p) => !p.resolved_at);
      const lista = pendencias.filter((p) => opResolvidas.checked || !p.resolved_at).filter((p) => a.F(p.item_id));
      resumoPend.textContent = pendencias.length ? `${num(abertas.length)} ${abertas.length === 1 ? "pendência aberta" : "pendências abertas"}${pendencias.length > abertas.length ? `, ${num(pendencias.length - abertas.length)} resolvida(s)` : ""}.` : "Nenhuma pendência ainda.";
      const porItem = new Map();
      for (const p of lista) (porItem.get(p.item_id) || porItem.set(p.item_id, []).get(p.item_id)).push(p);
      const ordem = [...porItem.keys()].sort((x, z) => (a.F(x)?.pos || 0) - (a.F(z)?.pos || 0));
      listaPend.replaceChildren(...ordem.map((id) => {
        const it = a.F(id);
        return el("section", { class: "pesq-item" },
          el("div", { class: "pesq-item-cab" }, k(a.wo(it)), el("span", { class: "pesq-titulo" }, a.B(it))),
          ...porItem.get(id).sort((x, z) => (x.created_at || 0) - (z.created_at || 0)).map((p) => {
            const caixa = el("input", { type: "checkbox", checked: !!p.resolved_at, "aria-label": "Resolvida", onchange: () => resolver(p, caixa.checked) });
            return el("div", { class: "rev-pend-linha" + (p.resolved_at ? " resolvida" : "") },
              el("label", { class: "check", title: "Resolvida" }, caixa),
              el("button", { class: "pesq-trecho", type: "button", onclick: () => irPara(p) },
                p.quote ? el("span", { class: "rev-citacao" }, "“" + (p.quote.length > 160 ? p.quote.slice(0, 160) + "…" : p.quote) + "”") : null,
                p.body && p.body !== "Ver depois" ? el("span", { class: "rev-nota" }, p.body) : null,
                el("span", { class: "muted small" }, a.fo(p.created_at))),
              el("button", { class: "icon-btn small", type: "button", title: "Apagar a pendência", "aria-label": "Apagar a pendência", onclick: () => apagar(p) }, k("trash")));
          }));
      }));
    }
    async function resolver(p, sim) {
      try {
        await a.X("comment_update", { id: p.id, resolved: sim });
        a.b.counts[p.item_id] = Math.max(0, (a.b.counts[p.item_id] || 0) + (sim ? -1 : 1));
        a.D("counts-changed");
      } catch (e) {
        try { await a.Qe("comments", { item_id: p.item_id }); await a.X("comment_update", { id: p.id, resolved: sim }); a.b.counts[p.item_id] = Math.max(0, (a.b.counts[p.item_id] || 0) + (sim ? -1 : 1)); a.D("counts-changed"); } catch (e2) { a.J(e2); }
      }
      await atualizarPendencias();
      refazerComentarios(p.item_id);
    }
    async function apagar(p) {
      if (!await a.He("Apagar esta pendência? O texto não muda.", { title: "Apagar pendência", ok: "Apagar", danger: true })) return;
      try {
        try { await a.X("comment_delete", { id: p.id }); } catch { await a.Qe("comments", { item_id: p.item_id }); await a.X("comment_delete", { id: p.id }); }
        if (!p.resolved_at) { a.b.counts[p.item_id] = Math.max(0, (a.b.counts[p.item_id] || 0) - 1); a.D("counts-changed"); }
      } catch (e) { a.J(e); }
      await atualizarPendencias();
      refazerComentarios(p.item_id);
    }
    async function irPara(p) {
      const t = tela();
      if (!t || !a.F(p.item_id)) return;
      if (estreito()) raiz.classList.add("encolhido");
      t.O(p.item_id);
      const ab = await esperar(() => { const x = aberto(); return x && x.id === p.item_id ? x : null; });
      if (!ab) return;
      const lin = U().linear(ab.corpo);
      const i = p.quote ? acharCitacao(lin.texto, p.quote) : null;
      if (!i) { a.j(p.quote ? "Não achei mais esse trecho no texto: ele mudou. A pendência continua na lista." : "Esta pendência não tem trecho marcado."); return; }
      const r = U().faixa(lin, i);
      realce("esc-pendencia-atual", r ? [r] : []);
      rolarAte(ab, r);
      setTimeout(() => realce("esc-pendencia-atual"), 2500);
    }

    function mostrar(aba) {
      raiz.hidden = false;
      raiz.classList.remove("encolhido");
      aba = aba && abas[aba] ? aba : atual || "ler";
      atual = aba;
      for (const [id, bt] of Object.entries(abas)) {
        bt.classList.toggle("on", id === aba);
        bt.setAttribute("aria-selected", id === aba ? "true" : "false");
        corpoAbas[id].hidden = id !== aba;
      }
      if (aba === "ler") encherVozes();
      if (aba === "repet") { encherExcecoes(); listarRepeticoes(); }
      if (aba === "pend") atualizarPendencias();
      posicionar();
    }
    function posicionar() {
      if (estreito()) { raiz.style.right = ""; return; }
      const lado = document.querySelector(".ws-side");
      const r = lado?.getBoundingClientRect();
      const ab = r && r.width > 40 && r.left < innerWidth - 40 && getComputedStyle(lado).display !== "none";
      raiz.style.right = (ab && r.left > 460 ? innerWidth - r.left + 8 : 10) + "px";
    }
    const vigia = setInterval(() => {
      if (!tela() || pid() !== meuPid) { fechar(); return; }
      posicionar();
      if (leitura && aberto()?.id !== leitura.id) parar("Você saiu da cena; a leitura parou.");
    }, 700);
    function fechar() {
      clearInterval(vigia);
      parar();
      sint?.removeEventListener?.("voiceschanged", encherVozes);
      raiz.remove();
      if (painel === obj) painel = null;
    }
    const obj = { el: raiz, pid: meuPid, mostrar, fechar, atualizar: () => { if (atual === "pend") desenharPendencias(); if (atual === "repet") listarRepeticoes(); }, _teste: { get leitura() { return leitura; }, lerOuContinuar, pausar, parar, listarRepeticoes, atualizarPendencias, irPara, salvarExcecoes } };
    return obj;
  }

  // Vigia geral: mantém as marcas (repetições ligadas e pendências) em dia na cena aberta, com o painel aberto ou não.
  let espera = null;
  document.addEventListener("input", (e) => {
    const ab = aberto();
    if (!ab || !ab.corpo.contains(e.target)) return;
    clearTimeout(espera);
    espera = setTimeout(() => { pintar(true); painel?.atualizar(); }, 400);
  }, true);
  let ultimoProjeto = "";
  setInterval(() => {
    if (!tela()) { if (marcas) { realce("esc-repeticao"); realce("esc-repeticao-foco"); realce("esc-pendencia"); marcas = null; } return; }
    if (pid() !== ultimoProjeto) { ultimoProjeto = pid(); foco = null; lerPendencias().then(() => pintar(true)); }
    pintar(false);
  }, 700);
  // Comentários mudaram (aba Comentários, outro aparelho): relê as pendências.
  let ligado = false;
  setInterval(() => {
    const a = api();
    if (ligado || !a?.q) return;
    ligado = true;
    a.q("counts-changed", () => { lerPendencias().then(() => { pintar(true); painel?.atualizar(); }); });
  }, 500);

  window.EscRevisao = { abrir, fechar: () => painel?.fechar(), marcar, _teste: { frases, palavras, analisar, acharCitacao, painel: () => painel, pendencias: () => pendencias } };
})();
