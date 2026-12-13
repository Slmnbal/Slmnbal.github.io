/* Site eki: öne çıkan projeye kalite rozetleri ve iş akışı şeridi ekler.
   main.js'e dokunmaz. main.js #featured bölümünü (dil değişiminde de) baştan kurar; bu betik
   MutationObserver ile bölümün doğrudan çocuklarını izler ve eki yoksa ya da dili eskiyse yeniden ekler.
   Metin yalnızca textContent ile yazılır; dış istek yok; hata olursa sessizce hiçbir şey eklenmez.
   Metinler content.json'daki featured.approach / results ifadelerine dayanır. */
(function () {
  'use strict';

  var MARK = 'data-apple-ekler';

  var T = {
    en: {
      badgesLabel: 'Project quality',
      pipelineLabel: 'Project pipeline',
      badges: ['700+ automated tests', 'GitHub Actions CI', 'Model card'],
      steps: [
        ['Data', '13.7M flights · 30 US airports'],
        ['Model', 'LightGBM · time-based validation'],
        ['Calibration', 'Calibrated probabilities · conformal intervals'],
        ['Optimization', 'Newsvendor · LP/MILP (Pyomo, HiGHS)'],
        ['Decision', 'Schedule buffer']
      ]
    },
    tr: {
      badgesLabel: 'Proje kalitesi',
      pipelineLabel: 'Proje iş akışı',
      badges: ['700+ otomatik test', 'GitHub Actions CI', 'Model kartı'],
      steps: [
        ['Veri', '13,7 milyon uçuş · 30 ABD havalimanı'],
        ['Model', 'LightGBM · zamana dayalı doğrulama'],
        ['Kalibrasyon', 'Kalibre edilmiş olasılıklar · conformal aralıklar'],
        ['Optimizasyon', 'Newsvendor · LP/MILP (Pyomo, HiGHS)'],
        ['Karar', 'Tarife tamponu']
      ]
    }
  };

  function node(tag, cls, text, attrs) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    if (attrs) for (var k in attrs) if (Object.prototype.hasOwnProperty.call(attrs, k)) n.setAttribute(k, attrs[k]);
    return n;
  }

  function currentLang() {
    var l = (document.documentElement.lang || 'en').toLowerCase().slice(0, 2);
    return T[l] ? l : 'en';
  }

  function build(lang) {
    var t = T[lang];
    var wrap = node('div', 'apple-ekler', null, { 'data-apple-ekler': lang });

    var badges = node('ul', 'ek-badges', null, { 'aria-label': t.badgesLabel });
    t.badges.forEach(function (b) { badges.appendChild(node('li', null, b)); });

    var ol = node('ol', 'ek-pipeline', null, { 'aria-label': t.pipelineLabel });
    t.steps.forEach(function (s) {
      var li = node('li', 'ek-step');
      li.appendChild(node('span', 'ek-step-name', s[0]));
      li.appendChild(node('span', 'ek-step-sub', s[1]));
      ol.appendChild(li);
    });

    wrap.appendChild(badges);
    wrap.appendChild(ol);
    return wrap;
  }

  var busy = false;
  function ensure() {
    if (busy) return;
    busy = true;
    try {
      var sec = document.getElementById('featured');
      var head = sec && sec.querySelector('.featured-head');
      if (!head || !head.parentNode) return;            // bölüm henüz çizilmedi
      var lang = currentLang();
      var old = sec.querySelector('[' + MARK + ']');
      if (old && old.getAttribute(MARK) === lang) return; // zaten var, doğru dilde
      var fresh = build(lang);
      if (old) old.parentNode.replaceChild(fresh, old);
      else head.parentNode.insertBefore(fresh, head.nextSibling);
    } catch (e) {
      /* sessiz: sayfa bozulmaz */
    } finally {
      busy = false;
    }
  }

  /* Giriş alt satırı: " · " ile ayrılmış parçaları bölünmez (nowrap) span'lere sarar; ayırıcı önceki parçanın
     sonunda kalır, parçalar arası düz boşluk satır kırılma noktasıdır. Böylece hiçbir satır "·" ile başlamaz.
     Metin değişmez (textContent aynı); ekran okuyucu aynı okur. Sarılmışsa (.ek-nb var) tekrar dokunmaz. */
  function wrapSubline() {
    try {
      var p = document.querySelector('#about .hero-subline');
      if (!p || p.querySelector('.ek-nb')) return;
      var text = p.textContent;
      var parts = text.split(' · ');
      if (parts.length < 2) return;
      while (p.firstChild) p.removeChild(p.firstChild);
      parts.forEach(function (part, i) {
        var last = i === parts.length - 1;
        p.appendChild(node('span', 'ek-nb', last ? part : part + ' ·'));
        if (!last) p.appendChild(document.createTextNode(' '));
      });
    } catch (e) { /* sessiz */ }
  }

  try {
    var about = document.getElementById('about');
    if (about && typeof MutationObserver !== 'undefined') {
      // main.js hero'yu yeniden çizince #about'un çocuğu (.wrap) yenilenir; yalnızca doğrudan çocuklar izlenir,
      // bizim değişikliğimiz daha derinde olduğu için gözlemciyi tetiklemez (döngü yok).
      new MutationObserver(wrapSubline).observe(about, { childList: true });
    }
    wrapSubline();
  } catch (e) { /* sessiz */ }

  try {
    var sec = document.getElementById('featured');
    if (!sec || typeof MutationObserver === 'undefined') return;
    // Yalnızca doğrudan çocuklar (fill: .wrap silinir/eklenir); kendi eklememiz .wrap'in içinde, gözlemciyi tetiklemez.
    new MutationObserver(function () { ensure(); }).observe(sec, { childList: true });
    ensure();
  } catch (e) { /* sessiz */ }
})();
