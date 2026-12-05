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
      this.columns = [];
      this.columnCount = this.getTargetColumnCount();

      this.isRunning = false;
      this.isVisibleInViewport = true;
      this.rafId = null;
      this.lastTime = 0;

      // Pointer parallax & hover slow-down state
      this.isHovered = false;
      this.timeScale = 1.0;
      this.targetParallaxX = 0;
      this.targetParallaxY = 0;
      this.currentParallaxX = 0;
      this.currentParallaxY = 0;

      this.observer = null;
      this.resizeTimer = null;

      this.onPointerMove = this.onPointerMove.bind(this);
      this.onPointerEnter = this.onPointerEnter.bind(this);
      this.onPointerLeave = this.onPointerLeave.bind(this);
      this.onResize = this.onResize.bind(this);
      this.onVisibilityChange = this.onVisibilityChange.bind(this);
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
      this.buildWall();
      this.attachEvents();
      this.setupIntersectionObserver();

      const isBrowse = document.body.getAttribute('data-view') === 'browse' ||
                       window.location.hash === '#browse' ||
                       window.location.hash === '#explore' ||
                       window.location.hash === '#search';
      if (isBrowse) {
        this.resume();
      }
    }

    // Deterministically mix the full live catalogue so genres & series are evenly balanced,
    // separate same-series volumes vertically, and partition disjointly across all columns.
    buildColumnDistributions(totalCols, countPerHalf) {
      const N = this.books.length;
      if (!N) return Array.from({ length: totalCols }, () => []);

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

    buildTileMarkup(book) {
      const hasRealCover = !!(book.cover && book.cover.trim() !== '');
      const coverSrc = hasRealCover ? encodeURI(book.cover) : '';
      const accent = book.accentColor || '#ff4b82';

      return `
        <div class="drift-tile" data-book-id="${escapeHtml(book.id)}" tabindex="0" role="button" aria-label="${escapeHtml(book.title)} by ${escapeHtml(book.author)}">
          <div class="drift-tile-media">
            ${hasRealCover ? `
              <img src="${coverSrc}" alt="${escapeHtml(book.title)} cover" class="drift-cover-img" decoding="async" onload="this.style.opacity='1'; if(this.nextElementSibling) this.nextElementSibling.style.display='none';" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='flex';" />
              <div class="drift-fallback-cover" style="display: flex; background: linear-gradient(135deg, ${accent}66, #151926);">
                <span class="drift-fallback-num">${escapeHtml(book.number || '§ 01')}</span>
                <span class="drift-fallback-title">${escapeHtml(book.title)}</span>
                <span class="drift-fallback-author">${escapeHtml(book.author)}</span>
              </div>
            ` : `
              <div class="drift-fallback-cover" style="display: flex; background: linear-gradient(135deg, ${accent}66, #151926);">
                <span class="drift-fallback-num">${escapeHtml(book.number || '§ 01')}</span>
                <span class="drift-fallback-title">${escapeHtml(book.title)}</span>
                <span class="drift-fallback-author">${escapeHtml(book.author)}</span>
              </div>
            `}
          </div>
          <div class="drift-tile-meta">
            <span class="drift-meta-title">${escapeHtml(book.title)}</span>
            <span class="drift-meta-author">${escapeHtml(book.author)}</span>
            <span class="drift-meta-price">${escapeHtml(book.buyPrice || '')}${book.rentPrice ? ' · ' + escapeHtml(book.rentPrice) : ''}</span>
          </div>
        </div>
      `;
    }

    buildWall() {
      if (!this.books.length && window.BOOKS) {
        this.books = window.BOOKS;
      }
      if (!this.container || !this.books.length) return;

      this.columnCount = this.getTargetColumnCount();
      this.countPerHalf = this.getTargetCountPerHalf(this.columnCount);
      this.columns = [];

      // Ensure every column half easily exceeds the 3x stage height without excessive DOM cloning
      const countPerHalf = this.countPerHalf;
      const columnBooksList = this.buildColumnDistributions(this.columnCount, countPerHalf);

      // Speed variance factors matching React Bits DriftWall feel across up to 8 columns
      const speedProfiles = [0.74, 1.18, 0.86, 1.32, 0.78, 1.24, 0.94, 1.12];

      let columnsHtml = '';
      for (let c = 0; c < this.columnCount; c++) {
        const colBooks = columnBooksList[c] || [];
        const halfHtml = colBooks.map(b => this.buildTileMarkup(b)).join('');
        // Duplicate the half sequence cleanly for an endless seamless loop
        columnsHtml += `
          <div class="drift-column" data-col="${c}">
            <div class="drift-track" data-track="${c}">
              <div class="drift-half" data-half="a">${halfHtml}</div>
              <div class="drift-half" data-half="b" aria-hidden="true">${halfHtml}</div>
            </div>
          </div>
        `;
      }

      this.container.innerHTML = `
        <div class="drift-wall-stage" id="drift-wall-stage">
          <div class="drift-wall-plane" id="drift-wall-plane">
            <div class="drift-columns-grid" id="drift-columns-grid" style="--drift-cols: ${this.columnCount};">
              ${columnsHtml}
            </div>
          </div>
        </div>
      `;

      this.stage = this.container.querySelector('#drift-wall-stage');
      this.plane = this.container.querySelector('#drift-wall-plane');

      const tracks = this.container.querySelectorAll('.drift-track');
      tracks.forEach((trackEl, idx) => {
        const direction = (idx % 2 === 0) ? -1 : 1; // Alternating Up (-1) and Down (+1)
        const factor = speedProfiles[idx % speedProfiles.length];
        const varianceSpread = 1 + (factor - 1) * (this.options.variance / 0.45);
        const speed = this.options.baseSpeed * varianceSpread;

        this.columns.push({
          element: trackEl,
          halfEl: trackEl.querySelector('.drift-half'),
          direction: direction,
          speed: speed,
          loopHeight: 0,
          offset: (idx * 145) % 900 // Staggered starting vertical phase
        });
      });

      this.measureLoopHeights();
      this.applyColumnTransforms();
    }

    measureLoopHeights() {
      const w = window.innerWidth;
      const gap = w <= 768 ? 10 : (w <= 1100 ? 15 : this.options.gap);
      for (let i = 0; i < this.columns.length; i++) {
        const col = this.columns[i];
        if (col.halfEl) {
          const h = col.halfEl.offsetHeight;
          col.loopHeight = h > 0 ? (h + gap) : 2400;
          col.offset = ((col.offset % col.loopHeight) + col.loopHeight) % col.loopHeight;
        }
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

    attachEvents() {
      // Event delegation on container prevents duplicate listeners across responsive rebuilds
      if (this.container) {
        this.container.addEventListener('pointermove', this.onPointerMove, { passive: true });
        this.container.addEventListener('pointerenter', this.onPointerEnter, { passive: true });
        this.container.addEventListener('pointerleave', this.onPointerLeave, { passive: true });

        // Book selection via click
        this.container.addEventListener('click', (e) => {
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
        });

        // Keyboard accessibility
        this.container.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            const tile = e.target.closest('.drift-tile');
            if (tile) {
              e.preventDefault();
              tile.click();
            }
          }
        });
      }

      window.addEventListener('resize', this.onResize, { passive: true });
      document.addEventListener('visibilitychange', this.onVisibilityChange);
    }

    onPointerMove(e) {
      if (!this.stage || window.innerWidth < 768) return;
      const rect = this.stage.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;  // -1 .. 1
      const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2; // -1 .. 1

      const p = this.options.parallaxStrength;
      this.targetParallaxY = nx * p;
      this.targetParallaxX = -ny * p;
    }

    onPointerEnter() {
      if (window.innerWidth >= 768) {
        this.isHovered = true;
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
        const neededCols = this.getTargetColumnCount();
        const neededHalf = this.getTargetCountPerHalf(neededCols);
        if (neededCols !== this.columnCount || neededHalf !== this.countPerHalf) {
          this.buildWall();
        } else {
          this.measureLoopHeights();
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

      const dt = this.lastTime ? Math.min(0.05, (now - this.lastTime) / 1000) : 1 / 60;
      this.lastTime = now;

      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      const targetScale = prefersReducedMotion ? 0.15 : (this.isHovered ? this.options.hoverTimeScale : 1.0);
      this.timeScale += (targetScale - this.timeScale) * 0.08;

      // Lazy-measure loop heights once images/layout settle if needed
      if (this.columns.length && this.columns[0].loopHeight === 2400 && this.columns[0].halfEl?.offsetHeight > 0) {
        this.measureLoopHeights();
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

      // Smooth pointer parallax on the 3D wall plane
      if (this.plane && window.innerWidth >= 768) {
        const dx = this.targetParallaxX - this.currentParallaxX;
        const dy = this.targetParallaxY - this.currentParallaxY;
        if (Math.abs(dx) > 0.005 || Math.abs(dy) > 0.005) {
          this.currentParallaxX += dx * 0.08;
          this.currentParallaxY += dy * 0.08;
          const isTablet = window.innerWidth <= 1100;
          const baseZ = isTablet ? -24 : -30;
          const baseTilt = isTablet ? 3 : this.options.tilt;
          const baseTurn = isTablet ? -7.5 : this.options.turn;
          const baseRoll = isTablet ? -1.5 : this.options.roll;
          const rx = (baseTilt + this.currentParallaxX).toFixed(2);
          const ry = (baseTurn + this.currentParallaxY).toFixed(2);
          const rz = baseRoll.toFixed(2);
          this.plane.style.transform = `translate3d(0px, 0px, ${baseZ}px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;
        }
      }

      this.rafId = requestAnimationFrame(this.render);
    }

    resume() {
      if (this.isRunning) return;
      this.measureLoopHeights();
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
      if (this.observer) {
        this.observer.disconnect();
        this.observer = null;
      }
      window.removeEventListener('resize', this.onResize);
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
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
