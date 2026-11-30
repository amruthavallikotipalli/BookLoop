const fs = require('fs');
let s = fs.readFileSync('index.html', 'utf8');

// 1. Script tag replacement
const oldScript = '<script src="passage-gallery.js" defer></script>';
const newScript = '<script src="book-globe.js" defer></script>';
if (s.includes(oldScript)) {
  s = s.replace(oldScript, newScript);
  console.log('Replaced passage-gallery.js with book-globe.js in index.html');
}

// 2. Container replacement
const oldContainer = `<!-- Passage Gallery: 3D Glide Tunnel for Books Discovery (Active when no search/filter) -->
        <div id="passage-gallery-container" class="passage-gallery-wrapper">
          <!-- Populated dynamically by passage-gallery.js -->
        </div>`;

const newContainer = `<!-- Interactive 3D Book Globe for Books Discovery (Active when no search/filter) -->
        <div id="book-globe-container" class="book-globe-wrapper">
          <!-- Populated dynamically by book-globe.js -->
        </div>`;

const oldContainerCrlf = oldContainer.replace(/\n/g, '\r\n');
const newContainerCrlf = newContainer.replace(/\n/g, '\r\n');

if (s.includes(oldContainerCrlf)) {
  s = s.replace(oldContainerCrlf, newContainerCrlf);
  console.log('Replaced passage container with book globe container (CRLF)');
} else if (s.includes(oldContainer)) {
  s = s.replace(oldContainer, newContainer);
  console.log('Replaced passage container with book globe container (LF)');
} else {
  // Fallback search for id="passage-gallery-container"
  const start = s.indexOf('id="passage-gallery-container"');
  if (start !== -1) {
    const divStart = s.lastIndexOf('<div', start);
    const divEnd = s.indexOf('</div>', start) + 6;
    s = s.substring(0, divStart) + `<div id="book-globe-container" class="book-globe-wrapper">\r\n          <!-- Populated dynamically by book-globe.js -->\r\n        </div>` + s.substring(divEnd);
    console.log('Replaced passage container via fallback match');
  } else {
    console.warn('Passage container not found');
  }
}

fs.writeFileSync('index.html', s, 'utf8');
console.log('Finished updating index.html');
