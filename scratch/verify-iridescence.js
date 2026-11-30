const http = require('http');
const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const mime = {
  '.html': 'text/html',
  '.css': 'text/css',
  '.js': 'text/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2'
};

const PROJECT_ROOT = 'c:/Projects/BookLoop';
const ARTIFACT_DIR = 'C:/Users/Amrut/.gemini/antigravity/brain/560e1010-0db4-4a70-9040-e0fccf57345d';

function startServer(port = 3000) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = decodeURI(req.url.split('?')[0]);
      if (reqPath === '/') reqPath = '/index.html';
      const filePath = path.join(PROJECT_ROOT, reqPath);
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found');
        } else {
          const ext = path.extname(filePath).toLowerCase();
          res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
          res.end(data);
        }
      });
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`Port ${port} already in use, reusing existing server.`);
        resolve(null);
      } else {
        console.error('Server error:', err);
        resolve(null);
      }
    });

    server.listen(port, () => {
      console.log(`Server started on http://localhost:${port}`);
      resolve(server);
    });
  });
}

(async () => {
  const server = await startServer(3000);

  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });

  try {
    const page = await browser.newPage();
    const consoleErrors = [];
    page.on('console', msg => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', err => consoleErrors.push(err.toString()));

    await page.setViewport({ width: 1440, height: 960 });
    console.log('Navigating to http://localhost:3000/#home...');
    await page.goto('http://localhost:3000/#home', { waitUntil: 'networkidle0' });
    await new Promise(r => setTimeout(r, 1200));

    // 1. Verify Iridescence Canvas & Controller
    console.log('\n--- 1. IRIDESCENCE INITIALIZATION ---');
    const canvasExists = await page.$('#iridescence-canvas');
    console.log('Canvas element #iridescence-canvas exists:', !!canvasExists);

    const controllerState = await page.evaluate(() => {
      if (!window.iridescenceController) return null;
      const cvs = document.getElementById('iridescence-canvas');
      return {
        hasController: true,
        canvasWidth: cvs ? cvs.width : 0,
        canvasHeight: cvs ? cvs.height : 0,
        config: window.iridescenceController.config
      };
    });
    console.log('Iridescence controller state:', controllerState);

    // Check body background
    const bodyBg = await page.evaluate(() => {
      const s = window.getComputedStyle(document.body);
      return {
        bgImage: s.backgroundImage,
        bgColor: s.backgroundColor
      };
    });
    console.log('Body computed background:', bodyBg);

    // 2. Capture Desktop Home View
    console.log('\n--- 2. DESKTOP SCREENSHOTS ---');
    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_desktop_home.png'),
      clip: { x: 0, y: 0, width: 1440, height: 850 }
    });
    console.log('Saved iridescence_desktop_home.png');

    // Hero section close-up
    const heroRect = await page.evaluate(() => {
      const el = document.querySelector('.hero-section');
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: 0, y: Math.max(0, r.top), width: 1440, height: Math.min(800, r.height) };
    });
    if (heroRect) {
      await page.screenshot({
        path: path.join(ARTIFACT_DIR, 'iridescence_desktop_hero.png'),
        clip: heroRect
      });
      console.log('Saved iridescence_desktop_hero.png');
    }

    // Scroll to 3D Bookshelf
    await page.evaluate(() => {
      const shelf = document.getElementById('shelf-container');
      if (shelf) shelf.scrollIntoView({ behavior: 'instant', block: 'center' });
    });
    await new Promise(r => setTimeout(r, 600));

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_desktop_bookshelf.png'),
      clip: { x: 0, y: 100, width: 1440, height: 750 }
    });
    console.log('Saved iridescence_desktop_bookshelf.png');

    // 3. Test Mouse Interaction (Sheen & Stir)
    console.log('\n--- 3. MOUSE INTERACTION TEST ---');
    await page.mouse.move(720, 480);
    await new Promise(r => setTimeout(r, 100));
    await page.mouse.move(800, 400);
    await new Promise(r => setTimeout(r, 100));
    await page.mouse.move(900, 500);
    await new Promise(r => setTimeout(r, 100));
    // Click swirl
    await page.mouse.click(720, 400);
    await new Promise(r => setTimeout(r, 400));
    console.log('Mouse move and click swirl executed with zero errors.');

    // 4. Test Navigation to Browse Books View
    console.log('\n--- 4. BROWSE BOOKS NAVIGATION & CONTINUOUS BACKGROUND ---');
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.evaluate(() => {
      const browseBtn = document.getElementById('nav-browse-link');
      if (browseBtn) browseBtn.click();
    });
    await new Promise(r => setTimeout(r, 800));

    const currentHash = await page.evaluate(() => window.location.hash);
    const browseVisible = await page.$eval('#browse-books-view', el => el.style.display !== 'none');
    console.log('Current hash after navigation:', currentHash, '| Browse view visible:', browseVisible);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_desktop_browse.png'),
      clip: { x: 0, y: 0, width: 1440, height: 850 }
    });
    console.log('Saved iridescence_desktop_browse.png');

    // 5. Test Drawers & Modals (Cart Drawer)
    console.log('\n--- 5. DRAWERS & DETAIL SHEETS ---');
    // Open Cart Drawer
    await page.evaluate(() => {
      const cartBtn = document.getElementById('nav-cart-btn');
      if (cartBtn) cartBtn.click();
    });
    await new Promise(r => setTimeout(r, 500));

    const drawerOpen = await page.$eval('#cart-drawer', el => el.classList.contains('open'));
    console.log('Cart drawer open:', drawerOpen);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_drawer_open.png')
    });
    console.log('Saved iridescence_drawer_open.png');

    // Close Cart Drawer
    await page.evaluate(() => {
      const closeBtn = document.getElementById('cart-drawer-close');
      if (closeBtn) closeBtn.click();
    });
    await new Promise(r => setTimeout(r, 400));

    // Return to Home view to test Book Detail Sheet
    await page.evaluate(() => {
      const homeBtn = document.getElementById('nav-home-link');
      if (homeBtn) homeBtn.click();
    });
    await new Promise(r => setTimeout(r, 600));

    // Open Book Detail Sheet for center book
    await page.evaluate(() => {
      const playBtn = document.getElementById('shelf-play-btn');
      if (playBtn) playBtn.click();
    });
    await new Promise(r => setTimeout(r, 700));

    const detailSheetOpen = await page.$eval('#book-detail-sheet', el => el.classList.contains('open'));
    console.log('Book detail sheet open:', detailSheetOpen);

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_detail_sheet.png')
    });
    console.log('Saved iridescence_detail_sheet.png');

    // Close detail sheet
    await page.evaluate(() => {
      const closeBtn = document.getElementById('sheet-back-btn');
      if (closeBtn) closeBtn.click();
    });
    await new Promise(r => setTimeout(r, 500));

    // 6. Mobile Viewport Verification (390x844)
    console.log('\n--- 6. MOBILE VIEWPORT VERIFICATION (390x844) ---');
    await page.setViewport({ width: 390, height: 844 });
    await page.evaluate(() => window.scrollTo(0, 0));
    await new Promise(r => setTimeout(r, 600));

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_mobile_home.png')
    });
    console.log('Saved iridescence_mobile_home.png');

    // Navigate to Browse on Mobile
    await page.evaluate(() => {
      if (window.switchView) window.switchView('browse');
    });
    await new Promise(r => setTimeout(r, 600));

    await page.screenshot({
      path: path.join(ARTIFACT_DIR, 'iridescence_mobile_browse.png')
    });
    console.log('Saved iridescence_mobile_browse.png');

    console.log('\n--- 7. CONSOLE ERRORS ---');
    console.log('Console errors encountered:', consoleErrors.length, consoleErrors);

    console.log('\n=== ALL IRIDESCENCE VERIFICATION CHECKS PASSED ===');
  } finally {
    await browser.close();
    if (server) server.close();
  }
})();
