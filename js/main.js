/* ==========================================================================
   BLOOM — BMW Individual
   A scroll-driven film in three chapters.
   Part 1: core, loader, smooth scroll, chrome, hero, canvas sequences
   ========================================================================== */

(() => {
  'use strict';

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const pad = (n, len = 3) => String(n).padStart(len, '0');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
    new URLSearchParams(window.location.search).has('reduce');
  const hasFinePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  if (reduceMotion) document.documentElement.classList.add('reduce');
  if (window.gsap && window.ScrollTrigger) gsap.registerPlugin(ScrollTrigger);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

  const BLOOM = {
    reduceMotion,
    hasFinePointer,
    lenis: null,
    seq: {},
    loaderDone: false,
    heroIntroDone: false,
  };
  window.BLOOM = BLOOM;

  /* ------------------------------------------------------------- sequences */
  class Sequence {
    constructor({ canvas, dir, count }) {
      this.canvas = canvas;
      this.dir = dir;
      this.count = count;
      this.ctx = canvas ? canvas.getContext('2d', { alpha: false }) : null;
      this.images = new Array(count);
      this.loaded = 0;
      this.ready = false;
      this.progress = 0;
      this.w = 0;
      this.h = 0;
      this._drawn = null;
      this._raf = null;
      this._preloadPromise = null;
      this._onProgress = null;

      if (canvas) {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(canvas);
        this.resize();
      }
    }

    url(i) {
      return `assets/${this.dir}/ezgif-frame-${pad(i + 1)}.jpg`;
    }

    preload(onProgress) {
      if (onProgress) this._onProgress = onProgress;
      if (this._preloadPromise) return this._preloadPromise;

      const total = this.count;
      this._preloadPromise = new Promise((resolve) => {
        let next = 0;
        let done = 0;
        let active = 0;

        const launch = () => {
          if (next >= total) return;
          const index = next++;
          const img = new Image();
          img.decoding = 'async';
          img.onload = img.onerror = () => {
            this.loaded++;
            done++;
            active--;
            if (this._onProgress) this._onProgress(done, total);
            if (!this.images[0] || !this.images[0].naturalWidth) {
              // keep the first successfully loaded frame as a poster
            }
            this.schedule();
            if (done === total) {
              this.ready = true;
              resolve(this.images);
            } else {
              launch();
            }
          };
          img.src = this.url(index);
          this.images[index] = img;
          active++;
        };

        if (!total) { this.ready = true; resolve([]); return; }
        for (let i = 0; i < Math.min(6, total); i++) launch();
      });

      return this._preloadPromise;
    }

    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.w = rect.width;
      this.h = rect.height;
      this.canvas.width = Math.round(rect.width * dpr);
      this.canvas.height = Math.round(rect.height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this._drawn = null;
      this.schedule();
    }

    setProgress(p) {
      this.progress = clamp(p, 0, 1);
      this.schedule();
    }

    schedule() {
      if (this._raf) return;
      this._raf = requestAnimationFrame(() => {
        this._raf = null;
        this.draw();
      });
    }

    draw() {
      if (!this.ctx || !this.w || !this.h) return;

      const target = Math.round(this.progress * (this.count - 1));
      let img = this.images[target];

      if (!img || !img.naturalWidth) {
        for (let d = 1; d < this.count; d++) {
          const a = target - d;
          const b = target + d;
          if (a >= 0 && this.images[a] && this.images[a].naturalWidth) { img = this.images[a]; break; }
          if (b < this.count && this.images[b] && this.images[b].naturalWidth) { img = this.images[b]; break; }
        }
      }

      if (!img || !img.naturalWidth || img === this._drawn) return;
      this._drawn = img;

      const scale = Math.max(this.w / img.naturalWidth, this.h / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      this.ctx.clearRect(0, 0, this.w, this.h);
      this.ctx.drawImage(img, (this.w - dw) / 2, (this.h - dh) / 2, dw, dh);
    }
  }

  BLOOM.Sequence = Sequence;

  /* ---------------------------------------------------------------- loader */
  const loader = $('#loader');
  const loaderBar = $('#loaderBar');
  const loaderPercent = $('#loaderPercent');
  const loaderStatus = $('#loaderStatus');
  const scrollProgressEl = $('#scrollProgress');
  const header = $('#siteHeader');
  const menuToggle = $('#menuToggle');
  const mobileMenu = $('#mobileMenu');

  let lastNativeY = window.scrollY;

  function setLoaderProgress(loaded, total) {
    if (!loaderBar) return;
    const p = total ? loaded / total : 0;
    loaderBar.style.transform = `scaleX(${p})`;
    if (loaderPercent) loaderPercent.textContent = pad(Math.round(p * 100), 2);
    if (loaderStatus) {
      loaderStatus.textContent =
        p < 0.32 ? 'Loading the drive' :
        p < 0.68 ? 'Developing the film' :
        p < 0.99 ? 'Grading the light' : 'Ready';
    }
  }

  function revealSite() {
    if (BLOOM.loaderDone) return;
    BLOOM.loaderDone = true;
    document.documentElement.classList.remove('is-loading');

    if (reduceMotion) {
      if (loader) loader.style.display = 'none';
      if (BLOOM.lenis) BLOOM.lenis.start();
      if (window.ScrollTrigger) ScrollTrigger.refresh();
      return;
    }

    if (BLOOM.lenis) BLOOM.lenis.start();

    const tl = gsap.timeline({
      onComplete: () => {
        if (loader) loader.style.display = 'none';
        ScrollTrigger.refresh();
      }
    });

    tl.to('.loader__center', { y: -28, autoAlpha: 0, duration: 0.65, ease: 'power2.in' }, 0)
      .to('.loader__top, .loader__bottom', { autoAlpha: 0, duration: 0.45, ease: 'power1.in' }, 0)
      .to(loader, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' }, 0.3)
      .add(() => {
        if (loader) loader.classList.add('is-done');
        heroIntro();
      }, 0.45);
  }

  /* ------------------------------------------------------------ scroll UI */
  function updateScrollUI(y, direction) {
    const limit = document.documentElement.scrollHeight - window.innerHeight;
    const p = limit > 0 ? clamp(y / limit, 0, 1) : 0;
    if (scrollProgressEl) scrollProgressEl.style.transform = `scaleX(${p})`;
    if (!header) return;

    header.classList.toggle('is-scrolled', y > 40);

    if (document.body.classList.contains('menu-open')) {
      header.classList.remove('is-hidden');
      return;
    }
    if (y > window.innerHeight * 0.9 && direction > 0) header.classList.add('is-hidden');
    else header.classList.remove('is-hidden');
  }

  /* -------------------------------------------------------------- smooth */
  function initLenis() {
    if (reduceMotion || !window.Lenis) return;
    const lenis = new Lenis({
      lerp: 0.085,
      wheelMultiplier: 1,
      smoothWheel: true,
      syncTouch: false,
      touchMultiplier: 1.5,
    });
    BLOOM.lenis = lenis;

    lenis.on('scroll', (e) => {
      ScrollTrigger.update();
      updateScrollUI(e.scroll, e.direction);
    });

    gsap.ticker.add((time) => lenis.raf(time * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }

  function scrollToTarget(target, offset = -70) {
    if (BLOOM.lenis) {
      BLOOM.lenis.scrollTo(target, { offset, duration: 1.35 });
    } else {
      const top = target.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({ top, behavior: reduceMotion ? 'auto' : 'smooth' });
    }
  }

  BLOOM.scrollToTarget = scrollToTarget;

  /* --------------------------------------------------------------- splits */
  function splitChars(el) {
    if (!el) return [];
    const text = el.textContent.trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    const chars = [];
    Array.from(text).forEach((ch) => {
      const outer = document.createElement('span');
      outer.className = 'char';
      outer.setAttribute('aria-hidden', 'true');
      const inner = document.createElement('span');
      inner.className = 'char-inner';
      inner.textContent = ch === ' ' ? '\u00A0' : ch;
      outer.appendChild(inner);
      el.appendChild(outer);
      chars.push(inner);
    });
    return chars;
  }

  /* ---------------------------------------------------------------- cursor */
  function initCursor() {
    if (reduceMotion || !hasFinePointer) return;
    const cursor = $('#cursor');
    if (!cursor) return;
    document.body.classList.add('has-cursor');

    const dot = $('.cursor__dot', cursor);
    const ring = $('.cursor__ring', cursor);
    const label = $('.cursor__label', cursor);
    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let rx = mx;
    let ry = my;
    let visible = false;

    window.addEventListener('pointermove', (e) => {
      mx = e.clientX;
      my = e.clientY;
      if (!visible) { visible = true; cursor.style.opacity = '1'; }
      dot.style.transform = `translate3d(${mx}px, ${my}px, 0)`;
    }, { passive: true });

    const loop = () => {
      rx += (mx - rx) * 0.16;
      ry += (my - ry) * 0.16;
      ring.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
      requestAnimationFrame(loop);
    };
    loop();

    document.addEventListener('pointerover', (e) => {
      const target = e.target.closest('a, button, [data-cursor]');
      if (!target) {
        cursor.classList.remove('is-hover');
        label.textContent = '';
        return;
      }
      cursor.classList.add('is-hover');
      const custom = target.getAttribute('data-cursor');
      label.textContent = custom || (target.matches('.card') ? 'View' : '');
    });

    document.addEventListener('pointerout', (e) => {
      if (!e.relatedTarget) cursor.classList.remove('is-hover');
    });

    document.addEventListener('mouseleave', () => { cursor.style.opacity = '0'; visible = false; });
    document.addEventListener('mouseenter', () => { cursor.style.opacity = '1'; visible = true; });
  }

  /* --------------------------------------------------------------- petals */
  function initPetals() {
    if (reduceMotion) return;
    const canvas = $('#petals');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const colors = ['#e9a9bc', '#f6d5de', '#bda9dd', '#f2ede4'];
    let w = 0;
    let h = 0;
    let petals = [];
    let running = true;
    let raf = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const makePetal = () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      z: 0.35 + Math.random() * 0.9,
      r: 1.6 + Math.random() * 3.6,
      a: Math.random() * Math.PI * 2,
      va: (Math.random() - 0.5) * 0.02,
      vy: 0.18 + Math.random() * 0.4,
      vx: -0.18 + Math.random() * 0.36,
      c: colors[Math.floor(Math.random() * colors.length)],
      o: 0.2 + Math.random() * 0.45,
    });

    const build = () => {
      resize();
      petals = Array.from({ length: window.innerWidth < 700 ? 10 : 22 }, makePetal);
    };

    const frame = () => {
      if (!running) { cancelAnimationFrame(raf); return; }
      ctx.clearRect(0, 0, w, h);
      for (const p of petals) {
        p.x += p.vx + Math.sin(p.y * 0.01 + p.a) * 0.28;
        p.y += p.vy * p.z;
        p.a += p.va;
        if (p.y > h + 24) { p.y = -24; p.x = Math.random() * w; }
        if (p.x < -30) p.x = w + 30;
        if (p.x > w + 30) p.x = -30;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.globalAlpha = p.o;
        ctx.fillStyle = p.c;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r * 1.9, p.r * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      raf = requestAnimationFrame(frame);
    };

    build();
    frame();

    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && !running) {
        running = true;
        frame();
      } else if (!entry.isIntersecting && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    }, { threshold: 0 }).observe($('.hero'));

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const old = petals.length;
        build();
        petals = petals.slice(0, old);
        while (petals.length < old) petals.push(makePetal());
        if (running) { cancelAnimationFrame(raf); frame(); }
      }, 180);
    }, { passive: true });
  }

  /* ------------------------------------------------------------ hero intro */
  let heroChars = [];

  function heroIntro() {
    if (reduceMotion || BLOOM.heroIntroDone) return;
    BLOOM.heroIntroDone = true;

    const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
    tl.from('.site-header', { yPercent: -100, duration: 1, ease: 'power3.out' }, 0)
      .from('.hero__media img', { scale: 1.14, duration: 3, ease: 'power2.out' }, 0)
      .from('.hero__top .eyebrow', { y: 12, autoAlpha: 0, duration: 0.8, stagger: 0.08 }, 0.15)
      .from('.hero__kicker', { y: 16, autoAlpha: 0, duration: 0.9 }, 0.35)
      .from(heroChars, { yPercent: 115, duration: 1.2, stagger: 0.075 }, 0.45)
      .from('.hero__sub', { y: 16, autoAlpha: 0, duration: 0.9 }, 0.95)
      .from('.scroll-cue', { y: 12, autoAlpha: 0, duration: 0.8 }, 1.05)
      .from('.hero__meta div', { y: 14, autoAlpha: 0, duration: 0.7, stagger: 0.07 }, 1.1)
      .from('.hero__vertical', { autoAlpha: 0, duration: 1 }, 1.2);
  }

  /* --------------------------------------------------------------- reveals */
  function initReveals() {
    if (reduceMotion) return;

    $$('[data-reveal]').forEach((el) => {
      gsap.from(el, {
        y: 32,
        autoAlpha: 0,
        duration: 1.05,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });

    gsap.from('.intro__headline .line__in', {
      yPercent: 112,
      duration: 1.25,
      stagger: 0.12,
      ease: 'expo.out',
      scrollTrigger: { trigger: '.intro__headline', start: 'top 82%', once: true },
    });
  }

  /* ---------------------------------------------------------------- menu */
  function initMenu() {
    if (!menuToggle || !mobileMenu) return;
    mobileMenu.inert = true;

    const setOpen = (open) => {
      document.body.classList.toggle('menu-open', open);
      menuToggle.setAttribute('aria-expanded', String(open));
      mobileMenu.setAttribute('aria-hidden', String(!open));
      mobileMenu.inert = !open;
      if (BLOOM.lenis) {
        if (open) BLOOM.lenis.stop();
        else BLOOM.lenis.start();
      } else {
        document.body.style.overflow = open ? 'hidden' : '';
      }
      if (open) {
        const first = $('a', mobileMenu);
        if (first) setTimeout(() => first.focus({ preventScroll: true }), 220);
      } else {
        menuToggle.focus({ preventScroll: true });
      }
    };

    menuToggle.addEventListener('click', () => {
      setOpen(!document.body.classList.contains('menu-open'));
    });

    $$('a', mobileMenu).forEach((a) => a.addEventListener('click', () => setOpen(false)));

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('menu-open')) setOpen(false);
    });

    window.addEventListener('resize', () => {
      if (window.innerWidth > 1020 && document.body.classList.contains('menu-open')) setOpen(false);
    }, { passive: true });
  }

  /* --------------------------------------------------------------- anchors */
  function initAnchors() {
    $$('a[href^="#"]').forEach((a) => {
      a.addEventListener('click', (e) => {
        const href = a.getAttribute('href');
        if (!href || href.length < 2) return;
        const target = document.getElementById(href.slice(1));
        if (!target) return;
        e.preventDefault();

        if (document.body.classList.contains('menu-open')) {
          document.body.classList.remove('menu-open');
          menuToggle.setAttribute('aria-expanded', 'false');
          mobileMenu.setAttribute('aria-hidden', 'true');
          mobileMenu.inert = true;
          if (BLOOM.lenis) BLOOM.lenis.start();
          else document.body.style.overflow = '';
        }

        if (header) header.classList.remove('is-hidden');
        scrollToTarget(target, -70);

        if (history.pushState) history.pushState(null, '', href);
      });
    });

    const back = $('#backToTop');
    if (back) back.addEventListener('click', () => {
      if (BLOOM.lenis) BLOOM.lenis.scrollTo(0, { duration: 1.5 });
      else window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
    });
  }

  /* --------------------------------------------------------- chapter nav */
  function initChapterNav() {
    if (!window.ScrollTrigger) return;
    const ids = ['top', 'drive', 'hanami', 'object', 'specification', 'booking'];
    const setActive = (id) => {
      $$('.rail a').forEach((a) => a.classList.toggle('is-active', a.dataset.rail === id));
      $$('.nav__link').forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === `#${id}`));
    };

    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (!el) return;
      ScrollTrigger.create({
        trigger: el,
        start: 'top 45%',
        end: 'bottom 45%',
        onToggle: (self) => { if (self.isActive) setActive(id); },
      });
    });
  }

  /* --------------------------------------------------------------- init */
  function initCore() {
    window.scrollTo(0, 0);
    if (window.location.hash) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    heroChars = splitChars($('[data-split-chars]'));
    initLenis();
    initMenu();
    initAnchors();
    initCursor();
    initPetals();
    initReveals();
    initChapterNav();

    window.addEventListener('scroll', () => {
      const y = window.scrollY;
      const dir = y > lastNativeY ? 1 : -1;
      lastNativeY = y;
      updateScrollUI(y, dir);
    }, { passive: true });

    updateScrollUI(window.scrollY, 1);

    const driveSeq = new Sequence({ canvas: $('#driveCanvas'), dir: 'drive', count: 238 });
    BLOOM.seq.drive = driveSeq;

    const driveStatus = $('[data-drive-status]');
    const drivePromise = reduceMotion ? Promise.resolve() : driveSeq.preload((loaded, total) => {
      setLoaderProgress(loaded, total);
      if (driveStatus && !driveSeq.ready) {
        driveStatus.textContent = `Loading sequence ${Math.round((loaded / total) * 100)}%`;
      }
    });

    if (driveStatus) {
      drivePromise.then(() => {
        driveStatus.classList.add('is-done');
        driveSeq.setProgress(0);
      });
    }

    if (!reduceMotion) {
      driveSeq.setProgress(0);
    }

    initExperience();

    const minDelay = new Promise((resolve) => setTimeout(resolve, reduceMotion ? 0 : 1000));
    const maxWait = new Promise((resolve) => setTimeout(resolve, 9000));
    const fontsReady = (document.fonts && document.fonts.ready) || Promise.resolve();

    Promise.all([Promise.race([drivePromise, maxWait]), minDelay, fontsReady]).then(() => {
      revealSite();
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    });

    if (reduceMotion) {
      if (loader) loader.style.display = 'none';
      document.documentElement.classList.remove('is-loading');
    }

    window.addEventListener('load', () => {
      if (window.scrollY < 10 && window.ScrollTrigger) ScrollTrigger.refresh();
    });
  }

  /* ------------------------------------------------------- caption fades */
  function fadeWindow(p, start, end) {
    if (p <= start || p >= end) return 0;
    const t = (p - start) / (end - start);
    const ramp = 0.18;
    if (t < ramp) return t / ramp;
    if (t > 1 - ramp) return (1 - t) / ramp;
    return 1;
  }

  function updateCaptionSet(caps, p, ranges) {
    caps.forEach((cap, i) => {
      const [s, e] = ranges[i];
      const o = fadeWindow(p, s, e);
      cap.style.opacity = o.toFixed(3);
      cap.style.visibility = o > 0.015 ? 'visible' : 'hidden';
      cap.style.transform = `translate3d(0, ${((1 - o) * 24).toFixed(2)}px, 0)`;
    });
  }

  function lazyPreload(seq, section, statusEl, onDone) {
    if (reduceMotion) return;
    let started = false;
    const io = new IntersectionObserver((entries) => {
      if (started || !entries.some((e) => e.isIntersecting)) return;
      started = true;
      io.disconnect();
      seq.preload((loaded, total) => {
        if (statusEl) statusEl.textContent = `Preparing sequence ${Math.round((loaded / total) * 100)}%`;
      }).then(() => {
        if (statusEl) statusEl.classList.add('is-done');
        if (onDone) onDone();
      });
    }, { rootMargin: '150% 0px' });
    io.observe(section);
  }

  /* --------------------------------------------------------- chapter 01 */
  function initDrivePin() {
    const section = $('#drive');
    const seq = BLOOM.seq.drive;
    if (!section || !seq || !window.ScrollTrigger) return;

    const caps = $$('[data-cap]', section);
    const fill = $('[data-drive-fill]', section);
    const pctEl = $('[data-drive-percent]', section);
    const frameEl = $('[data-drive-frame]', section);
    const ranges = [[0.015, 0.25], [0.28, 0.50], [0.53, 0.75], [0.78, 0.995]];
    let lastPct = -1;
    let lastFrame = -1;

    const update = (p) => {
      seq.setProgress(p);

      const pct = Math.round(p * 100);
      if (pct !== lastPct) {
        if (fill) fill.style.transform = `scaleX(${p})`;
        if (pctEl) pctEl.textContent = pad(pct, 2);
        lastPct = pct;
      }

      const frame = Math.round(p * (seq.count - 1)) + 1;
      if (frame !== lastFrame) {
        if (frameEl) frameEl.textContent = pad(frame);
        lastFrame = frame;
      }

      updateCaptionSet(caps, p, ranges);
    };

    update(0);

    if (reduceMotion) {
      update(0.55);
      return;
    }

    BLOOM.driveST = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => '+=' + Math.round(window.innerHeight * (window.innerWidth < 761 ? 3.1 : 4.2)),
      pin: true,
      scrub: 0.65,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => update(self.progress),
    });
  }

  /* --------------------------------------------------------- chapter 02 */
  function initHanami() {
    const section = $('#hanami');
    if (!section) return;

    const seq = new Sequence({ canvas: $('#bloomCanvas'), dir: 'bloom', count: 207 });
    BLOOM.seq.bloom = seq;

    const status = $('[data-bloom-status]', section);
    const fill = $('[data-bloom-fill]', section);
    const pctEl = $('[data-bloom-percent]', section);
    const frameEl = $('[data-bloom-frame]', section);
    const blocks = $$('[data-bblock]', section);
    const model = $('[data-bloom-model]', section);
    const ranges = [[0.02, 0.28], [0.31, 0.57], [0.60, 0.82]];
    let lastPct = -1;
    let lastFrame = -1;
    let current = 0;

    const update = (p) => {
      current = p;
      seq.setProgress(p);

      const pct = Math.round(p * 100);
      if (pct !== lastPct) {
        if (fill) fill.style.transform = `scaleX(${p})`;
        if (pctEl) pctEl.textContent = pad(pct, 2);
        lastPct = pct;
      }

      const frame = Math.round(p * (seq.count - 1)) + 1;
      if (frame !== lastFrame) {
        if (frameEl) frameEl.textContent = pad(frame);
        lastFrame = frame;
      }

      updateCaptionSet(blocks, p, ranges);

      if (model) {
        const o = fadeWindow(p, 0.84, 0.995);
        model.style.opacity = o.toFixed(3);
        model.style.visibility = o > 0.015 ? 'visible' : 'hidden';
        model.style.transform = `translate3d(0, ${((1 - o) * 20).toFixed(2)}px, 0)`;
      }
    };

    update(0);
    if (reduceMotion) return;

    ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: 'bottom bottom',
      invalidateOnRefresh: true,
      onUpdate: (self) => update(self.progress),
    });

    lazyPreload(seq, section, status, () => seq.setProgress(current));
  }

  /* --------------------------------------------------------- chapter 03 */
  function initObject() {
    const section = $('#object');
    if (!section) return;

    const seq = new Sequence({ canvas: $('#objectCanvas'), dir: 'studio', count: 40 });
    BLOOM.seq.object = seq;

    const notes = $$('[data-note]', section);
    const angles = $$('.angles button', section);
    const status = $('[data-object-status]', section);
    const fill = $('[data-object-fill]', section);
    const pctEl = $('[data-object-percent]', section);
    const frameEl = $('[data-object-frame]', section);
    let lastPct = -1;
    let lastFrame = -1;
    let current = 0;

    const update = (p) => {
      current = p;
      seq.setProgress(p);

      const pct = Math.round(p * 100);
      if (pct !== lastPct) {
        if (fill) fill.style.transform = `scaleX(${p})`;
        if (pctEl) pctEl.textContent = pad(pct, 2);
        lastPct = pct;
      }

      const frame = Math.round(p * (seq.count - 1)) + 1;
      if (frame !== lastFrame) {
        if (frameEl) frameEl.textContent = pad(frame);
        lastFrame = frame;
      }

      const idx = p < 0.26 ? 0 : p < 0.58 ? 1 : p < 0.86 ? 2 : 3;
      notes.forEach((n, i) => n.classList.toggle('is-active', i === idx));
      angles.forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)));
    };

    update(0);
    if (reduceMotion) return;

    const st = ScrollTrigger.create({
      trigger: section,
      start: 'top top',
      end: () => '+=' + Math.round(window.innerHeight * (window.innerWidth < 761 ? 2.7 : 3.5)),
      pin: true,
      scrub: 0.65,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (self) => update(self.progress),
    });
    BLOOM.objectST = st;

    angles.forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = parseFloat(btn.dataset.angle);
        if (!Number.isFinite(target) || !st) return;
        const y = st.start + (st.end - st.start) * target;
        if (BLOOM.lenis) BLOOM.lenis.scrollTo(y, { duration: 1.15 });
        else window.scrollTo({ top: y, behavior: reduceMotion ? 'auto' : 'smooth' });
      });
    });

    lazyPreload(seq, section, status, () => seq.setProgress(current));
  }

  /* --------------------------------------------------------------- paint */
  function initObjectPaint() {
    const paint = $('[data-paint]');
    if (!paint) return;
    const swatches = $$('.paint__swatch', paint);
    const name = $('.paint__name', paint);
    const hex = $('.paint__meta [data-paint-hex]', paint);
    const finish = $('.paint__meta [data-paint-finish]', paint);

    swatches.forEach((btn) => {
      btn.addEventListener('click', () => {
        swatches.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        if (name) name.textContent = btn.dataset.paintName;
        if (hex) hex.textContent = btn.dataset.paintHex;
        if (finish) finish.textContent = btn.dataset.paintFinish;
      });
    });
  }

  function initAtelierPaint() {
    const studio = $('.paint-studio');
    if (!studio) return;
    const disc = $('[data-paint-disc]', studio);
    const swatches = $$('.swatch', studio);
    const name = $('[data-paint-name]', studio);
    const desc = $('[data-paint-desc]', studio);
    const code = $('[data-paint-code]', studio);

    swatches.forEach((btn) => {
      btn.addEventListener('click', () => {
        swatches.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        if (disc) disc.style.setProperty('--paint', btn.dataset.paintHex);
        if (name) name.textContent = btn.dataset.paintName;
        if (desc) desc.textContent = btn.dataset.paintDesc;
        if (code) code.textContent = btn.dataset.paintCode;
      });
    });
  }

  /* ------------------------------------------------------------- counters */
  function initCounters() {
    $$('[data-count]').forEach((el) => {
      const target = parseFloat(el.dataset.count);
      const decimals = parseInt(el.dataset.decimals || '0', 10);
      const fmt = (v) => v.toLocaleString('en-US', {
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      });

      if (reduceMotion || !window.ScrollTrigger) {
        el.textContent = fmt(target);
        return;
      }

      const state = { v: 0 };
      ScrollTrigger.create({
        trigger: el,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          gsap.to(state, {
            v: target,
            duration: 1.8,
            ease: 'power2.out',
            onUpdate: () => { el.textContent = fmt(state.v); },
          });
        },
      });
    });
  }

  /* -------------------------------------------------------------- gallery */
  function initGallery() {
    const track = $('#galleryTrack');
    if (!track) return;

    const shots = $$('.shot', track);
    const prev = $('#galleryPrev');
    const next = $('#galleryNext');
    const progress = $('#galleryProgress');
    const indexEl = $('#galleryIndex');
    let raf = 0;
    let dragging = false;
    let startX = 0;
    let startScroll = 0;
    let moved = 0;

    const step = () => {
      if (shots.length < 2) return shots[0] ? shots[0].offsetWidth : 0;
      return shots[1].offsetLeft - shots[0].offsetLeft;
    };

    const maxScroll = () => track.scrollWidth - track.clientWidth;

    const update = () => {
      raf = 0;
      const max = maxScroll();
      const x = track.scrollLeft;
      const p = max > 0 ? clamp(x / max, 0, 1) : 0;

      if (progress) progress.style.transform = `scaleX(${p})`;
      if (prev) prev.disabled = x <= 2;
      if (next) next.disabled = x >= max - 2;

      if (indexEl) {
        const s = step();
        const idx = s > 0 ? Math.round(x / s) : 0;
        indexEl.textContent = pad(clamp(idx + 1, 1, shots.length || 1), 2);
      }
    };

    const queue = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };

    const go = (dir) => {
      const s = step();
      if (!s) return;
      track.scrollBy({ left: s * dir, behavior: reduceMotion ? 'auto' : 'smooth' });
    };

    if (prev) prev.addEventListener('click', () => go(-1));
    if (next) next.addEventListener('click', () => go(1));

    track.addEventListener('scroll', queue, { passive: true });

    track.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'Home') { e.preventDefault(); track.scrollTo({ left: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); }
      if (e.key === 'End') { e.preventDefault(); track.scrollTo({ left: maxScroll(), behavior: reduceMotion ? 'auto' : 'smooth' }); }
    });

    /* pointer drag — mouse only, so touch keeps native momentum */
    track.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      dragging = true;
      moved = 0;
      startX = e.clientX;
      startScroll = track.scrollLeft;
      track.classList.add('is-dragging');
      track.style.userSelect = 'none';
      track.setPointerCapture(e.pointerId);
    });

    track.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      moved = Math.max(moved, Math.abs(dx));
      track.scrollLeft = startScroll - dx;
    });

    const endDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      track.classList.remove('is-dragging');
      track.style.userSelect = '';
      if (e && e.pointerId != null && track.hasPointerCapture(e.pointerId)) {
        track.releasePointerCapture(e.pointerId);
      }
      if (moved > 8) {
        const s = step();
        if (s) {
          const target = Math.round(track.scrollLeft / s) * s;
          track.scrollTo({ left: clamp(target, 0, maxScroll()), behavior: 'smooth' });
        }
      }
    };

    track.addEventListener('pointerup', endDrag);
    track.addEventListener('pointercancel', endDrag);
    track.addEventListener('pointerleave', endDrag);

    track.addEventListener('dragstart', (e) => e.preventDefault());

    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(queue, 160);
    }, { passive: true });

    update();
  }

  /* ---------------------------------------------------------------- chart */
  function initChart() {
    const svg = $('.chart__svg');
    if (!svg) return;

    const lines = $$('.chart__line', svg);
    const area = $('.chart__area', svg);
    const points = $$('.chart__points circle', svg);

    lines.forEach((line) => {
      const len = line.getTotalLength ? line.getTotalLength() : 0;
      if (!len) return;
      line.style.strokeDasharray = String(len);
      line.style.strokeDashoffset = reduceMotion ? '0' : String(len);
    });

    if (area) area.style.opacity = reduceMotion ? '0.55' : '0';
    points.forEach((p) => {
      if (reduceMotion) return;
      p.setAttribute('r', '0');
      p.style.opacity = '0';
    });

    if (reduceMotion || !window.ScrollTrigger) {
      if (area) area.style.opacity = '0.55';
      points.forEach((p) => { p.setAttribute('r', '4'); p.style.opacity = '1'; });
      return;
    }

    ScrollTrigger.create({
      trigger: svg,
      start: 'top 82%',
      once: true,
      onEnter: () => {
        const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
        if (area) tl.to(area, { opacity: 0.55, duration: 1.2 }, 0);
        lines.forEach((line, i) => {
          tl.to(line, {
            strokeDashoffset: 0,
            duration: 1.9,
            ease: 'power2.inOut',
          }, i * 0.18);
        });
        if (points.length) {
          tl.to(points, {
            attr: { r: 4 },
            opacity: 1,
            duration: 0.5,
            stagger: 0.07,
            ease: 'power2.out',
          }, 0.7);
        }
      },
    });
  }

  /* ------------------------------------------------------------- timeline */
  function initTimeline() {
    const line = $('[data-timeline-line]');
    if (!line) return;

    if (reduceMotion || !window.ScrollTrigger) {
      line.style.transform = 'scaleX(1)';
      return;
    }

    const timeline = $('.timeline');
    ScrollTrigger.create({
      trigger: timeline || line,
      start: 'top 82%',
      end: 'bottom 62%',
      scrub: 0.6,
      onUpdate: (self) => {
        line.style.transform = `scaleX(${self.progress})`;
      },
    });
  }

  /* ----------------------------------------------------------------- form */
  function initForm() {
    const form = $('#bookingForm');
    const success = $('#formSuccess');
    if (!form) return;

    const name = $('#name', form);
    const email = $('#email', form);
    const consent = $('#consent', form);
    const date = $('#date', form);
    const reset = $('#formReset');
    const successName = $('[data-success-name]');
    const successRef = $('[data-success-ref]');

    if (date) {
      const today = new Date();
      const iso = new Date(today.getTime() - today.getTimezoneOffset() * 60000)
        .toISOString()
        .slice(0, 10);
      date.min = iso;
    }

    const fields = [
      { el: name, error: $('#nameError'), test: (v) => v.trim().length >= 2, message: 'Please enter your full name.' },
      { el: email, error: $('#emailError'), test: (v) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()), message: 'Please enter a valid email address.' },
      { el: consent, error: $('#consentError'), test: (v, el) => el.checked, message: 'Please confirm we may contact you.' },
    ].filter((f) => f.el);

    const setError = (field, invalid) => {
      const { el, error } = field;
      if (invalid) {
        el.setAttribute('aria-invalid', 'true');
        if (error) error.textContent = field.message;
      } else {
        el.removeAttribute('aria-invalid');
        if (error) error.textContent = '';
      }
    };

    fields.forEach((field) => {
      const evt = field.el.type === 'checkbox' ? 'change' : 'input';
      field.el.addEventListener(evt, () => {
        if (field.el.getAttribute('aria-invalid') === 'true') {
          setError(field, !field.test(field.el.value, field.el));
        }
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      let firstInvalid = null;

      fields.forEach((field) => {
        const valid = field.test(field.el.value, field.el);
        setError(field, !valid);
        if (!valid && !firstInvalid) firstInvalid = field.el;
      });

      if (firstInvalid) {
        firstInvalid.focus({ preventScroll: false });
        if (firstInvalid.scrollIntoView) {
          firstInvalid.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
        }
        return;
      }

      const first = (name && name.value.trim().split(/\s+/)[0]) || 'there';
      if (successName) successName.textContent = first;
      if (successRef) {
        const ref = `BLM-2026-${pad(Math.floor(Math.random() * 9000) + 1000, 4)}`;
        successRef.textContent = ref;
      }

      form.hidden = true;
      if (success) {
        success.hidden = false;
        success.setAttribute('tabindex', '-1');
        success.focus({ preventScroll: true });
      }
    });

    if (reset) {
      reset.addEventListener('click', () => {
        form.reset();
        fields.forEach((field) => setError(field, false));
        if (success) success.hidden = true;
        form.hidden = false;
        if (name) name.focus({ preventScroll: true });
      });
    }
  }

  /* ---------------------------------------------------------------- print */
  function initPrint() {
    $$('[data-print]').forEach((btn) => {
      btn.addEventListener('click', () => window.print());
    });
  }

  /* --------------------------------------------------------- experience */
  function initExperience() {
    initDrivePin();
    initHanami();
    initObject();
    initObjectPaint();
    initAtelierPaint();
    initCounters();
    initGallery();
    initChart();
    initTimeline();
    initForm();
    initPrint();
  }


  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCore);
  } else {
    initCore();
  }
})();
