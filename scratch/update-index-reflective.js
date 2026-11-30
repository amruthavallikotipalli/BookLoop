const fs = require('fs');
let s = fs.readFileSync('index.html', 'utf8');

const target = '<script src="passage-gallery.js" defer></script>';
const insert = '<script src="passage-gallery.js" defer></script>\r\n  <script src="reflective-cover.js" defer></script>';

if (s.includes(target) && !s.includes('reflective-cover.js')) {
  s = s.replace(target, insert);
  fs.writeFileSync('index.html', s, 'utf8');
  console.log('Successfully added reflective-cover.js to index.html');
} else {
  console.log('Target not found or already added');
}
