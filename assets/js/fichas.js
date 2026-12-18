// Imagem das fichas (personagem, lugar, objeto): ampliar com zoom e colar com Ctrl+V.
// O app.minificado chama window.EscFicha.ampliar(img, abrirJanela) e window.EscFicha.registrar(...).
(function () {
  const ZOOM_MAX = 8;
  const PASSO = 1.25;

  function el(tag, attrs, ...filhos) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const f of filhos) if (f != null) n.append(f);
    return n;
  }

  // ---------- Parte A: visualização ampliada ----------

  // origem: o <img> da ficha. abrirJanela: a função me() do app (fecha com Esc, clique fora e ✕).
  function ampliar(origem, abrirJanela) {
    if (!origem || !origem.src || typeof abrirJanela !== "function") return null;
    const titulo = origem.getAttribute("alt") || "Imagem";
    const img = el("img", { class: "zoom-img", src: origem.currentSrc || origem.src, alt: titulo, draggable: "false" });
    const palco = el("div", { class: "zoom-palco" }, img);
    const rotulo = el("span", { class: "zoom-nivel", "aria-live": "polite" }, "Ajustada");
    const menos = el("button", { class: "btn small", type: "button", title: "Afastar (tecla −)", "aria-label": "Afastar" }, "−");
    const mais = el("button", { class: "btn small", type: "button", title: "Aproximar (tecla +)", "aria-label": "Aproximar" }, "+");
    const ajustar = el("button", { class: "btn small ghost", type: "button", title: "Voltar ao tamanho da janela (tecla 0)" }, "Ajustar");
    const dica = el("span", { class: "muted small zoom-dica" }, "Roda do mouse ou pinça para aproximar. Arraste para mover. Duplo clique alterna.");
    const barra = el("div", { class: "zoom-barra" }, menos, rotulo, mais, ajustar, dica);
    const corpo = el("div", { class: "zoom-corpo" }, palco, barra);

    const jan = abrirJanela({ title: titulo, body: corpo, wide: true, className: "img-zoom" });
    if (!jan) return null;

    let z = 1, tx = 0, ty = 0;

    function limitar() {
      const w = img.offsetWidth * z, h = img.offsetHeight * z;
      const W = palco.clientWidth, H = palco.clientHeight;
      const mx = Math.max(0, (w - W) / 2), my = Math.max(0, (h - H) / 2);
      tx = Math.min(mx, Math.max(-mx, tx));
      ty = Math.min(my, Math.max(-my, ty));
    }
    function aplicar() {
      if (z <= 1.0001) { z = 1; tx = 0; ty = 0; }
      limitar();
      img.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`;
      palco.classList.toggle("ampliada", z > 1);
      rotulo.textContent = z === 1 ? "Ajustada" : Math.round(z * 100) + "%";
      menos.disabled = z === 1;
      mais.disabled = z >= ZOOM_MAX;
    }
    // Muda o zoom mantendo parado o ponto (px, py) da tela; sem ponto, usa o centro.
    function zoomPara(novo, px, py) {
      novo = Math.min(ZOOM_MAX, Math.max(1, novo));
      const r = palco.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const ox = (px ?? cx) - cx, oy = (py ?? cy) - cy;
      tx = ox - (ox - tx) * (novo / z);
      ty = oy - (oy - ty) * (novo / z);
      z = novo;
      aplicar();
    }

    menos.addEventListener("click", () => zoomPara(z / PASSO));
    mais.addEventListener("click", () => zoomPara(z * PASSO));
    ajustar.addEventListener("click", () => zoomPara(1));

    palco.addEventListener("wheel", (e) => {
      e.preventDefault();
      const d = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomPara(z * Math.exp(-d * 0.0015), e.clientX, e.clientY);
    }, { passive: false });

    palco.addEventListener("dblclick", (e) => {
      e.preventDefault();
      zoomPara(z > 1 ? 1 : 2.5, e.clientX, e.clientY);
    });

    // Arrastar (um dedo ou mouse) e pinça (dois dedos).
    const toques = new Map();
    let arrastou = false, pinca = null, ini = null, noFundo = false;
    palco.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      palco.setPointerCapture?.(e.pointerId);
      toques.set(e.pointerId, { x: e.clientX, y: e.clientY });
      arrastou = false;
      noFundo = e.target === palco && toques.size === 1;
      ini = { x: e.clientX, y: e.clientY };
      if (toques.size === 2) {
        const [a, b] = [...toques.values()];
        pinca = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z };
      }
    });
    palco.addEventListener("pointermove", (e) => {
      const ant = toques.get(e.pointerId);
      if (!ant) return;
      const atual = { x: e.clientX, y: e.clientY };
      toques.set(e.pointerId, atual);
      if (ini && Math.hypot(atual.x - ini.x, atual.y - ini.y) > 4) arrastou = true;
      if (toques.size >= 2 && pinca) {
        const [a, b] = [...toques.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        zoomPara(pinca.z * (d / pinca.d), (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (z > 1) {
        tx += atual.x - ant.x;
        ty += atual.y - ant.y;
        aplicar();
      }
    });
    const soltar = (e) => {
      toques.delete(e.pointerId);
      if (toques.size < 2) pinca = null;
    };
    palco.addEventListener("pointerup", (e) => {
      const foiClique = !arrastou && toques.size === 1;
      soltar(e);
      // Clique no fundo, fora da imagem, fecha (como clicar fora da janela).
      if (foiClique && noFundo && z === 1) jan.close();
    });
    palco.addEventListener("pointercancel", soltar);

    jan.el.addEventListener("keydown", (e) => {
      if (e.target.closest?.("input, textarea")) return;
      if (e.key === "+" || e.key === "=") { e.preventDefault(); zoomPara(z * PASSO); }
      else if (e.key === "-" || e.key === "_") { e.preventDefault(); zoomPara(z / PASSO); }
      else if (e.key === "0") { e.preventDefault(); zoomPara(1); }
    });

    const recalc = () => aplicar();
    img.addEventListener("load", recalc);
    window.addEventListener("resize", recalc);
    const obs = new MutationObserver(() => {
      if (!jan.el.isConnected) { window.removeEventListener("resize", recalc); obs.disconnect(); }
    });
    obs.observe(document.body, { childList: true });
    aplicar();
    return jan;
  }

  // ---------- Parte B: colar imagem com Ctrl+V na ficha ----------

  const fichas = new Set();   // { el, principal, pode(), receber(file) }
  let ultimaClicada = null;
  let mouse = null;
  let instalado = false;

  function pareceImagem(f) {
    if (!f) return false;
    if (window.EscImagem?.pareceImagem) return window.EscImagem.pareceImagem(f);
    return /^image\//.test(f.type || "");
  }

  function imagensDaArea(dt) {
    const lista = [], vistos = new Set();
    const pega = (f) => {
      if (!pareceImagem(f)) return;
      const k = (f.name || "") + "|" + (f.type || "") + "|" + f.size;
      if (!vistos.has(k)) { vistos.add(k); lista.push(f); }
    };
    for (const f of dt?.files || []) pega(f);
    if (!lista.length && dt?.items) for (const it of dt.items) if (it.kind === "file") pega(it.getAsFile());
    return lista;
  }

  function comNome(f) {
    if (f.name && f.name !== "image.png") return f;
    const ext = (String(f.type || "").split("/")[1] || "png").replace("jpeg", "jpg").replace(/\+xml$/, "");
    return new File([f], `colada-${Date.now()}.${ext}`, { type: f.type || "image/png" });
  }

  function limpar() {
    for (const f of fichas) if (!f.el.isConnected) fichas.delete(f);
    if (ultimaClicada && !fichas.has(ultimaClicada)) ultimaClicada = null;
  }

  const visivel = (f) => f.el.isConnected && f.el.offsetParent !== null;

  function fichaDe(no) {
    if (!no || !no.closest) return null;
    for (const f of fichas) if (f.el.contains(no)) return f;
    return null;
  }

  function escolher(alvo) {
    // 1) a ficha onde está o foco ou o alvo do colar;
    let f = fichaDe(alvo);
    // 2) a ficha que está embaixo do mouse;
    if (!f && mouse) f = fichaDe(document.elementFromPoint?.(mouse.x, mouse.y));
    // 3) a última ficha clicada;
    if (!f && ultimaClicada && visivel(ultimaClicada)) f = ultimaClicada;
    // 4) a ficha do editor principal (a do painel lateral só recebe se tiver foco, mouse ou clique).
    if (!f) for (const x of fichas) if (x.principal && visivel(x)) { f = x; break; }
    return f && visivel(f) ? f : null;
  }

  function aoColar(e) {
    if (e.defaultPrevented) return;
    limpar();
    if (!fichas.size) return;
    if (document.querySelector(".modal-back")) return; // com janela aberta, não mexe na ficha
    const dt = e.clipboardData;
    const imgs = imagensDaArea(dt);
    if (!imgs.length) return;
    const alvo = e.target instanceof Element ? e.target : e.target?.parentElement;
    const editavel = alvo?.closest?.('input, textarea, select, [contenteditable="true"], [contenteditable=""]');
    let f;
    if (editavel) {
      // Campo que não é da ficha (texto da cena, anotações livres, busca…): deixa como está.
      f = fichaDe(editavel);
      if (!f || !editavel.closest(".sheet-field")) return;
      // Num campo da ficha, texto continua colando normalmente.
      if ((dt.getData("text/plain") || "").trim()) return;
    } else {
      f = escolher(alvo);
    }
    if (!f || !f.pode()) return;
    e.preventDefault();
    f.receber(comNome(imgs[0]));
  }

  function instalar() {
    if (instalado) return;
    instalado = true;
    document.addEventListener("paste", aoColar);
    document.addEventListener("pointerdown", (e) => { limpar(); ultimaClicada = fichaDe(e.target); }, true);
    document.addEventListener("pointermove", (e) => { mouse = { x: e.clientX, y: e.clientY }; }, { passive: true });
    document.addEventListener("pointerleave", () => { mouse = null; });
  }

  // el: a <section class="sheet">. principal: false para o painel lateral.
  function registrar(el, { principal = true, pode = () => true, receber } = {}) {
    if (!el || typeof receber !== "function") return;
    instalar();
    limpar();
    fichas.add({ el, principal: !!principal, pode, receber });
  }

  window.EscFicha = { ampliar, registrar, _aoColar: aoColar, _fichas: fichas };
})();
