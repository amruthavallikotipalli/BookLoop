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
  '.svg': 'image/svg+xml'
};

const PROJECT_ROOT = 'c:/Projects/BookLoop';
const ARTIFACT_DIR = 'C:/Users/Amrut/.gemini/antigravity/brain/560e1010-0db4-4a70-9040-e0fccf57345d';
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    http.get(url, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    }).on('error', reject);
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.msgId = 1;
    this.pending = new Map();
  }
  connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = err => reject(err);
      this.ws.onmessage = e => {
        const msg = JSON.parse(e.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve, reject } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) reject(new Error(msg.error.message));
          else resolve(msg.result);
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
  async eval(expression) {
    const res = await this.send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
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
  const userDataDir = path.join(PROJECT_ROOT, 'scratch', 'chrome-multi-' + Date.now());
  fs.mkdirSync(userDataDir, { recursive: true });

  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    '--remote-debugging-port=9222',
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,960',
    '--no-first-run',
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

  const targets = await fetchJson('http://127.0.0.1:9222/json');
  const pageTarget = targets.find(t => t.type === 'page');
  const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
  await cdp.connect();
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');

  await new Promise(r => setTimeout(r, 1200));

  const booksToTest = ['silent-patient', 'dune', 'naruto'];

  for (const bookId of booksToTest) {
    console.log(`\nTesting book: ${bookId}`);
    // Open book
    await cdp.eval(`(() => {
      // Force close if open
      const sheet = document.getElementById('book-detail-sheet');
      if (sheet) {
        sheet.style.visibility = 'hidden';
        sheet.setAttribute('aria-hidden', 'true');
      }
      document.body.classList.remove('sheet-open');
      const b = window.BOOKS.find(x => x.id === '${bookId}');
      if (b && typeof window.openBookDetailById === 'function') {
        window.openBookDetailById('${bookId}');
      }
    })()`);
    await new Promise(r => setTimeout(r, 800));

    const bookInfo = await cdp.eval(`(() => {
      const title = document.getElementById('sheet-book-title')?.textContent;
      const img = document.querySelector('.reflective-book-cover-img');
      const w = document.querySelector('.reflective-book-wrapper');
      return {
        title,
        imgSrc: img ? img.src : null,
        naturalW: img ? img.naturalWidth : 0,
        naturalH: img ? img.naturalHeight : 0,
        renderedW: img ? img.offsetWidth : 0,
        renderedH: img ? img.offsetHeight : 0
      };
    })()`);
    console.log(`Book ${bookId} info:`, JSON.stringify(bookInfo, null, 2));

    const coverClip = await cdp.eval(`(() => {
      const wrapper = document.querySelector('.reflective-book-wrapper');
      if (!wrapper) return null;
      const r = wrapper.getBoundingClientRect();
      return { x: r.left - 30, y: r.top - 20, width: r.width + 60, height: r.height + 40, scale: 1 };
    })()`);
    if (coverClip) {
      await cdp.captureScreenshot(path.join(ARTIFACT_DIR, `reflective_cover_${bookId}.png`), coverClip);
    }
  }

  chromeProc.kill();
  fs.rmSync(userDataDir, { recursive: true, force: true });
  console.log('Multi-cover verification complete.');
}

run().catch(err => {
  console.error(err);
  process.exit(1);
});
