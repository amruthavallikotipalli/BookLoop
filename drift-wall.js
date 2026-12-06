/**
 * BookLoop — React Bits DriftWall (Vanilla JS Adaptation)
 * Renders an endless, 3D perspective-angled wall of continuously drifting book cover columns
 * connected directly to the live BookLoop catalogue (window.BOOKS).
 *
 * Signature Behaviours:
 * - Multiple vertical columns drifting smoothly in alternating directions (up/down) with staggered speeds.
 * - 3D perspective plane (tilt/rotateX, turn/rotateY, roll/rotateZ) with smooth pointer-follow parallax.
 * - Hover prominence: tiles brighten and lift forward toward the viewer (+translateZ) with metadata preview.
 * - Gentle hover deceleration so readers can comfortably inspect and click any moving volume.
 * - Direct integration with BookLoop's purchase/rental preview (openBookDetailById).
 * - High performance: transforms applied per-column track (O(columns) DOM writes/frame) + IntersectionObserver
 *   and tab visibility pausing.
 */
(function () {
  'use strict';

  class DriftWall {
    constructor(container, options = {}) {
      this.container = container;
      this.options = Object.assign({
        baseSpeed: 42,        // Base drift speed in px/sec (React Bits default: 42)
        variance: 0.45,       // Column speed variance 0..1 (React Bits default: 0.45)
        tilt: 3.5,            // Base rotateX pitch (deg) - gentle pitch preserves uniform cover sizing
        turn: -9,             // Base rotateY yaw (deg)
        roll: -2,             // Base rotateZ roll (deg)
        parallaxStrength: 3.5,// Pointer tracking tilt (deg)
        hoverTimeScale: 0.22, // Smooth slow-down factor when pointer hovers over the wall
        gap: 18               // Vertical gap between book covers in px
      }, options);

      this.books = (window.BOOKS && window.BOOKS.length) ? window.BOOKS : [];
      this.stage = null;
      this.plane = null;
      this.grid = null;
      this.columns = [];
      this.built = false;
      this.buildingPartial = false;
      this.pendingColIndex = 0;
      this.pendingColBooks = null;
      this.heightsMeasured = false;
      this.lastMeasuredVw = 0;
      this.distCacheKey = '';
      this.distCache = null;
      this.idleHandle = null;
      this.idleTimer = null;
      this.coverCache = window.__bookloopCoverCache || (window.__bookloopCoverCache = new Set());
      this.vw = window.innerWidth;
      this.isMobile = this.vw < 768;
      this.isTablet = this.vw <= 1100;
      this.motionMql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this.prefersReducedMotion = this.motionMql ? this.motionMql.matches : false;
      this.columnCount = this.getTargetColumnCount();
      this.countPerHalf = this.getTargetCountPerHalf(this.columnCount);

      this.isRunning = false;
      this.isVisibleInViewport = true;
      this.rafId = null;
      this.lastTime = 0;
      this.stageRect = null;
      this.parallaxRafPending = false;
      this.lastPlaneTransform = '';

      // Pointer parallax & hover slow-down state
      this.isHovered = false;
      this.timeScale = 1.0;
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;
      this.currentParallaxX = 0;
      this.currentParallaxY = 0;

      this.observer = null;
      this.resizeTimer = null;
      this.scrollInvalidateTimer = null;

      this.onPointerMove = this.onPointerMove.bind(this);
      this.onPointerEnter = this.onPointerEnter.bind(this);
      this.onPointerLeave = this.onPointerLeave.bind(this);
      this.onTileMetaTrigger = this.onTileMetaTrigger.bind(this);
      this.onContainerClick = this.onContainerClick.bind(this);
      this.onContainerKeyDown = this.onContainerKeyDown.bind(this);
      this.onImageLoadCapture = this.onImageLoadCapture.bind(this);
      this.onImageErrorCapture = this.onImageErrorCapture.bind(this);
      this.onScrollInvalidate = this.onScrollInvalidate.bind(this);
      this.onResize = this.onResize.bind(this);
      this.onVisibilityChange = this.onVisibilityChange.bind(this);
      this.onMotionChange = this.onMotionChange.bind(this);
      this.render = this.render.bind(this);

      this.init();
    }

    getTargetColumnCount() {
      const w = window.innerWidth;
      if (w < 768) return 3;
      if (w < 1100) return 6;
      return 8;
    }

    getTargetCountPerHalf(colCount) {
      const N = this.books.length || 169;
      const base = Math.ceil(N / colCount);
      const w = window.innerWidth;
      if (w >= 1280) return Math.max(25, base);
      if (w >= 1100) return Math.max(28, base);
      return base;
    }

    init() {
      if (!this.container) return;
      this.attachEvents();
      this.setupIntersectionObserver();

      const hash = (window.location.hash || '').toLowerCase();
      const isBrowse = document.body.getAttribute('data-view') === 'browse' ||
                       hash.startsWith('#browse') ||
                       hash.startsWith('#explore') ||
                       hash.startsWith('#search');
      if (isBrowse) {
        this.ensureBuilt();
        this.resume();
      } else {
        this.scheduleIdleWarm();
      }
    }

    scheduleIdleWarm() {
      if (this.built || this.idleTimer || this.idleHandle) return;
      const startWarm = () => {
        this.idleTimer = null;
        if (this.built || document.hidden) return;
        const step = (deadline) => {
          this.idleHandle = null;
          if (this.built) return;
          const hasBudget = () => !deadline || deadline.timeRemaining() > 6 || deadline.didTimeout;
          this.buildColumnChunk(2, hasBudget);
          if (!this.built && !document.hidden) {
            if ('requestIdleCallback' in window) {
              this.idleHandle = window.requestIdleCallback(step, { timeout: 600 });
            } else {
              this.idleTimer = setTimeout(() => step(null), 32);
            }
          }
        };
        if ('requestIdleCallback' in window) {
          this.idleHandle = window.requestIdleCallback(step, { timeout: 600 });
        } else {
          this.idleTimer = setTimeout(() => step(null), 50);
        }
      };
      this.idleTimer = setTimeout(startWarm, 650);
    }

    cancelIdleWarm() {
      if (this.idleTimer) {
        clearTimeout(this.idleTimer);
        this.idleTimer = null;
      }
      if (this.idleHandle && 'cancelIdleCallback' in window) {
        window.cancelIdleCallback(this.idleHandle);
        this.idleHandle = null;
      }
    }

    ensureBuilt() {
      if (this.built) return;
      this.cancelIdleWarm();
      if (this.buildingPartial) {
        this.buildColumnChunk(this.columnCount, () => true);
        return;
      }
      this.buildWall();
    }

    // Deterministically mix the full live catalogue so genres & series are evenly balanced,
    // separate same-series volumes vertically, and partition disjointly across all columns.
    buildColumnDistributions(totalCols, countPerHalf) {
      const N = this.books.length;
      if (!N) return Array.from({ length: totalCols }, () => []);
      const cacheKey = `${totalCols}:${countPerHalf}:${N}`;
      if (this.distCacheKey === cacheKey && this.distCache) {
        return this.distCache;
      }

      const seriesKey = (book) => {
        if (!book) return '';
        const id = String(book.id || '');
        if (id.startsWith('bridgerton-')) return 'bridgerton';
        if (id.startsWith('marvel-')) {
          return String(book.title || '').split(/[:\s]+Vol\b|:/i)[0].trim().toLowerCase();
        }
        return String(book.title || '').replace(/\s+Vol\.\s*\d+$/i, '').trim().toLowerCase();
      };

      // Seeded Fisher-Yates shuffle (deterministic across loads, breaks catalogue & series clustering)
      const shuffled = this.books.slice();
      let seed = 20261205;
      for (let i = N - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        const tmp = shuffled[i];
        shuffled[i] = shuffled[j];
        shuffled[j] = tmp;
      }

      // Disjoint primary partition: every unique book appears once before any title is reused
      const buckets = Array.from({ length: totalCols }, () => []);
      for (let i = 0; i < N; i++) {
        buckets[i % totalCols].push(shuffled[i]);
      }

      // De-cluster same-series volumes within each column so adjacent tiles never share a series
      for (let c = 0; c < totalCols; c++) {
        const col = buckets[c];
        for (let i = 1; i < col.length; i++) {
          if (seriesKey(col[i]) === seriesKey(col[i - 1])) {
            for (let k = i + 1; k < col.length; k++) {
              if (seriesKey(col[k]) !== seriesKey(col[i - 1]) && seriesKey(col[k]) !== seriesKey(col[(i + 1) % col.length])) {
                const swap = col[i];
                col[i] = col[k];
                col[k] = swap;
                break;
              }
            }
          }
        }
      }

      // Fill any extra slots needed for tall stages solely from the farthest opposite column, never neighboring columns
      const farOffset = Math.max(1, Math.floor(totalCols / 2));
      return buckets.map((colList, colIdx) => {
        const picked = colList.slice();
        const seen = new Set(picked.map(b => b.id));
        const farCol = buckets[(colIdx + farOffset) % totalCols];
        const midStart = Math.floor(farCol.length / 2);
        let step = 0;

        while (picked.length < countPerHalf && step < N * 2) {
          const sourcePool = step < farCol.length ? farCol : shuffled;
          const candidate = sourcePool[(midStart + step) % sourcePool.length];
          const prevSeries = picked.length ? seriesKey(picked[picked.length - 1]) : '';
          if ((!seen.has(candidate.id) || picked.length >= N) && seriesKey(candidate) !== prevSeries) {
            picked.push(candidate);
            seen.add(candidate.id);
          }
          step++;
        }

        // Fallback if strict series guard skipped
        step = 0;
        while (picked.length < countPerHalf && step < N * 2) {
          const candidate = shuffled[(colIdx * 17 + step) % N];
          if (!seen.has(candidate.id) || picked.length >= N) {
            picked.push(candidate);
            seen.add(candidate.id);
          }
          step++;
        }

        return picked;
      });
    }

    buildTileMarkup(book, eagerLoad = false) {
      const hasRealCover = !!(book.cover && book.cover.trim() !== '');
      const coverSrc = hasRealCover ? encodeURI(book.cover) : '';
      const accent = book.accentColor || '#ff4b82';
      const isCached = hasRealCover && this.coverCache.has(coverSrc);
      const loadAttr = (eagerLoad || isCached) ? 'eager' : 'lazy';
      const prioAttr = eagerLoad ? ' fetchpriority="high"' : '';

      return `<div class="drift-tile" data-book-id="${escapeHtml(book.id)}" tabindex="0" role="button" aria-label="${escapeHtml(book.title)} by ${escapeHtml(book.author)}"><div class="drift-tile-media">${hasRealCover ? `<img src="${coverSrc}" alt="${escapeHtml(book.title)} cover" class="drift-cover-img" loading="${loadAttr}" decoding="async"${prioAttr} />` : `<div class="drift-fallback-cover" style="display: flex; background: linear-gradient(135deg, ${accent}66, #151926);"><span class="drift-fallback-num">${escapeHtml(book.number || '§ 01')}</span><span class="drift-fallback-title">${escapeHtml(book.title)}</span><span class="drift-fallback-author">${escapeHtml(book.author)}</span></div>`}</div></div>`;
    }

    ensureTileMeta(tile) {
      if (!tile || tile.querySelector('.drift-tile-meta')) return;
      const bookId = tile.getAttribute('data-book-id');
      if (!bookId) return;
      const book = this.books.find(b => b.id === bookId);
      if (!book) return;
      const meta = document.createElement('div');
      meta.className = 'drift-tile-meta';
      meta.innerHTML = `<span class="drift-meta-title">${escapeHtml(book.title)}</span><span class="drift-meta-author">${escapeHtml(book.author)}</span><span class="drift-meta-price">${escapeHtml(book.buyPrice || '')}${book.rentPrice ? ' · ' + escapeHtml(book.rentPrice) : ''}</span>`;
      tile.appendChild(meta);
    }

    prepareWallShell() {
      if (!this.books.length && window.BOOKS) {
        this.books = window.BOOKS;
      }
      if (!this.container || !this.books.length) return false;

      this.columnCount = this.getTargetColumnCount();
      this.countPerHalf = this.getTargetCountPerHalf(this.columnCount);
      this.columns = [];
      this.stageRect = null;
      this.lastPlaneTransform = '';
      this.heightsMeasured = false;
      this.pendingColIndex = 0;

      const columnBooksList = this.buildColumnDistributions(this.columnCount, this.countPerHalf);
      this.distCacheKey = `${this.columnCount}:${this.countPerHalf}:${this.books.length}`;
      this.distCache = columnBooksList;
      this.pendingColBooks = columnBooksList;

      this.container.innerHTML = `
        <div class="drift-wall-stage" id="drift-wall-stage">
          <div class="drift-wall-plane" id="drift-wall-plane">
            <div class="drift-columns-grid" id="drift-columns-grid" style="--drift-cols: ${this.columnCount};"></div>
          </div>
        </div>
      `;
      this.stage = this.container.querySelector('#drift-wall-stage');
      this.plane = this.container.querySelector('#drift-wall-plane');
      this.grid = this.container.querySelector('#drift-columns-grid');
      this.buildingPartial = true;
      return true;
    }

    createColumnHtml(c, colBooks) {
      const dirDown = (c % 2 === 1);
      const len = colBooks.length;
      const halfHtml = colBooks.map((b, idx) => {
        const isEager = dirDown ? (idx >= Math.max(0, len - 5)) : (idx < 8);
        return this.buildTileMarkup(b, isEager);
      }).join('');
      const dupHtml = colBooks.map((b, idx) => {
        const isEager = dirDown ? (idx < 6) : false;
        return this.buildTileMarkup(b, isEager);
      }).join('');
      return `
        <div class="drift-column" data-col="${c}">
          <div class="drift-track" data-track="${c}">
            <div class="drift-half" data-half="a">${halfHtml}</div>
            <div class="drift-half" data-half="b" aria-hidden="true">${dupHtml}</div>
          </div>
        </div>
      `;
    }

    buildColumnChunk(maxCols = 2, hasBudget = () => true) {
      if (this.built) return;
      if (!this.buildingPartial && !this.prepareWallShell()) return;
      if (!this.grid || !this.pendingColBooks) return;

      const speedProfiles = [0.74, 1.18, 0.86, 1.32, 0.78, 1.24, 0.94, 1.12];
      let chunkHtml = '';
      let added = 0;

      while (this.pendingColIndex < this.columnCount && added < maxCols && (added === 0 || hasBudget())) {
        const c = this.pendingColIndex;
        const colBooks = this.pendingColBooks[c] || [];
        chunkHtml += this.createColumnHtml(c, colBooks);
        this.pendingColIndex++;
        added++;
      }

      if (chunkHtml) {
        this.grid.insertAdjacentHTML('beforeend', chunkHtml);
      }

      if (this.pendingColIndex >= this.columnCount) {
        const tracks = this.grid.querySelectorAll('.drift-track');
        this.columns = [];
        tracks.forEach((trackEl, idx) => {
          const direction = (idx % 2 === 0) ? -1 : 1;
          const factor = speedProfiles[idx % speedProfiles.length];
          const varianceSpread = 1 + (factor - 1) * (this.options.variance / 0.45);
          const speed = this.options.baseSpeed * varianceSpread;
          const colBooks = this.pendingColBooks[idx] || [];
          this.columns.push({
            element: trackEl,
            halfEl: trackEl.querySelector('.drift-half'),
            books: colBooks,
            nextPreloadCursor: direction < 0 ? 5 : Math.max(0, colBooks.length - 5),
            direction: direction,
            speed: speed,
            loopHeight: 0,
            offset: (idx * 145) % 900
          });
        });

        this.buildingPartial = false;
        this.built = true;
        // Skip synchronous layout measurement while Browse view is hidden
        if (document.body.getAttribute('data-view') === 'browse') {
          this.measureLoopHeights();
          this.applyColumnTransforms();
        }
      }
    }

    buildWall() {
      this.cancelIdleWarm();
      this.built = false;
      this.buildingPartial = false;
      if (!this.prepareWallShell()) return;
      this.buildColumnChunk(this.columnCount, () => true);
    }

    measureLoopHeights(force = false) {
      if (!this.built || !this.columns.length) return;
      const w = window.innerWidth;
      if (!force && this.heightsMeasured && this.lastMeasuredVw === w && this.columns[0].loopHeight > 0 && this.columns[0].loopHeight !== 2400) {
        return;
      }
      const gap = w <= 768 ? 10 : (w <= 1100 ? 15 : this.options.gap);
      let measuredAnyReal = false;
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        if (col.halfEl) {
          const h = col.halfEl.offsetHeight;
          if (h > 0) measuredAnyReal = true;
          col.loopHeight = h > 0 ? (h + gap) : 2400;
          col.offset = ((col.offset % col.loopHeight) + col.loopHeight) % col.loopHeight;
        }
      }
      if (measuredAnyReal) {
        this.heightsMeasured = true;
        this.lastMeasuredVw = w;
      }
    }

    applyColumnTransforms() {
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        const H = col.loopHeight || 2400;
        const y = col.direction < 0 ? -col.offset : -(H - col.offset);
        col.element.style.transform = `translate3d(0px, ${y.toFixed(1)}px, 0px)`;
      }
    }

    onContainerClick(e) {
      const tile = e.target.closest('.drift-tile');
      if (!tile) return;
      const bookId = tile.getAttribute('data-book-id');
      if (!bookId) return;

      if (typeof window.openBookDetailById === 'function') {
        window.openBookDetailById(bookId);
      } else if (typeof window.openDetail === 'function') {
        const book = this.books.find(b => b.id === bookId);
        if (book) window.openDetail(false, book);
      }
    }

    onContainerKeyDown(e) {
      if (e.key === 'Enter' || e.key === ' ') {
        const tile = e.target.closest('.drift-tile');
        if (tile) {
          e.preventDefault();
          tile.click();
        }
      }
    }

    onImageLoadCapture(e) {
      const img = e.target;
      if (img && img.classList && img.classList.contains('drift-cover-img')) {
        if (img.src) this.coverCache.add(img.getAttribute('src') || img.src);
        img.style.opacity = '1';
      }
    }

    preloadBookUrl(coverPath) {
      if (!coverPath) return;
      const encoded = encodeURI(coverPath);
      if (this.coverCache.has(encoded)) return;
      this.coverCache.add(encoded);
      const im = new Image();
      im.decoding = 'async';
      im.src = encoded;
    }

    preloadUpcomingBatch() {
      if (!this.columns.length) return;
      const scrollFraction = Math.max(0, Math.min(1, window.scrollY / Math.max(1, 5800)));
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        const colBooks = col.books;
        if (!colBooks || !colBooks.length) continue;
        const len = colBooks.length;
        const scrollIdx = Math.floor(scrollFraction * len);
        const start = col.direction < 0 ? scrollIdx : Math.max(0, len - 4 - scrollIdx);
        for (let k = 0; k < 4; k++) {
          const b = colBooks[(start + k) % len];
          if (b && b.cover) this.preloadBookUrl(b.cover);
        }
      }
    }

    onImageErrorCapture(e) {
      const img = e.target;
      if (img && img.classList && img.classList.contains('drift-cover-img')) {
        img.style.visibility = 'hidden';
        const media = img.parentElement;
        if (media && !media.querySelector('.drift-fallback-cover')) {
          const tile = media.closest('.drift-tile');
          const bookId = tile ? tile.getAttribute('data-book-id') : '';
          const book = this.books.find(b => b.id === bookId);
          if (book) {
            const accent = book.accentColor || '#ff4b82';
            const fb = document.createElement('div');
            fb.className = 'drift-fallback-cover';
            fb.style.cssText = `display:flex; background: linear-gradient(135deg, ${accent}66, #151926);`;
            fb.innerHTML = `<span class="drift-fallback-num">${escapeHtml(book.number || '§ 01')}</span><span class="drift-fallback-title">${escapeHtml(book.title)}</span><span class="drift-fallback-author">${escapeHtml(book.author)}</span>`;
            media.appendChild(fb);
          }
        }
      }
    }

    onScrollInvalidate() {
      this.stageRect = null;
      if (this.isRunning && this.built && !this.scrollInvalidateTimer) {
        this.scrollInvalidateTimer = setTimeout(() => {
          this.scrollInvalidateTimer = null;
          this.preloadUpcomingBatch();
        }, 120);
      }
    }

    onMotionChange(e) {
      this.prefersReducedMotion = !!(e && e.matches);
      if (this.prefersReducedMotion) {
        this.pause();
      } else {
        const isBrowse = document.body.getAttribute('data-view') === 'browse';
        const isSearchEmpty = !document.getElementById('browse-search-input')?.value.trim();
        if (isBrowse && isSearchEmpty && this.isVisibleInViewport && !document.hidden) {
          this.resume();
        }
      }
    }

    onTileMetaTrigger(e) {
      const tile = e.target.closest('.drift-tile');
      if (tile) this.ensureTileMeta(tile);
    }

    attachEvents() {
      // Event delegation on container prevents duplicate listeners across responsive rebuilds
      if (this.container) {
        this.container.addEventListener('pointermove', this.onPointerMove, { passive: true });
        this.container.addEventListener('pointerenter', this.onPointerEnter, { passive: true });
        this.container.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
        this.container.addEventListener('pointerover', this.onTileMetaTrigger, { passive: true });
        this.container.addEventListener('focusin', this.onTileMetaTrigger);
        this.container.addEventListener('click', this.onContainerClick);
        this.container.addEventListener('keydown', this.onContainerKeyDown);
        this.container.addEventListener('load', this.onImageLoadCapture, true);
        this.container.addEventListener('error', this.onImageErrorCapture, true);
      }

      window.addEventListener('resize', this.onResize, { passive: true });
      window.addEventListener('scroll', this.onScrollInvalidate, { passive: true });
      document.addEventListener('visibilitychange', this.onVisibilityChange);
      if (this.motionMql && this.motionMql.addEventListener) {
        this.motionMql.addEventListener('change', this.onMotionChange);
      }
    }

    onPointerMove(e) {
      if (!this.stage || this.isMobile || this.prefersReducedMotion) return;
      if (!this.stageRect) {
        this.stageRect = this.stage.getBoundingClientRect();
      }
      const rect = this.stageRect;
      if (!rect || !rect.width || !rect.height) return;

      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;  // -1 .. 1
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2; // -1 .. 1

      const p = this.options.parallaxStrength;
      this.targetParallaxY = nx * p;
      this.targetParallaxX = -ny * p;
    }

    onPointerEnter() {
      if (!this.isMobile) {
        this.isHovered = true;
        this.stageRect = this.stage ? this.stage.getBoundingClientRect() : null;
      }
    }

    onPointerLeave() {
      this.isHovered = false;
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;
    }

    onResize() {
      clearTimeout(this.resizeTimer);
      this.resizeTimer = setTimeout(() => {
        this.vw = window.innerWidth;
        this.isMobile = this.vw < 768;
        this.isTablet = this.vw <= 1100;
        this.stageRect = null;
        if (!this.built) return;
        const neededCols = this.getTargetColumnCount();
        const neededHalf = this.getTargetCountPerHalf(neededCols);
        if (neededCols !== this.columnCount || neededHalf !== this.countPerHalf) {
          this.buildWall();
        } else {
          this.measureLoopHeights(true);
        }
      }, 150);
    }

    onVisibilityChange() {
      if (document.hidden) {
        this.pause();
      } else {
        const isBrowse = document.body.getAttribute('data-view') === 'browse';
        const isSearchEmpty = !document.getElementById('browse-search-input')?.value.trim();
        if (isBrowse && isSearchEmpty && this.isVisibleInViewport) {
          this.resume();
        }
      }
    }

    setupIntersectionObserver() {
      if ('IntersectionObserver' in window && this.container) {
        this.observer = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            this.isVisibleInViewport = entry.isIntersecting;
            if (entry.isIntersecting) {
              const isBrowse = document.body.getAttribute('data-view') === 'browse';
              const isSearchEmpty = !document.getElementById('browse-search-input')?.value.trim();
              if (isBrowse && isSearchEmpty && !document.hidden) {
                this.resume();
              }
            } else {
              this.pause();
            }
          });
        }, { threshold: 0, rootMargin: '120px 0px' });

        this.observer.observe(this.container);
      }
    }

    render(now) {
      if (!this.isRunning) return;
      if (this.prefersReducedMotion || document.body.classList.contains('sheet-open')) {
        this.pause();
        return;
      }

      const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 1 / 60;
      this.lastTime = now;

      const targetScale = this.isHovered ? this.options.hoverTimeScale : 1.0;
      this.timeScale += (targetScale - this.timeScale) * 0.08;

      // Lazy-measure loop heights once images/layout settle if needed
      if (this.columns.length && (this.columns[0].loopHeight === 2400 || !this.heightsMeasured) && this.columns[0].halfEl?.offsetHeight > 0) {
        this.measureLoopHeights(true);
      }

      // Advance each column smoothly along its direction & speed
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        const H = col.loopHeight || 2400;
        col.offset += col.speed * this.timeScale * dt;
        if (col.offset >= H) {
          col.offset -= H;
        }
        const y = col.direction < 0 ? -col.offset : -(H - col.offset);
        col.element.style.transform = `translate3d(0px, ${(y * 10 | 0) / 10}px, 0px)`;
      }

      // Smooth pointer parallax on the 3D wall plane (only write when changed)
      if (this.plane && !this.isMobile) {
        const dx = this.targetParallaxX - this.currentParallaxX;
        const dy = this.targetParallaxY - this.currentParallaxY;
        if (Math.abs(dx) > 0.005 || Math.abs(dy) > 0.005) {
          this.currentParallaxX += dx * 0.08;
          this.currentParallaxY += dy * 0.08;
          const isTablet = this.isTablet;
          const baseZ = isTablet ? -24 : -30;
          const baseTilt = isTablet ? 3 : this.options.tilt;
          const baseTurn = isTablet ? -7.5 : this.options.turn;
          const baseRoll = isTablet ? -1.5 : this.options.roll;
          const rx = (baseTilt + this.currentParallaxX).toFixed(2);
          const ry = (baseTurn + this.currentParallaxY).toFixed(2);
          const rz = baseRoll.toFixed(2);
          const nextTf = `translate3d(0px, 0px, ${baseZ}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
          if (nextTf !== this.lastPlaneTransform) {
            this.lastPlaneTransform = nextTf;
            this.plane.style.transform = nextTf;
          }
        }
      }

      this.rafId = requestAnimationFrame(this.render);
    }

    resume() {
      this.ensureBuilt();
      if (this.isRunning || this.prefersReducedMotion || document.body.classList.contains('sheet-open')) return;
      this.stageRect = null;
      if (!this.heightsMeasured) {
        this.measureLoopHeights();
        this.applyColumnTransforms();
      }
      this.isRunning = true;
      this.lastTime = performance.now();
      this.rafId = requestAnimationFrame(this.render);
    }

    pause() {
      this.isRunning = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    destroy() {
      this.pause();
      this.cancelIdleWarm();
      clearTimeout(this.resizeTimer);
      clearTimeout(this.scrollInvalidateTimer);
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      if (this.container) {
        this.container.removeEventListener('pointermove', this.onPointerMove);
        this.container.removeEventListener('pointerenter', this.onPointerEnter);
        this.container.removeEventListener('pointerleave', this.onPointerLeave);
        this.container.removeEventListener('pointerover', this.onTileMetaTrigger);
        this.container.removeEventListener('focusin', this.onTileMetaTrigger);
        this.container.removeEventListener('click', this.onContainerClick);
        this.container.removeEventListener('keydown', this.onContainerKeyDown);
        this.container.removeEventListener('load', this.onImageLoadCapture, true);
        this.container.removeEventListener('error', this.onImageErrorCapture, true);
      }
      window.removeEventListener('resize', this.onResize);
      window.removeEventListener('scroll', this.onScrollInvalidate);
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
      if (this.motionMql && this.motionMql.removeEventListener) {
        this.motionMql.removeEventListener('change', this.onMotionChange);
      }
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initDriftWall() {
    const container = document.getElementById('drift-wall-container');
    if (!container) return;
    window.driftWallController = new DriftWall(container);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initDriftWall);
  } else {
    initDriftWall();
  }
})();
