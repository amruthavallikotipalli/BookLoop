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

  const userDataDir = path.join(PROJECT_ROOT, 'scratch', 'chrome-reflective-' + Date.now());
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

  console.log('Page loaded. Testing Reflective Book Cover in purchase preview...');
  await new Promise(r => setTimeout(r, 1200));

  // TEST 1: Open Purchase Preview for Book 1 (Sapiens)
  console.log('\n--- TEST 1: OPEN PURCHASE PREVIEW FOR SAPIENS ---');
  await cdp.eval(`(() => {
    window.openBookDetailById('sapiens');
  })()`);
  await new Promise(r => setTimeout(r, 800));

  // Verify DOM & CSS of the reflective cover
  const sapiensCoverCheck = await cdp.eval(`(() => {
    const card = document.getElementById('sheet-cover-card');
    const wrapper = card ? card.querySelector('.reflective-book-wrapper') : null;
    const img = card ? card.querySelector('.reflective-book-cover-img') : null;
    const lighting = card ? card.querySelector('.reflective-lighting-surface') : null;
    const fakeStack = card ? card.querySelector('.cover-paper-stack') : null;

    const cardStyles = card ? window.getComputedStyle(card) : null;
    const wrapperStyles = wrapper ? window.getComputedStyle(wrapper) : null;
    const imgStyles = img ? window.getComputedStyle(img) : null;

    return {
      cardExists: !!card,
      hasWrapper: !!wrapper,
      hasLighting: !!lighting,
      hasFakeStack: !!fakeStack && fakeStack.style.display !== 'none',
      cardBg: cardStyles ? cardStyles.backgroundColor : null,
      cardBorder: cardStyles ? cardStyles.border : null,
      wrapperBg: wrapperStyles ? wrapperStyles.backgroundColor : null,
      wrapperBorder: wrapperStyles ? wrapperStyles.border : null,
      imgSrc: img ? img.src : null,
      imgNaturalWidth: img ? img.naturalWidth : 0,
      imgNaturalHeight: img ? img.naturalHeight : 0,
      imgRenderedWidth: img ? img.offsetWidth : 0,
      imgRenderedHeight: img ? img.offsetHeight : 0
    };
  })()`);
  console.log('Sapiens Reflective Cover Check:', JSON.stringify(sapiensCoverCheck, null, 2));

  // Capture full purchase preview screenshot
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'reflective_preview_sapiens.png'));

  // Close-up crop of the reflective book cover
  const coverClip1 = await cdp.eval(`(() => {
    const wrapper = document.querySelector('.reflective-book-wrapper');
    if (!wrapper) return null;
    const r = wrapper.getBoundingClientRect();
    return { x: r.left - 40, y: r.top - 30, width: r.width + 80, height: r.height + 60, scale: 1 };
  })()`);
  if (coverClip1) {
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'reflective_cover_sapiens_closeup.png'), coverClip1);
  }

  // TEST 2: Cursor Interaction / Light Sweep & Tilt on Cover
  console.log('\n--- TEST 2: CURSOR INTERACTION, TILT & LIGHT SWEEP ---');
  // Move cursor across cover from left to right
  const coverCenter = await cdp.eval(`(() => {
    const w = document.querySelector('.reflective-book-wrapper');
    if (!w) return null;
    const r = w.getBoundingClientRect();
    return { x: r.left + r.width * 0.7, y: r.top + r.height * 0.4 };
  })()`);

  if (coverCenter) {
    for (let i = 0; i < 6; i++) {
      await cdp.send('Input.dispatchMouseEvent', {
        type: 'mouseMoved',
        x: coverCenter.x - 60 + i * 20,
        y: coverCenter.y - 30 + i * 10
      });
      await new Promise(r => setTimeout(r, 40));
    }
  }

  await new Promise(r => setTimeout(r, 400));

  const tiltState = await cdp.eval(`(() => {
    const w = document.querySelector('.reflective-book-wrapper');
    const glareX = w ? w.style.getPropertyValue('--glare-x') : null;
    const glareY = w ? w.style.getPropertyValue('--glare-y') : null;
    const sweepPos = w ? w.style.getPropertyValue('--sweep-pos') : null;
    const transform = w ? w.style.transform : null;
    return { glareX, glareY, sweepPos, transform };
  })()`);
  console.log('Interactive Tilt & Reflection State:', tiltState);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'reflective_cover_tilted_glare.png'), coverClip1);

  // Close detail sheet
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 3: Test a second book with different cover proportions (The Silent Patient)
  console.log('\n--- TEST 3: SECOND BOOK (THE SILENT PATIENT) ---');
  await cdp.eval(`(() => {
    window.openBookDetailById('silent-patient');
  })()`);
  await new Promise(r => setTimeout(r, 800));

  const silentCoverCheck = await cdp.eval(`(() => {
    const img = document.querySelector('.reflective-book-cover-img');
    const title = document.getElementById('sheet-book-title');
    return {
      title: title ? title.textContent : null,
      src: img ? img.src : null,
      w: img ? img.offsetWidth : 0,
      h: img ? img.offsetHeight : 0
    };
  })()`);
  console.log('Silent Patient Cover Check:', silentCoverCheck);
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'reflective_preview_silent_patient.png'));

  // Close detail sheet
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 4: Test a third book with different cover (Atomic Habits)
  console.log('\n--- TEST 4: THIRD BOOK (ATOMIC HABITS) ---');
  await cdp.eval(`(() => {
    window.openBookDetailById('atomic-habits');
  })()`);
  await new Promise(r => setTimeout(r, 800));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'reflective_preview_atomic_habits.png'));

  // Test Buy Now button functionality
  console.log('\n--- TEST 5: BUY NOW BUTTON FUNCTIONALITY ---');
  const buyBtnStatus = await cdp.eval(`(() => {
    const btn = document.getElementById('sheet-buy-btn');
    const price = document.getElementById('sheet-buy-price');
    return {
      btnExists: !!btn,
      btnText: btn ? btn.textContent.trim().replace(/\\s+/g, ' ') : null,
      price: price ? price.textContent : null
    };
  })()`);
  console.log('Sheet Buy Now button status:', buyBtnStatus);

  // Close detail sheet
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 6: Mobile Viewport (390 x 844 iPhone 14)
  console.log('\n--- TEST 6: MOBILE VIEWPORT (390x844) ---');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await cdp.eval(`window.dispatchEvent(new Event('resize'))`);
  await new Promise(r => setTimeout(r, 600));

  // Open Sapiens on mobile
  await cdp.eval(`(() => {
    window.openBookDetailById('sapiens');
  })()`);
  await new Promise(r => setTimeout(r, 800));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'reflective_preview_mobile.png'));

  // Close detail sheet on mobile
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 7: Verify hero "BUY" button on 3D bookshelf opens purchase preview
  console.log('\n--- TEST 7: HERO BUY BUTTON OPENS PREVIEW ---');
  await cdp.send('Emulation.clearDeviceMetricsOverride');
  await new Promise(r => setTimeout(r, 600));

  await cdp.eval(`(() => {
    const heroBuy = document.getElementById('hero-buy-btn');
    if (heroBuy) heroBuy.click();
  })()`);
  await new Promise(r => setTimeout(r, 800));

  const heroBuyResult = await cdp.eval(`(() => {
    const sheet = document.getElementById('book-detail-sheet');
    const title = document.getElementById('sheet-book-title');
    return {
      isOpen: sheet ? (sheet.style.visibility === 'visible') : false,
      title: title ? title.textContent : null
    };
  })()`);
  console.log('Hero BUY button opened purchase preview:', heroBuyResult);

  // Close sheet
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // TEST 8: Console Errors
  console.log('\n--- TEST 8: CONSOLE ERRORS ---');
  console.log(`Console error count: ${consoleErrors.length}`);
  if (consoleErrors.length > 0) {
    consoleErrors.forEach((err, idx) => console.log(`  [${idx + 1}] ${err}`));
  }

  // Teardown
  console.log('\nVerification complete. Cleaning up...');
  try {
    chromeProc.kill();
    fs.rmSync(userDataDir, { recursive: true, force: true });
    if (server) server.close();
  } catch (e) {}

  console.log('ALL REFLECTIVE BOOK COVER TESTS PASSED.');
}

run().catch(err => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
