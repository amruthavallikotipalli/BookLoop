const fs = require('fs');
let s = fs.readFileSync('style.css', 'utf8');

const target = `/* Right Column: Sheet Cover Stage */
.sheet-cover-stage {
  display: flex;
  justify-content: center;
  align-items: center;
  perspective: 1200px;
}

.sheet-book-card {
  width: min(340px, 80vw);
  height: min(510px, 60vh);
  aspect-ratio: 2 / 3;
  border-radius: 4px 12px 12px 4px;
  box-shadow: -24px 32px 64px -12px rgba(4, 25, 17, 0.4), inset 2px 0 4px rgba(255, 255, 255, 0.25);
  position: relative;
  overflow: hidden;
  transform: rotate(-1.5deg) scale(1);
  transition: transform 0.4s ease;
  background-color: #0b101b;
}
.sheet-book-card:hover {
  transform: rotate(0deg) scale(1.02);
}

.sheet-real-cover {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  object-position: center center;
  border-radius: 4px 12px 12px 4px;
  display: block;
  z-index: 4;
}

.sheet-fallback-cover {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  z-index: 1;
}`;

const replacement = `/* =========================================================================
   REFLECTIVE BOOK COVER PREVIEW (Buy Now / Purchase Preview)
   Pure book cover presentation with subtle reflective surface lighting.
   NO CARD, NO FRAME, NO DARK RECTANGLE, NO FAKE SPINES, NO EXTRA BORDERS.
   ========================================================================= */
.sheet-cover-stage {
  display: flex;
  justify-content: center;
  align-items: center;
  perspective: 1200px;
  perspective-origin: 50% 50%;
  width: 100%;
  padding: 16px;
}

/* The outer preview container: 100% transparent, no card background, no border */
.sheet-book-card,
.reflective-book-preview {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: fit-content !important;
  height: fit-content !important;
  max-width: 100%;
  background: transparent !important;
  border: none !important;
  outline: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  margin: 0 auto;
  transform-style: preserve-3d;
  will-change: transform;
}

/* The book wrapper that holds the real cover image and its surface reflection */
.reflective-book-wrapper {
  position: relative;
  display: inline-block;
  width: fit-content;
  height: fit-content;
  max-height: min(520px, 62vh);
  max-width: min(360px, 85vw);
  border-radius: 3px 9px 9px 3px;
  overflow: hidden;
  background: transparent !important;
  border: none !important;
  outline: none !important;
  /* Realistic physical book drop-shadow conforming strictly to the book shape */
  filter: drop-shadow(-18px 24px 36px rgba(0, 0, 0, 0.45)) drop-shadow(-2px 4px 12px rgba(0, 0, 0, 0.25));
  transform: perspective(1000px) rotateX(1deg) rotateY(-3.5deg);
  transform-origin: center center;
  transform-style: preserve-3d;
  will-change: transform;
  transition: transform 0.15s ease-out;
}

/* The actual published book cover image: exact proportions, no stretching or cropping */
.sheet-real-cover,
.reflective-book-cover-img {
  display: block;
  max-height: min(520px, 62vh);
  max-width: min(360px, 85vw);
  width: auto;
  height: auto;
  object-fit: contain;
  border-radius: 3px 9px 9px 3px;
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  image-rendering: -webkit-optimize-contrast;
  image-rendering: high-quality;
  user-select: none;
  -webkit-user-drag: none;
  pointer-events: auto;
}

/* Surface Lighting: Sits directly on the cover artwork */
.reflective-lighting-surface {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  overflow: hidden;
  z-index: 5;
}

/* Cursor-Following Specular Glare */
.reflective-glare-layer {
  position: absolute;
  inset: -60%;
  width: 220%;
  height: 220%;
  background: radial-gradient(circle 320px at var(--glare-x, 50%) var(--glare-y, 50%), rgba(255, 255, 255, 0.44) 0%, rgba(255, 255, 255, 0.14) 30%, transparent 65%);
  mix-blend-mode: overlay;
  opacity: var(--glare-opacity, 0.55);
  transition: opacity 0.3s ease;
  will-change: transform, opacity;
  pointer-events: none;
}

/* Diagonal Light Sweep across Book Jacket */
.reflective-sweep-layer {
  position: absolute;
  inset: 0;
  background: linear-gradient(var(--sweep-angle, 125deg), transparent 22%, rgba(255, 255, 255, 0.05) 40%, rgba(255, 255, 255, 0.22) 50%, rgba(255, 255, 255, 0.05) 60%, transparent 78%);
  mix-blend-mode: soft-light;
  opacity: 0.8;
  transform: translateX(var(--sweep-pos, 0%));
  will-change: transform;
  pointer-events: none;
}

/* Ambient Liquid-Chrome / Pearl Sheen */
.reflective-sheen-layer {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, transparent 35%, rgba(220, 240, 255, 0.08) 65%, rgba(255, 230, 245, 0.06) 100%);
  mix-blend-mode: soft-light;
  opacity: 0.55;
  pointer-events: none;
}

/* Subtle book spine hinge highlight */
.reflective-spine-crease {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 14px;
  background: linear-gradient(90deg, rgba(0, 0, 0, 0.22) 0%, rgba(255, 255, 255, 0.12) 35%, transparent 100%);
  mix-blend-mode: overlay;
  pointer-events: none;
  z-index: 6;
}

/* Intro Sweep Animation when modal opens */
.intro-sweep .reflective-sweep-layer {
  animation: bookCoverIntroSweep 1.1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes bookCoverIntroSweep {
  0% { transform: translateX(-100%); opacity: 0; }
  30% { opacity: 0.95; }
  100% { transform: translateX(var(--sweep-pos, 0%)); opacity: 0.8; }
}

/* Fallback cover styling if an image is missing (strictly borderless) */
.sheet-fallback-cover {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  width: min(320px, 78vw);
  height: min(480px, 58vh);
  aspect-ratio: 2 / 3;
  border-radius: 3px 9px 9px 3px;
  box-sizing: border-box;
  padding: 32px 28px 24px;
  color: #fff;
}

/* Hide fake paper stack completely */
.cover-paper-stack {
  display: none !important;
}`;

// Normalize line breaks for matching
const targetCrlf = target.replace(/\n/g, '\r\n');
const replacementCrlf = replacement.replace(/\n/g, '\r\n');

if (s.includes(targetCrlf)) {
  s = s.replace(targetCrlf, replacementCrlf);
  fs.writeFileSync('style.css', s, 'utf8');
  console.log('Successfully replaced sheet-book-card styles (CRLF)');
} else if (s.includes(target)) {
  s = s.replace(target, replacement);
  fs.writeFileSync('style.css', s, 'utf8');
  console.log('Successfully replaced sheet-book-card styles (LF)');
} else {
  console.error('Target not found in style.css');
}
