const http = require('http');
const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');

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
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function startStaticServer(port = 3000) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let reqPath = decodeURI(req.url.split('?')[0]);
      if (reqPath === '/') reqPath = '/index.html';
      const filePath = path.join(PROJECT_ROOT, reqPath);
      fs.readFile(filePath, (err, data) => {
        if (err) {
          res.writeHead(404);
          res.end('Not found: ' + reqPath);
        } else {
          const ext = path.extname(filePath).toLowerCase();
          res.writeHead(200, { 'Content-Type': mime[ext] || 'application/octet-stream' });
          res.end(data);
        }
      });
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.log(`Port ${port} already open, reusing.`);
        resolve(null);
      } else {
        console.error('Server err:', err);
        resolve(null);
      }
    });

    server.listen(port, () => {
      console.log(`Server started on http://localhost:${port}`);
      resolve(server);
    });
  });
}

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          resolve(JSON.parse(data));
        } catch (e) {
          reject(e);
        }
      });
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.msgId = 1;
    this.pending = new Map();
    this.eventListeners = new Map();
  }

  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (err) => reject(err);
      this.ws.onmessage = (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message));
          else resolve(msg.result);
        } else if (msg.method) {
          const listeners = this.eventListeners.get(msg.method) || [];
          listeners.forEach(cb => cb(msg.params));
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = this.msgId++;
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(event, cb) {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event).push(cb);
  }

  async eval(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      returnByValue: true,
      awaitPromise: true
    });
    if (res.exceptionDetails) {
      throw new Error(JSON.stringify(res.exceptionDetails));
    }
    return res.result ? res.result.value : undefined;
  }

  async captureScreenshot(filePath, clip = null) {
    const params = { format: 'png' };
    if (clip) params.clip = clip;
    const res = await this.send('Page.captureScreenshot', params);
    fs.writeFileSync(filePath, Buffer.from(res.data, 'base64'));
    console.log(`Saved screenshot: ${path.basename(filePath)}`);
  }
}

