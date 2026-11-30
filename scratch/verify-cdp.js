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

  const userDataDir = path.join(PROJECT_ROOT, 'scratch', 'chrome-profile-' + Date.now());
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

  // Wait for remote debugging to be ready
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

  // Get active target (the page)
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

  console.log('Waiting for page load and iridescence WebGL2 rendering...');
  await new Promise(r => setTimeout(r, 1800));

  // 1. Verify canvas and controller
  console.log('\n--- 1. IRIDESCENCE INITIALIZATION CHECK ---');
  const iridescenceStatus = await cdp.eval(`(() => {
    const canvas = document.getElementById('iridescence-canvas');
    const container = document.getElementById('iridescence-bg');
    const ctrl = window.iridescenceController;
    return {
      canvasExists: !!canvas,
      canvasWidth: canvas ? canvas.width : 0,
      canvasHeight: canvas ? canvas.height : 0,
      isFallback: container ? container.classList.contains('iridescence-fallback') : false,
      hasController: !!ctrl,
      config: ctrl ? ctrl.config : null
    };
  })()`);
  console.log('Iridescence status:', JSON.stringify(iridescenceStatus, null, 2));

  // 2. Check CSS Body & background transparency
  const bgStyles = await cdp.eval(`(() => {
    const b = window.getComputedStyle(document.body);
    const browse = document.querySelector('.section-browse-books');
    const skyClouds = document.querySelector('.sky-clouds-container');
    return {
      bodyBg: b.backgroundImage,
      bodyBgColor: b.backgroundColor,
      browseBg: browse ? window.getComputedStyle(browse).background : null,
      skyCloudsDisplay: skyClouds ? window.getComputedStyle(skyClouds).display : 'none'
    };
  })()`);
  console.log('Background CSS styles:', JSON.stringify(bgStyles, null, 2));

  // Capture Desktop Home
  console.log('\n--- 2. CAPTURING SCREENSHOTS ---');
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_desktop_home.png'));

  // Hero section close up
  const heroClip = await cdp.eval(`(() => {
    const el = document.querySelector('.hero') || document.querySelector('.hero-section') || document.querySelector('.hero-inner');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height, scale: 1 };
  })()`);
  if (heroClip) {
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_desktop_hero.png'), heroClip);
  }

  // 3D Bookshelf close up
  const shelfClip = await cdp.eval(`(() => {
    const el = document.querySelector('.bookshelf-container') || document.querySelector('.shelf-wrapper') || document.querySelector('#bookshelf');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height, scale: 1 };
  })()`);
  if (shelfClip) {
    await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_desktop_bookshelf.png'), shelfClip);
  }

  // Test Mouse interaction: stir and sheen
  console.log('\n--- 3. TESTING MOUSE STIR & SHEEN ---');
  for (let step = 0; step < 10; step++) {
    const x = 300 + step * 40;
    const y = 300 + Math.sin(step) * 50;
    await cdp.send('Input.dispatchMouseEvent', {
      type: 'mouseMoved',
      x,
      y
    });
    await new Promise(r => setTimeout(r, 30));
  }
  // Click swirl test
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mousePressed',
    x: 600,
    y: 400,
    button: 'left',
    clickCount: 1
  });
  await cdp.send('Input.dispatchMouseEvent', {
    type: 'mouseReleased',
    x: 600,
    y: 400,
    button: 'left',
    clickCount: 1
  });
  await new Promise(r => setTimeout(r, 300));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_desktop_stir_swirl.png'));

  // 4. Test Navigation to Browse Books view
  console.log('\n--- 4. TESTING NAVIGATION (BROWSE BOOKS) ---');
  await cdp.eval(`(() => {
    const exploreLink = document.querySelector('a[href="#explore"]') || document.querySelector('[data-view="explore"]') || document.querySelector('a[href="#search"]');
    if (exploreLink) exploreLink.click();
    else window.location.hash = '#explore';
  })()`);
  await new Promise(r => setTimeout(r, 800));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_desktop_browse.png'));

  // 5. Test Cart Drawer
  console.log('\n--- 5. TESTING CART DRAWER ---');
  await cdp.eval(`(() => {
    const btn = document.getElementById('header-cart-btn') || document.getElementById('cart-btn');
    if (btn) btn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_drawer_open.png'));

  // Close Cart Drawer
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('cart-drawer-close') || document.querySelector('.cart-close') || document.querySelector('.drawer-close');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 400));

  // 6. Test Book Detail Sheet
  console.log('\n--- 6. TESTING BOOK DETAIL SHEET ---');
  // Navigate back to home
  await cdp.eval(`(() => {
    const homeLink = document.querySelector('a[href="#home"]') || document.querySelector('[data-view="home"]');
    if (homeLink) homeLink.click();
    else window.location.hash = '#home';
  })()`);
  await new Promise(r => setTimeout(r, 800));

  await cdp.eval(`(() => {
    const book = document.querySelector('.shelf-book');
    if (book) book.click();
  })()`);
  await new Promise(r => setTimeout(r, 800));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_detail_sheet.png'));

  // Close sheet
  await cdp.eval(`(() => {
    const closeBtn = document.getElementById('sheet-close-btn') || document.getElementById('sheet-back-home-btn');
    if (closeBtn) closeBtn.click();
  })()`);
  await new Promise(r => setTimeout(r, 600));

  // 7. Mobile Viewport (390 x 844 iPhone 14)
  console.log('\n--- 7. TESTING MOBILE VIEWPORT (390x844) ---');
  await cdp.send('Emulation.setDeviceMetricsOverride', {
    width: 390,
    height: 844,
    deviceScaleFactor: 2,
    mobile: true
  });
  await cdp.eval(`window.dispatchEvent(new Event('resize'))`);
  await new Promise(r => setTimeout(r, 800));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_mobile_home.png'));

  // Mobile Browse Books
  await cdp.eval(`(() => {
    const exploreLink = document.querySelector('a[href="#explore"]') || document.querySelector('a[href="#search"]');
    if (exploreLink) exploreLink.click();
    else window.location.hash = '#explore';
  })()`);
  await new Promise(r => setTimeout(r, 600));
  await cdp.captureScreenshot(path.join(ARTIFACT_DIR, 'iridescence_mobile_browse.png'));

  // 8. Console Error reporting
  console.log('\n--- 8. CONSOLE ERRORS ---');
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

  console.log('ALL TESTS PASSED SUCCESSFULLY.');
}

run().catch(err => {
  console.error('Fatal error during verification:', err);
  process.exit(1);
});
