/* Bonfyre — sons das teclas.
   Toca um som curto a cada tecla pressionada nos campos de escrita (o texto
   das cenas, as fichas, as notas e os comentários) e, se a pessoa quiser, um
   aviso quando algo dá certo ou dá errado. Seis estilos: máquina de escrever,
   teclado mecânico, clique do ZX Spectrum, beeps de 8 bits, caixinha de música
   e gotas.
   Nada vem de arquivo de som: tudo é sintetizado na hora pelo navegador
   (Web Audio). Então não há nada para baixar, funciona sem internet e não pesa.
   Não toca nos campos de senha nem nos textos que a pessoa só pode ler, e não
   mexe no que está escrito. A escolha fica neste aparelho (localStorage
   "esc:sons"). Os textos da janela são em português: quem os traduz é o
   linguas.js. */
(function () {
  'use strict';

  var CHAVE = 'esc:sons';

  var PACOTES = [
    { id: 'maquina', nome: 'Máquina de escrever', desc: 'Batida seca e a campainha no Enter.' },
    { id: 'mecanico', nome: 'Teclado mecânico', desc: 'Clique e batida, como num teclado de verdade.' },
    { id: 'zx', nome: 'ZX Spectrum', desc: 'O clique curto dos micros de 8 bits.' },
    { id: 'beeps', nome: 'Beeps de 8 bits', desc: 'Cada tecla é uma notinha; o Enter faz um arpejo.' },
    { id: 'caixinha', nome: 'Caixinha de música', desc: 'Notas suaves e tilintantes.' },
    { id: 'gotas', nome: 'Gotas', desc: 'Bolhinhas macias, bem discretas.' }
  ];
  var PADRAO = { on: true, pacote: 'maquina', vol: 50, avisos: true };

  function nomeDe(id) {
    for (var i = 0; i < PACOTES.length; i++) { if (PACOTES[i].id === id) { return PACOTES[i].nome; } }
    return PACOTES[0].nome;
  }

  function ler() {
    var e = { on: PADRAO.on, pacote: PADRAO.pacote, vol: PADRAO.vol, avisos: PADRAO.avisos };
    try {
      var v = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (v && typeof v === 'object') {
        if (typeof v.on === 'boolean') { e.on = v.on; }
        if (typeof v.avisos === 'boolean') { e.avisos = v.avisos; }
        if (typeof v.vol === 'number' && v.vol >= 0 && v.vol <= 100) { e.vol = Math.round(v.vol); }
        if (PACOTES.some(function (p) { return p.id === v.pacote; })) { e.pacote = v.pacote; }
      }
    } catch (x) { /* sem armazenamento: vale o padrão */ }
    return e;
  }
  var estado = ler();
  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (x) { /* sem espaço */ }
  }

  /* ---------- pequenos blocos de som ---------- */

  var bufsRuido = new WeakMap();
  // Ruído branco de um segundo, sempre o mesmo (gerador simples e fixo).
  function ruidoDe(c) {
    var b = bufsRuido.get(c);
    if (!b) {
      var n = Math.floor(c.sampleRate);
      b = c.createBuffer(1, n, c.sampleRate);
      var d = b.getChannelData(0), x = 12345;
      for (var i = 0; i < n; i++) {
        x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
        d[i] = x / 2147483648 - 1;
      }
      bufsRuido.set(c, b);
    }
    return b;
  }

  // Sopro filtrado (a "batida" das teclas). o: filtro, f, f1, q, a, d, v
  function sopro(c, saida, t, o) {
    var s = c.createBufferSource();
    s.buffer = ruidoDe(c);
    var f = c.createBiquadFilter();
    f.type = o.filtro || 'bandpass';
    f.frequency.setValueAtTime(o.f, t);
    if (o.f1) { f.frequency.exponentialRampToValueAtTime(o.f1, t + (o.a || 0.0008) + o.d); }
    f.Q.value = o.q || 0.8;
    var g = c.createGain(), a = o.a || 0.0008;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.d);
    s.connect(f); f.connect(g); g.connect(saida);
    s.start(t, o.desloc === undefined ? (t * 7.31) % 0.6 : o.desloc);
    s.stop(t + a + o.d + 0.02);
  }

  // Tom que cai (ou sobe) e some. o: onda, f, f1, a, d, v
  function tom(c, saida, t, o) {
    var osc = c.createOscillator(), a = o.a || 0.001;
    osc.type = o.onda || 'sine';
    osc.frequency.setValueAtTime(o.f, t);
    if (o.f1) { osc.frequency.exponentialRampToValueAtTime(o.f1, t + a + o.d); }
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + o.d);
    osc.connect(g); g.connect(saida);
    osc.start(t); osc.stop(t + a + o.d + 0.02);
  }

  // Onda quadrada ligada e desligada de uma vez, como o alto-falante de 1 bit
  // dos micros de 8 bits (sem aquele "sumir aos poucos"). o: f, d, v
  function pulso(c, saida, t, o) {
    var osc = c.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(o.f, t);
    var g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(o.v, t + 0.0004);
    g.gain.setValueAtTime(o.v, t + o.d);
    g.gain.linearRampToValueAtTime(0, t + o.d + 0.0006);
    osc.connect(g); g.connect(saida);
    osc.start(t); osc.stop(t + o.d + 0.01);
  }

  // Campainha da máquina de escrever: um tom com parciais que não são múltiplos exatos.
  function sino(c, saida, t, v) {
    [[1, 1.0, 1.2], [2.76, 0.45, 0.7], [5.4, 0.2, 0.35], [8.9, 0.08, 0.18]].forEach(function (p) {
      tom(c, saida, t, { f: 2350 * p[0], d: p[2], v: v * p[1] });
    });
  }

  // Notas na escala pentatônica (nunca soam "erradas" juntas).
  var PENTA = [0, 2, 4, 7, 9];
  function nota(grau, oitava) {
    var o = Math.floor(grau / 5), g = PENTA[grau % 5];
    return 261.63 * Math.pow(2, oitava + (o * 12 + g) / 12);
  }
  function grauDe(tecla, n) {
    var cod = String(tecla || '').toLowerCase().charCodeAt(0);
    return isNaN(cod) ? Math.floor(Math.random() * n) : cod % n;
  }

  function carrilhao(c, s, t, f, d, v) {
    tom(c, s, t, { f: f, d: d, v: v });
    tom(c, s, t, { f: f * 2, d: d * 0.55, v: v * 0.28 });
    tom(c, s, t, { f: f * 4.02, d: d * 0.25, v: v * 0.08 });
  }
  function blip(c, s, t, f, d, v) {
    tom(c, s, t, { onda: 'square', f: f * 0.97, f1: f, d: d, v: v });
  }

  /* ---------- os estilos ----------
     Cada estilo sabe tocar cinco tipos de tecla: tecla (letras, números,
     pontuação), espaco, enter, apagar e tab. r é um número perto de 1 que muda
     um pouquinho a altura a cada toque, para não soar como uma gravação repetida. */
  var ESTILOS = {
    maquina: {
      tecla: function (c, s, t, r) {
        sopro(c, s, t, { f: 2600 * r, q: 1.1, d: 0.02, v: 0.8 });
        sopro(c, s, t, { filtro: 'highpass', f: 5500, d: 0.007, v: 0.25 });
        tom(c, s, t, { f: 175 * r, f1: 70, d: 0.05, v: 0.6 });
        tom(c, s, t + 0.002, { onda: 'triangle', f: 3100 * r, d: 0.04, v: 0.07 });
      },
      espaco: function (c, s, t, r) {
        tom(c, s, t, { f: 120 * r, f1: 50, d: 0.1, v: 0.75 });
        sopro(c, s, t, { filtro: 'lowpass', f: 1000, q: 0.7, d: 0.06, v: 0.45 });
        sopro(c, s, t + 0.012, { f: 1800, q: 1, d: 0.02, v: 0.2 });
      },
      enter: function (c, s, t) {
        tom(c, s, t, { f: 130, f1: 55, d: 0.08, v: 0.7 });
        sopro(c, s, t + 0.02, { f: 500, f1: 2300, q: 1.5, a: 0.02, d: 0.26, v: 0.3 });
        sino(c, s, t + 0.09, 0.34);
      },
      apagar: function (c, s, t, r) {
        sopro(c, s, t, { f: 1800 * r, q: 1, d: 0.016, v: 0.5 });
        tom(c, s, t, { f: 135 * r, f1: 65, d: 0.045, v: 0.4 });
      },
      tab: function (c, s, t, r) {
        tom(c, s, t, { f: 105 * r, f1: 55, d: 0.09, v: 0.6 });
        sopro(c, s, t, { filtro: 'lowpass', f: 1500, d: 0.07, v: 0.35 });
        sopro(c, s, t + 0.03, { f: 3000, q: 1.5, d: 0.02, v: 0.2 });
      }
    },
    mecanico: {
      tecla: function (c, s, t, r) {
        sopro(c, s, t, { filtro: 'highpass', f: 2000, d: 0.009, v: 0.55 });
        tom(c, s, t, { f: 230 * r, f1: 110, d: 0.03, v: 0.6 });
        tom(c, s, t, { f: 4200 * r, d: 0.004, v: 0.3 });
        // a tecla voltando: um "clac" mais fraco
        sopro(c, s, t + 0.07, { filtro: 'highpass', f: 3000, d: 0.006, v: 0.22 });
        tom(c, s, t + 0.07, { f: 190 * r, f1: 100, d: 0.02, v: 0.2 });
      },
      espaco: function (c, s, t, r) {
        tom(c, s, t, { f: 135 * r, f1: 70, d: 0.07, v: 0.8 });
        sopro(c, s, t, { filtro: 'lowpass', f: 1300, d: 0.04, v: 0.4 });
        sopro(c, s, t + 0.02, { f: 2500, q: 3, d: 0.035, v: 0.15 });
        sopro(c, s, t + 0.09, { filtro: 'highpass', f: 2500, d: 0.007, v: 0.2 });
      },
      enter: function (c, s, t, r) {
        tom(c, s, t, { f: 150 * r, f1: 75, d: 0.09, v: 0.8 });
        sopro(c, s, t, { filtro: 'highpass', f: 1500, d: 0.016, v: 0.5 });
        sopro(c, s, t + 0.02, { f: 2300, q: 3, d: 0.04, v: 0.15 });
        sopro(c, s, t + 0.1, { filtro: 'highpass', f: 2500, d: 0.008, v: 0.22 });
      },
      apagar: function (c, s, t, r) {
        sopro(c, s, t, { filtro: 'highpass', f: 1800, d: 0.008, v: 0.45 });
        tom(c, s, t, { f: 190 * r, f1: 95, d: 0.03, v: 0.5 });
        tom(c, s, t, { f: 3600 * r, d: 0.004, v: 0.22 });
      },
      tab: function (c, s, t, r) {
        tom(c, s, t, { f: 135 * r, f1: 70, d: 0.08, v: 0.7 });
        sopro(c, s, t, { filtro: 'lowpass', f: 1300, d: 0.05, v: 0.35 });
        sopro(c, s, t + 0.02, { f: 2500, q: 3, d: 0.03, v: 0.15 });
      }
    },
    zx: {
      // O clique curto e "buzinado" dos micros de 8 bits: sempre igual, sem variar.
      tecla: function (c, s, t) {
        pulso(c, s, t, { f: 1760, d: 0.004, v: 0.5 });
        pulso(c, s, t + 0.004, { f: 220, d: 0.016, v: 0.42 });
      },
      espaco: function (c, s, t) {
        pulso(c, s, t, { f: 880, d: 0.004, v: 0.45 });
        pulso(c, s, t + 0.004, { f: 110, d: 0.03, v: 0.45 });
      },
      enter: function (c, s, t) {
        pulso(c, s, t, { f: 1319, d: 0.09, v: 0.38 });
      },
      apagar: function (c, s, t) {
        pulso(c, s, t, { f: 1320, d: 0.004, v: 0.45 });
        pulso(c, s, t + 0.004, { f: 330, d: 0.03, v: 0.4 });
      },
      tab: function (c, s, t) {
        pulso(c, s, t, { f: 660, d: 0.035, v: 0.4 });
        pulso(c, s, t + 0.05, { f: 880, d: 0.035, v: 0.4 });
      }
    },
    beeps: {
      tecla: function (c, s, t, r, ch) {
        blip(c, s, t, nota(grauDe(ch, 15), 1), 0.08, 0.3);
      },
      espaco: function (c, s, t) {
        tom(c, s, t, { onda: 'triangle', f: 261.63 * 0.97, f1: 261.63, d: 0.13, v: 0.5 });
      },
      enter: function (c, s, t) {
        [0, 4, 7, 12].forEach(function (g, i) {
          blip(c, s, t + i * 0.055, 523.25 * Math.pow(2, g / 12), 0.07, 0.3);
        });
      },
      apagar: function (c, s, t) {
        tom(c, s, t, { onda: 'square', f: 700, f1: 340, d: 0.08, v: 0.26 });
      },
      tab: function (c, s, t) {
        blip(c, s, t, 392, 0.06, 0.3);
        blip(c, s, t + 0.07, 587.33, 0.08, 0.3);
      }
    },
    caixinha: {
      tecla: function (c, s, t, r, ch) {
        carrilhao(c, s, t, nota(grauDe(ch, 10), 1), 0.45, 0.3);
      },
      espaco: function (c, s, t) {
        carrilhao(c, s, t, 392, 0.55, 0.34);
      },
      enter: function (c, s, t) {
        [0, 2, 4, 7].forEach(function (g, i) {
          carrilhao(c, s, t + i * 0.075, nota(g, 1), 0.6, 0.28);
        });
      },
      apagar: function (c, s, t) {
        carrilhao(c, s, t, 392, 0.3, 0.22);
      },
      tab: function (c, s, t) {
        carrilhao(c, s, t, nota(2, 1), 0.4, 0.28);
        carrilhao(c, s, t + 0.09, nota(4, 1), 0.5, 0.28);
      }
    },
    gotas: {
      tecla: function (c, s, t, r) {
        var f = 520 * r * (1 + (Math.floor(t * 1000) % 5) * 0.07);
        tom(c, s, t, { a: 0.003, f: f, f1: f * 1.6, d: 0.07, v: 0.34 });
      },
      espaco: function (c, s, t, r) {
        tom(c, s, t, { a: 0.004, f: 320 * r, f1: 210, d: 0.11, v: 0.4 });
      },
      enter: function (c, s, t) {
        tom(c, s, t, { a: 0.003, f: 700, f1: 1100, d: 0.08, v: 0.34 });
        tom(c, s, t + 0.1, { a: 0.003, f: 520, f1: 900, d: 0.1, v: 0.34 });
      },
      apagar: function (c, s, t, r) {
        tom(c, s, t, { a: 0.003, f: 620 * r, f1: 320, d: 0.06, v: 0.26 });
      },
      tab: function (c, s, t, r) {
        tom(c, s, t, { a: 0.004, f: 380 * r, f1: 250, d: 0.1, v: 0.38 });
      }
    }
  };

  // Avisos: iguais em todos os estilos.
  var AVISOS = {
    ok: function (c, s, t) {
      tom(c, s, t, { f: 1318.5, d: 0.16, v: 0.25 });
      tom(c, s, t + 0.09, { f: 1760, d: 0.28, v: 0.25 });
      tom(c, s, t + 0.09, { f: 3520, d: 0.12, v: 0.05 });
    },
    erro: function (c, s, t) {
      tom(c, s, t, { onda: 'triangle', f: 220, f1: 150, d: 0.2, v: 0.35 });
      tom(c, s, t + 0.13, { onda: 'triangle', f: 185, f1: 120, d: 0.26, v: 0.35 });
    }
  };

  // Ajuste fino de volume entre os estilos, para nenhum parecer muito mais alto
  // que outro (a onda quadrada do ZX, por exemplo, soa bem mais forte que as gotas).
  var NIVEL = { maquina: 1, mecanico: 0.8, zx: 0.55, beeps: 1.3, caixinha: 0.85, gotas: 1.4 };

  // Desenha um som numa saída qualquer (serve para tocar ao vivo e para os testes).
  function desenhar(c, saida, t, pacote, tipo, tecla, r) {
    if (AVISOS[tipo]) { AVISOS[tipo](c, saida, t); return; }
    var p = ESTILOS[pacote] || ESTILOS.maquina;
    var g = c.createGain();
    g.gain.value = NIVEL[pacote] || 1;
    g.connect(saida);
    (p[tipo] || p.tecla)(c, g, t, r === undefined ? 1 : r, tecla);
  }

  /* ---------- tocar ao vivo ---------- */

  var ctx = null, mestre = null, ultimo = 0, ultimaTecla = -1e9, timers = [];

  function volume() { return Math.pow(estado.vol / 100, 2); }

  function audio() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { return null; }
      try { ctx = new AC({ latencyHint: 'interactive' }); } catch (x) { ctx = null; return null; }
      var comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 8;
      comp.attack.value = 0.002; comp.release.value = 0.08;
      mestre = ctx.createGain();
      mestre.connect(comp); comp.connect(ctx.destination);
    }
    if (ctx.state === 'suspended' && ctx.resume) { ctx.resume().catch(function () {}); }
    mestre.gain.value = volume();
    return ctx;
  }

  function tocar(tipo, tecla, forcar) {
    if (!forcar && !(AVISOS[tipo] ? estado.avisos : estado.on)) { return; }
    var agora = performance.now();
    if (!forcar && agora - ultimo < 14) { return; }
    ultimo = agora;
    var c = audio();
    if (!c) { return; }
    try {
      desenhar(c, mestre, c.currentTime + 0.002, estado.pacote, tipo, tecla, 1 + (Math.random() - 0.5) * 0.14);
    } catch (x) { /* um som que falha não pode atrapalhar a escrita */ }
  }

  // Uma frase digitada, para ouvir o estilo: "olá bom" ... apaga ... "m" Enter.
  function amostra() {
    timers.forEach(clearTimeout);
    timers = [];
    var seq = [
      [0, 'tecla', 'o'], [105, 'tecla', 'l'], [210, 'tecla', 'á'], [330, 'espaco'],
      [480, 'tecla', 'b'], [585, 'tecla', 'o'], [700, 'tecla', 'm'], [840, 'apagar'],
      [960, 'tecla', 'm'], [1150, 'enter']
    ];
    seq.forEach(function (q) {
      timers.push(setTimeout(function () { tocar(q[1], q[2], true); }, q[0]));
    });
  }

  /* ---------- ouvir o teclado ---------- */

  function alvoValido(t) {
    if (!t || t.nodeType !== 1) { return false; }
    if (t.tagName === 'TEXTAREA') { return !t.readOnly && !t.disabled; }
    return !!t.isContentEditable;
  }

  function classificar(e) {
    // Ctrl+tecla e Cmd+tecla são atalhos, não escrita (Ctrl+Alt é o AltGr de alguns teclados).
    var altGr = e.ctrlKey && e.altKey;
    if (e.isComposing || e.metaKey || (e.ctrlKey && !altGr)) { return null; }
    var k = e.key;
    if (k === 'Enter') { return 'enter'; }
    if (k === 'Backspace' || k === 'Delete') { return 'apagar'; }
    if (k === ' ') { return 'espaco'; }
    if (k === 'Tab') { return 'tab'; }
    // um caractere só (inclui emoji); "Dead" é a tecla de acento esperando a letra
    if (k === 'Dead' || (typeof k === 'string' && Array.from(k).length === 1)) { return 'tecla'; }
    return null;
  }

  var ultimoRepetido = 0;
  document.addEventListener('keydown', function (e) {
    if (!estado.on || !alvoValido(e.target)) { return; }
    var tipo = classificar(e);
    if (!tipo) { return; }
    var agora = performance.now();
    if (e.repeat) {
      if (agora - ultimoRepetido < 45) { return; }
      ultimoRepetido = agora;
    }
    ultimaTecla = agora;
    tocar(tipo, e.key.length === 1 ? e.key : '');
  }, true);

  // Teclados de celular nem sempre dizem qual tecla foi; nesses casos o som
  // vem do próprio texto que entrou ou saiu.
  document.addEventListener('beforeinput', function (e) {
    if (!estado.on || !alvoValido(e.target)) { return; }
    if (performance.now() - ultimaTecla < 80) { return; }
    var it = e.inputType || '', tipo = null;
    if (it === 'insertParagraph' || it === 'insertLineBreak') { tipo = 'enter'; }
    else if (it.indexOf('delete') === 0) { tipo = 'apagar'; }
    else if (it === 'insertText') { tipo = e.data === ' ' ? 'espaco' : 'tecla'; }
    if (tipo) { ultimaTecla = performance.now(); tocar(tipo, e.data || ''); }
  }, true);

  // O navegador só deixa tocar depois de um toque ou tecla da pessoa: prepara
  // o áudio no primeiro, para o primeiro som não atrasar.
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (ev) {
    document.addEventListener(ev, function aquecer() {
      document.removeEventListener(ev, aquecer, true);
      if (estado.on || estado.avisos) { audio(); }
    }, true);
  });

  // Avisos: um som curto quando aparece um aviso verde (deu certo) ou vermelho
  // (deu errado) no pé da tela. Olha a classe do aviso, não o texto, então vale
  // em qualquer língua.
  var vigiado = null;
  function ligarAvisos() {
    var cont = document.querySelector('.toasts');
    if (!cont || cont === vigiado) { return; }
    vigiado = cont;
    new MutationObserver(function (lista) {
      lista.forEach(function (m) {
        m.addedNodes.forEach(function (n) {
          if (!n.classList || !n.classList.contains('toast')) { return; }
          if (n.classList.contains('error')) { tocar('erro'); }
          else if (n.classList.contains('ok')) { tocar('ok'); }
        });
      });
    }).observe(cont, { childList: true });
  }
  function iniciar() {
    if (!document.body) { return; }
    ligarAvisos();
    new MutationObserver(ligarAvisos).observe(document.body, { childList: true });
  }
  if (document.body) { iniciar(); } else { document.addEventListener('DOMContentLoaded', iniciar); }

  /* ---------- a janela ---------- */

  function el(tag, attrs, filhos) {
    var e = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') { e.className = attrs[k]; } else { e.setAttribute(k, attrs[k]); }
      });
    }
    (filhos || []).forEach(function (f) { if (f != null) { e.append(f); } });
    return e;
  }

  function rotuloMenu() {
    return 'Sons das teclas: ' + (estado.on ? nomeDe(estado.pacote) : 'desligados') + '…';
  }

  function abrir() {
    var api = window.__escInterno && window.__escInterno();
    if (!api || !api.me) { return; }

    var cbLiga = el('input', { type: 'checkbox' });
    cbLiga.checked = estado.on;
    var liga = el('label', { class: 'inline', title: 'Liga ou desliga os sons ao escrever' },
      [cbLiga, el('strong', null, ['Tocar um som a cada tecla'])]);

    var aviso = el('p', { class: 'muted small' }, ['Escolha o estilo. Ao escolher, você ouve uma amostra.']);
    var lista = el('div', { class: 'sons-lista', role: 'radiogroup', 'aria-label': 'Estilo do som' });
    PACOTES.forEach(function (p) {
      var inp = el('input', { type: 'radio', name: 'esc-sons-estilo', value: p.id, title: 'Usa este estilo de som' });
      inp.checked = p.id === estado.pacote;
      var lab = el('label', { class: 'radio-card', title: 'Usa este estilo de som' },
        [inp, el('span', null, [el('strong', null, [p.nome]), el('small', { class: 'muted' }, [p.desc])])]);
      inp.addEventListener('change', function () {
        estado.pacote = p.id;
        estado.on = true;
        cbLiga.checked = true;
        salvar();
        lista.classList.remove('off');
        amostra();
      });
      lista.append(lab);
    });
    lista.classList.toggle('off', !estado.on);

    cbLiga.addEventListener('change', function () {
      estado.on = cbLiga.checked;
      salvar();
      lista.classList.toggle('off', !estado.on);
      if (estado.on) { amostra(); }
    });

    var vol = el('input', { type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Volume', title: 'Mais baixo ou mais alto' });
    vol.value = String(estado.vol);
    vol.addEventListener('input', function () { estado.vol = parseInt(vol.value, 10) || 0; if (mestre) { mestre.gain.value = volume(); } });
    vol.addEventListener('change', function () { salvar(); tocar('tecla', 'a', true); });
    var linhaVol = el('div', { class: 'sons-vol' }, [el('strong', null, ['Volume']), vol]);

    var cbAvisos = el('input', { type: 'checkbox' });
    cbAvisos.checked = estado.avisos;
    cbAvisos.addEventListener('change', function () {
      estado.avisos = cbAvisos.checked;
      salvar();
      if (estado.avisos) { tocar('ok', '', true); }
    });
    var linhaAvisos = el('label', { class: 'inline', title: 'Toca um som curto quando algo dá certo ou dá errado' },
      [cbAvisos, 'Sons de aviso (sucesso e erro)']);

    var teste = el('button', { type: 'button', class: 'btn', title: 'Toca uma amostra do estilo escolhido' }, ['Experimentar']);
    teste.addEventListener('click', function () { amostra(); });

    var nota1 = el('p', { class: 'muted small' }, ['Os sons são gerados pelo navegador, sem baixar nada. A escolha vale só para este aparelho.']);

    var corpo = el('div', { class: 'sons-escolha' }, [liga, aviso, lista, linhaVol, linhaAvisos, el('div', null, [teste]), nota1]);
    api.me({ title: 'Sons das teclas', body: corpo, actions: [{ label: 'Pronto', primary: true }] });
  }

  window.EscSons = {
    rotuloMenu: rotuloMenu,
    abrir: abrir,
    tocar: function (tipo, tecla) { tocar(tipo, tecla); },
    amostra: amostra,
    ativo: function () { return !!estado.on; },
    estado: function () { return { on: estado.on, pacote: estado.pacote, vol: estado.vol, avisos: estado.avisos }; },
    estilos: PACOTES.map(function (p) { return p.id; }),
    // para testes: desenha um som numa saída qualquer (por exemplo, um OfflineAudioContext)
    _desenhar: desenhar
  };
})();
