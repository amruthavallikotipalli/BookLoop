const fs = require('fs');
let s = fs.readFileSync('script.js', 'utf8');

const target = `  function openDetail(instant = false, customBook = null) {
    if (isOpen) return;
    T = Math.round(T);
    s = T;
    isOpen = true;
    document.body.classList.add('sheet-open');
    if (customCursor) customCursor.classList.add('hidden-cursor');`;

const replacement = `  function openDetail(instant = false, customBook = null) {
    if (isOpen && !customBook) return;
    if (!isOpen) {
      T = Math.round(T);
      s = T;
      isOpen = true;
      document.body.classList.add('sheet-open');
      if (customCursor) customCursor.classList.add('hidden-cursor');
    }`;

const targetCrlf = target.replace(/\n/g, '\r\n');
const replacementCrlf = replacement.replace(/\n/g, '\r\n');

if (s.includes(targetCrlf)) {
  s = s.replace(targetCrlf, replacementCrlf);
  console.log('Updated openDetail to allow customBook updates (CRLF)');
} else if (s.includes(target)) {
  s = s.replace(target, replacement);
  console.log('Updated openDetail to allow customBook updates (LF)');
}

const target2 = `  window.openBookDetailById = function(bookId) {`;
const insert2 = `  window.closeBookDetail = closeDetail;
  window.openBookDetailById = function(bookId) {`;

const target2Crlf = target2.replace(/\n/g, '\r\n');
const insert2Crlf = insert2.replace(/\n/g, '\r\n');

if (s.includes(target2Crlf) && !s.includes('window.closeBookDetail')) {
  s = s.replace(target2Crlf, insert2Crlf);
  console.log('Exposed window.closeBookDetail (CRLF)');
} else if (s.includes(target2) && !s.includes('window.closeBookDetail')) {
  s = s.replace(target2, insert2);
  console.log('Exposed window.closeBookDetail (LF)');
}

fs.writeFileSync('script.js', s, 'utf8');
console.log('Done updating script.js');
