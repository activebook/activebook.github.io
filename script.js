/**
 * AGORA LAB — activebook.github.io
 *
 * Loads repos.json and renders the horizontal project rail, with theme
 * toggling, arrow / drag / keyboard scrolling, and the private-project dialog.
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

  /* ------------------------------------------------------------------------
     Theme (initial value is set pre-paint by the inline script in <head>)
     ------------------------------------------------------------------------ */
  const root = document.documentElement;
  const themeToggle = $('#theme-toggle');
  const themeMeta = $('meta[name="theme-color"]');

  function applyTheme(theme) {
    const dark = theme === 'dark';
    root.dataset.theme = dark ? 'dark' : 'light';
    if (themeToggle) {
      themeToggle.setAttribute('aria-pressed', String(dark));
      themeToggle.setAttribute(
        'aria-label',
        dark ? 'Switch to light theme' : 'Switch to dark theme'
      );
    }
    if (themeMeta) themeMeta.setAttribute('content', dark ? '#14100c' : '#0b0704');
  }

  applyTheme(root.dataset.theme);

  themeToggle?.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem('theme', next);
    } catch (err) {
      /* storage unavailable — theme still toggles for this visit */
    }
  });

  /* ------------------------------------------------------------------------
     Footer year
     ------------------------------------------------------------------------ */
  const yearEl = $('#year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ------------------------------------------------------------------------
     Elements
     ------------------------------------------------------------------------ */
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
  }

  if (dialog) {
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close(); // click on backdrop
    });
  }

  function buildCard(repo, index) {
    const name = String(repo.name || 'untitled');
    const desc = String(repo.description || '').trim() || 'No description provided.';
    const lang = typeof repo.language === 'string' ? repo.language : '';
    const isPrivate = Boolean(repo.isPrivate || repo.private);

    const card = document.createElement('li');
    card.className = 'card';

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
    img.loading = index < eagerCount ? 'eager' : 'lazy';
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

    const p = document.createElement('p');
    p.className = 'card__desc';
    p.textContent = desc;

    link.append(thumb, row, p);
    if (!isPrivate && extTpl) link.appendChild(extTpl.content.cloneNode(true));

    card.appendChild(link);
    return card;
  }

  /* ------------------------------------------------------------------------
     Rail navigation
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

  let scrollTick = false;
  rail?.addEventListener(
    'scroll',
    () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(() => {
        scrollTick = false;
        updateRailUI();
      });
    },
    { passive: true }
  );

  let resizeTick = false;
  window.addEventListener('resize', () => {
    if (resizeTick) return;
    resizeTick = true;
    requestAnimationFrame(() => {
      resizeTick = false;
      updateRailUI();
    });
  });

  /* Mouse drag-to-scroll (touch uses native scrolling) */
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

  /* Hero CTA: bring the rail into focus for keyboard scrolling */
  cta?.addEventListener('click', (e) => {
    const band = $('#projects');
    if (!band || !rail) return;
    e.preventDefault();
    band.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
    rail.focus({ preventScroll: true });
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

    const langs = new Set(repos.map((r) => r.language).filter(Boolean));
    if (metaCount) metaCount.textContent = String(total);
    if (metaLangs) metaLangs.textContent = String(langs.size);
    if (counterTotal) counterTotal.textContent = String(total);

    if (errorBox) errorBox.hidden = true;
    if (railWrap) railWrap.hidden = false;

    requestAnimationFrame(updateRailUI);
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

  init();
})();