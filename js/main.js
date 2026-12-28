/* Portföy sitesi: içeriği content.json'dan çizer. Dil (EN/TR), tema, bölüm gezinmesi.
   Framework yok, dış istek yok. Metinler yalnızca content.json'dan gelir;
   Arayüz metinleri de content.json → ui içindedir; içerik yüklenemezse
   yalnızca LOAD_ERROR_FALLBACK (kısa İngilizce yedek) gösterilir. */
(function () {
  'use strict';

  var LANGS = ['en', 'tr'];
  // İçerik (content.json) yüklenemezse ui.load_error okunamaz; bu yüzden iki dilde küçük yedek.
  var LOAD_ERROR_FALLBACK = {
    en: 'The content could not be loaded. Reload the page or use the links below.',
    tr: 'İçerik yüklenemedi. Sayfayı yenileyin ya da aşağıdaki bağlantıları kullanın.'
  };

  var state = { data: null, lang: 'en' };

  /* ---------- yardımcılar ---------- */
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, val);
    } catch (e) { /* depolama kapalı */ }
    return null;
  }

  function s(o) { return o && (o[state.lang] || o.en) || ''; }       // content.json {en,tr}
  // Düz metin (araç adı) ya da {en, tr} nesnesi: beceri adları ve proje beceri etiketleri.
  function txt(x) { return typeof x === 'string' ? x : s(x); }
  function ui(key) { return (state.data.ui[key] && s(state.data.ui[key])) || ''; }

  function el(tag, attrs, kids) {
    var n = document.createElement(tag), k;
    if (attrs) {
      for (k in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, k) || attrs[k] == null) continue;
        if (k === 'text') n.textContent = attrs[k];
        else n.setAttribute(k, attrs[k]);
      }
    }
    (kids || []).forEach(function (c) {
      if (c == null) return;
      n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return n;
  }

  function link(item, cls) {
    // href düz metin ya da {en, tr} nesnesi olabilir.
    var href = typeof item.href === 'string' ? item.href : s(item.href);
    var a = el('a', { 'class': cls, href: href }, [s(item.label)]);
    if (/^https?:\/\//i.test(href)) {
      a.setAttribute('target', '_blank');
      a.setAttribute('rel', 'noopener noreferrer');
      a.appendChild(el('span', { 'class': 'sr-only', text: ' (' + (ui('opens_new_tab') || ui('external_link_hint')) + ')' }));
    } else if (/\.pdf$/i.test(href)) {
      a.setAttribute('download', '');
    }
    return a;
  }

  function heading(tag, id, text, cls) { return el(tag, { id: id, 'class': cls, text: text }); }

  function fill(id, nodes, wrapped) {
    var sec = document.getElementById(id);
    if (!sec) return;
    while (sec.firstChild) sec.removeChild(sec.firstChild);
    sec.appendChild(el('div', { 'class': 'wrap' + (wrapped || '') }, nodes));
  }

  function byId(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  /* ---------- dil ve tema ---------- */
  function initialLang() {
    var m = /[?&]lang=(en|tr)\b/i.exec(location.search);
    if (m) return m[1].toLowerCase();
    var saved = store('lang');
    return LANGS.indexOf(saved) >= 0 ? saved : 'en';
  }

  function setLang(lang, persist) {
    state.lang = lang;
    if (persist) {
      store('lang', lang);
      try {
        var u = new URL(location.href);
        u.searchParams.set('lang', lang);
        history.replaceState(null, '', u.pathname + u.search + u.hash);
      } catch (e) { /* eski tarayıcı */ }
    }
    render();
  }

  function effectiveTheme() {
    var t = document.documentElement.getAttribute('data-theme');
    if (t === 'light' || t === 'dark') return t;
    // Varsayılan koyu; yalnızca sistem açık tercih ediyorsa açık (CSS ile aynı kural).
    return window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
  }

  function syncThemeButton() {
    var b = document.getElementById('theme-btn');
    b.setAttribute('aria-pressed', effectiveTheme() === 'dark' ? 'true' : 'false');
    // Düğme "koyu temaya geç" eylemini adlandırır; aria-pressed durumu bildirir.
    b.setAttribute('aria-label', ui('theme_dark'));
  }

  function toggleTheme() {
    var next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    store('theme', next);
    syncThemeButton();
  }

  /* ---------- bölümler ---------- */
  // Bölüm etiketi (eyebrow): "01 · Etiket". Numara, sayfadaki bölüm sırasından üretilir (hero numarasız);
  // numara aria-hidden. hideAll: etiket başlıkla aynı şeyi söylüyorsa tümü ekran okuyucudan gizlenir.
  function sectionNumber(id) {
    var secs = document.querySelectorAll('main > section.section');
    for (var i = 0; i < secs.length; i++) {
      if (secs[i].id === id) return (i < 9 ? '0' : '') + (i + 1);
    }
    return '';
  }
  function eyebrow(id, labelText, hideAll) {
    var num = sectionNumber(id);
    var kids = [];
    if (num) kids.push(el('span', { 'class': 'eyebrow-num', 'aria-hidden': 'true', text: num + ' · ' }));
    kids.push(labelText);
    var attrs = { 'class': 'eyebrow' };
    if (hideAll) attrs['aria-hidden'] = 'true';
    return el('p', attrs, kids);
  }
  function navLabel(id) {
    var n = byId(state.data.nav, id);
    return n ? s(n.label) : '';
  }

  function renderKpis() {
    var items = (state.data.hero.kpis || []).map(function (k) {
      var kids = [
        el('span', { 'class': 'kpi-value', text: s(k.value) }),
        el('span', { 'class': 'kpi-label', text: s(k.label) })
      ];
      if (k.detail) kids.push(el('span', { 'class': 'kpi-detail', text: s(k.detail) }));
      return el('li', null, [el('a', { 'class': 'kpi', href: k.href }, kids)]);
    });
    return items.length ? el('ul', { 'class': 'kpis' }, items) : null;
  }

  function renderHero() {
    var h = state.data.hero;
    var contact = state.data.contact.buttons;
    var main = [], quiet = [];
    h.buttons.forEach(function (b) {
      if (b.id === 'cv') main.push(link(b, 'btn btn--primary'));
      else if (b.id === 'github' || b.id === 'linkedin') main.push(link(b, 'btn btn--outline'));
      else quiet.push(link(b, 'link-quiet'));
    });
    var hf = byId(contact, 'huggingface');
    if (hf) quiet.unshift(link(hf, 'link-quiet'));

    var sec = document.getElementById('about');
    while (sec.firstChild) sec.removeChild(sec.firstChild);
    sec.appendChild(el('div', { 'class': 'wrap hero-inner' }, [
      // Yalnızca sunum: content.json'daki " · " ayırıcısı doğal bağlaca çevrilir.
      h.eyebrow ? el('p', { 'class': 'eyebrow', text: s(h.eyebrow).split(' · ').join(state.lang === 'tr' ? ' ve ' : ' & ') }) : null,
      heading('h1', 'h-about', h.name),
      el('p', { 'class': 'hero-headline', text: s(h.headline) }),
      el('p', { 'class': 'hero-subline', text: s(h.subline) }),
      el('p', { 'class': 'hero-summary', text: s(h.summary) }),
      el('div', { 'class': 'btn-row' }, main),
      el('div', { 'class': 'btn-row' }, quiet),
      renderKpis()
    ]));
  }

  function renderFeatured() {
    var f = state.data.featured;
    // Görsel: telefonda (dar ekranda) varsa dikey sürüm gösterilir (<picture>).
    function figure(im) {
      var kids = [];
      if (im.mobile) {
        kids.push(el('source', {
          media: '(max-width: 640px)', srcset: s(im.mobile.src),
          width: im.mobile.width, height: im.mobile.height
        }));
      }
      kids.push(el('img', {
        src: s(im.src), alt: s(im.alt),
        width: im.width, height: im.height, loading: 'lazy', decoding: 'async'
      }));
      return el('figure', { 'class': 'bx bx--wide bx--figure' }, [
        el('picture', null, kids), el('figcaption', { text: s(im.caption) })
      ]);
    }

    var stats = [], points = [];
    f.results.forEach(function (r) {
      if (r.value) {
        stats.push(el('li', { 'class': 'stat' }, [
          el('div', { 'class': 'stat-value', text: s(r.value) }),
          el('p', { 'class': 'stat-label', text: s(r.label) }),
          el('p', { 'class': 'stat-text', text: s(r.text) })
        ]));
      } else {
        points.push(el('li', { text: s(r.text) }));
      }
    });

    // "Limitations: ..." biçiminde gelen metinde etiketi kalın göster.
    var lim = s(f.limitations), idx = lim.indexOf(':'), limKids;
    if (idx > 0 && idx < 30) limKids = [el('strong', { text: lim.slice(0, idx + 1) }), ' ' + lim.slice(idx + 1).trim()];
    else limKids = [el('strong', { text: ui('limitations_label') + ': ' }), lim];

    // Bento: 7 kutu, DOM sırası = okuma sırası (görsel sıralama CSS order ile değiştirilmez).
    fill('featured', [
      el('div', { 'class': 'featured-head' }, [
        eyebrow('featured', s(f.label)),
        heading('h2', 'h-featured', s(f.title)),
        el('p', { 'class': 'meta-line', text: s(f.meta_line) }),
        el('p', { 'class': 'prose', text: s(f.summary) })
      ]),
      el('div', { 'class': 'bento' }, [
        figure(f.image),
        el('div', { 'class': 'bx bx--half' }, [el('h3', { text: ui('problem') }), el('p', { text: s(f.problem) })]),
        el('div', { 'class': 'bx bx--half' }, [el('h3', { text: ui('approach') }), el('p', { text: s(f.approach) })]),
        el('div', { 'class': 'bx bx--wide' }, [el('h3', { text: ui('results') }), el('ul', { 'class': 'stats' }, stats)]),
        f.eval_image ? figure(f.eval_image) : null,
        el('div', { 'class': 'bx bx--half' }, [el('ul', { 'class': 'points' }, points)]),
        el('div', { 'class': 'bx bx--half bx--limits' }, [el('p', null, limKids)]),
        el('div', { 'class': 'bx bx--wide' }, [
          el('h3', { 'class': 'sr-only', text: ui('links') }),
          el('div', { 'class': 'btn-row' }, f.links.map(function (l, i) {
            return link(l, i === 0 ? 'btn btn--primary' : 'btn btn--outline');
          }))
        ])
      ]),
      el('p', { 'class': 'disclaimer', text: s(f.disclaimer) })
    ]);
  }

  function renderProjects() {
    var cards = state.data.projects.map(function (p) {
      var kids = [
        el('h3', { text: s(p.title) }),
        el('p', { 'class': 'card-role', text: s(p.role) })
      ];
      if (p.tag) kids.push(el('p', { 'class': 'card-tag', text: s(p.tag) }));
      kids.push(el('p', { text: s(p.summary) }));
      if (p.evidence && p.evidence.length) {
        kids.push(el('div', null, [
          el('h4', { text: ui('evidence') }),
          el('ul', { 'class': 'bullets' }, p.evidence.map(function (e) { return el('li', { text: s(e) }); }))
        ]));
      }
      if (p.skills && p.skills.length) {
        // Etiket: ui.tools_used varsa o; yoksa "Beceriler / Skills" başlığı (skills_shown_in yanlış anlam veriyordu).
        var toolsLabel = ui('tools_used') || s(state.data.skills_section.title);
        kids.push(el('ul', { 'class': 'tags', 'aria-label': toolsLabel }, p.skills.map(function (k) {
          return el('li', { text: txt(k) });
        })));
      }
      if (p.links && p.links.length) {
        kids.push(el('div', { 'class': 'btn-row' }, p.links.map(function (l) { return link(l, 'btn btn--outline'); })));
      }
      return el('li', { 'class': 'card', id: 'project-' + p.id }, kids);
    });
    fill('projects', [
      eyebrow('projects', navLabel('projects'), true),
      heading('h2', 'h-projects', s(state.data.projects_section.title)),
      el('ul', { 'class': 'cards' }, cards)
    ]);
  }

  function renderExperience() {
    var jobs = state.data.experience.map(function (j) {
      // Tarih önce (DOM sırası): masaüstünde solda, mobilde üstte.
      return el('li', { 'class': 'job' }, [
        el('p', { 'class': 'job-period', text: s(j.period) }),
        el('div', { 'class': 'job-body' }, [
          el('div', { 'class': 'job-head' }, [
            // Resmi unvan Türkçe modda İngilizce kalıyorsa dil işareti ekle (WCAG 3.1.2).
            el('h3', { text: s(j.role), lang: (state.lang === 'tr' && j.role.en === j.role.tr) ? 'en' : null }),
            el('p', { 'class': 'job-company', text: j.company })
          ]),
          el('ul', null, j.bullets.map(function (b) { return el('li', { text: s(b) }); }))
        ])
      ]);
    });
    fill('experience', [
      eyebrow('experience', navLabel('experience'), true),
      heading('h2', 'h-experience', s(state.data.experience_section.title)),
      el('ol', { 'class': 'timeline' }, jobs)
    ]);
  }

  function projectTitle(id) {
    if (id === 'featured') return s(state.data.featured.title);
    var p = byId(state.data.projects, id);
    return p ? s(p.title) : '';
  }

  function renderSkills() {
    var d = state.data;
    var groups = d.skills.map(function (g) {
      var chips = g.items.map(function (it) {
        if (it.project) {
          var href = it.project === 'featured' ? '#featured' : '#project-' + it.project;
          var title = projectTitle(it.project);
          return el('li', null, [el('a', { 'class': 'chip chip--proof', href: href, title: title }, [
            el('span', { 'class': 'dot', 'aria-hidden': 'true' }),
            txt(it.name),
            el('span', { 'class': 'sr-only', text: ' (' + ui('evidence_legend') + ': ' + title + ')' })
          ])]);
        }
        return el('li', { 'class': 'chip', text: txt(it.name) });
      });
      var kids = [el('h3', { text: s(g.group) }), el('ul', { 'class': 'chips' }, chips)];
      if (g.note) kids.push(el('p', { 'class': 'group-note', text: s(g.note) }));
      return el('div', { 'class': 'bx skill-group' }, kids);
    });
    fill('skills', [
      eyebrow('skills', navLabel('skills'), true),
      heading('h2', 'h-skills', s(d.skills_section.title)),
      el('div', { 'class': 'skills-intro' }, [
        el('p', { 'class': 'prose', text: s(d.skills_section.intro) }),
        el('p', { 'class': 'legend' }, [el('span', { 'class': 'dot', 'aria-hidden': 'true' }), ui('evidence_legend')])
      ]),
      el('div', { 'class': 'skill-groups' }, groups)
    ]);
  }

  function renderEducation() {
    var d = state.data;
    fill('education', [
      eyebrow('education', navLabel('education'), true),
      heading('h2', 'h-education', s(d.education_section.title)),
      el('ul', { 'class': 'edu' }, d.education.map(function (e) {
        return el('li', null, [
          el('p', { 'class': 'degree', text: s(e.degree) }),
          el('p', { text: s(e.school) }),
          el('p', { 'class': 'period', text: e.period })
        ]);
      }))
    ]);
  }

  function renderContact() {
    var c = state.data.contact;
    fill('contact', [
      eyebrow('contact', navLabel('contact'), true),
      heading('h2', 'h-contact', s(c.title)),
      el('p', { 'class': 'contact-text', text: s(c.text) }),
      c.location ? el('p', { 'class': 'contact-location', text: s(c.location) }) : null,
      el('div', { 'class': 'btn-row' }, c.buttons.map(function (b) {
        return link(b, b.id === 'cv' ? 'btn btn--primary' : 'btn btn--outline');
      }))
    ]);
  }

  function renderChrome() {
    var d = state.data;
    document.documentElement.lang = state.lang;
    document.title = s(d.meta.title);
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', s(d.meta.description));
    var ogt = document.querySelector('meta[property="og:title"]');
    if (ogt) ogt.setAttribute('content', s(d.meta.title));
    var ogd = document.querySelector('meta[property="og:description"]');
    if (ogd) ogd.setAttribute('content', s(d.meta.description));

    document.getElementById('skip-link').textContent = ui('skip_to_content');

    var nav = document.getElementById('site-nav');
    nav.setAttribute('aria-label', ui('sections'));
    while (nav.firstChild) nav.removeChild(nav.firstChild);
    d.nav.forEach(function (n) {
      nav.appendChild(el('a', { href: '#' + n.id, 'data-target': n.id, text: s(n.label) }));
    });
    observeSections();

    document.getElementById('lang-switch').setAttribute('aria-label', ui('language'));
    var btns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-lang') === state.lang ? 'true' : 'false');
    }
    syncThemeButton();

    var foot = document.getElementById('site-footer');
    while (foot.firstChild) foot.removeChild(foot.firstChild);
    foot.appendChild(el('p', { text: s(d.footer.text) }));
  }

  var observer = null;
  function observeSections() {
    if (!('IntersectionObserver' in window)) return;
    if (observer) observer.disconnect();
    var links = document.querySelectorAll('#site-nav a');
    observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        for (var i = 0; i < links.length; i++) {
          if (links[i].getAttribute('data-target') === en.target.id) links[i].setAttribute('aria-current', 'true');
          else links[i].removeAttribute('aria-current');
        }
      });
    }, { rootMargin: '-35% 0px -60% 0px' });
    state.data.nav.forEach(function (n) {
      var sec = document.getElementById(n.id);
      if (sec) observer.observe(sec);
    });
  }

  function render() {
    renderChrome();
    renderHero();
    renderFeatured();
    renderProjects();
    renderExperience();
    renderSkills();
    renderEducation();
    renderContact();
  }

  /* ---------- başlangıç ---------- */
  function showError() {
    var fb = document.getElementById('fallback');
    if (!fb) return;
    var l = LOAD_ERROR_FALLBACK[state.lang] ? state.lang : 'en';
    // Sayfa dili en; Türkçe yedek metin kendi lang işaretini taşır.
    fb.insertBefore(el('p', { role: 'alert', lang: l, text: LOAD_ERROR_FALLBACK[l] }), fb.querySelector('ul'));
  }

  function init() {
    var btns = document.querySelectorAll('.lang-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (e) {
        var l = e.currentTarget.getAttribute('data-lang');
        if (l !== state.lang) setLang(l, true);
      });
    }
    document.getElementById('theme-btn').addEventListener('click', toggleTheme);
    if (window.matchMedia) {
      var mq = matchMedia('(prefers-color-scheme: light)');
      var onChange = function () { syncThemeButton(); };
      if (mq.addEventListener) mq.addEventListener('change', onChange);
    }

    state.lang = initialLang();

    fetch('content.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        state.data = data;
        var fb = document.getElementById('fallback');
        if (fb) fb.parentNode.removeChild(fb);
        render();
        if (location.hash.length > 1) {
          var t = document.getElementById(decodeURIComponent(location.hash.slice(1)));
          if (t) t.scrollIntoView();
        }
      })
      .catch(showError);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
