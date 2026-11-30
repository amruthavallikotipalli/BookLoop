const fs = require('fs');
let s = fs.readFileSync('style.css', 'utf8');

const targetStr = '.passage-gallery-wrapper';
const targetIndex = s.indexOf(targetStr);
if (targetIndex === -1) {
  console.error('Passage gallery not found in style.css');
  process.exit(1);
}

// Find the start of the comment before .passage-gallery-wrapper
const commentStart = s.lastIndexOf('/* =========================================================================', targetIndex);
const beforePassage = s.substring(0, commentStart !== -1 ? commentStart : targetIndex);

const globeCSS = `/* =========================================================================
   INTERACTIVE 3D BOOK GLOBE (Browse Books Discovery View)
   Complete spherical arrangement of real BookLoop catalogue covers.
   ========================================================================= */
.book-globe-wrapper {
  margin: 12px 0 36px;
  position: relative;
  width: 100%;
}

.globe-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
  flex-wrap: wrap;
}

.globe-pill-badge {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 8px 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  border: 1.5px solid rgba(255, 255, 255, 0.9);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.06);
}

.globe-pulse-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #ff4b82;
  box-shadow: 0 0 10px #ff4b82;
  animation: globePulse 1.8s infinite;
}

@keyframes globePulse {
  0% { transform: scale(0.9); opacity: 0.8; }
  50% { transform: scale(1.3); opacity: 1; }
  100% { transform: scale(0.9); opacity: 0.8; }
}

.globe-badge-title {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.1em;
  color: #0f172a;
}

.globe-badge-desc {
  font-family: var(--font-mono);
  font-size: 11px;
  color: #64748b;
  font-weight: 500;
}

.globe-controls-cluster {
  display: flex;
  align-items: center;
  gap: 8px;
}

.globe-ctrl-btn {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  background: rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: #0f172a;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s cubic-bezier(0.16, 1, 0.3, 1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.05);
}

.globe-ctrl-btn:hover {
  background: #ffffff;
  border-color: #ff4b82;
  color: #ff4b82;
  transform: translateY(-2px) scale(1.05);
  box-shadow: 0 6px 16px rgba(255, 75, 130, 0.25);
}

.globe-viewport {
  position: relative;
  width: 100%;
  height: 640px;
  perspective: 1200px;
  perspective-origin: 50% 50%;
  overflow: hidden;
  border-radius: 32px;
  border: 2px solid rgba(255, 255, 255, 0.65);
  background: rgba(255, 255, 255, 0.03);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  box-shadow: 0 24px 64px rgba(0, 0, 0, 0.12), inset 0 1px 2px rgba(255, 255, 255, 0.85);
  cursor: grab;
  user-select: none;
  touch-action: none;
}

.globe-viewport.is-dragging {
  cursor: grabbing;
}

.globe-ambient-shadow {
  position: absolute;
  bottom: 24px;
  left: 50%;
  transform: translateX(-50%) rotateX(85deg);
  width: 440px;
  height: 180px;
  background: radial-gradient(ellipse at center, rgba(0, 0, 0, 0.38) 0%, rgba(0, 0, 0, 0.12) 42%, transparent 70%);
  border-radius: 50%;
  pointer-events: none;
  z-index: 1;
  filter: blur(18px);
}

.globe-scene {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  transform-style: preserve-3d;
  pointer-events: none;
}

.globe-sphere {
  position: absolute;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
  will-change: transform;
}

.globe-book-card {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 76px;
  height: 112px;
  margin-top: -56px;
  margin-left: -38px;
  transform-style: preserve-3d;
  will-change: transform, opacity;
  outline: none;
  cursor: pointer;
  pointer-events: auto;
}

.globe-card-inner {
  position: relative;
  width: 100%;
  height: 100%;
  border-radius: 4px;
  overflow: visible;
  background: #0f131e;
  border: 1px solid rgba(255, 255, 255, 0.32);
  box-shadow: -4px 6px 14px rgba(0, 0, 0, 0.38);
  transition: transform 0.24s cubic-bezier(0.16, 1, 0.3, 1), border-color 0.2s ease, box-shadow 0.24s ease;
  display: flex;
  flex-direction: column;
}

.globe-book-card:hover .globe-card-inner,
.globe-book-card:focus-visible .globe-card-inner {
  border-color: #ff4b82;
  box-shadow: 0 0 24px rgba(255, 75, 130, 0.75), -8px 14px 28px rgba(0, 0, 0, 0.55);
  transform: scale(1.35) translateZ(28px);
  z-index: 9999;
}

.globe-book-card.is-selected-pulse .globe-card-inner {
  transform: scale(1.48) translateZ(36px);
  border-color: #9eff00;
  box-shadow: 0 0 35px #9eff00bb;
}

.globe-card-media {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 4px;
  background: #111624;
}

.globe-book-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.globe-fallback-cover {
  width: 100%;
  height: 100%;
  padding: 8px 6px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #fff;
}

.globe-fallback-num {
  font-family: var(--font-mono);
  font-size: 8px;
  color: #ff4b82;
  font-weight: 700;
}

.globe-fallback-title {
  font-family: var(--font-display);
  font-size: 10px;
  font-weight: 800;
  line-height: 1.1;
}

.globe-fallback-author {
  font-family: var(--font-body);
  font-size: 8px;
  opacity: 0.8;
}

.globe-sheen-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.22) 0%, transparent 45%, rgba(0, 0, 0, 0.3) 100%);
  pointer-events: none;
}

.globe-hover-tag {
  position: absolute;
  bottom: 110%;
  left: 50%;
  transform: translateX(-50%) translateY(4px);
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(11, 15, 25, 0.94);
  border: 1px solid rgba(255, 255, 255, 0.35);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.4);
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.2s ease, transform 0.2s ease;
  z-index: 10000;
}

.globe-book-card:hover .globe-hover-tag {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

.globe-tag-title {
  font-family: var(--font-display);
  font-size: 11px;
  font-weight: 700;
  color: #ffffff;
}

.globe-tag-author {
  font-family: var(--font-body);
  font-size: 9px;
  color: #94a3b8;
}

.globe-tag-price {
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  color: #9eff00;
  margin-top: 2px;
}

.globe-floating-hint {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  padding: 6px 18px;
  border-radius: 999px;
  background: rgba(11, 15, 25, 0.65);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid rgba(255, 255, 255, 0.25);
  color: rgba(255, 255, 255, 0.85);
  font-family: var(--font-mono);
  font-size: 10px;
  letter-spacing: 0.05em;
  pointer-events: none;
  z-index: 10;
  white-space: nowrap;
  transition: opacity 0.3s ease;
}

.globe-viewport.is-dragging .globe-floating-hint {
  opacity: 0.2;
}

@media (max-width: 768px) {
  .globe-viewport {
    height: 480px;
    border-radius: 20px;
  }
  .globe-ambient-shadow {
    width: 280px;
    height: 120px;
    bottom: 16px;
  }
  .globe-book-card {
    width: 52px;
    height: 78px;
    margin-top: -39px;
    margin-left: -26px;
  }
  .globe-badge-desc {
    display: none;
  }
  .globe-floating-hint {
    font-size: 9px;
    padding: 5px 12px;
    max-width: 90%;
    overflow: hidden;
    text-overflow: ellipsis;
  }
}
`;

fs.writeFileSync('style.css', beforePassage + globeCSS.replace(/\n/g, '\r\n'), 'utf8');
console.log('Successfully replaced Passage Gallery CSS with Book Globe CSS in style.css');
