/* Botão "Capturar ofertas" do GarimpeiML.
   Roda na página que você está vendo no Mercado Livre e abre o painel com o que achou:
   - Central de Afiliados, Ofertas, buscas: produtos com desconto (e cupom do produto, se houver)
   - Página de Cupons (mercadolivre.com.br/cupons): cupons que qualquer pessoa pode ativar
   A página instalar.html transforma este arquivo no botão de favoritos. */
(function () {
  var PAINEL = 'https://tuliocrosario.github.io/garimpei-ml/';
  if (!/mercadoli(v|b)re\.com/.test(location.hostname)) {
    alert('GarimpeiML: abra a Central de Afiliados (ou a página de Cupons) do Mercado Livre e clique de novo.');
    return;
  }
  function txt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
  function valor(el) {
    if (!el) return 0;
    var f = el.querySelector('.andes-money-amount__fraction');
    var c = el.querySelector('.andes-money-amount__cents');
    if (!f) return 0;
    return parseFloat(f.textContent.replace(/\D/g, '') + '.' + (c ? c.textContent.replace(/\D/g, '') : '0'));
  }
  function imagem(img) {
    if (!img) return '';
    var s = img.getAttribute('data-src') || img.src || '';
    var m = s.match(/D_[A-Z_0-9]*?_?(\d+-ML[A-Z]\d+_\d+)/);
    return m ? 'https://http2.mlstatic.com/D_NQ_NP_' + m[1] + '-O.jpg' : s;
  }
  function enviar(dados, vazio) {
    if (!(dados.ofertas || dados.cupons || []).length) { alert(vazio); return; }
    dados.capturado_em = new Date().toISOString();
    var b64 = btoa(unescape(encodeURIComponent(JSON.stringify(dados))));
    var destino = PAINEL + '#importar=' + encodeURIComponent(b64);
    var aba = window.open(destino, 'garimpeiml');
    if (!aba) location.href = destino; // bloqueador de pop-up: abre na mesma aba
  }

  // ---------- Página de cupons
  var cartoes = document.querySelectorAll('.coupon-card');
  if (cartoes.length) {
    var vistosC = {}, cupons = [];
    cartoes.forEach(function (c) {
      var botao = txt(c.querySelector('button, a.andes-button'));
      if (!/aplicar/i.test(botao)) return; // "Conferir" = cupom pessoal já ativado (ex.: seguidor de loja)
      var tEl = c.querySelector('.title');
      var titulo = (tEl && tEl.getAttribute('title')) || txt(tEl);
      if (!titulo || vistosC[titulo]) return;
      vistosC[titulo] = 1;
      var subs = [].map.call(c.querySelectorAll('.subtitle'), txt);
      var minimo = '', limite = '', onde = subs[0] || '';
      subs.forEach(function (s) {
        if (/sem compra m[ií]nima/i.test(s)) minimo = 'sem compra mínima';
        else if (/compra m[ií]nima/i.test(s)) minimo = 'compra mín. ' + s.replace(/compra m[ií]nima/i, '').replace('R$', 'R$ ').trim();
        if (/limite/i.test(s)) limite = s.replace(/limite de/i, '').replace('R$', 'R$ ').trim();
      });
      var resto = txt(c).replace(botao, '');
      var prazo = (resto.match(/Vence [^A-Z]*|Est[aá] esgotando!?|Acaba[^A-Z]*/) || [''])[0].trim();
      cupons.push({ titulo: titulo, onde: onde, minimo: minimo, limite: limite, prazo: prazo });
    });
    enviar({ cupons: cupons }, 'GarimpeiML: não achei cupons para ativar nesta página.');
    return;
  }

  // ---------- Páginas de produtos
  var vistos = {}, ofertas = [];
  document.querySelectorAll('.poly-card').forEach(function (card) {
    var a = card.querySelector('a.poly-component__title') || card.querySelector('a[href*="MLB"]');
    if (!a) return;
    var u = new URL(a.href, location.href);
    var url = u.origin + u.pathname;
    var id = (url.match(/MLBU?-?\d+/) || [url])[0].replace('-', '');
    if (vistos[id]) return;
    var preco = valor(card.querySelector('.poly-price__current .andes-money-amount'));
    var orig = valor(card.querySelector('.andes-money-amount--previous'));
    if (!preco || !orig || orig <= preco) return; // só produtos com desconto
    var disc = card.querySelector('.andes-money-amount__discount, .poly-price__disc-label');
    var pill = card.querySelector('.poly-component__chip') || card.querySelector('.poly-pill__pill');
    var com = pill && /GANHOS[^%]*?(\d+)\s*%/i.exec(pill.textContent);
    var cupom = txt(card.querySelector('.poly-coupons__pill')).replace(/R\$\s*/g, 'R$ ');
    var frete = /frete gr[aá]tis|chegar[aá] gr[aá]tis/i.test(card.textContent);
    vistos[id] = 1;
    ofertas.push({
      id: id,
      titulo: a.textContent.trim(),
      preco: preco,
      preco_original: orig,
      desconto: Math.round((1 - preco / orig) * 100),
      pix: !!(disc && /pix/i.test(disc.textContent)),
      comissao: com ? +com[1] : null,
      cupom: cupom || null,
      frete_gratis: frete,
      url: url,
      imagem: imagem(card.querySelector('img')),
      busca: 'central'
    });
  });
  enviar({ ofertas: ofertas }, 'GarimpeiML: não achei produtos com desconto nesta página. Role a página para carregar mais e tente de novo.');
})();
