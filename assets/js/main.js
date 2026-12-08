/* Buschmann 1846 — Navigation und Bildansicht */
(function () {
  'use strict';

  /* ---------- Mobiles Menü (Fokusfalle, Escape) ---------- */
  var menu = document.getElementById('mmenu');
  var btn = document.querySelector('button.menu-btn');
  var closeBtn = menu.querySelector('.m-close');
  var background = document.querySelectorAll('.brandhead, .skip-link, main, footer');

  function focusables() {
    return menu.querySelectorAll('a[href], button');
  }
  function setMenu(open) {
    menu.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    /* Das Label wandert mit dem Zustand. Die Texte stehen als data-Attribute
       im HTML, damit hier keine deutschen Strings hart kodiert sind und die
       englische Seite dieselbe Datei nutzen kann. */
    var label = open ? btn.dataset.labelClose : btn.dataset.labelOpen;
    if (label) btn.setAttribute('aria-label', label);
    background.forEach(function (el) { el.inert = open; });
    document.body.style.overflow = open ? 'hidden' : '';
    if (open) {
      closeBtn.focus();
    } else {
      btn.focus();
    }
  }
  btn.addEventListener('click', function () { setMenu(true); });
  closeBtn.addEventListener('click', function () { setMenu(false); });
  menu.querySelectorAll('nav a').forEach(function (a) {
    a.addEventListener('click', function () { setMenu(false); });
  });
  document.addEventListener('keydown', function (e) {
    if (!menu.classList.contains('open')) return;
    if (e.key === 'Escape') { setMenu(false); return; }
    if (e.key !== 'Tab') return;
    var els = focusables();
    var first = els[0];
    var last = els[els.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });

  document.documentElement.classList.add('has-menu');
  window.matchMedia('(min-width: 1024px)').addEventListener('change', function (e) {
    if (e.matches && menu.classList.contains('open')) {
      setMenu(false);
      document.querySelector('.site-head .logo').focus();
    }
  });

  /* Die Fotolinks öffnen ohne Dialog-Unterstützung direkt das große Bild. */
  var viewer = document.querySelector('.photo-viewer');
  if (viewer && typeof viewer.showModal === 'function') {
    var photoLinks = Array.from(document.querySelectorAll('.gallery-link'));
    var photo = document.createElement('img');
    var caption = viewer.querySelector('figcaption');
    var count = viewer.querySelector('.viewer-count');
    var current = 0;
    var opener;
    viewer.querySelector('.viewer-image').appendChild(photo);

    function showPhoto(index) {
      current = (index + photoLinks.length) % photoLinks.length;
      var link = photoLinks[current];
      photo.src = link.href;
      photo.alt = '';
      caption.textContent = link.querySelector('img').alt;
      count.textContent = (current + 1) + ' / ' + photoLinks.length;
    }

    photoLinks.forEach(function (link, index) {
      link.addEventListener('click', function (event) {
        if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
        event.preventDefault();
        opener = link;
        showPhoto(index);
        viewer.showModal();
      });
    });
    viewer.querySelector('.viewer-prev').addEventListener('click', function () { showPhoto(current - 1); });
    viewer.querySelector('.viewer-next').addEventListener('click', function () { showPhoto(current + 1); });
    viewer.addEventListener('keydown', function (event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      showPhoto(current + (event.key === 'ArrowLeft' ? -1 : 1));
    });
    viewer.addEventListener('close', function () {
      if (opener && (document.activeElement === document.body || viewer.contains(document.activeElement))) {
        opener.focus({preventScroll: true});
      }
    });
  }


  /* ---------- Sprachwechsel: Abschnitt mitnehmen ----------
     Die Sprachlinks funktionieren ohne JavaScript vollständig — sie zeigen
     auf / bzw. /en/. Läuft JS, hängen wir zusätzlich den passenden Anker
     der Zielsprache an, damit man nach dem Wechsel nicht wieder oben landet.
     Die Sektions-IDs unterscheiden sich pro Sprache; alles, was hier nicht
     steht (etwa #patisserie oder #catering), heißt in beiden Sprachen gleich
     und wird unverändert übernommen. */
  var sections = {
    geschichte: 'history', chronologie: 'timeline', backstube: 'bakery',
    galerie: 'pictures', weihnachtsbaeckerei: 'christmas-baking', samstag: 'saturday', standort: 'location',
    anbieter: 'provider', kontakt: 'contact', verantwortlicher: 'controller',
    hinweise: 'general', verschluesselung: 'encryption', rechte: 'rights',
    widerspruch: 'objection', beschwerde: 'complaint', aktualitaet: 'effective-date',
    'fertig-verpackt': 'ready-packed',
    'geschichte-h': 'history-h'
  };
  Object.keys(sections).forEach(function (de) { sections[sections[de]] = de; });

  var chapters = Array.from(document.querySelectorAll('main > section[id]'));
  function readingAnchor() {
    var hash = window.location.hash.slice(1);
    var target = document.getElementById(hash);
    if (!chapters.length) return target ? hash : '';
    var readingLine = document.querySelector('.brandhead').getBoundingClientRect().bottom + 24;
    var chapter = chapters.find(function (item) {
      var rect = item.getBoundingClientRect();
      return rect.top <= readingLine && rect.bottom > readingLine;
    });
    if (!chapter) return target && target.getBoundingClientRect().top >= 0 ? hash : '';
    if (target && chapter.contains(target)) return hash;
    return chapter.id === 'top' ? '' : chapter.id;
  }

  document.querySelectorAll('.lang a:not([aria-current]), .m-lang a:not([aria-current])').forEach(function (link) {
    var base = link.getAttribute('href');
    function setLanguageAnchor(id) {
      link.setAttribute('href', id ? base + '#' + (sections[id] || id) : base);
    }
    function syncHash() {
      var hash = window.location.hash.slice(1);
      setLanguageAnchor(document.getElementById(hash) ? hash : '');
    }
    syncHash();
    window.addEventListener('hashchange', syncHash);
    function followReadingPosition() { setLanguageAnchor(readingAnchor()); }
    link.addEventListener('focus', followReadingPosition);
    link.addEventListener('pointerdown', followReadingPosition);
    link.addEventListener('click', followReadingPosition);
  });

  /* ---------- Kompakter Header beim Scrollen ----------
     Eine Klasse, zwei Zustände, sonst nichts: Höhe und Logogröße stehen im
     Stylesheet. Der Listener ist passiv und rechnet nur in einem
     requestAnimationFrame — kein Layout-Lesen pro Scrollereignis. Die
     Hysterese (32 px rein, 12 px raus) verhindert Flackern, wenn man genau
     auf der Schwelle stehen bleibt. */
  var brandhead = document.querySelector('.brandhead');
  if (brandhead) {
    var kompakt = false, tickt = false;
    var pruefen = function () {
      var y = window.scrollY;
      if (!kompakt && y > 32) { kompakt = true; brandhead.classList.add('is-scrolled'); }
      else if (kompakt && y < 12) { kompakt = false; brandhead.classList.remove('is-scrolled'); }
      tickt = false;
    };
    window.addEventListener('scroll', function () {
      if (!tickt) { tickt = true; window.requestAnimationFrame(pruefen); }
    }, { passive: true });
    pruefen();
  }

})();
