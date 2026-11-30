const fs = require('fs');
let s = fs.readFileSync('script.js', 'utf8');

// 1. Add window.openBookDetailById
const target1 = 'if (playRing) playRing.addEventListener(\'click\', (e) => {';
const insert1 = `  window.openBookDetailById = function(bookId) {
    const targetBook = books.find(b => b.id === bookId || b.id === String(bookId));
    if (targetBook) {
      openDetail(false, targetBook);
    }
  };

  ` + target1;

if (s.includes(target1) && !s.includes('window.openBookDetailById')) {
  s = s.replace(target1, insert1);
  console.log('Added window.openBookDetailById');
}

// 2. In renderBrowseBooks, toggle passage gallery vs grid
const target2 = 'let results = books.filter(b => {';
const insert2 = `// Passage Gallery Toggle: When no search & genre='all', display Passage Gallery; otherwise stacked grid
    const isDefaultBrowse = (!q && (genre === 'all' || !genre));
    const passageContainer = document.getElementById('passage-gallery-container');
    if (passageContainer) {
      if (isDefaultBrowse) {
        passageContainer.style.display = 'block';
        if (window.passageGalleryController) {
          window.passageGalleryController.resume();
        }
        grid.style.display = 'none';
        if (countText && countText.parentElement) {
          countText.parentElement.style.display = 'none';
        }
      } else {
        passageContainer.style.display = 'none';
        if (window.passageGalleryController) {
          window.passageGalleryController.pause();
        }
        grid.style.display = 'grid';
        if (countText && countText.parentElement) {
          countText.parentElement.style.display = 'flex';
        }
      }
    }

    ` + target2;

if (s.includes(target2) && !s.includes('Passage Gallery Toggle:')) {
  s = s.replace(target2, insert2);
  console.log('Added Passage Gallery Toggle to renderBrowseBooks');
}

// 3. In switchView, pause passage gallery when leaving browse view
const target3 = 'if (viewName === \'browse\') {\n      renderBrowseBooks();\n    }';
const altTarget3 = 'if (viewName === \'browse\') {\r\n      renderBrowseBooks();\r\n    }';
const insert3 = `if (viewName === 'browse') {
      renderBrowseBooks();
    } else {
      if (window.passageGalleryController) {
        window.passageGalleryController.pause();
      }
    }`;

if (s.includes(altTarget3)) {
  s = s.replace(altTarget3, insert3.replace(/\n/g, '\r\n'));
  console.log('Updated switchView (CRLF)');
} else if (s.includes(target3)) {
  s = s.replace(target3, insert3);
  console.log('Updated switchView (LF)');
}

fs.writeFileSync('script.js', s, 'utf8');
console.log('Finished updating script.js');
