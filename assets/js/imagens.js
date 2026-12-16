// Imagens no texto da cena: formatos, limpeza de SVG, redução e exportação.
// O app.minificado chama window.EscImagem. As fotos ficam em arquivos/<id>.<ext>.
(function () {
  const LADO = 2000;
  const QUALIDADE = 0.82;
  const KE = "data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==#esc-file=";
  const ACEITAR = "image/jpeg,image/png,image/gif,image/webp,image/svg+xml,image/bmp,image/x-ms-bmp,image/heic,image/heif,image/heic-sequence,image/heif-sequence,.jpg,.jpeg,.png,.gif,.webp,.svg,.bmp,.heic,.heif";
  const MSG_FORMATO = "Este formato de imagem não é aceito. Use JPEG, PNG, GIF, WebP, SVG, BMP ou HEIC.";
  const MSG_ABRIR = "Não consegui abrir esta imagem.";
  const MSG_SVG = "Não consegui ler este SVG. O arquivo está vazio ou danificado.";
  const MSG_HEIC_REDE = "Não consegui carregar o leitor de fotos HEIC. Conecte-se à internet uma vez para guardá-lo neste aparelho, ou exporte a foto como JPEG no celular.";
  const MSG_HEIC = "Não consegui ler esta foto HEIC neste navegador. Exporte-a como JPEG no celular e envie de novo.";

  function nomeBase(nome) {
    const n = String(nome || "imagem").replace(/\\/g, "/").split("/").pop().replace(/\.[a-z0-9]+$/i, "");
    const s = n.replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80);
    return s || "imagem";
  }

  function pareceImagem(file) {
    if (!file) return false;
    const t = String(file.type || "").toLowerCase();
    if (t === "application/pdf" || t === "text/html" || t === "text/plain") return false;
    if (/^image\/(jpeg|pjpeg|jpg|png|x-png|gif|webp|svg\+xml|bmp|x-ms-bmp|heic|heif|heic-sequence|heif-sequence)$/.test(t)) return true;
    return /\.(jpe?g|png|gif|webp|svg|bmp|heic|heif)$/i.test(file.name || "");
  }

  function ascii(buf, i, s) {
    if (i < 0 || i + s.length > buf.length) return false;
    for (let k = 0; k < s.length; k++) if (buf[i + k] !== s.charCodeAt(k)) return false;
    return true;
  }

  async function detectar(file) {
    const buf = new Uint8Array(await file.slice(0, 512).arrayBuffer());
    const tipo = String(file.type || "").toLowerCase();
    const nome = file.name || "";
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpeg";
    if (buf[0] === 0x89 && ascii(buf, 1, "PNG")) return "png";
    if (ascii(buf, 0, "GIF87a") || ascii(buf, 0, "GIF89a")) return "gif";
    if (ascii(buf, 0, "RIFF") && ascii(buf, 8, "WEBP")) return "webp";
    if (buf[0] === 0x42 && buf[1] === 0x4d) return "bmp";
    if (ascii(buf, 4, "ftyp")) {
      const marca = String.fromCharCode(buf[8] || 0, buf[9] || 0, buf[10] || 0, buf[11] || 0);
      let marcas = marca;
      for (let i = 16; i + 4 <= Math.min(buf.length, 80); i += 4) marcas += String.fromCharCode(buf[i], buf[i + 1], buf[i + 2], buf[i + 3]);
      if (/heic|heix|hevc|hevx|heim|heis|hevm|hevs|mif1|msf1/.test(marcas) && marca !== "avif" && marca !== "avis") return "heic";
    }
    const txt = new TextDecoder("utf-8", { fatal: false }).decode(buf).replace(/^\uFEFF/, "").trimStart();
    if (/^(<\?xml\b[^>]*>\s*)?<svg[\s>/]/i.test(txt)) return "svg";
    if (tipo === "image/svg+xml" && /<svg[\s>/]/i.test(txt)) return "svg";
    if (/\.heic$/i.test(nome) || /\.heif$/i.test(nome) || /heic|heif/.test(tipo)) return "heic";
    if (/\.bmp$/i.test(nome) || tipo === "image/bmp" || tipo === "image/x-ms-bmp") return "bmp";
    if (/\.svg$/i.test(nome) || tipo === "image/svg+xml") return "svg";
    return null;
  }

  function refSegura(v) {
    const s = String(v || "").trim();
    if (s.startsWith("#") && !/[:\\]/.test(s.slice(1))) return true;
    return /^data:image\/(png|jpeg|jpg|gif|webp);base64,/i.test(s);
  }

  function sanitizarSvg(texto) {
    const doc = new DOMParser().parseFromString(String(texto || "").replace(/^\uFEFF/, ""), "image/svg+xml");
    if (doc.querySelector("parsererror")) return null;
    const svg = doc.documentElement;
    if (!svg || String(svg.localName || "").toLowerCase() !== "svg") return null;
    const ban = new Set(["script", "foreignobject", "iframe", "embed", "object", "audio", "video", "link", "meta", "handler", "set", "animate", "animatetransform", "animatemotion"]);
    for (const el of [...svg.querySelectorAll("*")]) {
      if (ban.has(String(el.localName || "").toLowerCase())) el.remove();
    }
    for (const el of [svg, ...svg.querySelectorAll("*")]) {
      for (const at of [...el.attributes]) {
        const nome = at.name.toLowerCase();
        const val = at.value || "";
        const href = nome === "href" || nome === "src" || nome.endsWith(":href");
        if (nome.startsWith("on")) {
          el.removeAttribute(at.name);
          continue;
        }
        if (href) {
          if (!refSegura(val)) el.removeAttribute(at.name);
          continue;
        }
        if (nome === "style") {
          if (/expression\s*\(|javascript:|@import|-moz-binding/i.test(val) || /url\s*\(\s*['"]?\s*(?:https?:|\/\/|data:(?!image\/))/i.test(val)) el.removeAttribute(at.name);
        }
      }
    }
    if (!svg.getAttribute("xmlns")) svg.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    if (!svg.getAttribute("width") || !svg.getAttribute("height")) {
      const vb = (svg.getAttribute("viewBox") || "").trim().split(/[\s,]+/).map(Number);
      if (vb.length === 4 && vb[2] > 0 && vb[3] > 0) {
        if (!svg.getAttribute("width")) svg.setAttribute("width", String(Math.min(LADO, Math.round(vb[2]))));
        if (!svg.getAttribute("height")) svg.setAttribute("height", String(Math.min(LADO, Math.round(vb[3]))));
      } else {
        if (!svg.getAttribute("width")) svg.setAttribute("width", "800");
        if (!svg.getAttribute("height")) svg.setAttribute("height", "600");
        if (!svg.getAttribute("viewBox")) svg.setAttribute("viewBox", "0 0 800 600");
      }
    }
    const xml = new XMLSerializer().serializeToString(svg);
    return /<svg[\s>]/i.test(xml) ? xml : null;
  }

  async function gifAnimado(file) {
    const b = new Uint8Array(await file.arrayBuffer());
    if (b.length < 13 || !ascii(b, 0, "GIF")) return false;
    let i = 13;
    if (b[10] & 0x80) i += 3 * (2 << (b[10] & 7));
    let quadros = 0;
    while (i < b.length) {
      const c = b[i++];
      if (c === 0x3b) break;
      if (c === 0x21) {
        i++;
        while (i < b.length) {
          const n = b[i++];
          if (!n) break;
          i += n;
        }
      } else if (c === 0x2c) {
        quadros++;
        if (quadros > 1) return true;
        if (i + 9 > b.length) break;
        const pacote = b[i + 8];
        i += 9;
        if (pacote & 0x80) i += 3 * (2 << (pacote & 7));
        i++;
        while (i < b.length) {
          const n = b[i++];
          if (!n) break;
          i += n;
        }
      } else break;
    }
    return false;
  }

  async function webpAnimado(file) {
    const b = new Uint8Array(await file.slice(0, Math.min(file.size || 0, 400000)).arrayBuffer());
    for (let i = 0; i + 4 < b.length; i++) if (ascii(b, i, "ANIM")) return true;
    return false;
  }

  function temTransparencia(ctx, w, h) {
    let passo = Math.max(1, Math.floor(Math.sqrt((w * h) / 6000)));
    let data;
    try { data = ctx.getImageData(0, 0, w, h).data; } catch { return true; }
    let parcial = false, visivel = false;
    for (let y = 0; y < h; y += passo) {
      for (let x = 0; x < w; x += passo) {
        const a = data[(y * w + x) * 4 + 3];
        if (a !== 255) parcial = true;
        if (a !== 0) visivel = true;
        if (parcial && visivel && a !== 255 && a !== 0) return true;
      }
    }
    if (parcial && !visivel) return false;
    return parcial;
  }

  async function bitmapDe(blob) {
    try { return await createImageBitmap(blob); } catch { /* SVG e alguns BMP seguem pelo elemento Image */ }
    const url = URL.createObjectURL(blob);
    try {
      const img = await new Promise((ok, falha) => {
        const el = new Image();
        el.onload = () => ok(el);
        el.onerror = () => falha(new Error(MSG_ABRIR));
        el.src = url;
      });
      const w = img.naturalWidth || 800, h = img.naturalHeight || 600;
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(img, 0, 0, w, h);
      return await createImageBitmap(c);
    } finally { URL.revokeObjectURL(url); }
  }

  async function rasterSePrecisa(blob, base, det, forcar) {
    const converter = forcar || det === "bmp" || det === "heic";
    let bmp;
    try { bmp = await bitmapDe(blob); } catch { throw new Error(MSG_ABRIR); }
    const grande = Math.max(bmp.width, bmp.height) > LADO;
    if (!converter && !grande) {
      bmp.close();
      const tipo = det === "png" ? "image/png" : det === "webp" ? "image/webp" : det === "gif" ? "image/gif" : "image/jpeg";
      const ext = det === "png" ? "png" : det === "webp" ? "webp" : det === "gif" ? "gif" : "jpg";
      if (blob instanceof File && blob.type === tipo) return blob;
      return new File([blob], base + "." + ext, { type: tipo });
    }
    const esc = Math.min(1, LADO / Math.max(bmp.width, bmp.height));
    const w = Math.max(1, Math.round(bmp.width * esc)), h = Math.max(1, Math.round(bmp.height * esc));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d", { alpha: true });
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const alpha = temTransparencia(ctx, w, h);
    const tipo = alpha ? "image/png" : "image/jpeg";
    const saida = await new Promise((ok, falha) => canvas.toBlob(b => b ? ok(b) : falha(new Error("Não consegui converter esta imagem.")), tipo, QUALIDADE));
    return new File([saida], base + "." + (alpha ? "png" : "jpg"), { type: tipo });
  }

  let heicPronto = null;
  function carregarHeic() {
    if (window.heic2any) return Promise.resolve(window.heic2any);
    if (heicPronto) return heicPronto;
    heicPronto = new Promise((ok, falha) => {
      const atual = document.querySelector('script[src*="imagens.js"]');
      const v = atual?.src.match(/[?&]v=([^&]+)/)?.[1] || "";
      const s = document.createElement("script");
      s.src = new URL("heic2any.min.js" + (v ? "?v=" + v : ""), atual?.src || location.href).href;
      s.onload = () => window.heic2any ? ok(window.heic2any) : falha(new Error(MSG_HEIC_REDE));
      s.onerror = () => falha(new Error(MSG_HEIC_REDE));
      document.head.append(s);
    }).catch(e => { heicPronto = null; throw e; });
    return heicPronto;
  }

  async function heicParaBlob(file) {
    try {
      const bmp = await createImageBitmap(file);
      bmp.close();
      return file;
    } catch { /* este navegador não lê HEIC sozinho */ }
    let conv;
    try { conv = await carregarHeic(); } catch (e) { throw new Error(e.message || MSG_HEIC_REDE); }
    let saida;
    try { saida = await conv({ blob: file, toType: "image/png" }); }
    catch { throw new Error(MSG_HEIC); }
    const blob = Array.isArray(saida) ? saida[0] : saida;
    if (!blob) throw new Error(MSG_HEIC);
    return blob;
  }

  async function preparar(file) {
    if (!pareceImagem(file)) throw new Error(MSG_FORMATO);
    const det = await detectar(file);
    if (!det) throw new Error(MSG_FORMATO);
    const base = nomeBase(file.name);
    if (det === "svg") {
      const xml = sanitizarSvg(await file.text());
      if (!xml) throw new Error(MSG_SVG);
      return new File([xml], base + ".svg", { type: "image/svg+xml" });
    }
    if (det === "gif" && await gifAnimado(file)) return file.type === "image/gif" ? file : new File([file], base + ".gif", { type: "image/gif" });
    if (det === "webp" && await webpAnimado(file)) return file.type === "image/webp" ? file : new File([file], base + ".webp", { type: "image/webp" });
    let blob = file;
    if (det === "heic") blob = await heicParaBlob(file);
    return rasterSePrecisa(blob, base, det === "heic" ? "heic" : det, false);
  }

  function idDoElemento(el) {
    const d = el?.getAttribute?.("data-esc-file") || "";
    if (/^[a-f0-9]{8,24}$/.test(d)) return d;
    const src = el?.getAttribute?.("src") || "";
    const m = String(src).match(/#esc-file=([a-f0-9]{8,24})/);
    return m ? m[1] : "";
  }

  function classesDe(el) {
    const lista = ["esc-img"];
    const cl = el?.classList;
    if (!cl) return lista;
    if (cl.contains("centro")) lista.push("centro");
    if (cl.contains("direita")) lista.push("direita");
    if (cl.contains("esc-sm")) lista.push("esc-sm");
    else if (cl.contains("esc-md")) lista.push("esc-md");
    else if (cl.contains("esc-lg")) lista.push("esc-lg");
    return lista;
  }

  function escXml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function fracao(el) {
    if (el?.classList?.contains("esc-sm")) return 0.4;
    if (el?.classList?.contains("esc-md")) return 0.7;
    return 1;
  }

  const api = {
    aceitar: ACEITAR,
    pareceImagem,
    preparar,
    sanitizarSvg,
    detectar,
    setLeitor(fn) { this.leitor = fn; },
    cache: new Map(),
    midias: [],
    porId: new Map(),
    epubArquivos: [],
    epubNomes: new Map(),
    larguraEmu: 5486400,
    alturaEmu: 7000000,
    seq: 1,
    html(id) {
      if (!/^[a-f0-9]{8,24}$/.test(id)) return "";
      return `<img class="esc-img" alt="" draggable="false" contenteditable="false" data-esc-file="${id}" src="${KE}${id}">`;
    },
    sanearImg(el, doc) {
      const id = idDoElemento(el);
      if (!id || !doc) return null;
      const img = doc.createElement("img");
      img.setAttribute("class", classesDe(el).join(" "));
      img.setAttribute("alt", String(el.getAttribute("alt") || "").replace(/[\u0000-\u001f]/g, "").slice(0, 200));
      img.setAttribute("data-esc-file", id);
      img.setAttribute("src", KE + id);
      img.setAttribute("draggable", "false");
      img.setAttribute("contenteditable", "false");
      return img;
    },
    async prepararCache(livro) {
      const ids = new Set();
      const ver = html => {
        const re = /(?:data-esc-file="|#esc-file=)([a-f0-9]{8,24})/g;
        let m; while ((m = re.exec(String(html || "")))) ids.add(m[1]);
      };
      for (const cap of livro?.chapters || []) for (const b of cap.blocks || []) ver(b.html);
      await Promise.all([...ids].map(id => this.carregar(id)));
    },
    async carregar(id) {
      if (this.cache.has(id)) return this.cache.get(id);
      const arq = await this.leitor?.(id);
      if (!arq?.blob) { this.cache.set(id, null); return null; }
      const conv = await this.paraExportacao(arq.blob);
      let w = 800, h = 600;
      try {
        const bmp = await bitmapDe(conv.blob);
        w = bmp.width; h = bmp.height; bmp.close();
      } catch { /* usa o tamanho padrão */ }
      const info = { w: w || 800, h: h || 600, conv };
      this.cache.set(id, info);
      return info;
    },
    async paraExportacao(blob) {
      const det = await detectar(blob);
      if (det === "jpeg" || det === "png" || det === "gif") {
        const bytes = new Uint8Array(await blob.arrayBuffer());
        const mime = det === "jpeg" ? "image/jpeg" : det === "png" ? "image/png" : "image/gif";
        const ext = det === "jpeg" ? "jpg" : det;
        return { blob, bytes, mime, ext };
      }
      const file = await rasterSePrecisa(blob, "img", det || "png", true);
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = file.type === "image/png" ? "png" : "jpg";
      return { blob: file, bytes, mime: file.type || (ext === "png" ? "image/png" : "image/jpeg"), ext };
    },
    docxInicio(largura, altura) {
      this.midias = [];
      this.porId = new Map();
      this.seq = 1;
      if (largura > 0) this.larguraEmu = largura;
      if (altura > 0) this.alturaEmu = altura;
    },
    docxRun(el) {
      const id = idDoElemento(el);
      const info = this.cache.get(id);
      if (!info?.conv) return "";
      let m = this.porId.get(id);
      if (!m) {
        const n = this.midias.length + 1;
        m = { rel: "rIdImg" + n, arquivo: "img" + n + "." + info.conv.ext, dados: info.conv.bytes, ext: info.conv.ext };
        this.midias.push(m);
        this.porId.set(id, m);
      }
      const idDesenho = this.seq++;
      let cx = Math.round(this.larguraEmu * fracao(el));
      let cy = Math.round(cx * (info.h / info.w));
      const teto = Math.round(this.alturaEmu * 0.85);
      if (cy > teto && cy > 0) { cx = Math.round(cx * teto / cy); cy = teto; }
      const nome = escXml(m.arquivo);
      return `<w:r><w:drawing><wp:inline xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${idDesenho}" name="Imagem ${idDesenho}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${idDesenho}" name="${nome}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${m.rel}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
    },
    anexarDocx(arquivos) {
      if (!this.midias.length) return arquivos;
      const ct = arquivos.find(a => a.name === "[Content_Types].xml");
      if (ct && typeof ct.data === "string") {
        let extra = "";
        const tem = ext => this.midias.some(m => m.ext === ext);
        if (tem("jpg") && !ct.data.includes('Extension="jpg"')) extra += '<Default Extension="jpg" ContentType="image/jpeg"/>';
        if (tem("png") && !ct.data.includes('Extension="png"')) extra += '<Default Extension="png" ContentType="image/png"/>';
        if (tem("gif") && !ct.data.includes('Extension="gif"')) extra += '<Default Extension="gif" ContentType="image/gif"/>';
        ct.data = ct.data.replace("</Types>", extra + "</Types>");
      }
      const rels = arquivos.find(a => a.name === "word/_rels/document.xml.rels");
      if (rels && typeof rels.data === "string") {
        const bits = this.midias.map(m => `<Relationship Id="${m.rel}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${m.arquivo}"/>`).join("");
        rels.data = rels.data.replace("</Relationships>", bits + "</Relationships>");
      }
      for (const m of this.midias) arquivos.push({ name: "word/media/" + m.arquivo, data: m.dados });
      return arquivos;
    },
    epubInicio() { this.epubArquivos = []; this.epubNomes = new Map(); },
    epubItens() { return this.epubArquivos; },
    xhtmlImg(el) {
      const id = idDoElemento(el);
      const info = this.cache.get(id);
      if (!info?.conv) return "";
      let href = this.epubNomes.get(id);
      if (!href) {
        const n = this.epubArquivos.length + 1;
        href = "imagens/img" + n + "." + info.conv.ext;
        this.epubNomes.set(id, href);
        this.epubArquivos.push({ n, href, mime: info.conv.mime, dados: info.conv.bytes });
      }
      const alt = escXml(el.getAttribute("alt") || "");
      return `<img src="${href}" alt="${alt}" class="${escXml(classesDe(el).join(" "))}"/>`;
    },
    async esperarImagens(raiz) {
      const imgs = [...(raiz?.querySelectorAll?.("img") || [])];
      await Promise.all(imgs.map(async img => {
        const id = idDoElemento(img);
        if (!id) return;
        const arq = await this.leitor?.(id);
        if (!arq?.blob) return;
        try {
          const conv = await this.paraExportacao(arq.blob);
          img.src = URL.createObjectURL(conv.blob);
          if (img.decode) await img.decode().catch(() => {});
        } catch { /* a página impressa segue sem esta figura */ }
      }));
    }
  };
  window.EscImagem = api;
})();
