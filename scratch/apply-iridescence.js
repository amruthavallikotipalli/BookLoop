const fs = require('fs');

// 1. UPDATE index.html
const indexPath = 'c:/Projects/BookLoop/index.html';
let indexHtml = fs.readFileSync(indexPath, 'utf8');

// Add <script src="iridescence.js" defer></script> before script.js if not present
if (!indexHtml.includes('iridescence.js')) {
  indexHtml = indexHtml.replace(
    '<script src="script.js" defer></script>',
    '<script src="iridescence.js" defer></script>\n  <script src="script.js" defer></script>'
  );
  console.log('Added iridescence.js script tag to index.html');
}

// Add #iridescence-bg right after <body>
if (!indexHtml.includes('id="iridescence-bg"')) {
  const bgMarkup = `<body>\n  <!-- =========================================================================\n       REACT BITS IRIDESCENCE (Liquid-Chrome WebGL2 Background)\n       ========================================================================= -->\n  <div id="iridescence-bg" class="iridescence-container" aria-hidden="true">\n    <canvas id="iridescence-canvas" class="iridescence-canvas"></canvas>\n  </div>`;
  indexHtml = indexHtml.replace('<body>', bgMarkup);
  console.log('Added #iridescence-bg container to index.html');
}

fs.writeFileSync(indexPath, indexHtml, 'utf8');


// 2. UPDATE style.css
const stylePath = 'c:/Projects/BookLoop/style.css';
let styleCss = fs.readFileSync(stylePath, 'utf8');

// Replace all body background gradients with transparent / liquid-chrome base
styleCss = styleCss.replace(
  /\/\* Y2K Gradient Background \*\/[\s\S]*?min-height:\s*100vh;\s*\}/,
  `/* Liquid Chrome Background Base */
body {
  background-color: #0b0f19;
  background-image: none;
  color: var(--text);
  font-family: var(--font-sans);
  line-height: 1.6;
  overflow-x: hidden;
  position: relative;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  min-height: 100vh;
}`
);

// Replace redundant body declarations
styleCss = styleCss.replace(
  /body\s*\{\s*background-color:\s*#38bdf8;[\s\S]*?min-height:\s*100vh;\s*\}/g,
  `body {
  background-color: transparent;
  background-image: none;
  min-height: 100vh;
}`
);

// Replace stray background fragments
styleCss = styleCss.replace(
  /\/\* Ensure hero bubble words keep their original gradients[^\n]*\*\/[\s\S]*?min-height:\s*100vh;\s*\}/g,
  `/* Stray fragment removed */`
);

// Add Iridescence container styles and clear out sky clouds & glow blobs
const iridescenceCssAdditions = `
/* =========================================================================
   REACT BITS IRIDESCENCE (Liquid-Chrome WebGL2 Background)
   ========================================================================= */
.iridescence-container {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
  background-color: #0b0f19;
}

.iridescence-canvas {
  position: absolute;
  inset: 0;
  display: block;
  width: 100%;
  height: 100%;
  pointer-events: none;
}

.iridescence-fallback {
  background: radial-gradient(circle at 50% 30%, #e2e8f0 0%, #cbd5e1 35%, #94a3b8 70%, #475569 100%) !important;
}

/* Remove old heavy coloured backgrounds to reveal continuous liquid-chrome */
.sky-clouds-container {
  display: none !important;
}

.glow-primary,
.glow-secondary {
  display: none !important;
}

/* Make Browse & Search view background transparent so Iridescence shines through */
.section-browse-books,
.section-search-view {
  background: transparent !important;
}

/* Refine treasure hunt banner to sleek frosted chrome glass card */
.treasure-hunt-card.y2k-hunt-banner {
  background: rgba(255, 255, 255, 0.82) !important;
  backdrop-filter: blur(24px) !important;
  -webkit-backdrop-filter: blur(24px) !important;
  border: 2px solid rgba(255, 255, 255, 0.95) !important;
}
`;

if (!styleCss.includes('.iridescence-container')) {
  styleCss += '\n' + iridescenceCssAdditions;
  console.log('Appended Iridescence CSS rules to style.css');
}

fs.writeFileSync(stylePath, styleCss, 'utf8');
console.log('Completed updates to index.html and style.css!');