async function run() {
  const server = await startStaticServer(3000);

  const userDataDir = path.join(PROJECT_ROOT, 'scratch', 'chrome-passage-' + Date.now());
  fs.mkdirSync(userDataDir, { recursive: true });

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9222',
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,960',
    '--disable-gpu-shader-disk-cache',
    '--no-first-run',
    '--no-default-browser-check',
    'http://localhost:3000/#home'
  ]);

  let version = null;
  for (let i = 0; i < 20; i++) {
    try {
      version = await fetchJson('http://127.0.0.1:9222/json/version');
      if (version && version.webSocketDebuggerUrl) break;
    } catch (e) {
      await new Promise(r => setTimeout(r, 300));
    }
  }

  if (!version) {
    console.error('Failed to connect to Chrome debugging port.');
    chromeProc.kill();
    if (server) server.close();
    process.exit(1);
  }

  const targets = await fetchJson('http://127.0.0.1:9222/json');
  const pageTarget = targets.find(t => t.type === 'page');
  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();

  const consoleErrors = [];
  cdp.on('Runtime.consoleAPICalled', params => {
    if (params.type === 'error') {
      const text = params.args.map(a => a.value || a.description).join(' ');
      consoleErrors.push(text);
    }
  });

  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  console.log('Page loaded. Testing initial state on Home view...');
  await new Promise(r => setTimeout(r, 1200));

  // TEST 1: Home View - Verify Passage Gallery is NOT visible on Home
  console.log('\n--- TEST 1: HOME VIEW CHECK ---');
  const homeCheck = await cdp.eval(`(() => {
    const pg = document.getElementById('passage-gallery-container');
    const browseView = document.getElementById('browse-books-view');
    const shelf = document.querySelector('.bookshelf-container');
    return {
      currentView: document.body.getAttribute('data-view'),
      browseViewDisplay: browseView ? window.getComputedStyle(browseView).display : null,
      bookshelfPresent: !!shelf
    };
  })()`);
  console.log('Home view check:', homeCheck);

  // TEST 2: Navigate to Browse Books with no search/filter -> Passage Gallery MUST be displayed
  console.log('\n--- TEST 2: NAVIGATE TO BROWSE BOOKS (GALLERY MODE) ---');
  await cdp.eval(`(() => {
    const link = document.querySelector('a[href="#browse"]') || document.querySelector('a[href="#explore"]') || document.querySelector('[data-view="browse"]');
    if (link) link.click();
    else window.location.hash = '#browse';
  })()`);
  await new Promise(r => setTimeout(r, 1000));

  const galleryState = await cdp.eval(`(() => {
    const pg = document.getElementById('passage-gallery-container');
    const grid = document.getElementById('browse-books-grid');
    const cards = pg ? pg.querySelectorAll('.passage-book-card') : [];
    const ctrl = window.passageGalleryController;
    return {
      pgExists: !!pg,
      pgDisplay: pg ? window.getComputedStyle(pg).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none',
      bookCardsCount: cards.length,
      hasController: !!ctrl,
      isRunning: ctrl ? ctrl.isRunning : false
    };
  })()`);
  console.log('Passage Gallery state in Browse Books:', galleryState);

  // Capture Screenshot: Browse Books in Passage Gallery mode
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_browse_mode.png'));

  // TEST 3: Steer and Drag in Passage Gallery
  console.log('\n--- TEST 3: STEERING & CRUISING MOTION ---');
  // Simulate drag on the gallery viewport
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: 700,
    y: 500,
    button: 'left',
    clickCount: 1
  });
  for (let step = 0; step < 8; step++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 700 + step * 25,
      y: 500 - step * 10
    });
    await new Promise(r => setTimeout(r, 30));
  }
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: 900,
    y: 420,
    button: 'left',
    clickCount: 1
  });
  await new Promise(r => setTimeout(r, 500));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_steered.png'));

  // TEST 4: Click a book in Passage Gallery -> opens existing book details sheet
  console.log('\n--- TEST 4: SELECTING A BOOK OPENS DETAILS SHEET ---');
  const bookClickResult = await cdp.eval(`(() => {
    const card = document.querySelector('.passage-book-card');
    if (!card) return { success: false, reason: 'No card found' };
    const bookId = card.getAttribute('data-book-id');
    card.click();
    return { success: true, clickedId: bookId };
  })()`);
  console.log('Book click triggered:', bookClickResult);
  await new Promise(r => setTimeout(r, 700));

  const sheetState = await cdp.eval(`(() => {
    const sheet = document.getElementById('book-detail-sheet');
    const title = document.getElementById('sheet-book-title');
    return {
      sheetVisible: sheet ? (sheet.style.visibility === 'visible' || window.getComputedStyle(sheet).visibility === 'visible') : false,
      sheetTitle: title ? title.textContent : ''
    };
  })()`);
  console.log('Book details sheet state:', sheetState);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_detail_open.png'));

  // Close details sheet
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn') || document.getElementById('sheet-back-home-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 5: Start searching -> Gallery MUST be hidden, existing stacked grid shown
  console.log('\n--- TEST 5: SEARCH INPUT TOGGLES TO STACKED GRID ---');
  await cdp.eval(`(() => {
    const input = document.getElementById('browse-search-input');
    if (input) {
      input.value = 'sapiens';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const searchState = await cdp.eval(`(() => {
    const pg = document.getElementById('passage-gallery-container');
    const grid = document.getElementById('browse-books-grid');
    const countText = document.getElementById('browse-count-text');
    const visibleCards = grid ? grid.querySelectorAll('.book-card') : [];
    return {
      pgDisplay: pg ? window.getComputedStyle(pg).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none',
      gridCardsCount: visibleCards.length,
      countText: countText ? countText.textContent : ''
    };
  })()`);
  console.log('Search active state:', searchState);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_search_mode.png'));

  // TEST 6: Clear search -> Gallery restored (because genre is 'all')
  console.log('\n--- TEST 6: CLEAR SEARCH RESTORES PASSAGE GALLERY ---');
  await cdp.eval(`(() => {
    const clearBtn = document.getElementById('browse-search-clear-btn');
    if (clearBtn) clearBtn.click();
    else {
      const input = document.getElementById('browse-search-input');
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const restoredState = await cdp.eval(`(() => {
    const pg = document.getElementById('passage-gallery-container');
    const grid = document.getElementById('browse-books-grid');
    return {
      pgDisplay: pg ? window.getComputedStyle(pg).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none'
    };
  })()`);
  console.log('Search cleared state (restored gallery):', restoredState);

  // TEST 7: Select a genre filter (e.g. Manga) -> Gallery hidden, filtered grid shown
  console.log('\n--- TEST 7: GENRE FILTER HIDES GALLERY, SHOWS FILTERED GRID ---');
  await cdp.eval(`(() => {
    const mangaChip = document.querySelector('.browse-genre-chip[data-genre="manga"]');
    if (mangaChip) mangaChip.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const genreState = await cdp.eval(`(() => {
    const pg = document.getElementById('passage-gallery-container');
    const grid = document.getElementById('browse-books-grid');
    const countText = document.getElementById('browse-count-text');
    return {
      pgDisplay: pg ? window.getComputedStyle(pg).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none',
      countText: countText ? countText.textContent : ''
    };
  })()`);
  console.log('Genre filter state:', genreState);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_genre_filter_mode.png'));

  // TEST 8: Reset to "All Genres" -> Restores Passage Gallery
  console.log('\n--- TEST 8: ALL GENRES RESTORES PASSAGE GALLERY ---');
  await cdp.eval(`(() => {
    const allChip = document.querySelector('.browse-genre-chip[data-genre="all"]');
    if (allChip) allChip.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const allGenresState = await cdp.eval(`(() => {
    const pg = document.getElementById('passage-gallery-container');
    const grid = document.getElementById('browse-books-grid');
    return {
      pgDisplay: pg ? window.getComputedStyle(pg).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none'
    };
  })()`);
  console.log('All Genres state (restored gallery):', allGenresState);

  // TEST 9: Mobile Viewport (390 x 844 iPhone 14)
  console.log('\n--- TEST 9: MOBILE VIEWPORT ---');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await cdp.eval(`window.dispatchEvent(new Event('resize'))`);
  await new Promise(r => setTimeout(r, 600));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_mobile.png'));

  // TEST 10: Switch back to Home view -> verify 3D bookshelf intact
  console.log('\n--- TEST 10: SWITCH BACK TO HOME & VERIFY 3D BOOKSHELF ---');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await cdp.eval(`(() => {
    const homeLink = document.querySelector('a[href="#home"]') || document.querySelector('[data-view="home"]');
    if (homeLink) homeLink.click();
    else window.location.hash = '#home';
  })()`);
  await new Promise(r => setTimeout(r, 1000));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'passage_gallery_home_verified.png'));

  // TEST 11: Console Errors
  console.log('\n--- TEST 11: CONSOLE ERRORS ---');
  console.log(`Console error count: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    consoleErrors.forEach((err, idx) => console.log(`  [${idx + 1}] ${err}`));
  }

  // Teardown
  console.log('\nPassage Gallery test complete. Cleaning up...');
  try {
    chromeProc.kill();
    fs.rmSync(userDataDir, { recursive: true, force: true });
    if (server) server.close();
  } catch (e) {}

  console.log('ALL PASSAGE GALLERY INTEGRATION TESTS COMPLETED.');
}

run().catch(err => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
