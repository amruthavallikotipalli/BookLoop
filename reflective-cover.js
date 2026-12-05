/**
 * BookLoop — Reflective Book Cover Preview
 * Inspired by React Bits ReflectiveCard, but adapted so the reflection is applied
 * DIRECTLY to the actual book-cover image without any card, frame, border, or dark rectangle.
 * Exclusively active inside the BookLoop Buy Now / purchase preview.
 */
(function () {
  'use strict';

  class ReflectiveBookCover {
    constructor() {
      this.cardEl = null;
      this.wrapperEl = null;
      this.glareEl = null;
      this.sweepEl = null;
      this.currentBook = null;

      // Physics & Motion State
      this.rotX = 1.0;
      this.rotY = -3.5;
      this.targetRotX = 1.0;
      this.targetRotY = -3.5;
      this.restingRotX = 1.0;
      this.restingRotY = -3.5;

      this.glareX = 50;
      this.glareY = 50;
      this.targetGlareX = 50;
      this.targetGlareY = 50;

      this.sweepPos = 0;
      this.targetSweepPos = 0;
      this.sweepAngle = 125;

      this.isHovered = false;
      this.rafId = null;
      this.isRunning = false;
      this.wrapperRect = null;
      this.motionMql = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
      this.prefersReducedMotion = this.motionMql ? this.motionMql.matches : false;

      this.onMouseMove = this.onMouseMove.bind(this);
      this.onMouseLeave = this.onMouseLeave.bind(this);
      this.onTouchMove = this.onTouchMove.bind(this);
      this.onMotionChange = this.onMotionChange.bind(this);
      this.render = this.render.bind(this);
      if (this.motionMql && this.motionMql.addEventListener) {
        this.motionMql.addEventListener('change', this.onMotionChange);
      }
    }

    /**
     * Mount or update the reflective effect on the purchase preview cover
     * @param {HTMLElement} containerEl - The #sheet-cover-card element
     * @param {Object} book - The active book object from books.js
     */
    attach(containerEl, book) {
      if (!containerEl || !book) return;
      this.cardEl = containerEl;
      this.currentBook = book;

      // Reset transforms
      this.rotX = this.restingRotX;
      this.rotY = this.restingRotY;
      this.targetRotX = this.restingRotX;
      this.targetRotY = this.restingRotY;
      this.glareX = 50;
      this.glareY = 50;
      this.targetGlareX = 50;
      this.targetGlareY = 50;

      // Find the inner elements
      this.wrapperEl = this.cardEl.querySelector('.reflective-book-wrapper');
      this.glareEl = this.cardEl.querySelector('.reflective-glare-layer');
      this.sweepEl = this.cardEl.querySelector('.reflective-sweep-layer');

      this.bindEvents();
      this.triggerIntroSweep();
      this.startLoop();
    }

    bindEvents() {
      if (!this.cardEl) return;
      const stage = this.cardEl.closest('.sheet-cover-stage') || this.cardEl.parentElement;

      if (this.boundStage) {
        this.boundStage.removeEventListener('pointermove', this.onMouseMove);
        this.boundStage.removeEventListener('pointerleave', this.onMouseLeave);
        this.boundStage.removeEventListener('touchmove', this.onTouchMove);
      }

      this.boundStage = stage || this.cardEl;
      this.wrapperRect = null;
      this.boundStage.addEventListener('pointermove', this.onMouseMove, { passive: true });
      this.boundStage.addEventListener('pointerleave', this.onMouseLeave, { passive: true });
      this.boundStage.addEventListener('touchmove', this.onTouchMove, { passive: true });
    }

    triggerIntroSweep() {
      // Intro light sweep across the cover when purchase preview opens
      if (!this.wrapperEl) return;
      this.wrapperEl.classList.remove('intro-sweep');
      void this.wrapperEl.offsetWidth; // Force reflow
      this.wrapperEl.classList.add('intro-sweep');
    }

    onMotionChange(e) {
      this.prefersReducedMotion = !!(e && e.matches);
      if (this.prefersReducedMotion && this.wrapperEl) {
        this.wrapperEl.style.transform = 'none';
      }
    }

    onMouseMove(e) {
      if (!this.wrapperEl) return;
      if (!this.wrapperRect) {
        this.wrapperRect = this.wrapperEl.getBoundingClientRect();
      }
      const rect = this.wrapperRect;
      if (!rect || !rect.width || !rect.height) return;

      this.isHovered = true;

      // Calculate relative position within the book cover (-1 to +1)
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const dx = (e.clientX - centerX) / (rect.width / 2);
      const dy = (e.clientY - centerY) / (rect.height / 2);

      const px = Math.max(-1.5, Math.min(1.5, dx));
      const py = Math.max(-1.5, Math.min(1.5, dy));

      // Gentle 3D tilt: max ~6.5 deg tilt to preserve reading clarity
      this.targetRotY = px * 6.5;
      this.targetRotX = -py * 5.5;

      // Specular glare follows cursor
      this.targetGlareX = Math.max(0, Math.min(100, (px * 0.5 + 0.5) * 100));
      this.targetGlareY = Math.max(0, Math.min(100, (py * 0.5 + 0.5) * 100));

      // Light sweep shift
      this.targetSweepPos = px * 28;
      this.sweepAngle = 125 + px * 15;
      this.startLoop();
    }

    onTouchMove(e) {
      if (e.touches && e.touches.length === 1) {
        this.onMouseMove(e.touches[0]);
      }
    }

    onMouseLeave() {
      this.isHovered = false;
      this.wrapperRect = null;
      this.targetRotX = this.restingRotX;
      this.targetRotY = this.restingRotY;
      this.targetGlareX = 50;
      this.targetGlareY = 50;
      this.targetSweepPos = 0;
      this.sweepAngle = 125;
      this.startLoop();
    }

    startLoop() {
      if (this.isRunning) return;
      this.isRunning = true;
      this.rafId = requestAnimationFrame(this.render);
    }

    stopLoop() {
      this.isRunning = false;
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    }

    destroy() {
      this.stopLoop();
      if (this.boundStage) {
        this.boundStage.removeEventListener('pointermove', this.onMouseMove);
        this.boundStage.removeEventListener('pointerleave', this.onMouseLeave);
        this.boundStage.removeEventListener('touchmove', this.onTouchMove);
        this.boundStage = null;
      }
      if (this.motionMql && this.motionMql.removeEventListener) {
        this.motionMql.removeEventListener('change', this.onMotionChange);
      }
    }

    render() {
      if (!this.isRunning) return;

      // Smooth interpolation (lerp)
      const lerpFactor = this.isHovered ? 0.12 : 0.06;
      const dRx = this.targetRotX - this.rotX;
      const dRy = this.targetRotY - this.rotY;
      const dGx = this.targetGlareX - this.glareX;
      const dGy = this.targetGlareY - this.glareY;
      const dSp = this.targetSweepPos - this.sweepPos;

      this.rotX += dRx * lerpFactor;
      this.rotY += dRy * lerpFactor;
      this.glareX += dGx * lerpFactor;
      this.glareY += dGy * lerpFactor;
      this.sweepPos += dSp * lerpFactor;

      if (this.wrapperEl) {
        if (!this.prefersReducedMotion) {
          this.wrapperEl.style.transform = `perspective(1000px) rotateX(${this.rotX.toFixed(2)}deg) rotateY(${this.rotY.toFixed(2)}deg)`;
        } else {
          this.wrapperEl.style.transform = 'none';
        }

        // Update glare & sweep CSS variables on the cover surface
        this.wrapperEl.style.setProperty('--glare-x', `${this.glareX.toFixed(1)}%`);
        this.wrapperEl.style.setProperty('--glare-y', `${this.glareY.toFixed(1)}%`);
        this.wrapperEl.style.setProperty('--glare-opacity', this.isHovered ? '0.82' : '0.45');
        this.wrapperEl.style.setProperty('--sweep-pos', `${this.sweepPos.toFixed(1)}%`);
        this.wrapperEl.style.setProperty('--sweep-angle', `${this.sweepAngle.toFixed(1)}deg`);
      }

      const settled =
        Math.abs(dRx) < 0.01 &&
        Math.abs(dRy) < 0.01 &&
        Math.abs(dGx) < 0.05 &&
        Math.abs(dGy) < 0.05 &&
        Math.abs(dSp) < 0.05;

      if (settled && !this.isHovered) {
        this.stopLoop();
        return;
      }

      this.rafId = requestAnimationFrame(this.render);
    }
  }

  // Expose singleton controller
  window.reflectiveCoverController = new ReflectiveBookCover();

  // Handle visibility change
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      window.reflectiveCoverController.stopLoop();
    } else {
      const sheet = document.getElementById('book-detail-sheet');
      if (sheet && sheet.style.visibility === 'visible') {
        window.reflectiveCoverController.startLoop();
      }
    }
  });
})();
