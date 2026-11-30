const fs = require('fs');
let s = fs.readFileSync('script.js', 'utf8');

// 1. switchView pause
s = s.replace(/window\.passageGalleryController/g, 'window.bookGlobeController');

// 2. renderBrowseBooks toggle
s = s.replace(/\/\/ Passage Gallery Toggle: When no search & genre='all', display Passage Gallery; otherwise stacked grid/g, '// 3D Book Globe Toggle: When no search & genre=\'all\', display Book Globe; otherwise stacked grid');
s = s.replace(/passage-gallery-container/g, 'book-globe-container');
s = s.replace(/passageContainer/g, 'globeContainer');

fs.writeFileSync('script.js', s, 'utf8');
console.log('Successfully updated script.js for Book Globe');
