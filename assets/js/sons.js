/* Bonfyre — sons das teclas.
   Toca um som curto a cada tecla pressionada nos campos de escrita (o texto
   das cenas, as fichas, as notas e os comentários) e, se a pessoa quiser, um
   aviso quando algo dá certo ou dá errado. Seis estilos: duas máquinas de
   escrever (a segunda com um "uh-oh" de mensageiro antigo no Enter), teclado
   mecânico, o clique do ZX Spectrum, gotas e batidas na madeira.
   Nada vem de arquivo de som: tudo é sintetizado pelo navegador (Web Audio), uma
   vez só, e cada som fica guardado pronto na memória, então toda tecla soa sempre
   igual. Não há nada para baixar, funciona sem internet e não pesa.
   Não toca nos campos de senha nem nos textos que a pessoa só pode ler, e não
   mexe no que está escrito. A escolha fica neste aparelho (localStorage
   "esc:sons"). Os textos da janela são em português: quem os traduz é o
   linguas.js. */
(function () {
  'use strict';

  var CHAVE = 'esc:sons';

  var PACOTES = [
    { id: 'maquina', nome: 'Máquina de escrever', desc: 'Batida seca e a campainha no Enter.' },
    { id: 'maquina2', nome: 'Máquina de escrever 2', desc: 'Tons curtos que descem, como o aviso do ICQ de antigamente.' },
    { id: 'mecanico', nome: 'Teclado mecânico', desc: 'Clique e batida, como num teclado de verdade.' },
    { id: 'zx', nome: 'ZX Spectrum', desc: 'Só o clique, curtinho e quase inaudível, como no original.' },
    { id: 'gotas', nome: 'Gotas', desc: 'Bolhinhas macias, bem discretas.' },
    { id: 'madeira', nome: 'Madeira', desc: 'Batidas graves e abafadas na madeira, bem discretas.' }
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
    // O trecho do ruído que se usa é sempre o mesmo para o mesmo som. (Antes dependia da
    // hora em que a tecla era apertada, e cada batida saía um pouco diferente.)
    s.start(t, o.desloc === undefined ? (o.f * 0.00731 + o.d * 5.3 + (o.v || 0) * 1.7) % 0.6 : o.desloc);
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

  // O clique do ZX Spectrum, desenhado UMA vez em amostras fixas (1.23.0).
  // Antes ele era um oscilador com a envoltória marcada na hora de tocar. Só que o
  // clique dura menos de 2 milésimos de segundo, e se o relógio do áudio já tinha
  // andado um pouquinho (3 ms bastam) o começo caía no passado: o clique saía mais
  // fraco, cortado, ou nem saía. Agora o clique é uma sequência de números sempre
  // igual, tocada inteira a partir do começo, na grade exata das amostras: toda
  // tecla soa idêntica, em qualquer momento, em qualquer velocidade de digitação.
  var bufsZx = new WeakMap();
  // Mede-se o clique antigo e este lado a lado: com 0,846 a energia fica igual, então o
  // volume que a pessoa já conhecia não muda.
  var AJUSTE_ZX = 0.846;
  // [início em segundos, frequência, duração, volume] de cada pulso do clique
  var CLIQUES_ZX = {
    tecla: [[0, 1400, 0.0018, 0.22]],
    espaco: [[0, 900, 0.0025, 0.24]],
    enter: [[0, 1400, 0.0018, 0.22], [0.035, 1100, 0.0022, 0.22]],
    apagar: [[0, 1800, 0.0015, 0.2]],
    tab: [[0, 1000, 0.0022, 0.22]]
  };
  function cliquesZx(c) {
    var jogo = bufsZx.get(c);
    if (jogo) { return jogo; }
    var sr = c.sampleRate, nomes = Object.keys(CLIQUES_ZX);
    jogo = {};
    nomes.forEach(function (nome) {
      var pulsos = CLIQUES_ZX[nome], fim = 0;
      pulsos.forEach(function (q) { fim = Math.max(fim, q[0] + q[2] + 0.0006); });
      var b = c.createBuffer(1, Math.ceil(sr * (fim + 0.003)), sr), d = b.getChannelData(0);
      pulsos.forEach(function (q) {
        var i0 = Math.round(q[0] * sr), f = q[1], nd = Math.max(1, Math.round(q[2] * sr)), v = q[3];
        var subida = Math.max(1, Math.round(0.0004 * sr)), descida = Math.max(1, Math.round(0.0006 * sr));
        for (var k = 0; k < nd + descida; k++) {
          var env = k < subida ? k / subida : (k < nd ? 1 : 1 - (k - nd) / descida);
          // onda quadrada sem serrilhado: soma só dos harmônicos ímpares abaixo da metade da taxa
          var x = 0;
          for (var h = 1; h * f < sr / 2; h += 2) { x += Math.sin(2 * Math.PI * h * f * k / sr) / h; }
          d[i0 + k] += v * env * x * 4 / Math.PI * AJUSTE_ZX;
        }
      });
      jogo[nome] = b;
    });
    bufsZx.set(c, jogo);
    return jogo;
  }
  // Toca o clique pronto. O começo vai para a próxima amostra inteira, para não haver
  // meia-amostra de diferença de uma tecla para outra.
  function cliqueZx(c, saida, t, nome) {
    var s = c.createBufferSource();
    s.buffer = cliquesZx(c)[nome];
    s.connect(saida);
    s.start(Math.ceil(t * c.sampleRate) / c.sampleRate);
  }

  /* ---------- sons prontos (1.24.0) ----------
     Os outros estilos também eram montados na hora de cada tecla, com um sorteio de
     ±7% na altura, um trecho de ruído que dependia da hora e começos colados no
     relógio do áudio. Resultado: nenhuma batida soava igual à outra. Agora cada som é
     desenhado uma vez (com o gerador de sempre, sem sorteio) numa gravação curta feita
     pelo próprio navegador, guardada na memória, e toca-se a gravação. Toda tecla soa
     exatamente igual. O timbre continua o mesmo, só que fixo. */
  var prontos = new WeakMap();    // contexto de áudio -> { estilo: { tipo: AudioBuffer } }
  var pendentes = new WeakMap();  // contexto de áudio -> { estilo: Promise }
  var TIPOS = ['tecla', 'espaco', 'enter', 'apagar', 'tab'];
  // Medido contra o som antigo (média de 24 toques, com o sorteio e o ruído de antes): estes
  // fatores deixam cada som com a mesma energia de antes, então o volume que a pessoa já
  // conhecia não muda.
  var AJUSTE = {
    maquina: { tecla: 0.929, espaco: 0.942, enter: 0.991, apagar: 0.942, tab: 0.974 },
    maquina2: { tecla: 0.951, espaco: 0.959, enter: 0.994, apagar: 1.005, tab: 0.969 },
    mecanico: { tecla: 0.935, espaco: 0.958, enter: 0.958, apagar: 0.943, tab: 0.93 },
    gotas: { tecla: 0.999, espaco: 0.998, enter: 1.0, apagar: 1.0, tab: 1.001 },
    madeira: { tecla: 0.97, espaco: 0.984, enter: 0.963, apagar: 0.962, tab: 1.002 }
  };

  function duracaoDe(estilo, tipo) { return estilo === 'maquina' && tipo === 'enter' ? 1.4 : 0.6; }

  function renderizar(oc) {
    return new Promise(function (ok, falha) {
      var p = oc.startRendering();
      if (p && p.then) { p.then(ok, falha); } else { oc.oncomplete = function (e) { ok(e.renderedBuffer); }; }
    });
  }

  // Desenha todos os sons de um estilo (ou dos avisos) na taxa de amostragem dada.
  function assar(sr, estilo) {
    var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OAC) { return Promise.reject(new Error('sem OfflineAudioContext')); }
    var tipos = estilo === 'avisos' ? ['ok', 'erro'] : TIPOS;
    return Promise.all(tipos.map(function (tipo) {
      var oc = new OAC(1, Math.ceil(sr * duracaoDe(estilo, tipo)), sr);
      desenhar(oc, oc.destination, 0, estilo === 'avisos' ? 'maquina' : estilo, tipo, 'a', 1);
      return renderizar(oc).then(function (b) { return [tipo, b]; });
    })).then(function (pares) {
      var m = {};
      pares.forEach(function (q) {
        var k = (AJUSTE[estilo] || {})[q[0]];
        if (k) { var d = q[1].getChannelData(0); for (var i = 0; i < d.length; i++) { d[i] *= k; } }
        m[q[0]] = q[1];
      });
      return m;
    });
  }

  function preparar(c, estilo) {
    if (estilo === 'zx') { cliquesZx(c); return Promise.resolve(); }
    var feitos = prontos.get(c);
    if (!feitos) { feitos = {}; prontos.set(c, feitos); }
    if (feitos[estilo]) { return Promise.resolve(); }
    var pend = pendentes.get(c);
    if (!pend) { pend = {}; pendentes.set(c, pend); }
    if (!pend[estilo]) {
      pend[estilo] = assar(c.sampleRate, estilo).then(function (m) { feitos[estilo] = m; }, function () { pend[estilo] = null; });
    }
    return pend[estilo];
  }

  // Toca uma gravação pronta. O começo vai para a próxima amostra inteira.
  function tocarBuf(c, saida, t, b) {
    var f = c.createBufferSource();
    f.buffer = b;
    f.connect(saida);
    f.start(Math.ceil(t * c.sampleRate) / c.sampleRate);
  }

  // Toca o som pronto, se já estiver pronto. Devolve false se ainda não estiver.
  function tocarPronto(c, saida, t, estilo, tipo) {
    var jogo = prontos.get(c), m = jogo && jogo[AVISOS[tipo] ? 'avisos' : estilo], b = m && m[tipo];
    if (!b) { return false; }
    tocarBuf(c, saida, t, b);
    return true;
  }

  // Campainha da máquina de escrever: um tom com parciais que não são múltiplos exatos.
  function sino(c, saida, t, v) {
    [[1, 1.0, 1.2], [2.76, 0.45, 0.7], [5.4, 0.2, 0.35], [8.9, 0.08, 0.18]].forEach(function (p) {
      tom(c, saida, t, { f: 2350 * p[0], d: p[2], v: v * p[1] });
    });
  }

  // Vogal falada, de mentirinha: uma onda serrilhada (a "voz") passada por dois
  // filtros que imitam a boca (os formantes). Serve para o "uh-oh" do Enter.
  // o: f (altura no começo), f1 (no fim), F1 e F2 (formantes), d, v
  function vogal(c, saida, t, o) {
    var osc = c.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(o.f, t);
    osc.frequency.exponentialRampToValueAtTime(o.f1 || o.f, t + o.d);
    var g = c.createGain(), a = o.a || 0.012;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.setValueAtTime(o.v, t + o.d * 0.5);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.d);
    [[o.F1, 1], [o.F2, 0.6]].forEach(function (p) {
      var f = c.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = p[0]; f.Q.value = 6;
      var m = c.createGain(); m.gain.value = p[1];
      osc.connect(f); f.connect(m); m.connect(g);
    });
    g.connect(saida);
    osc.start(t); osc.stop(t + o.d + 0.02);
  }

  // O "uh-oh": duas sílabas, a segunda mais grave e mais longa.
  function uhoh(c, saida, t, v) {
    vogal(c, saida, t, { f: 400, f1: 370, F1: 640, F2: 1190, d: 0.11, v: v });
    vogal(c, saida, t + 0.15, { f: 330, f1: 235, F1: 470, F2: 830, d: 0.3, v: v * 0.9 });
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
    maquina2: {
      // Uma batida leve de máquina de escrever e, em cima, dois tons curtos que
      // descem ("uh-oh"); no Enter, o "uh-oh" inteiro.
      tecla: function (c, s, t, r) {
        sopro(c, s, t, { f: 2300 * r, q: 1, d: 0.012, v: 0.3 });
        tom(c, s, t, { f: 165 * r, f1: 80, d: 0.035, v: 0.3 });
        tom(c, s, t + 0.012, { f: 880 * r, d: 0.04, v: 0.13 });
        tom(c, s, t + 0.052, { f: 660 * r, d: 0.06, v: 0.11 });
      },
      espaco: function (c, s, t, r) {
        tom(c, s, t, { f: 120 * r, f1: 55, d: 0.07, v: 0.4 });
        tom(c, s, t + 0.012, { f: 587 * r, d: 0.05, v: 0.12 });
        tom(c, s, t + 0.07, { f: 440 * r, d: 0.09, v: 0.11 });
      },
      enter: function (c, s, t) {
        tom(c, s, t, { f: 130, f1: 60, d: 0.06, v: 0.35 });
        uhoh(c, s, t + 0.03, 0.9);
      },
      apagar: function (c, s, t, r) {
        sopro(c, s, t, { f: 1800 * r, q: 1, d: 0.01, v: 0.2 });
        tom(c, s, t + 0.005, { f: 660 * r, d: 0.04, v: 0.1 });
        tom(c, s, t + 0.045, { f: 880 * r, d: 0.05, v: 0.09 });
      },
      tab: function (c, s, t, r) {
        tom(c, s, t, { f: 105 * r, f1: 55, d: 0.06, v: 0.3 });
        tom(c, s, t + 0.01, { f: 784 * r, d: 0.045, v: 0.12 });
        tom(c, s, t + 0.07, { f: 587 * r, d: 0.05, v: 0.11 });
        tom(c, s, t + 0.13, { f: 440 * r, d: 0.08, v: 0.1 });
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
      // O clique do teclado original: curtíssimo, fraco e sempre igual (no
      // Spectrum, o "comprimento do clique" é uma variável do sistema, a PIP, e
      // o normal é quase não se ouvir). Vem pronto de cliquesZx(), amostra por amostra.
      tecla: function (c, s, t) { cliqueZx(c, s, t, 'tecla'); },
      espaco: function (c, s, t) { cliqueZx(c, s, t, 'espaco'); },
      enter: function (c, s, t) { cliqueZx(c, s, t, 'enter'); },
      apagar: function (c, s, t) { cliqueZx(c, s, t, 'apagar'); },
      tab: function (c, s, t) { cliqueZx(c, s, t, 'tab'); }
    },
    gotas: {
      tecla: function (c, s, t, r) {
        var f = 593 * r; // antes: 520 a 666 Hz conforme o milésimo de segundo; agora a média, sempre igual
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
    },
    madeira: {
      // Uma batida de dedo na madeira: grave, abafada (o ruído passa por um filtro
      // que corta o agudo) e bem baixinha.
      tecla: function (c, s, t, r) {
        tom(c, s, t, { f: 150 * r, f1: 95, d: 0.07, v: 0.7 });
        tom(c, s, t, { f: 310 * r, f1: 200, d: 0.035, v: 0.22 });
        sopro(c, s, t, { filtro: 'lowpass', f: 700, q: 0.7, d: 0.018, v: 0.45 });
      },
      espaco: function (c, s, t, r) {
        tom(c, s, t, { f: 105 * r, f1: 62, d: 0.11, v: 0.8 });
        tom(c, s, t, { f: 240 * r, f1: 150, d: 0.05, v: 0.2 });
        sopro(c, s, t, { filtro: 'lowpass', f: 480, q: 0.7, d: 0.05, v: 0.5 });
      },
      enter: function (c, s, t, r) {
        tom(c, s, t, { f: 130 * r, f1: 80, d: 0.08, v: 0.7 });
        sopro(c, s, t, { filtro: 'lowpass', f: 650, q: 0.7, d: 0.02, v: 0.45 });
        tom(c, s, t + 0.1, { f: 105 * r, f1: 66, d: 0.1, v: 0.55 });
        sopro(c, s, t + 0.1, { filtro: 'lowpass', f: 520, q: 0.7, d: 0.02, v: 0.35 });
      },
      apagar: function (c, s, t, r) {
        tom(c, s, t, { f: 225 * r, f1: 150, d: 0.045, v: 0.45 });
        sopro(c, s, t, { filtro: 'lowpass', f: 900, q: 0.7, d: 0.012, v: 0.35 });
      },
      tab: function (c, s, t, r) {
        tom(c, s, t, { f: 118 * r, f1: 72, d: 0.08, v: 0.65 });
        sopro(c, s, t, { filtro: 'lowpass', f: 600, q: 0.7, d: 0.02, v: 0.4 });
        tom(c, s, t + 0.07, { f: 150 * r, f1: 95, d: 0.07, v: 0.5 });
      }
    }
  };

  // Avisos: iguais em todos os estilos.
  var AVISOS = {
    ok: function (c, s, t) {
      tom(c, s, t, { f: 1318.5, d: 0.12, v: 0.15 });
      tom(c, s, t + 0.08, { f: 1760, d: 0.2, v: 0.15 });
      tom(c, s, t + 0.08, { f: 3520, d: 0.08, v: 0.03 });
    },
    erro: function (c, s, t) {
      tom(c, s, t, { onda: 'triangle', f: 220, f1: 150, d: 0.16, v: 0.22 });
      tom(c, s, t + 0.12, { onda: 'triangle', f: 185, f1: 120, d: 0.2, v: 0.22 });
    }
  };

  // Ajuste fino de volume entre os estilos, para nenhum parecer muito mais alto
  // que outro (a madeira, de sons graves, precisa de um empurrão para ser ouvida).
  var NIVEL = { maquina: 1, maquina2: 1, mecanico: 0.6, zx: 1, gotas: 1.1, madeira: 0.65 };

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

  // 0,6: o conjunto todo ficou mais baixo que na primeira versão (a pessoa achou alto demais).
  function volume() { return 0.6 * Math.pow(estado.vol / 100, 2); }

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
      preparar(ctx, estado.pacote);
      preparar(ctx, 'avisos');
    }
    if (ctx.state === 'suspended' && ctx.resume) { ctx.resume().catch(function () {}); }
    mestre.gain.value = volume();
    return ctx;
  }

  function tocar(tipo, tecla, forcar) {
    if (!forcar && !(AVISOS[tipo] ? estado.avisos : estado.on)) { return; }
    var agora = performance.now();
    if (!forcar && estado.pacote !== 'zx' && agora - ultimo < 14) { return; }
    ultimo = agora;
    var c = audio();
    if (!c) { return; }
    try {
      var t = c.currentTime + 0.002;
      var chave = AVISOS[tipo] ? 'avisos' : estado.pacote;
      if (chave === 'zx' || !tocarPronto(c, mestre, t, estado.pacote, tipo)) {
        if (chave !== 'zx') { preparar(c, chave); }
        desenhar(c, mestre, t, estado.pacote, tipo, tecla, 1);
      }
    } catch (x) { /* um som que falha não pode atrapalhar a escrita */ }
  }

  // Uma frase digitada, para ouvir o estilo: "olá bom" ... apaga ... "m" Enter.
  var numAmostra = 0;
  function amostra() {
    timers.forEach(clearTimeout);
    timers = [];
    var meu = ++numAmostra, c = audio();
    var pronto = c ? Promise.all([preparar(c, estado.pacote), preparar(c, 'avisos')]) : Promise.resolve();
    pronto.then(function () { if (meu === numAmostra) { tocarAmostra(); } });
  }
  function tocarAmostra() {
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
    _desenhar: desenhar,
    // para testes: gravações prontas e tocar uma gravação
    _assar: assar,
    _tocarBuf: tocarBuf
  };
})();
