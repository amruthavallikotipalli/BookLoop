/**
 * BookLoop — Interactive 3D Book Globe
 * Distributes all 88+ catalogue book covers evenly across a 3D spherical globe
 * using a Fibonacci sphere lattice. Supports auto-rotation, smooth trackball dragging,
 * inertia, depth fading, hover inspection, and direct book selection into the purchase preview.
 */
(function () {
  'use strict';

  class BookGlobe {
    constructor(container, options = {}) {
      this.container = container;
      this.options = Object.assign({
        radius: 340,             // Sphere radius on desktop
        mobileRadius: 180,       // Sphere radius on mobile
        tabletRadius: 260,       // Sphere radius on tablet
        autoRotateSpeed: 0.12,   // Idle rotation speed (deg/frame)
        friction: 0.94,          // Drag inertia friction
        sensitivity: 0.28        // Drag sensitivity
      }, options);

      this.books = (window.BOOKS && window.BOOKS.length) ? window.BOOKS : [];
      this.viewport = null;
      this.scene = null;
      this.globeEl = null;
      this.items = [];

      // Sphere 3D Orientation (Euler pitch & yaw)
      this.rotX = -10; // Slight downward tilt to showcase top hemisphere
      this.rotY = 25;  // Initial angle
      this.velX = 0;
      this.velY = 0;
      this.isDragging = false;
      this.dragStartX = 0;
      this.dragStartY = 0;
      this.dragDistance = 0;
      this.lastDragX = 0;
      this.lastDragY = 0;

      this.isPaused = false;
      this.isRunning = false;
      this.rafId = null;
      this.lastTime = 0;
      this.currentRadius = this.options.radius;

      this.onPointerDown = this.onPointerDown.bind(this);
      this.onPointerMove = this.onPointerMove.bind(this);
      this.onPointerUp = this.onPointerUp.bind(this);
      this.onTouchStart = this.onTouchStart.bind(this);
      this.onTouchMove = this.onTouchMove.bind(this);
      this.onTouchEnd = this.onTouchEnd.bind(this);
      this.render = this.render.bind(this);

      this.init();
    }

    init() {
      if (!this.container) return;
      this.setupDOM();
      this.measure();
      this.buildSphere();
      this.attachEvents();

      // Only run RAF if Browse Books view is currently active
      const isBrowse = document.body.getAttribute('data-view') === 'browse' ||
                       window.location.hash === '#browse' ||
                       window.location.hash === '#explore' ||
                       window.location.hash === '#search';
      if (isBrowse) {
        this.resume();
      }
    }

    setupDOM() {
      this.container.innerHTML = `
        <div class="globe-floating-actions">
          <button class="globe-mini-btn" id="globe-btn-play" type="button" aria-label="Toggle auto rotation" title="Pause / Resume Rotation">
            <span id="globe-play-icon">⏸</span>
          </button>
          <button class="globe-mini-btn" id="globe-btn-reset" type="button" aria-label="Reset globe orientation" title="Reset View">
            <span>⟲</span>
          </button>
        </div>

        <div class="globe-viewport" id="globe-viewport">
          <div class="globe-ambient-shadow"></div>
          <div class="globe-scene" id="globe-scene">
            <div class="globe-sphere" id="globe-sphere"></div>
          </div>
        </div>

        <div class="globe-subtle-hint">
          <span class="globe-hint-dot"></span>
          <span>Click and drag to explore · Click any volume to preview</span>
        </div>
      `;

      this.viewport = this.container.querySelector('#globe-viewport');
      this.scene = this.container.querySelector('#globe-scene');
      this.globeEl = this.container.querySelector('#globe-sphere');
    }

    measure() {
      const w = window.innerWidth;
      if (w < 768) {
        this.currentRadius = this.options.mobileRadius;
      } else if (w < 1100) {
        this.currentRadius = this.options.tabletRadius;
      } else {
        this.currentRadius = this.options.radius;
      }
    }

    buildSphere() {
      if (!this.books.length && window.BOOKS) {
        this.books = window.BOOKS;
      }
      if (!this.globeEl || !this.books.length) return;

      this.globeEl.innerHTML = '';
      this.items = [];

      const N = this.books.length;
      const phi = (1 + Math.sqrt(5)) / 2; // Golden ratio
      const goldenAngle = 2 * Math.PI * (1 - 1 / phi); // ~2.39996 rad / ~137.5°

      for (let i = 0; i < N; i++) {
        const book = this.books[i];

        // Fibonacci sphere point distribution on unit sphere
        const y = 1 - (i / (N - 1)) * 2; // y goes from 1 to -1
        const radiusAtY = Math.sqrt(Math.max(0, 1 - y * y));
        const theta = goldenAngle * i;

        const x = Math.cos(theta) * radiusAtY;
        const z = Math.sin(theta) * radiusAtY;

        // Create card element
        const card = document.createElement('div');
        card.className = 'globe-book-card';
        card.setAttribute('data-book-id', book.id);
        card.setAttribute('tabindex', '0');
        card.setAttribute('role', 'button');
        card.setAttribute('aria-label', `${book.title} by ${book.author}`);

        const hasRealCover = !!(book.cover && book.cover.trim() !== '');
        const coverSrc = hasRealCover ? encodeURI(book.cover) : '';
        const accent = book.accentColor || '#deb05c';

        card.innerHTML = `
          <div class="globe-card-inner" style="--accent: ${accent};">
            <div class="globe-card-media">
              ${hasRealCover ? `
                <img src="${coverSrc}" alt="${escapeHtml(book.title)} cover" class="globe-book-img" onload="this.style.opacity='1';" onerror="this.style.display='none';" />
                <div class="globe-fallback-cover" style="display: flex; background: linear-gradient(135deg, ${accent}55, #151926);">
                  <div class="globe-fallback-num">${escapeHtml(book.number || '§ 01')}</div>
                  <div class="globe-fallback-title">${escapeHtml(book.title)}</div>
                  <div class="globe-fallback-author">${escapeHtml(book.author)}</div>
                </div>
              ` : `
                <div class="globe-fallback-cover" style="display: flex; background: linear-gradient(135deg, ${accent}55, #151926);">
                  <div class="globe-fallback-num">${escapeHtml(book.number || '§ 01')}</div>
                  <div class="globe-fallback-title">${escapeHtml(book.title)}</div>
                  <div class="globe-fallback-author">${escapeHtml(book.author)}</div>
                </div>
              `}
              <div class="globe-sheen-overlay"></div>
            </div>
            <div class="globe-hover-tag">
              <span class="globe-tag-title">${escapeHtml(book.title)}</span>
              <span class="globe-tag-author">${escapeHtml(book.author)}</span>
              <div class="globe-tag-price">${escapeHtml(book.buyPrice || '')}</div>
            </div>
          </div>
        `;

        this.globeEl.appendChild(card);

        this.items.push({
          element: card,
          book: book,
          unitX: x,
          unitY: y,
          unitZ: z,
          visible: true
        });
      }
    }

    attachEvents() {
      // 1. Controls
      const playBtn = this.container.querySelector('#globe-btn-play');
      const resetBtn = this.container.querySelector('#globe-btn-reset');
      const playIcon = this.container.querySelector('#globe-play-icon');

      if (playBtn) {
        playBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.isPaused = !this.isPaused;
          if (playIcon) playIcon.textContent = this.isPaused ? '▶' : '⏸';
          playBtn.setAttribute('title', this.isPaused ? 'Resume Rotation' : 'Pause Rotation');
        });
      }

      if (resetBtn) {
        resetBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.rotX = -10;
          this.rotY = 25;
          this.velX = 0;
          this.velY = 0;
          this.isPaused = false;
          if (playIcon) playIcon.textContent = '⏸';
        });
      }

      // 2. Mouse / Pointer Dragging
      if (this.viewport) {
        this.viewport.addEventListener('pointerdown', this.onPointerDown);
        window.addEventListener('pointermove', this.onPointerMove, { passive: true });
        window.addEventListener('pointerup', this.onPointerUp);
        window.addEventListener('pointercancel', this.onPointerUp);

        // Touch events
        this.viewport.addEventListener('touchstart', this.onTouchStart, { passive: true });
        this.viewport.addEventListener('touchmove', this.onTouchMove, { passive: true });
        this.viewport.addEventListener('touchend', this.onTouchEnd);
      }

      // 3. Book Selection / Click
      if (this.globeEl) {
        this.globeEl.addEventListener('click', (e) => {
          // If the user was dragging the globe, do not trigger book opening
          if (this.dragDistance > 7) return;

          const card = e.target.closest('.globe-book-card');
          if (!card) return;

          const bookId = card.getAttribute('data-book-id');
          if (!bookId) return;

          card.classList.add('is-selected-pulse');
          setTimeout(() => card.classList.remove('is-selected-pulse'), 500);

          if (typeof window.openBookDetailById === 'function') {
            window.openBookDetailById(bookId);
          } else if (typeof window.openDetail === 'function') {
            const book = this.books.find(b => b.id === bookId);
            if (book) window.openDetail(false, book);
          }
        });

        // Accessibility: keyboard selection
        this.globeEl.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            const card = e.target.closest('.globe-book-card');
            if (card) {
              e.preventDefault();
              card.click();
            }
          }
        });
      }

      // Window resize
      window.addEventListener('resize', () => {
        this.measure();
      });

      // Visibility change: pause RAF when tab hidden
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) {
          this.pause();
        } else {
          const isBrowseView = document.body.getAttribute('data-view') === 'browse';
          const isSearchEmpty = !document.getElementById('browse-search-input')?.value.trim();
          if (isBrowseView && isSearchEmpty) {
            this.resume();
          }
        }
      });
    }

    onPointerDown(e) {
      if (e.target.closest('.globe-ctrl-btn')) return;
      this.isDragging = true;
      this.dragDistance = 0;
      this.dragStartX = e.clientX;
      this.dragStartY = e.clientY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
      this.velX = 0;
      this.velY = 0;
      this.viewport.classList.add('is-dragging');
    }

    onPointerMove(e) {
      if (!this.isDragging) return;

      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      this.dragDistance += Math.hypot(dx, dy);

      // Angular delta
      this.velY = dx * this.options.sensitivity;
      this.velX = -dy * this.options.sensitivity;

      this.rotY += this.velY;
      this.rotX = clamp(this.rotX + this.velX, -75, 75);

      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }

    onPointerUp() {
      if (!this.isDragging) return;
      this.isDragging = false;
      if (this.viewport) this.viewport.classList.remove('is-dragging');
    }

    onTouchStart(e) {
      if (e.touches.length === 1) {
        this.onPointerDown(e.touches[0]);
      }
    }

    onTouchMove(e) {
      if (e.touches.length === 1) {
        this.onPointerMove(e.touches[0]);
      }
    }

    onTouchEnd() {
      this.onPointerUp();
    }

    render(now) {
      if (!this.isRunning) return;

      const dt = this.lastTime ? Math.min(0.06, (now - this.lastTime) / 1000) : 1 / 60;
      this.lastTime = now;

      const prefersReducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

      // Handle Inertia & Auto-Rotation
      if (!this.isDragging) {
        // Friction on drag velocity
        this.velX *= this.options.friction;
        this.velY *= this.options.friction;

        // Blend back into gentle auto-rotation along Y
        if (!this.isPaused && !prefersReducedMotion) {
          const autoSpeed = this.options.autoRotateSpeed;
          this.velY += (autoSpeed - this.velY) * 0.05;
        }

        this.rotY += this.velY;
        this.rotX = clamp(this.rotX + this.velX, -75, 75);
      }

      // Trigonometry for global sphere orientation
      const radX = (this.rotX * Math.PI) / 180;
      const radY = (this.rotY * Math.PI) / 180;

      const cosX = Math.cos(radX);
      const sinX = Math.sin(radX);
      const cosY = Math.cos(radY);
      const sinY = Math.sin(radY);

      const R = this.currentRadius;
      const count = this.items.length;

      for (let i = 0; i < count; i++) {
        const item = this.items[i];
        const { unitX, unitY, unitZ, rotXDeg, rotYDeg } = item;

        // 3D rotation of unit coordinates: first around Y (yaw), then around X (pitch)
        // 1. Rotate around Y:
        const x1 = unitX * cosY + unitZ * sinY;
        const y1 = unitY;
        const z1 = -unitX * sinY + unitZ * cosY;

        // 2. Rotate around X:
        const x2 = x1;
        const y2 = y1 * cosX - z1 * sinX;
        const z2 = y1 * sinX + z1 * cosX;

        // Scaled coordinates in px
        const px = x2 * R;
        const py = y2 * R;
        const pz = z2 * R;

        // Depth & visibility
        // When z2 > 0: front hemisphere (facing viewer)
        // When z2 < 0: back hemisphere (fading towards rear)
        let opacity = 1.0;
        let scale = 1.0;

        if (z2 < 0) {
          // Far side: smooth fade
          opacity = Math.max(0.08, 1 + z2 * 1.35);
          scale = Math.max(0.72, 1 + z2 * 0.32);
        } else {
          // Front hemisphere: full clarity
          opacity = Math.min(1.0, 0.45 + z2 * 0.85);
          scale = 0.96 + z2 * 0.12;
        }

        // Z-index based on depth so nearer books overlap further books
        const zIndex = Math.round((z2 + 1) * 100);

        // Tangent orientation: normal vector is (x2, y2, z2)
        const yaw = Math.atan2(x2, z2) * (180 / Math.PI);
        const pitch = -Math.asin(clamp(y2, -1, 1)) * (180 / Math.PI);

        const el = item.element;
        el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, ${pz.toFixed(1)}px) rotateY(${yaw.toFixed(1)}deg) rotateX(${pitch.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        el.style.opacity = opacity.toFixed(3);
        el.style.zIndex = zIndex;

        // Disable pointer events on the back side so clicks only hit the visible front
        el.style.pointerEvents = z2 > -0.2 ? 'auto' : 'none';
      }

      this.rafId = requestAnimationFrame(this.render);
    }

    resume() {
      if (this.isRunning) return;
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

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  // Initialize Book Globe when DOM is ready
  function initBookGlobe() {
    const container = document.getElementById('book-globe-container');
    if (!container) return;

    window.bookGlobeController = new BookGlobe(container);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initBookGlobe);
  } else {
    initBookGlobe();
  }
})();
