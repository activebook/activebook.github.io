/**
 * AGORA LAB — activebook.github.io
 *
 * Loads repos.json and renders the horizontal project rail plus the
 * full-screen project panel. A scroll-driven choreography maps native
 * document scroll to:
 *   phase 1  [0 .. Z]        rail zooms up into the full-screen panel
 *   phase 2  [Z .. Z + PAN]  vertical scroll pans the large cards left → right
 * Native scroll stays in charge (wheel, touch, keys, scrollbar), so the whole
 * effect is reversible. Arrows / drag / horizontal trackpad also work.
 * No dependencies. All repo text is inserted with textContent.
 */
(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);

  const LANGUAGE_COLORS = {
    'Go': '#00ADD8',
    'Rust': '#DEA584',
    'Dart': '#00B4AB',
    'TypeScript': '#3178C6',
    'JavaScript': '#F7DF1E',
    'Swift': '#F05138',
    'Kotlin': '#A97BFF',
    'Python': '#3572A5',
    'C': '#7d8590',
    'C++': '#F34B7D',
    'Shell': '#89E051',
    'HTML': '#E34F26',
    'CSS': '#663399',
  };

  const reduceMotion = () =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const pad2 = (n) => String(n).padStart(2, '0');
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  /* Smooth 0→1 ramp between edges a and b */
  const ramp = (v, a, b) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* Instant programmatic scroll, with a fallback for engines that reject
     behavior:'instant' (older Safari): temporarily disable CSS smoothness. */
  const supportsInstant = (() => {
    try {
      window.scrollTo({ top: window.scrollY, behavior: 'instant' });
      return true;
    } catch (err) {
      return false;
    }
  })();

  function scrollInstant(top) {
    if (supportsInstant) {
      window.scrollTo({ top, behavior: 'instant' });
    } else {
      const el = document.documentElement;
      const prev = el.style.scrollBehavior;
      el.style.scrollBehavior = 'auto';
      window.scrollTo(0, top);
      el.style.scrollBehavior = prev;
    }
  }

  /* ------------------------------------------------------------------------
     Theme (initial value is set pre-paint by the inline script in <head>)
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const themeToggles = Array.from(document.querySelectorAll('.theme-toggle'));
  const themeMeta = $('meta[name="theme-color"]');

  function applyTheme(theme) {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    themeToggles.forEach((btn) => {
      btn.setAttribute('aria-pressed', String(dark));
      btn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    });
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#14100c' : '#0b0704');
  }

  applyTheme(root.dataset.theme);

  themeToggles.forEach((btn) =>
    btn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try {
        localStorage.setItem('theme', next);
      } catch (err) {
        /* storage unavailable — theme still toggles for this visit */
      }
    })
  );

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------------------------------------
     Elements
     ------------------------------------------------------------------------ */
  const hero = $('.hero');
  const band = $('#projects');
  const footer = $('.footer');
  const rail = $('#rail');
  const railWrap = $('#rail-wrap');
  const prevBtn = $('#rail-prev');
  const nextBtn = $('#rail-next');
  const counterCur = $('#counter-current');
  const counterTotal = $('#counter-total');
  const metaCount = $('#meta-count');
  const metaLangs = $('#meta-langs');
  const errorBox = $('#rail-error');
  const retryBtn = $('#rail-retry');
  const dialog = $('#private-dialog');
  const dName = $('#dialog-name');
  const dDesc = $('#dialog-desc');
  const dIcon = $('#dialog-icon');
  const lockTpl = $('#tpl-lock');
  const extTpl = $('#tpl-external');
  const cta = $('#cta');

  const space = $('#scroll-space');
  const panel = $('#panel');
  const panoWrap = $('#panorama-wrap');
  const pano = $('#panorama');
  const pPrev = $('#panel-prev');
  const pNext = $('#panel-next');
  const pClose = $('#panel-close');
  const pCur = $('#panel-current');
  const pTotal = $('#panel-total');
  const pCount = $('#panel-count');
  const pLangs = $('#panel-langs');
  const pHint = $('#panel-hint');
  const pBar = $('#panel-bar');

  let total = 0;

  // First screenful eager-loaded; the rest lazy. Fewer on small viewports.
  const eagerCount = window.matchMedia('(max-width: 760px)').matches ? 2 : 5;

  /* ------------------------------------------------------------------------
     Card construction (DOM APIs only — no innerHTML with repo data)
     ------------------------------------------------------------------------ */
  function safeHref(url) {
    return typeof url === 'string' && /^https:\/\//i.test(url) ? url : null;
  }

  function attachImageFallback(img, name) {
    let step = 0;
    const onError = () => {
      step += 1;
      if (step === 1) {
        img.src = `./images/${encodeURIComponent(name)}.png`;
      } else if (step === 2) {
        img.src = './images/icon.png';
      } else {
        img.removeEventListener('error', onError);
      }
    };
    img.addEventListener('error', onError);
  }

  function openPrivateDialog(repo) {
    if (!dialog) return;
    const name = String(repo.name || '');
    if (dName) dName.textContent = name;
    if (dDesc) dDesc.textContent = String(repo.description || '').trim();
    if (dIcon) {
      dIcon.onerror = () => {
        dIcon.onerror = null;
        dIcon.src = './images/icon.png';
      };
      dIcon.src = `./images/${encodeURIComponent(name)}-icon.png`;
    }
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    root.classList.add('is-locked'); // freeze the scroll choreography behind it
  }

  if (dialog) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close(); // click on backdrop
    });
    dialog.addEventListener('close', () => root.classList.remove('is-locked'));
  }

  function buildCard(repo, index, large = false) {
    const name = String(repo.name || 'untitled');
    const desc = String(repo.description || '').trim() || 'No description provided.';
    const lang = typeof repo.language === 'string' ? repo.language : '';
    const isPrivate = Boolean(repo.isPrivate || repo.private);

    const card = document.createElement('li');
    card.className = large ? 'card card--lg' : 'card';

    const link = document.createElement(isPrivate ? 'button' : 'a');
    link.className = 'card__link';

    if (isPrivate) {
      link.type = 'button';
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', () => openPrivateDialog(repo));
    } else {
      const href = safeHref(repo.html_url);
      link.href = href || '#';
      if (href) {
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.draggable = false;
      } else {
        link.addEventListener('click', (e) => e.preventDefault());
      }
    }

    /* Thumbnail */
    const thumb = document.createElement('div');
    thumb.className = 'thumb';

    const img = document.createElement('img');
    img.src = `./images/${encodeURIComponent(name)}.jpg`;
    img.alt = `${name} preview`;
    img.width = 1200;
    img.height = 750;
    img.loading = index < (large ? 2 : eagerCount) ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.draggable = false;
    attachImageFallback(img, name);
    thumb.appendChild(img);

    if (isPrivate && lockTpl) {
      const chip = document.createElement('span');
      chip.className = 'thumb__chip';
      chip.appendChild(lockTpl.content.cloneNode(true));
      chip.append('Private');
      thumb.appendChild(chip);
    }

    /* Title + language */
    const row = document.createElement('div');
    row.className = 'card__row';

    const title = document.createElement('h3');
    title.className = 'card__name';
    title.textContent = name;
    row.appendChild(title);

    if (lang) {
      const langEl = document.createElement('span');
      langEl.className = 'card__lang';
      const dot = document.createElement('i');
      dot.style.setProperty('--lang-color', LANGUAGE_COLORS[lang] || '#8b8b8b');
      langEl.appendChild(dot);
      langEl.append(lang);
      row.appendChild(langEl);
    }

    link.append(thumb, row);

    /* Large cards: type / stars line + unclamped description */
    if (large) {
      const tags = document.createElement('p');
      tags.className = 'card__tags';
      const type = String(repo.type || '').trim();
      if (type) tags.append(type);
      const stars = Number(repo.stargazers_count) || 0;
      if (stars > 0) {
        if (type) tags.append(' · ');
        const s = document.createElement('span');
        s.className = 'stars';
        s.textContent = `★ ${stars}`;
        tags.appendChild(s);
      }
      if (tags.childNodes.length) link.appendChild(tags);
    }

    const p = document.createElement('p');
    p.className = 'card__desc';
    p.textContent = desc;
    link.appendChild(p);

    if (!isPrivate && extTpl) link.appendChild(extTpl.content.cloneNode(true));

    card.appendChild(link);
    return card;
  }

  /* ------------------------------------------------------------------------
     Rail navigation (compact state)
     ------------------------------------------------------------------------ */
  function cardStep() {
    const first = rail?.querySelector('.card');
    if (!first) return 340;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    return first.getBoundingClientRect().width + gap;
  }

  function updateRailUI() {
    if (!rail) return;
    const max = rail.scrollWidth - rail.clientWidth;
    const x = rail.scrollLeft;
    const eps = 4;
    const atStart = x <= eps;
    const atEnd = x >= max - eps || max <= 0;

    railWrap?.classList.toggle('has-prev', !atStart);
    railWrap?.classList.toggle('has-next', !atEnd);
    if (prevBtn) prevBtn.disabled = atStart;
    if (nextBtn) nextBtn.disabled = atEnd;

    if (counterCur && total > 0) {
      const step = cardStep() || 340;
      const idx = Math.min(total, Math.max(1, Math.round(x / step) + 1));
      const text = pad2(idx);
      if (counterCur.textContent !== text) counterCur.textContent = text;
    }
  }

  function scrollByCard(dir) {
    if (!rail) return;
    rail.scrollBy({
      left: dir * cardStep(),
      behavior: reduceMotion() ? 'auto' : 'smooth',
    });
  }

  prevBtn?.addEventListener('click', () => scrollByCard(-1));
  nextBtn?.addEventListener('click', () => scrollByCard(1));

  let railTick = false;
  rail?.addEventListener(
    'scroll',
    () => {
      if (railTick) return;
      railTick = true;
      requestAnimationFrame(() => {
        railTick = false;
        updateRailUI();
      });
    },
    { passive: true }
  );

  /* Mouse drag-to-scroll on the rail (touch uses native scrolling) */
  let drag = null;

  rail?.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    drag = { id: e.pointerId, startX: e.clientX, startLeft: rail.scrollLeft, moved: false };
  });

  rail?.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.startX;
    if (!drag.moved) {
      if (Math.abs(dx) < 6) return;
      drag.moved = true;
      rail.classList.add('is-dragging');
      try {
        rail.setPointerCapture(drag.id);
      } catch (err) {
        /* ignore */
      }
    }
    rail.scrollLeft = drag.startLeft - dx;
  });

  function endDrag(e) {
    if (!drag || (e && drag.id !== e.pointerId)) return;
    const moved = drag.moved;
    drag = null;
    rail?.classList.remove('is-dragging');
    if (moved && rail) {
      // Swallow the click that would otherwise open the card under the cursor.
      const swallow = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      rail.addEventListener('click', swallow, true);
      setTimeout(() => rail.removeEventListener('click', swallow, true), 0);
    }
  }

  rail?.addEventListener('pointerup', endDrag);
  rail?.addEventListener('pointercancel', endDrag);

  /* ------------------------------------------------------------------------
     Scroll-driven choreography: zoom (rail → panel) then horizontal pan
     ------------------------------------------------------------------------ */
  const ZOOM_VH = 1.8; // zoom phase length, in viewport heights (higher = slower)

  let vh = 0;          // viewport height
  let Z = 0;           // scroll length of the zoom phase
  let PAN = 0;         // scroll length of the pan phase (1px scroll = 1px pan)
  let overflow = 0;    // horizontal overflow of the panorama track
  let panelActive = false;
  let dataReady = false;

  function panoStep() {
    const first = pano?.querySelector('.card');
    if (!first) return 400;
    const gap = parseFloat(getComputedStyle(pano).columnGap) || 0;
    // offsetWidth is transform-independent (the track is translated/scaled)
    return first.offsetWidth + gap;
  }

  function measure() {
    vh = window.innerHeight;
    Z = Math.round(vh * ZOOM_VH);
    overflow = pano ? Math.max(0, pano.scrollWidth - window.innerWidth) : 0;
    PAN = overflow;
    if (space) {
      space.style.height = dataReady ? `${vh + Z + PAN}px` : `${vh}px`;
    }
  }

  function setPanelActive(active) {
    if (active === panelActive) return;
    panelActive = active;
    panel?.classList.toggle('is-active', active);
    if (panel) {
      panel.inert = !active;
      panel.setAttribute('aria-hidden', String(!active));
    }
    if (hero) hero.inert = active;
    if (band) band.inert = active;
    if (footer) footer.inert = active;
    // Keep keyboard focus out of the layer that just became inert
    const ae = document.activeElement;
    if (active && ae && (hero?.contains(ae) || band?.contains(ae) || footer?.contains(ae))) {
      panel?.focus({ preventScroll: true });
    } else if (!active && ae && panel?.contains(ae)) {
      cta?.focus({ preventScroll: true });
    }
  }

  function updatePanelUI(x) {
    const eps = 4;
    const atStart = x <= eps;
    const atEnd = x >= overflow - eps || overflow <= 0;
    panoWrap?.classList.toggle('has-prev', !atStart);
    panoWrap?.classList.toggle('has-next', !atEnd);
    if (pPrev) pPrev.disabled = atStart;
    if (pNext) pNext.disabled = atEnd;

    if (pCur && total > 0) {
      const step = panoStep() || 400;
      const idx = atEnd
        ? total
        : Math.min(total, Math.max(1, Math.round(x / step) + 1));
      const text = pad2(idx);
      if (pCur.textContent !== text) pCur.textContent = text;
    }
    if (pBar) pBar.style.transform = `scaleX(${overflow ? x / overflow : 0})`;
    pHint?.classList.toggle('is-hidden', x > 40);
  }

  function applyProgress() {
    if (!hero || !band || !panel || !pano) return;
    const y = Math.max(0, window.scrollY || 0);
    const p = Z > 0 && dataReady ? clamp(y / Z, 0, 1) : 0;
    const q = PAN > 0 ? clamp((y - Z) / PAN, 0, 1) : 0;
    const reduced = reduceMotion();

    /* Phase 1 — sequential: hero recedes → rail zooms → panel resolves */
    const heroFade = 1 - ramp(p, 0.05, 0.5);
    hero.style.opacity = String(heroFade);
    hero.style.transform = reduced
      ? 'none'
      : `translateY(${(-p * vh * 0.12).toFixed(1)}px) scale(${(1 + p * 0.06).toFixed(4)})`;

    const bandFade = 1 - ramp(p, 0.35, 0.72);
    band.style.opacity = String(bandFade);
    band.style.transformOrigin = '50% 100%';
    band.style.transform = reduced ? 'none' : `scale(${(1 + p * 2.2).toFixed(4)})`;

    if (footer) footer.style.opacity = String(1 - ramp(p, 0.05, 0.4));

    const pin = ramp(p, 0.55, 0.96);
    panel.style.opacity = String(pin);
    panel.style.transform = reduced ? 'none' : `scale(${(0.86 + 0.14 * pin).toFixed(4)})`;
    panel.style.visibility = p <= 0.001 ? 'hidden' : 'visible';

    setPanelActive(p >= 0.98);

    /* Phase 2 — vertical scroll pans the large cards */
    const x = q * overflow;
    pano.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
    if (p > 0.4) updatePanelUI(x);
  }

  let progTick = false;
  function requestProgress() {
    if (progTick) return;
    progTick = true;
    requestAnimationFrame(() => {
      progTick = false;
      applyProgress();
    });
  }

  window.addEventListener('scroll', requestProgress, { passive: true });

  let resizeTick = false;
  window.addEventListener('resize', () => {
    if (resizeTick) return;
    resizeTick = true;
    requestAnimationFrame(() => {
      resizeTick = false;
      measure();
      applyProgress();
      updateRailUI();
    });
  });

  /* Panel arrows: one card per click, expressed in scroll-space */
  function panByCard(dir) {
    window.scrollBy({
      top: dir * panoStep(),
      behavior: reduceMotion() ? 'auto' : 'smooth',
    });
  }

  pPrev?.addEventListener('click', () => panByCard(-1));
  pNext?.addEventListener('click', () => panByCard(1));

  function exitPanel() {
    window.scrollTo({ top: 0, behavior: reduceMotion() ? 'auto' : 'smooth' });
  }
  pClose?.addEventListener('click', exitPanel);

  /* Keyboard: ←/→ step cards, Esc exits (native keys still scroll the page) */
  window.addEventListener('keydown', (e) => {
    if (!panelActive || dialog?.open) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      panByCard(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      panByCard(-1);
    } else if (e.key === 'Escape') {
      exitPanel();
    }
  });

  /* Horizontal trackpad swipes pan the cards while the panel is active */
  window.addEventListener(
    'wheel',
    (e) => {
      if (!panelActive || dialog?.open) return;
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && e.deltaX !== 0) {
        e.preventDefault();
        scrollInstant(window.scrollY + e.deltaX);
      }
    },
    { passive: false }
  );

  /* Drag-to-pan on the panorama (mouse; touch keeps native vertical scroll) */
  let pDrag = null;

  panoWrap?.addEventListener('pointerdown', (e) => {
    if (!panelActive) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pDrag = {
      id: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTop: window.scrollY,
      moved: false,
      mouse: e.pointerType === 'mouse',
    };
  });

  panoWrap?.addEventListener('pointermove', (e) => {
    if (!pDrag || pDrag.id !== e.pointerId) return;
    const dx = e.clientX - pDrag.startX;
    const dy = e.clientY - pDrag.startY;
    if (!pDrag.moved) {
      if (Math.abs(dx) < 6) return;
      // For touch, only claim clearly-horizontal gestures (pan-y keeps vertical native)
      if (!pDrag.mouse && Math.abs(dx) < Math.abs(dy) * 1.2) {
        pDrag = null;
        return;
      }
      pDrag.moved = true;
      pano?.classList.add('is-dragging');
      try {
        panoWrap.setPointerCapture(pDrag.id);
      } catch (err) {
        /* ignore */
      }
    }
    scrollInstant(pDrag.startTop - dx);
  });

  function endPanDrag(e) {
    if (!pDrag || (e && pDrag.id !== e.pointerId)) return;
    const moved = pDrag.moved;
    pDrag = null;
    pano?.classList.remove('is-dragging');
    if (moved && panoWrap) {
      const swallow = (ev) => {
        ev.preventDefault();
        ev.stopPropagation();
      };
      panoWrap.addEventListener('click', swallow, true);
      setTimeout(() => panoWrap.removeEventListener('click', swallow, true), 0);
    }
  }

  panoWrap?.addEventListener('pointerup', endPanDrag);
  panoWrap?.addEventListener('pointercancel', endPanDrag);

  /* Hero CTA: jump straight into the full-screen panel */
  cta?.addEventListener('click', (e) => {
    e.preventDefault();
    if (!dataReady) {
      band?.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
      rail?.focus({ preventScroll: true });
      return;
    }
    window.scrollTo({ top: Z, behavior: reduceMotion() ? 'auto' : 'smooth' });
  });

  /* ------------------------------------------------------------------------
     Data load & render
     ------------------------------------------------------------------------ */
  function renderRepos(repos) {
    if (!rail) return;
    total = repos.length;

    const frag = document.createDocumentFragment();
    repos.forEach((repo, i) => frag.appendChild(buildCard(repo, i)));
    rail.replaceChildren(frag);
    rail.scrollLeft = 0;

    if (pano) {
      const big = document.createDocumentFragment();
      repos.forEach((repo, i) => big.appendChild(buildCard(repo, i, true)));
      pano.replaceChildren(big);
    }

    const langs = new Set(repos.map((r) => r.language).filter(Boolean));
    if (metaCount) metaCount.textContent = String(total);
    if (metaLangs) metaLangs.textContent = String(langs.size);
    if (counterTotal) counterTotal.textContent = String(total);
    if (pCount) pCount.textContent = String(total);
    if (pLangs) pLangs.textContent = String(langs.size);
    if (pTotal) pTotal.textContent = String(total);

    if (errorBox) errorBox.hidden = true;
    if (railWrap) railWrap.hidden = false;

    dataReady = true;
    requestAnimationFrame(() => {
      measure();
      applyProgress();
      updateRailUI();
    });
  }

  async function loadRepos() {
    const res = await fetch('./repos.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error('Unexpected repos.json format');
    return data;
  }

  async function init() {
    try {
      renderRepos(await loadRepos());
    } catch (err) {
      console.error('Failed to load repos.json:', err);
      dataReady = false;
      measure();
      applyProgress();
      if (railWrap) railWrap.hidden = true;
      if (errorBox) errorBox.hidden = false;
      if (prevBtn) prevBtn.disabled = true;
      if (nextBtn) nextBtn.disabled = true;
      if (counterCur) counterCur.textContent = '00';
    }
  }

  retryBtn?.addEventListener('click', () => {
    if (errorBox) errorBox.hidden = true;
    init();
  });

  measure();
  applyProgress();
  init();
})();