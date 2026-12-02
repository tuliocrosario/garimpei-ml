/* Botão "Capturar ofertas" do GarimpeiML.
   Roda na página que você está vendo no Mercado Livre (Central de Afiliados,
   página de Ofertas, buscas), lê os produtos na tela e abre o painel com eles.
   A página instalar.html transforma este arquivo no botão de favoritos. */
(function () {
  var PAINEL = 'https://tuliocrosario.github.io/garimpei-ml/';
  if (!/mercadoli(v|b)re\.com/.test(location.hostname)) {
    alert('GarimpeiML: abra a Central de Afiliados do Mercado Livre e clique de novo.');
    return;
  }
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
      frete_gratis: frete,
      url: url,
      imagem: imagem(card.querySelector('img')),
      busca: 'central'
    });
  });
  if (!ofertas.length) {
    alert('GarimpeiML: não achei produtos com desconto nesta página. Role a página para carregar mais e tente de novo.');
    return;
  }
  var json = JSON.stringify({ capturado_em: new Date().toISOString(), ofertas: ofertas });
  var b64 = btoa(unescape(encodeURIComponent(json)));
  window.open(PAINEL + '#importar=' + encodeURIComponent(b64), 'garimpeiml');
})();
