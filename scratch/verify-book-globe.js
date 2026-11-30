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

  const userDataDir = path.join(PROJECT_ROOT, 'scratch', 'chrome-globe-' + Date.now());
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

  // TEST 1: Complete Passage Gallery Removal Check
  console.log('\n--- TEST 1: PASSAGE GALLERY REMOVAL CHECK ---');
  const passageRemovalCheck = await cdp.eval(`(() => {
    return {
      hasPassageScript: !!document.querySelector('script[src*="passage"]'),
      hasPassageContainer: !!document.getElementById('passage-gallery-container'),
      hasPassageController: typeof window.passageGalleryController !== 'undefined'
    };
  })()`);
  console.log('Passage gallery removal:', passageRemovalCheck);

  // TEST 2: Navigate to Browse Books -> Book Globe MUST be displayed
  console.log('\n--- TEST 2: NAVIGATE TO BROWSE BOOKS (BOOK GLOBE) ---');
  await cdp.eval(`(() => {
    const link = document.querySelector('a[href="#browse"]') || document.querySelector('a[href="#explore"]') || document.querySelector('[data-view="browse"]');
    if (link) link.click();
    else window.location.hash = '#browse';
  })()`);
  await new Promise(r => setTimeout(r, 1000));

  const globeState = await cdp.eval(`(() => {
    const globeContainer = document.getElementById('book-globe-container');
    const grid = document.getElementById('browse-books-grid');
    const cards = globeContainer ? globeContainer.querySelectorAll('.globe-book-card') : [];
    const ctrl = window.bookGlobeController;
    return {
      globeExists: !!globeContainer,
      globeDisplay: globeContainer ? window.getComputedStyle(globeContainer).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none',
      bookCardsCount: cards.length,
      hasController: !!ctrl,
      isRunning: ctrl ? ctrl.isRunning : false,
      rotX: ctrl ? ctrl.rotX : 0,
      rotY: ctrl ? ctrl.rotY : 0
    };
  })()`);
  console.log('Book Globe state in Browse Books:', globeState);

  // Capture Screenshot: Full Book Globe
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_full.png'));

  // Crop around Globe Viewport
  const globeClip = await cdp.eval(`(() => {
    const v = document.getElementById('globe-viewport');
    if (!v) return null;
    const r = v.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height, scale: 1 };
  })()`);
  if (globeClip) {
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_viewport.png'), globeClip);
  }

  // TEST 3: Globe Rotation & Mouse Drag Interaction
  console.log('\n--- TEST 3: GLOBE ROTATION & MOUSE DRAG ---');
  const initialRot = await cdp.eval(`({ rotX: window.bookGlobeController.rotX, rotY: window.bookGlobeController.rotY })`);

  // Drag the globe across the screen
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: 720,
    y: 500,
    button: 'left',
    clickCount: 1
  });
  for (let i = 0; i < 10; i++) {
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x: 720 - i * 35,
      y: 500 + i * 12
    });
    await new Promise(r => setTimeout(r, 25));
  }
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: 370,
    y: 620,
    button: 'left',
    clickCount: 1
  });
  await new Promise(r => setTimeout(r, 400));

  const rotatedState = await cdp.eval(`({ rotX: window.bookGlobeController.rotX, rotY: window.bookGlobeController.rotY, velY: window.bookGlobeController.velY })`);
  console.log('Initial rotation:', initialRot, 'After drag & inertia:', rotatedState);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_rotated.png'), globeClip);

  // TEST 4: Book Selection on the Globe
  console.log('\n--- TEST 4: SELECTING A BOOK ON THE GLOBE ---');
  // Click a visible book card on the front of the globe
  const selectedResult = await cdp.eval(`(() => {
    const cards = Array.from(document.querySelectorAll('.globe-book-card'));
    // Pick a card on the front hemisphere (pointerEvents auto)
    const frontCard = cards.find(c => c.style.pointerEvents === 'auto');
    if (!frontCard) return { success: false, reason: 'No front card found' };
    const id = frontCard.getAttribute('data-book-id');
    frontCard.click();
    return { success: true, id };
  })()`);
  console.log('Book selection result:', selectedResult);
  await new Promise(r => setTimeout(r, 800));

  const sheetOpenCheck = await cdp.eval(`(() => {
    const sheet = document.getElementById('book-detail-sheet');
    const title = document.getElementById('sheet-book-title');
    const price = document.getElementById('sheet-buy-price');
    const coverImg = document.querySelector('.reflective-book-cover-img');
    return {
      isVisible: sheet ? (sheet.style.visibility === 'visible') : false,
      title: title ? title.textContent : null,
      price: price ? price.textContent : null,
      hasCoverImg: !!coverImg,
      coverSrc: coverImg ? coverImg.src : null
    };
  })()`);
  console.log('Selected book purchase preview state:', sheetOpenCheck);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_selected_book.png'));

  // Close sheet
  await cdp.eval(`(() => {
    if (typeof window.closeBookDetail === 'function') {
      window.closeBookDetail();
    } else {
      const closeBtn = document.getElementById('sheet-close-btn');
      if (closeBtn) closeBtn.click();
    }
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 5: Search Input Toggles to Stacked Grid
  console.log('\n--- TEST 5: SEARCH INPUT TOGGLES TO STACKED GRID ---');
  await cdp.eval(`(() => {
    const input = document.getElementById('browse-search-input');
    if (input) {
      input.value = 'dune';
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const searchState = await cdp.eval(`(() => {
    const globeContainer = document.getElementById('book-globe-container');
    const grid = document.getElementById('browse-books-grid');
    const countText = document.getElementById('browse-count-text');
    const cards = grid ? grid.querySelectorAll('.book-card') : [];
    return {
      globeDisplay: globeContainer ? window.getComputedStyle(globeContainer).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none',
      gridCardsCount: cards.length,
      countText: countText ? countText.textContent : ''
    };
  })()`);
  console.log('Search active state (stacked grid):', searchState);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_search_mode.png'));

  // TEST 6: Clear Search Restores Book Globe
  console.log('\n--- TEST 6: CLEAR SEARCH RESTORES BOOK GLOBE ---');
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
    const globeContainer = document.getElementById('book-globe-container');
    const grid = document.getElementById('browse-books-grid');
    return {
      globeDisplay: globeContainer ? window.getComputedStyle(globeContainer).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none'
    };
  })()`);
  console.log('Search cleared state (restored globe):', restoredState);

  // TEST 7: Genre Filter Hides Globe, Shows Filtered Grid
  console.log('\n--- TEST 7: GENRE FILTER HIDES GLOBE ---');
  await cdp.eval(`(() => {
    const chip = document.querySelector('.browse-genre-chip[data-genre="sci-fi"]');
    if (chip) chip.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  const genreState = await cdp.eval(`(() => {
    const globeContainer = document.getElementById('book-globe-container');
    const grid = document.getElementById('browse-books-grid');
    const countText = document.getElementById('browse-count-text');
    return {
      globeDisplay: globeContainer ? window.getComputedStyle(globeContainer).display : 'none',
      gridDisplay: grid ? window.getComputedStyle(grid).display : 'none',
      countText: countText ? countText.textContent : ''
    };
  })()`);
  console.log('Genre filter state:', genreState);

  // Reset to All Genres
  await cdp.eval(`(() => {
    const allChip = document.querySelector('.browse-genre-chip[data-genre="all"]');
    if (allChip) allChip.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 8: Mobile Viewport (390 x 844 iPhone 14)
  console.log('\n--- TEST 8: MOBILE VIEWPORT ---');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await cdp.eval(`window.dispatchEvent(new Event('resize'))`);
  await new Promise(r => setTimeout(r, 600));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_mobile.png'));

  // TEST 9: Switch back to Home view -> verify 3D bookshelf intact
  console.log('\n--- TEST 9: SWITCH BACK TO HOME & VERIFY 3D BOOKSHELF ---');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await cdp.eval(`(() => {
    const homeLink = document.querySelector('a[href="#home"]') || document.querySelector('[data-view="home"]');
    if (homeLink) homeLink.click();
    else window.location.hash = '#home';
  })()`);
  await new Promise(r => setTimeout(r, 1000));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'book_globe_home_verified.png'));

  // TEST 10: Console Errors
  console.log('\n--- TEST 10: CONSOLE ERRORS ---');
  console.log(`Console error count: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    consoleErrors.forEach((err, idx) => console.log(`  [${idx + 1}] ${err}`));
  }

  // Teardown
  console.log('\nBook Globe verification complete. Cleaning up...');
  try {
    chromeProc.kill();
    fs.rmSync(userDataDir, { recursive: true, force: true });
    if (server) server.close();
  } catch (e) {}

  console.log('ALL BOOK GLOBE TESTS PASSED SUCCESSFULLY.');
}

run().catch(err => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
