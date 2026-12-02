/* Progressive enhancement only: the pages are fully readable and linkable without this file. */
(function () {
  'use strict';
  var d = document, root = d.documentElement;
  var isRtl = root.getAttribute('dir') === 'rtl';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }

  /* ---------- scroll progress ---------- */
  var bar = $('#scrollProgress');
  var ticking = false;
  function updateProgress() {
    ticking = false;
    if (!bar) return;
    var h = root.scrollHeight - window.innerHeight;
    var pct = h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0;
    bar.style.width = pct + '%';
  }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; requestAnimationFrame(updateProgress); }
  }, { passive: true });
  updateProgress();

  /* ---------- reveal on scroll + ETL bar ---------- */
  var etl = $('#etlBar');
  function show(el) {
    el.classList.add('is-visible');
    if (etl && el.closest && el.closest('#impactGrid')) etl.classList.add('is-on');
  }
  var reveals = $$('.reveal-up');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { show(e.target); io.unobserve(e.target); }
      });
    }, { threshold: 0.14 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(show);
    if (etl) etl.classList.add('is-on');
  }

  /* ---------- hero stages ---------- */
  var stageBtns = $$('[data-stage]');
  var caption = $('#heroStageCaption');
  var captions = [];
  try { captions = JSON.parse(caption.getAttribute('data-captions') || '[]'); } catch (e) { captions = []; }
  var waves = $$('#convergenceSvg path[id^="wave"]');
  var shaft = $('#risingShaft'), head = $('#risingHead');
  function setStage(i) {
    stageBtns.forEach(function (b, idx) {
      var on = idx === i;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.classList.toggle('is-on', on);
    });
    if (caption && captions[i]) caption.textContent = captions[i];
    var wo = i === 0 ? '1' : i === 1 ? '0.85' : '0.45';
    var ao = i === 0 ? '0.55' : i === 1 ? '0.85' : '1';
    waves.forEach(function (w) { w.style.opacity = wo; });
    if (shaft) shaft.style.opacity = ao;
    if (head) head.style.opacity = ao;
  }
  stageBtns.forEach(function (b, idx) {
    b.addEventListener('click', function () { setStage(idx); });
  });

  /* ---------- audience tabs ---------- */
  var services = $('#services');
  var tabs = $$('[role="tab"][data-audience]');
  function setAudience(a, focus) {
    if (!services) return;
    services.setAttribute('data-active', a);
    tabs.forEach(function (t) {
      var on = t.getAttribute('data-audience') === a;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    });
  }
  tabs.forEach(function (t, idx) {
    t.addEventListener('click', function () { setAudience(t.getAttribute('data-audience')); });
    t.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      var next = tabs[(idx + 1) % tabs.length];
      setAudience(next.getAttribute('data-audience'), true);
    });
  });
  if (services) setAudience(services.getAttribute('data-active') || 'individuals');

  /* ---------- modal ---------- */
  var modal = $('#actionModal'), modalBody = $('#modalContent');
  var lastFocus = null;
  function focusables() {
    return $$('a[href], button:not([disabled])', modal).filter(function (el) { return el.offsetParent !== null; });
  }
  function openModal(type) {
    var src = $('#m-' + type);
    if (!src || !modal) return false;
    lastFocus = d.activeElement;
    modalBody.innerHTML = src.innerHTML;
    var title = $('[data-modal-title]', modalBody);
    if (title) { title.id = 'modalTitle'; modal.setAttribute('aria-labelledby', 'modalTitle'); }
    modal.classList.remove('hidden');
    modal.classList.add('flex');
    d.body.classList.add('modal-lock');
    var card = modal.firstElementChild;
    if (!reduce) { card.classList.remove('modal-open-anim'); void card.offsetWidth; card.classList.add('modal-open-anim'); }
    var f = focusables();
    (f[0] || modal).focus();
    return true;
  }
  function closeModal() {
    if (!modal) return;
    modal.classList.add('hidden');
    modal.classList.remove('flex');
    d.body.classList.remove('modal-lock');
    modalBody.innerHTML = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  $$('[data-modal]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return; // let people open the real link in a new tab
      if (openModal(a.getAttribute('data-modal'))) e.preventDefault();
    });
  });
  if (modal) {
    modal.addEventListener('click', function (e) {
      if (e.target === modal || (e.target.closest && e.target.closest('[data-close]'))) closeModal();
    });
    d.addEventListener('keydown', function (e) {
      if (modal.classList.contains('hidden')) return;
      if (e.key === 'Escape') { closeModal(); return; }
      if (e.key === 'Tab') {
        var f = focusables();
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && d.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && d.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  }

  /* ---------- horizontal tracks: drag, focus effect, progress rail, staggered entrance ---------- */
  function initTrack(track) {
    var items = $$('.track-item', track);
    items.forEach(function (it, i) { it.style.setProperty('--i', i); });
    var rail = track.parentNode.querySelector('.rail > i');

    function maxScroll() { return track.scrollWidth - track.clientWidth; }
    function update() {
      var max = maxScroll();
      var pos = max > 0 ? Math.min(1, Math.abs(track.scrollLeft) / max) : 0;
      if (rail) {
        var w = Math.max(12, Math.min(100, (track.clientWidth / track.scrollWidth) * 100));
        rail.style.width = w + '%';
        rail.style.insetInlineStart = (pos * (100 - w)) + '%';
      }
      // active item = the one closest to the middle of the visible area
      var tr = track.getBoundingClientRect(), mid = tr.left + tr.width / 2, best = null, bd = 1e9;
      items.forEach(function (it) {
        var r = it.getBoundingClientRect();
        var dist = Math.abs(r.left + r.width / 2 - mid);
        if (dist < bd) { bd = dist; best = it; }
      });
      items.forEach(function (it) { it.classList.toggle('is-active', it === best); });
    }
    var raf = 0;
    track.addEventListener('scroll', function () {
      if (!raf) raf = requestAnimationFrame(function () { raf = 0; update(); });
    }, { passive: true });
    window.addEventListener('resize', update);
    update();

    // entrance (once)
    function ready() {
      track.classList.add('is-ready');
      setTimeout(function () { track.classList.add('is-settled'); }, 900 + items.length * 75);
    }
    if ('IntersectionObserver' in window && !reduce) {
      var eo = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { ready(); eo.disconnect(); }
      }, { threshold: 0.18 });
      eo.observe(track);
      setTimeout(ready, 4000); // safety net
    } else { ready(); }

    // mouse drag (touch already scrolls natively)
    var down = false, moved = false, sx = 0, sl = 0;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      down = true; moved = false; sx = e.clientX; sl = track.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; track.classList.add('is-dragging'); }
      if (moved) { track.scrollLeft = sl - dx; }
    });
    function end() {
      if (!down) return;
      down = false;
      if (moved) {
        // keep the click that ends a drag from following a link
        var stop = function (ev) { ev.preventDefault(); ev.stopPropagation(); };
        track.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(function () { track.removeEventListener('click', stop, true); }, 0);
        track.classList.remove('is-dragging');
      }
    }
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
    track.addEventListener('dragstart', function (e) { e.preventDefault(); });
  }
  $$('.track').forEach(initTrack);

  // arrow buttons
  $$('[data-scroll]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var t = d.getElementById(btn.getAttribute('data-scroll'));
      if (!t) return;
      var first = t.querySelector('.track-item');
      var step = (first ? first.getBoundingClientRect().width : 320) + 24;
      t.scrollBy({ left: Number(btn.getAttribute('data-dir')) * step, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
})();
