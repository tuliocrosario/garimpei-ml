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
  function enviar(dados, vazio, abaPronta) {
    if (!(dados.ofertas || dados.cupons || []).length) { if (abaPronta) abaPronta.close(); alert(vazio); return; }
    dados.capturado_em = new Date().toISOString();
    var b64 = btoa(unescape(encodeURIComponent(JSON.stringify(dados))));
    var destino = PAINEL + '#importar=' + encodeURIComponent(b64);
    if (abaPronta && !abaPronta.closed) { abaPronta.location.href = destino; return; }
    var aba = window.open(destino, 'garimpeiml');
    if (!aba) location.href = destino; // bloqueador de pop-up: abre na mesma aba
  }

  // ---------- Página de cupons
  // Lê a página aberta e as seguintes do mesmo filtro (categoria, "acabam hoje"...).
  var MAX_PAGINAS = 12;
  function cuponsDa(raiz, vistosC, cupons, categoria) {
    raiz.querySelectorAll('.coupon-card').forEach(function (c) {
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
      cupons.push({ titulo: titulo, onde: onde, minimo: minimo, limite: limite, prazo: prazo, categoria: categoria });
    });
  }
  if (document.querySelector('.coupon-card')) {
    var vistosC = {}, cupons = [];
    var categoria = txt(document.querySelector('h1')) || 'Cupons';
    cuponsDa(document, vistosC, cupons, categoria);
    // abre a aba do painel já no clique (depois o navegador bloquearia como pop-up)
    var abaPainel = window.open('about:blank', 'garimpeiml');
    var aviso = document.createElement('div');
    aviso.style.cssText = 'position:fixed;top:12px;right:12px;z-index:99999;background:#2d3277;color:#fff;padding:12px 16px;border-radius:10px;font:600 15px system-ui';
    document.body.appendChild(aviso);
    var base = new URL(location.href);
    var pag0 = +(base.searchParams.get('page') || 0);
    (async function () {
      for (var i = 1; i < MAX_PAGINAS; i++) {
        aviso.textContent = 'GarimpeiML: lendo cupons, página ' + (i + 1) + '… (' + cupons.length + ' até agora)';
        base.searchParams.set('page', pag0 + i);
        try {
          var r = await fetch(base.href, { credentials: 'include' });
          if (!r.ok) break;
          var doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          if (!doc.querySelector('.coupon-card')) break;
          var antes = Object.keys(vistosC).length;
          cuponsDa(doc, vistosC, cupons, categoria);
          if (Object.keys(vistosC).length === antes && !doc.querySelectorAll('.coupon-card').length) break;
        } catch (e) { break; }
      }
      aviso.remove();
      enviar({ cupons: cupons, categoria: categoria }, 'GarimpeiML: não achei cupons para ativar nesta página.', abaPainel);
    })();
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
