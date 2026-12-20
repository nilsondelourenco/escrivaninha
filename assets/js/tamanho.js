/* Tamanho da letra em números (1.22.0).
   No menu "Aa" (Aparência do texto), junto das quatro medidas de sempre, entra uma linha com um campo para
   digitar o tamanho em pontos (como no Word) e os botões − e +. O tamanho continua guardado em pixels no
   mesmo lugar de antes (a preferência "size" do editor); só muda a forma de escolher: 1 pt = 4/3 de pixel.
   O número vale para a fonte-base: a EB Garamond aparece 8% maior e a fonte do sistema 10% menor,
   como já acontecia. Se este arquivo não carregar, o menu fica exatamente como era. */
(function () {
  'use strict';

  var MIN_PT = 8, MAX_PT = 48;

  function pxDePt(pt) { return Math.round(pt * 4 / 3 * 100) / 100; }
  function ptDePx(px) { return Math.round(px * 0.75 * 100) / 100; }

  function lingua() {
    try { return document.documentElement.lang || navigator.language || 'pt-BR'; } catch (e) { return 'pt-BR'; }
  }
  // 14.25 vira "14,25" em português e "14.25" em inglês; 12 vira "12".
  function formatar(pt) {
    try { return new Intl.NumberFormat(lingua(), { maximumFractionDigits: 2, useGrouping: false }).format(pt); }
    catch (e) { return String(pt); }
  }
  // Aceita "14", "14,5", "14.5" e "14 pt". Devolve um número entre MIN_PT e MAX_PT, ou null se não der para ler.
  function ler(texto) {
    var t = String(texto).replace(/pt/i, '').replace(/\s+/g, '').replace(',', '.');
    if (!/^\d+(\.\d+)?$/.test(t)) { return null; }
    var n = parseFloat(t);
    if (!isFinite(n)) { return null; }
    n = Math.round(n * 100) / 100;
    return Math.min(MAX_PT, Math.max(MIN_PT, n));
  }

  function botao(texto, titulo) {
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = texto;
    b.title = titulo;
    b.setAttribute('aria-label', titulo);
    return b;
  }

  // menu: o elemento devolvido por _e(); store: o Xt do editor (get/set).
  function inserir(menu, store) {
    try {
      if (!menu || !store || menu.querySelector('.menu-tamanho')) { return; }
      var cab = menu.querySelector('.menu-head');
      if (!cab) { return; }
      var linha = document.createElement('div');
      linha.className = 'menu-tamanho';
      linha.setAttribute('role', 'group');
      var menos = botao('−', 'Diminuir a letra');
      var campo = document.createElement('input');
      campo.type = 'text';
      campo.inputMode = 'decimal';
      campo.autocomplete = 'off';
      campo.spellcheck = false;
      campo.setAttribute('aria-label', 'Tamanho da letra em pontos');
      campo.title = 'Tamanho da letra em pontos';
      var un = document.createElement('span');
      un.className = 'un';
      un.textContent = 'pt';
      var mais = botao('+', 'Aumentar a letra');
      linha.append(menos, campo, mais, un);
      cab.after(linha);

      function atual() { return ptDePx(store.get().size); }
      function mostrar() { campo.value = formatar(atual()); }
      function aplicar(pt) {
        var px = pxDePt(pt);
        if (px !== store.get().size) { store.set({ size: px }); }
        mostrar();
      }
      function passo(d) {
        var pt = ler(campo.value);
        if (pt === null) { pt = atual(); }
        // de 1 em 1 ponto; a partir de um tamanho quebrado (14,25) vai para o inteiro mais próximo na direção
        var alvo = d > 0 ? Math.floor(pt) + 1 : Math.ceil(pt) - 1;
        aplicar(Math.min(MAX_PT, Math.max(MIN_PT, alvo)));
      }
      mostrar();

      menos.addEventListener('click', function () { passo(-1); });
      mais.addEventListener('click', function () { passo(1); });
      campo.addEventListener('keydown', function (e) {
        // as setas do menu pulariam para outro item; aqui elas mudam o número
        if (e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); passo(1); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); e.stopPropagation(); passo(-1); }
        else if (e.key === 'Enter') {
          e.preventDefault(); e.stopPropagation();
          var pt = ler(campo.value);
          if (pt === null) { mostrar(); } else { aplicar(pt); campo.select(); }
        }
      });
      campo.addEventListener('change', function () {
        var pt = ler(campo.value);
        if (pt === null) { mostrar(); } else { aplicar(pt); }
      });
      campo.addEventListener('focus', function () { campo.select(); });

      // a linha nova aumenta o menu: se passou do rodapé da janela, sobe um pouco
      var r = menu.getBoundingClientRect();
      if (r.bottom > window.innerHeight - 8) {
        menu.style.top = Math.max(8, window.innerHeight - 8 - r.height) + 'px';
      }
    } catch (e) { /* o menu segue como era */ }
  }

  window.EscTamanho = { inserir: inserir, _ler: ler, _formatar: formatar, _pxDePt: pxDePt, _ptDePx: ptDePx, MIN_PT: MIN_PT, MAX_PT: MAX_PT };
})();
