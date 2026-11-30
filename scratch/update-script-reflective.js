const fs = require('fs');
let s = fs.readFileSync('script.js', 'utf8');

// 1. Update sheetCoverCard population
const target1 = `    // Populate sheet right-column cover card (Real cover with CSS fallback)
    sheetCoverCard.className = \`sheet-book-card \${book.coverClass || ''}\`;
    const accent = book.accentColor || '#deb05c';
    const hasRealCover = !!(book.cover && book.cover.trim() !== '');
    sheetCoverCard.innerHTML = \`
      \${hasRealCover ? \`
        <img src="\${encodeURI(book.cover)}" alt="\${escapeHtml(book.title)} cover" class="sheet-real-cover" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
        <div class="book-cover-content sheet-fallback-cover" style="display: none; padding: 32px 28px 24px 32px;">
      \` : \`
        <div class="book-cover-content sheet-fallback-cover" style="display: flex; padding: 32px 28px 24px 32px;">
      \`}
        <div class="cover-header-meta" style="padding-bottom: 12px;">
          <span class="cover-header-tag" style="font-size: 11px;">BookLoop · \${book.number || '§ 01'}</span>
          <span style="color: \${accent}">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
          </span>
        </div>
        <div class="cover-center-motif" style="padding: 24px 0;">
          <div class="cover-icon-emblem" style="width: 60px; height: 60px; margin-bottom: 16px; color: \${accent}; border-color: \${accent}66;">
            \${getBookSvg(book.motif || 'moon-stars', 30)}
          </div>
          <h2 class="cover-title" style="font-size: 26px; margin-bottom: 8px;">\${book.title}</h2>
          <p class="cover-author" style="font-size: 13px;">\${book.author}</p>
        </div>
        <div class="cover-footer-meta" style="padding-top: 14px;">
          <span class="cover-edition-tag" style="font-size: 11px;">\${book.edition || 'Paperback Edition'}</span>
          <span class="cover-price-badge" style="font-size: 16px;">\${book.buyPrice}</span>
        </div>
      </div>
      <div class="cover-paper-stack" style="width: 5px;"></div>
    \`;`;

const replacement1 = `    // Populate sheet right-column cover card (Real book cover with reflective surface lighting, NO card, NO frame)
    sheetCoverCard.className = \`sheet-book-card reflective-book-preview \${book.coverClass || ''}\`;
    const accent = book.accentColor || '#deb05c';
    const hasRealCover = !!(book.cover && book.cover.trim() !== '');
    sheetCoverCard.innerHTML = \`
      \${hasRealCover ? \`
        <div class="reflective-book-wrapper">
          <img src="\${encodeURI(book.cover)}" alt="\${escapeHtml(book.title)} cover" class="sheet-real-cover reflective-book-cover-img" onerror="this.parentElement.style.display='none'; this.parentElement.nextElementSibling.style.display='flex';" />
          <div class="reflective-lighting-surface" aria-hidden="true">
            <div class="reflective-spine-crease"></div>
            <div class="reflective-glare-layer"></div>
            <div class="reflective-sweep-layer"></div>
            <div class="reflective-sheen-layer"></div>
          </div>
        </div>
        <div class="book-cover-content sheet-fallback-cover" style="display: none; padding: 32px 28px 24px 32px; background: linear-gradient(135deg, \${accent}33, #1a1a24);">
      \` : \`
        <div class="book-cover-content sheet-fallback-cover" style="display: flex; padding: 32px 28px 24px 32px; background: linear-gradient(135deg, \${accent}33, #1a1a24);">
      \`}
        <div class="cover-header-meta" style="padding-bottom: 12px;">
          <span class="cover-header-tag" style="font-size: 11px;">BookLoop · \${book.number || '§ 01'}</span>
          <span style="color: \${accent}">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
          </span>
        </div>
        <div class="cover-center-motif" style="padding: 24px 0;">
          <div class="cover-icon-emblem" style="width: 60px; height: 60px; margin-bottom: 16px; color: \${accent}; border-color: \${accent}66;">
            \${getBookSvg(book.motif || 'moon-stars', 30)}
          </div>
          <h2 class="cover-title" style="font-size: 26px; margin-bottom: 8px;">\${book.title}</h2>
          <p class="cover-author" style="font-size: 13px;">\${book.author}</p>
        </div>
        <div class="cover-footer-meta" style="padding-top: 14px;">
          <span class="cover-edition-tag" style="font-size: 11px;">\${book.edition || 'Paperback Edition'}</span>
          <span class="cover-price-badge" style="font-size: 16px;">\${book.buyPrice}</span>
        </div>
      </div>
    \`;

    // Attach reflective book cover controller
    if (window.reflectiveCoverController) {
      window.reflectiveCoverController.attach(sheetCoverCard, book);
    }`;

const target1Crlf = target1.replace(/\n/g, '\r\n');
const replacement1Crlf = replacement1.replace(/\n/g, '\r\n');

if (s.includes(target1Crlf)) {
  s = s.replace(target1Crlf, replacement1Crlf);
  console.log('Successfully replaced sheetCoverCard population (CRLF)');
} else if (s.includes(target1)) {
  s = s.replace(target1, replacement1);
  console.log('Successfully replaced sheetCoverCard population (LF)');
} else {
  console.error('Target 1 not found in script.js');
}

// 2. Add stopLoop in closeDetail
const target2 = `isOpen = false;
      document.body.classList.remove('sheet-open');`;
const replacement2 = `if (window.reflectiveCoverController) {
        window.reflectiveCoverController.stopLoop();
      }
      isOpen = false;
      document.body.classList.remove('sheet-open');`;

const target2Crlf = target2.replace(/\n/g, '\r\n');
const replacement2Crlf = replacement2.replace(/\n/g, '\r\n');

if (s.includes(target2Crlf)) {
  s = s.replace(target2Crlf, replacement2Crlf);
  console.log('Added stopLoop to closeDetail (CRLF)');
} else if (s.includes(target2)) {
  s = s.replace(target2, replacement2);
  console.log('Added stopLoop to closeDetail (LF)');
}

// 3. Connect heroBuyBtn to openDetail
const target3 = `  if (heroBuyBtn) {
    heroBuyBtn.addEventListener('click', () => {
      const book = books[activeBookIndex];
      if (book) addToCart(book.id, 'buy');
    });
  }`;

const replacement3 = `  if (heroBuyBtn) {
    heroBuyBtn.addEventListener('click', () => {
      const book = books[activeBookIndex];
      if (book) {
        openDetail(false, book);
      }
    });
  }`;

const target3Crlf = target3.replace(/\n/g, '\r\n');
const replacement3Crlf = replacement3.replace(/\n/g, '\r\n');

if (s.includes(target3Crlf)) {
  s = s.replace(target3Crlf, replacement3Crlf);
  console.log('Updated heroBuyBtn to openDetail (CRLF)');
} else if (s.includes(target3)) {
  s = s.replace(target3, replacement3);
  console.log('Updated heroBuyBtn to openDetail (LF)');
}

fs.writeFileSync('script.js', s, 'utf8');
console.log('Finished updating script.js for reflective cover');
