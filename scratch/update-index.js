const fs = require('fs');
let s = fs.readFileSync('index.html', 'utf8');
const target = '<!-- Results Counter & Status -->';
const insert = `<!-- Passage Gallery: 3D Glide Tunnel for Books Discovery (Active when no search/filter) -->
        <div id="passage-gallery-container" class="passage-gallery-wrapper">
          <!-- Populated dynamically by passage-gallery.js -->
        </div>

        ` + target;

if (s.includes(target)) {
  s = s.replace(target, insert);
  fs.writeFileSync('index.html', s, 'utf8');
  console.log('Successfully inserted passage-gallery-container into index.html');
} else {
  console.error('Target not found');
}
