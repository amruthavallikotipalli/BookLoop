/**
 * BookLoop - 3D Bookshelf Hero Motion Engine & Interaction System
 * Fully implements shelf-hero-spec.md motion mechanics:
 * 1. Endless looping shelf (full catalogue, one cuboid per book)
 * 2. 3D Physical rotation from spine to front cover with smoothstep openness,
 *    -4.5deg tilt, lift, soft drop-shadow, and cursor-directed lean
 * 3. 58px Custom ring cursor that expands into a Forest Green (#244C3B) "VIEW" disc over cover
 * 4. Paper sheet full-screen expansion from cover bounding rect via Web Animations API
 * 5. Continuous wheel & pointer drag physics with masked translateY slide transitions (NO OPACITY FADES)
 */

document.addEventListener('DOMContentLoaded', () => {

  // --- 1. SVG ICON GENERATOR ---
  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function getBookSvg(motif, size = 22) {
    const s = size;
    switch (motif) {
      case 'moon-stars':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path><circle cx="17" cy="6" r="1" fill="currentColor"></circle><circle cx="19" cy="9" r="0.75" fill="currentColor"></circle></svg>`;
      case 'atom':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3" fill="currentColor"></circle><ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(30 12 12)"></ellipse><ellipse cx="12" cy="12" rx="9" ry="3.5" transform="rotate(-30 12 12)"></ellipse></svg>`;
      case 'statue':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2a5 5 0 0 0-5 5c0 2.5 1.5 4.5 3.5 5.5V17H9v3h6v-3h-1.5v-4.5C15.5 11.5 17 9.5 17 7a5 5 0 0 0-5-5z"></path><line x1="8" y1="22" x2="16" y2="22"></line></svg>`;
      case 'blossom':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3c-1.5 2-1 4 0 6 1-2 1.5-4 0-6z"></path><path d="M12 21c-1.5-2-1-4 0-6 1 2 1.5 4 0 6z"></path><path d="M3 12c2-1.5 4-1 6 0-2 1-4 1.5-6 0z"></path><path d="M21 12c-2-1.5-4-1-6 0 2 1 4 1.5 6 0z"></path><circle cx="12" cy="12" r="2.5" fill="currentColor"></circle></svg>`;
      case 'sun-dunes':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="8" r="4" fill="currentColor"></circle><path d="M2 19c4-4 8-1 12-4 3 2 6 3 8 4"></path><path d="M2 22h20"></path></svg>`;
      case 'magic-crest':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z"></path></svg>`;
      case 'handprint':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M18 11V6a2 2 0 0 0-4 0v5"></path><path d="M14 10V4a2 2 0 0 0-4 0v7"></path><path d="M10 10.5V6a2 2 0 0 0-4 0v8"></path><path d="M6 14v-2a2 2 0 0 0-4 0v4a8 8 0 0 0 16 0v-4a2 2 0 0 0-4 0"></path></svg>`;
      case 'lotus':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4c-2 4-2 7 0 11 2-4 2-7 0-11z"></path><path d="M7 9c1 3 3 5 5 6-4-1-6-3-5-6z"></path><path d="M17 9c-1 3-3 5-5 6 4-1 6-3 5-6z"></path><path d="M4 17c5-1 11-1 16 0"></path></svg>`;
      case 'twin-moons':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3a9 9 0 0 0 0 18 9 9 0 0 0 0-18z"></path><path d="M19 8a5 5 0 0 0 0 8 5 5 0 0 0 0-8z"></path></svg>`;
      case 'solar-disc':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="5" fill="currentColor"></circle><line x1="12" y1="1" x2="12" y2="4"></line><line x1="12" y1="20" x2="12" y2="23"></line><line x1="1" y1="12" x2="4" y2="12"></line><line x1="20" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="4.22" x2="6.34" y2="6.34"></line><line x1="17.66" y1="17.66" x2="19.78" y2="19.78"></line><line x1="4.22" y1="19.78" x2="6.34" y2="17.66"></line><line x1="17.66" y1="6.34" x2="19.78" y2="4.22"></line></svg>`;
      case 'ramen':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 11h18a9 9 0 0 1-18 0z"></path><line x1="7" y1="2" x2="17" y2="8"></line><line x1="5" y1="5" x2="15" y2="11"></line></svg>`;
      case 'sculpture':
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3v18"></path><path d="M6 8a6 6 0 0 1 12 0c0 4-3 6-6 9"></path><circle cx="12" cy="8" r="2" fill="currentColor"></circle></svg>`;
      default:
        return `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="6"></circle></svg>`;
    }
  }

  // --- 2. DATA: FULL CATALOGUE (SINGLE SOURCE OF TRUTH: books.js) ---
  const books = (typeof window !== 'undefined' && window.BOOKS) ? [...window.BOOKS] : [];
  const bookByIdMap = new Map();
  let genreBooksCache = new Map();
  let genreTileCountsCacheKey = '';
  let lastRenderedBrowseKey = '';
  let lastSyncedChipSlug = null;

  function rebuildBookIndex() {
    bookByIdMap.clear();
    for (let i = 0; i < books.length; i++) {
      const b = books[i];
      if (b && b.id) bookByIdMap.set(String(b.id), b);
    }
  }

  function getBookById(bookId) {
    if (!bookId) return null;
    const key = String(bookId);
    return bookByIdMap.get(key) || books.find(b => String(b.id) === key) || null;
  }

  function invalidateCatalogueCaches() {
    rebuildBookIndex();
    genreBooksCache.clear();
    genreTileCountsCacheKey = '';
    lastRenderedBrowseKey = '';
  }

  // Helper to load persistent user listings
  function getUserListings() {
    try {
      return JSON.parse(localStorage.getItem('bookloop_user_listings') || '[]');
    } catch (e) {
      return [];
    }
  }

  const STORAGE_SB_LISTINGS_CACHE = 'bookloop_supabase_listings_v1';
  let lastSupabaseSignature = '';

  function computeListingsSignature(list) {
    if (!Array.isArray(list) || !list.length) return 'empty';
    return list.map(r => `${r.id || ''}:${r.created_at || r.timestamp || ''}:${r.title || ''}`).join('|');
  }

  // Hydrate cached Supabase listings immediately (stale-while-revalidate)
  try {
    const rawCache = localStorage.getItem(STORAGE_SB_LISTINGS_CACHE);
    if (rawCache) {
      const parsedCache = JSON.parse(rawCache);
      if (parsedCache && Array.isArray(parsedCache.rows)) {
        lastSupabaseSignature = computeListingsSignature(parsedCache.rows);
        parsedCache.rows.forEach(row => {
          const formatted = formatDbListing(row);
          const existingIdx = books.findIndex(b => b.id === formatted.id || (b.dbId && b.dbId === row.id));
          if (existingIdx !== -1) books[existingIdx] = formatted;
          else books.push(formatted);
        });
      }
    }
  } catch (e) {}

  // Map database row from user_listings to BookLoop format
  function formatDbListing(row) {
    const genreStr = row.genre || 'Fiction';
    const cleanBuy = String(row.buy_price || '250').replace(/[^0-9.]/g, '');
    const cleanRent = String(row.rent_price || '35').replace(/[^0-9.]/g, '');
    const authorStr = row.author || 'Anonymous';
    return {
      id: 'db-' + row.id,
      dbId: row.id,
      userId: row.user_id,
      number: '§ USR',
      title: row.title || 'Untitled Book',
      fullTitle: row.title || 'Untitled Book',
      author: authorStr,
      authorShort: authorStr.split(' ').pop(),
      genre: genreStr,
      genres: [genreStr.toLowerCase()],
      buyPrice: `₹${cleanBuy || '250'}`,
      rentPrice: `₹${cleanRent || '35'}/week`,
      condition: row.condition || 'GOOD',
      edition: 'Paperback Edition',
      pages: '320 pages',
      rating: '5.0 / 5.0 (Reader Listing)',
      synopsis: `Listed by a BookLoop reader in ${row.condition || 'GOOD'} condition. Clean pages and solid binding.`,
      quote: 'Read more, spend less, share stories.',
      cover: row.cover_url || 'assets/covers/midnight-library.jpg',
      spineColor: '#244C3B',
      spineTextColor: '#faf8f5',
      spineBorderColor: '#deb05c',
      spineTheme: 'spine-theme-1',
      coverClass: 'cover-midnight-library',
      motif: 'magic-crest',
      accentColor: '#deb05c',
      isUserListing: true,
      timestamp: row.created_at ? new Date(row.created_at).getTime() : Date.now()
    };
  }

  // Fetch all user listings from Supabase (non-blocking stale-while-revalidate)
  async function fetchSupabaseListings() {
    const client = window.supabaseClient;
    if (!client) return;

    try {
      const { data, error } = await client
        .from('user_listings')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.warn('Error fetching Supabase listings:', error);
        return;
      }

      if (Array.isArray(data)) {
        const nextSig = computeListingsSignature(data);
        try {
          localStorage.setItem(STORAGE_SB_LISTINGS_CACHE, JSON.stringify({ ts: Date.now(), rows: data }));
        } catch (e) {}

        // Avoid expensive shelf/UI teardown if remote listings did not change
        if (nextSig === lastSupabaseSignature) return;
        lastSupabaseSignature = nextSig;

        if (data.length > 0) {
          data.forEach(row => {
            const formatted = formatDbListing(row);
            const existingIdx = books.findIndex(b => b.id === formatted.id || (b.dbId && b.dbId === row.id));
            if (existingIdx !== -1) {
              books[existingIdx] = formatted;
            } else {
              books.push(formatted);
            }
          });
          invalidateCatalogueCaches();
          if (typeof buildShelf === 'function') buildShelf(books);
          if (typeof updateGenreTileCounts === 'function') updateGenreTileCounts();
          if (document.body.getAttribute('data-view') === 'browse') {
            renderBrowseBooks();
          }
        }
      }
    } catch (err) {
      console.warn('Network error loading listings:', err);
    }
  }

  // Preload existing user listings into catalog
  const savedListings = getUserListings();
  if (Array.isArray(savedListings)) {
    savedListings.forEach(item => {
      if (!books.some(b => b.id === item.id)) {
        books.push(item);
      }
    });
  }
  invalidateCatalogueCaches();

  // Kick off background Supabase listings sync (non-blocking)
  fetchSupabaseListings();

  // --- 3. DOM REFERENCES ---
  const shelfStage = document.getElementById('shelf-3d-stage');
  const stage3d = document.getElementById('stage-3d');
  const playRing = document.getElementById('hero-play-ring');
  const customCursor = document.getElementById('custom-cursor');
  const tabIndicator = document.getElementById('tab-indicator');
  const genreTabs = document.querySelectorAll('.genre-tab-btn');
  const prevBtn = document.getElementById('shelf-prev');
  const nextBtn = document.getElementById('shelf-next');
  const heroBuyBtn = document.getElementById('hero-buy-btn');
  const heroRentBtn = document.getElementById('hero-rent-btn');

  // Detail Paper Sheet Dialog Elements
  const detailSheet = document.getElementById('book-detail-sheet');
  const sheetCloseBtn = document.getElementById('sheet-close-btn');
  const sheetBackHomeBtn = document.getElementById('sheet-back-home-btn');
  const sheetBackHomeBottomBtn = document.getElementById('sheet-back-home-bottom-btn');
  const sheetCoverCard = document.getElementById('sheet-cover-card');
  const sheetBookTitle = document.getElementById('sheet-book-title');
  const sheetAuthorName = document.getElementById('sheet-author-name');
  const sheetConditionTag = document.getElementById('sheet-condition-tag');
  const sheetGenrePill = document.getElementById('sheet-genre-pill');
  const sheetSpecEdition = document.getElementById('sheet-spec-edition');
  const sheetSpecPages = document.getElementById('sheet-spec-pages');
  const sheetSpecRating = document.getElementById('sheet-spec-rating');
  const sheetSynopsis = document.getElementById('sheet-synopsis');
  const sheetQuote = document.getElementById('sheet-quote');
  const sheetBuyPrice = document.getElementById('sheet-buy-price');
  const sheetRentPrice = document.getElementById('sheet-rent-price');
  const sheetBuyBtn = document.getElementById('sheet-buy-btn');
  const sheetRentBtn = document.getElementById('sheet-rent-btn');
  const sheetAccessionId = document.getElementById('sheet-accession-id');

  // Masked Caption Slot Elements
  const captionTitleSlot = document.getElementById('caption-title-slot');
  const captionMetaSlot = document.getElementById('caption-meta-slot');
  const captionPriceSlot = document.getElementById('caption-price-slot');

  // --- 4. GEOMETRY & STATE ---
  let H = 320;
  let ws = 54;
  let d = 168;
  let gap = 11;

  let cachedStageTop = 0;
  let cachedStageHeight = 390;
  let cachedStageWidth = window.innerWidth;
  let cachedWinWidth = window.innerWidth;
  let cachedWinHeight = window.innerHeight;
  let stageRectDirty = true;
  let shelfLoopReady = false;
  let lastTime = performance.now();
  let shelfRafId = 0;
  let isHeroVisible = true;
  let lastCursorClass = '';
  let lastCursorTransform = '';
  let lastPlayTransform = '';
  let lastPlayPointer = '';

  function refreshStageMetrics() {
    if (!shelfStage) return;
    const rect = shelfStage.getBoundingClientRect();
    cachedStageTop = rect.top;
    cachedStageHeight = rect.height || (H + 70);
    cachedStageWidth = rect.width || cachedWinWidth;
    stageRectDirty = false;
  }

  function measureDimensions() {
    cachedWinWidth = window.innerWidth;
    cachedWinHeight = window.innerHeight;
    H = Math.min(cachedWinHeight * 0.44, 340);
    if (cachedWinWidth < 768) {
      H = Math.min(cachedWinWidth * 0.58, 280);
    }
    H = Math.max(250, H);
    ws = H * 142 / 840;
    d = H * 0.655; // 2:3 aspect ratio of real published book covers
    gap = H * 0.035;

    shelfStage.style.setProperty('--H', `${H}px`);
    shelfStage.style.setProperty('--ws', `${ws}px`);
    shelfStage.style.setProperty('--d', `${d}px`);
    stageRectDirty = true;
    if (shelfLoopReady && typeof wakeShelfLoop === 'function') wakeShelfLoop();
  }
  measureDimensions();

  let shelfResizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(shelfResizeTimer);
    shelfResizeTimer = setTimeout(() => {
      measureDimensions();
      if (typeof updateGenreTabIndicator === 'function') {
        updateGenreTabIndicator(activeGenre, false, true);
      }
    }, 100);
  }, { passive: true });

  window.addEventListener('scroll', () => {
    stageRectDirty = true;
  }, { passive: true });

  // Motion engine variables
  // Start on Midnight Library if found, or first book, centered in middle copy
  const midIdx = (typeof books !== 'undefined') ? books.findIndex(b => b.id === 'midnight-library') : 6;
  const initialBookIndex = midIdx !== -1 ? midIdx : 6;
  let s = (typeof books !== 'undefined' && books.length ? books.length : 88) + initialBookIndex;
  let T = s;
  let activeBookIndex = initialBookIndex;
  let activeGenre = 'all';
  let isOpen = false;

  // Pointer & Cursor physics
  let mx = window.innerWidth / 2;
  let my = window.innerHeight / 2;
  let cx = mx;
  let cy = my;
  let tiltX = 0;
  let tiltY = 0;
  let isHoveringInteractive = false;
  let hoveredTapeObj = null;

  // Drag state
  let isDragging = false;
  let dragStartX = 0;
  let dragT0 = 0;
  let dragDistance = 0;
  let dragJustEnded = false;

  // Wheel debounce timer
  let wheelSnapTimer = null;

  // Helper smoothstep
  function smoothstep(val) {
    const x = Math.max(0, Math.min(1, val));
    return x * x * (3 - 2 * x);
  }

  // --- 5. NATURAL SHELF DISTRIBUTION + VIRTUALIZED 3D CUBOID POOL (ALL CATALOGUE BOOKS) ---
  const SHELF_POOL_SIZE = 37;
  const SHELF_HALF_WIN = 18;
  const tapeObjects = [];
  let shelfBooks = [];

  function buildNaturalShelfOrder(allBooks) {
    if (!Array.isArray(allBooks) || allBooks.length === 0) return [];
    const midnight = allBooks.find(b => b.id === 'midnight-library');
    const rest = allBooks.filter(b => b !== midnight);

    // Group remaining books by series/primary genre, then round-robin interleave for eclectic neighbor diversity
    const getBucketKey = (b) => {
      const id = String(b.id || '');
      if (id.startsWith('marvel-')) return 'comics-marvel';
      if (id.startsWith('bridgerton-')) return 'romance-bridgerton';
      return (Array.isArray(b.genres) && b.genres[0]) ? b.genres[0].toLowerCase() : String(b.genre || 'other').toLowerCase();
    };

    const bucketsMap = new Map();
    rest.forEach(b => {
      const k = getBucketKey(b);
      if (!bucketsMap.has(k)) bucketsMap.set(k, []);
      bucketsMap.get(k).push(b);
    });

    // Deterministic seeded shuffle within each bucket so series volumes spread smoothly
    let seed = 20261206;
    bucketsMap.forEach((arr) => {
      for (let i = arr.length - 1; i > 0; i--) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const j = seed % (i + 1);
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
      }
    });

    const bucketArrays = Array.from(bucketsMap.values());
    const mixed = [];
    let added = true;
    let cursor = 0;
    while (added) {
      added = false;
      for (let b = 0; b < bucketArrays.length; b++) {
        if (cursor < bucketArrays[b].length) {
          mixed.push(bucketArrays[b][cursor]);
          added = true;
        }
      }
      cursor++;
    }

    // Keep Midnight Library at index 0 as the balanced starting centerpiece
    return midnight ? [midnight, ...mixed] : mixed;
  }

  function bindTapeToBook(slot, book, shelfIdx, v) {
    slot.v = v;
    slot.currentV = v;
    slot.i = shelfIdx;

    if (slot.book === book) {
      slot.el.setAttribute('data-v', v);
      return;
    }

    slot.book = book;
    const bookIdx = books.indexOf(book);
    slot.el.setAttribute('data-v', v);
    slot.el.setAttribute('data-index', bookIdx !== -1 ? bookIdx : shelfIdx);
    slot.el.setAttribute('data-id', book.id);

    const spFace = slot.spFace;
    spFace.className = `face sp ${book.spineTheme || ''}`;
    spFace.style.backgroundColor = book.spineColor || '';
    spFace.style.color = book.spineTextColor || '';
    spFace.style.borderTopColor = book.spineBorderColor || '';
    spFace.innerHTML = `
      <div class="spine-header">${book.number || ('§ ' + String(shelfIdx + 1).padStart(2, '0'))}</div>
      <div class="spine-title-wrap">
        <span class="spine-title-vertical">${escapeHtml(book.title)}</span>
      </div>
      <div class="spine-footer">
        <div style="margin-bottom: 2px;">${escapeHtml(book.authorShort || book.author)}</div>
        <span class="spine-badge">BOOKLOOP</span>
      </div>
    `;
    spFace.appendChild(slot.spShade);

    const cvFace = slot.cvFace;
    cvFace.className = `face cv ${book.coverClass || ''}`;
    const hasRealCover = !!(book.cover && book.cover.trim() !== '');
    const safeCover = hasRealCover ? encodeURI(book.cover) : '';
    const accent = book.accentColor || '#deb05c';
    const isNearCenter = Math.abs(v - s) <= 6;
    const coverLoadAttr = isNearCenter ? 'eager' : 'lazy';
    const coverPriorityAttr = Math.abs(v - s) <= 0.6 ? ' fetchpriority="high"' : '';

    cvFace.innerHTML = `
      ${hasRealCover ? `
        <img src="${safeCover}" alt="${escapeHtml(book.title)} cover" class="book-real-cover" loading="${coverLoadAttr}" decoding="async"${coverPriorityAttr} onerror="this.style.visibility='hidden'; this.nextElementSibling.style.display='flex';" />
        <div class="book-cover-content" style="display: none;">
      ` : `
        <div class="book-cover-content" style="display: flex;">
      `}
        <div class="cover-header-meta">
          <span class="cover-header-tag">BookLoop</span>
          <span style="color: ${accent}">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
          </span>
        </div>
        <div class="cover-center-motif">
          <div class="cover-icon-emblem" style="color: ${accent}; border-color: ${accent}66;">
            ${getBookSvg(book.motif || 'moon-stars', 20)}
          </div>
          <h2 class="cover-title">${escapeHtml(book.title)}</h2>
          <p class="cover-author">${escapeHtml(book.author)}</p>
        </div>
        <div class="cover-footer-meta">
          <span class="cover-edition-tag">${escapeHtml(book.edition || 'Paperback Edition')}</span>
          <span class="cover-price-badge">${escapeHtml(book.buyPrice || '₹250')}</span>
        </div>
      </div>
      <div class="cover-paper-stack"></div>
    `;
    cvFace.appendChild(slot.cvShade);
  }

  function createTapeSlot() {
    const tapeEl = document.createElement('div');
    tapeEl.className = 'tape';

    const spFace = document.createElement('div');
    spFace.className = 'face sp';
    const spShade = document.createElement('div');
    spShade.className = 'face-shade';
    spFace.appendChild(spShade);

    const cvFace = document.createElement('div');
    cvFace.className = 'face cv';
    const cvShade = document.createElement('div');
    cvShade.className = 'face-shade';
    cvFace.appendChild(cvShade);

    tapeEl.appendChild(spFace);
    tapeEl.appendChild(cvFace);
    stage3d.appendChild(tapeEl);

    const tapeObj = {
      el: tapeEl,
      v: 0,
      currentV: null,
      i: 0,
      book: null,
      spFace,
      cvFace,
      spShade,
      cvShade,
      lift: 0,
      targetLift: 0,
      r: 0,
      lastVis: '',
      lastTransform: '',
      lastZ: '',
      lastSpShade: '',
      lastCvShade: ''
    };

    tapeEl.addEventListener('pointerenter', () => {
      hoveredTapeObj = tapeObj;
      if (Math.abs(tapeObj.r) > 0.5) {
        tapeObj.targetLift = 1;
        wakeShelfLoop();
      }
    });
    tapeEl.addEventListener('pointerleave', () => {
      if (hoveredTapeObj === tapeObj) hoveredTapeObj = null;
      if (tapeObj.targetLift !== 0) {
        tapeObj.targetLift = 0;
        wakeShelfLoop();
      }
    });

    tapeEl.addEventListener('click', () => {
      if (dragJustEnded) return;
      const r = tapeObj.r;
      if (Math.abs(r) < 0.5) {
        openDetail();
      } else {
        T = Math.round(T + r);
      }
    });

    return tapeObj;
  }

  function syncShelfWindow(centerV) {
    const M = shelfBooks.length;
    if (!M || !tapeObjects.length) return;
    const poolLen = tapeObjects.length;

    if (M < SHELF_POOL_SIZE) {
      for (let j = 0; j < poolLen; j++) {
        const slot = tapeObjects[j];
        const shelfIdx = ((j % M) + M) % M;
        bindTapeToBook(slot, shelfBooks[shelfIdx], shelfIdx, j);
      }
      return;
    }

    for (let k = 0; k < poolLen; k++) {
      const v = centerV - SHELF_HALF_WIN + k;
      const slotIdx = ((v % poolLen) + poolLen) % poolLen;
      const slot = tapeObjects[slotIdx];
      const shelfIdx = ((v % M) + M) % M;
      const book = shelfBooks[shelfIdx];
      if (slot.currentV !== v || slot.book !== book) {
        bindTapeToBook(slot, book, shelfIdx, v);
      }
    }
  }

  function buildShelf() {
    stage3d.innerHTML = '';
    tapeObjects.length = 0;

    shelfBooks = buildNaturalShelfOrder(books);
    const M = shelfBooks.length;
    if (M === 0) return;

    const poolCount = M < SHELF_POOL_SIZE ? (3 * M) : SHELF_POOL_SIZE;
    for (let k = 0; k < poolCount; k++) {
      tapeObjects.push(createTapeSlot());
    }

    const midShelfIdx = shelfBooks.findIndex(b => b.id === 'midnight-library');
    const targetShelfIdx = midShelfIdx !== -1 ? midShelfIdx : 0;
    const startV = M + targetShelfIdx;
    s = startV;
    T = startV;

    syncShelfWindow(startV);

    const activeBook = shelfBooks[targetShelfIdx];
    const mappedIdx = books.indexOf(activeBook);
    activeBookIndex = mappedIdx !== -1 ? mappedIdx : 0;
    if (typeof setInitialCaption === 'function' && activeBook) {
      setInitialCaption(activeBook);
    }
    if (shelfLoopReady && typeof wakeShelfLoop === 'function') {
      tick(performance.now());
      wakeShelfLoop();
    }
  }

  // Initial build of 3D shelf
  buildShelf();

  // --- 6. MASKED CAPTION TRANSITIONS (NO OPACITY FADES) ---
  function updateMaskedCaption(book, dir = 1) {
    if (!book) return;

    slideMaskSlot(captionTitleSlot, `<h3 class="caption-title">${book.fullTitle || book.title}</h3>`, dir);
    slideMaskSlot(captionMetaSlot, `<div class="caption-metadata"><span class="caption-bullet"></span><span>${book.author.toUpperCase()} · ${book.condition}</span></div>`, dir);
    slideMaskSlot(captionPriceSlot, `<p class="caption-pricing"><span class="price-buy">BUY ${book.buyPrice}</span> <span style="color: var(--outline); font-weight: 300; margin: 0 6px;">·</span> <span class="price-rent">RENT ${book.rentPrice}</span></p>`, dir);
  }

  function slideMaskSlot(slot, newHtml, dir) {
    if (!slot) return;

    // 1. Cancel ALL running animations on every existing child and
    //    immediately remove every child except (at most) the very last one,
    //    which is the currently-visible element. This prevents pile-ups
    //    when the user clicks rapidly.
    const existingChildren = Array.from(slot.children);
    existingChildren.forEach(child => {
      child.getAnimations().forEach(a => a.cancel());
    });
    // Keep only the last child (the one that was "current"), remove the rest
    const keepChild = existingChildren.length > 0
      ? existingChildren[existingChildren.length - 1]
      : null;
    existingChildren.forEach(child => {
      if (child !== keepChild && child.parentNode === slot) {
        slot.removeChild(child);
      }
    });

    // 2. Create new element
    const newEl = document.createElement('div');
    newEl.style.cssText =
      'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;';
    newEl.innerHTML = newHtml;
    slot.appendChild(newEl);

    // 3. Slide the new element IN from below/above
    const animIn = newEl.animate([
      { transform: `translateY(${dir * 105}%)` },
      { transform: 'translateY(0%)' }
    ], {
      duration: 600,
      easing: 'cubic-bezier(.2, .8, .2, 1)',
      fill: 'forwards'
    });

    // 4. Slide the old element OUT (NO OPACITY CHANGE — mask-slide only)
    if (keepChild) {
      // Reset its transform so the outgoing animation starts from the
      // current visible position (handles interrupted mid-slide elements).
      keepChild.style.transform = 'translateY(0%)';
      const animOut = keepChild.animate([
        { transform: 'translateY(0%)' },
        { transform: `translateY(${-dir * 105}%)` }
      ], {
        duration: 600,
        easing: 'cubic-bezier(.2, .8, .2, 1)',
        fill: 'forwards'
      });
      animOut.onfinish = () => {
        if (keepChild.parentNode === slot) {
          slot.removeChild(keepChild);
        }
      };
    }
  }

  // Initial caption setup without animation on load
  function setInitialCaption(book) {
    if (!book) return;
    function makeInitEl(html) {
      const el = document.createElement('div');
      el.style.cssText =
        'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;';
      el.innerHTML = html;
      return el;
    }
    captionTitleSlot.innerHTML = '';
    captionMetaSlot.innerHTML = '';
    captionPriceSlot.innerHTML = '';
    captionTitleSlot.appendChild(makeInitEl(`<h3 class="caption-title">${book.fullTitle || book.title}</h3>`));
    captionMetaSlot.appendChild(makeInitEl(`<div class="caption-metadata"><span class="caption-bullet"></span><span>${book.author.toUpperCase()} · ${book.condition}</span></div>`));
    captionPriceSlot.appendChild(makeInitEl(`<p class="caption-pricing"><span class="price-buy">BUY ${book.buyPrice}</span> <span style="color: var(--outline); font-weight: 300; margin: 0 6px;">·</span> <span class="price-rent">RENT ${book.rentPrice}</span></p>`));
  }
  setInitialCaption(books[activeBookIndex]);

  // --- 7. GENRE TABS & SLIDING INDICATOR (CACHED METRICS = ZERO FORCED REFLOW) ---
  let tabMetricsMap = new Map();
  let lastActiveTabBtn = null;

  function cacheGenreTabMetrics() {
    const nextMap = new Map();
    genreTabs.forEach(tab => {
      const g = tab.getAttribute('data-genre');
      if (g) {
        nextMap.set(g, {
          el: tab,
          width: tab.offsetWidth || 64,
          left: tab.offsetLeft || 3
        });
      }
    });
    tabMetricsMap = nextMap;
  }

  function updateGenreTabIndicator(genre, animate = true, forceRemeasure = false) {
    if (forceRemeasure || !tabMetricsMap.size) {
      cacheGenreTabMetrics();
    }
    const targetInfo = tabMetricsMap.get(genre);
    if (targetInfo) {
      if (lastActiveTabBtn && lastActiveTabBtn !== targetInfo.el) {
        lastActiveTabBtn.classList.remove('active');
      }
      if (!targetInfo.el.classList.contains('active')) {
        targetInfo.el.classList.add('active');
      }
      lastActiveTabBtn = targetInfo.el;
      if (tabIndicator) {
        if (!animate) {
          tabIndicator.classList.remove('ready');
        } else if (!tabIndicator.classList.contains('ready')) {
          tabIndicator.classList.add('ready');
        }
        tabIndicator.style.width = `${targetInfo.width}px`;
        tabIndicator.style.transform = `translateX(${targetInfo.left}px)`;
      }
    }
  }

  // Set initial tab indicator synchronously without animation
  updateGenreTabIndicator('all', false);
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => updateGenreTabIndicator(activeGenre, false, true));
  }
  requestAnimationFrame(() => {
    tabIndicator.classList.add('ready');
  });

  // Update tab indicator to match active book's primary genre
  function syncTabWithBook(book) {
    if (activeGenre !== 'all') {
      updateGenreTabIndicator(activeGenre, true);
      return;
    }
    const rawPrimary = (Array.isArray(book.genres) && book.genres[0]) ? book.genres[0] : (book.genre || 'fiction');
    const primaryGenre = normalizeGenreSlug(rawPrimary);
    updateGenreTabIndicator(primaryGenre, true);
  }

  genreTabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const genre = normalizeGenreSlug(tab.getAttribute('data-genre') || 'all');
      activeGenre = genre;
      activeGridGenre = genre;
      updateGenreTabIndicator(genre, true);

      if (genre === 'all') {
        const midIdxAll = books.findIndex(b => b.id === 'midnight-library');
        jumpToBookIndex(midIdxAll !== -1 ? midIdxAll : 0);
      } else {
        const firstMatchIdx = books.findIndex(b => bookMatchesGenre(b, genre));
        if (firstMatchIdx !== -1) {
          jumpToBookIndex(firstMatchIdx);
        }
      }

      // Always re-render the grid to reflect the active genre filter
      renderFeaturedGrid();
    });
  });

  function jumpToBookIndex(targetIdx) {
    const M = shelfBooks.length;
    if (M === 0 || !books[targetIdx]) return;
    const targetBook = books[targetIdx];
    const targetShelfIdx = shelfBooks.indexOf(targetBook);
    const resolvedIdx = targetShelfIdx !== -1 ? targetShelfIdx : 0;
    const curIdx = ((Math.round(s) % M) + M) % M;
    let diff = (resolvedIdx - curIdx) % M;
    if (diff > M / 2) diff -= M;
    if (diff < -M / 2) diff += M;
    T = Math.round(s) + diff;
    if (typeof wakeShelfLoop === 'function') wakeShelfLoop();
  }
  window.jumpToBookIndex = jumpToBookIndex;

  // --- 8. DETAIL PAPER SHEET MODAL (EXPANSION & CONTRACTION) ---
  let currentSheetBook = null;

  function openDetail(instant = false, customBook = null) {
    if (isOpen && !customBook) return;
    if (!isOpen) {
      T = Math.round(T);
      s = T;
      isOpen = true;
      document.body.classList.add('sheet-open');
      if (customCursor) customCursor.classList.add('hidden-cursor');
    }

    const book = customBook || books[activeBookIndex];
    if (!book) return;
    currentSheetBook = book;

    // Read active cover geometry BEFORE mutating sheet DOM (prevents forced synchronous layout)
    const activeTape = tapeObjects.find(t => t.v === Math.round(s));
    const activeCover = activeTape ? activeTape.cvFace : document.querySelector('.face.cv');
    const rect = activeCover ? activeCover.getBoundingClientRect() : { left: window.innerWidth * 0.4, top: window.innerHeight * 0.3, width: 220, height: 320, right: window.innerWidth * 0.4 + 220, bottom: window.innerHeight * 0.3 + 320 };

    if (window.iridescenceController && typeof window.iridescenceController.pause === 'function') {
      window.iridescenceController.pause();
    }
    if (window.driftWallController) {
      window.driftWallController.pause();
    }

    // Populate sheet texts
    sheetBookTitle.textContent = book.fullTitle || book.title;
    sheetAuthorName.textContent = `By ${book.author}`;
    sheetConditionTag.textContent = `${book.condition} CONDITION`;
    sheetGenrePill.textContent = (Array.isArray(book.genres) ? book.genres.join(' / ') : (book.genre || 'LITERATURE')).toUpperCase();
    sheetSpecEdition.textContent = book.edition || 'Community Edition';
    sheetSpecPages.textContent = book.pages || '320 pages';
    sheetSpecRating.textContent = book.rating || '4.8 / 5.0';
    sheetSynopsis.textContent = book.synopsis || 'Every book on BookLoop is checked and shared with care.';
    sheetQuote.textContent = `"${book.quote || 'Every volume carries the memories of its readers.'}"`;
    sheetBuyPrice.textContent = book.buyPrice;
    sheetRentPrice.textContent = `${book.rentPrice}`;
    const volNum = book.number ? book.number.replace('§ ', '') : '01';
    sheetAccessionId.textContent = `VOL. ${volNum} · 2026`;

    // Populate sheet right-column cover card (Real book cover with reflective surface lighting, NO card, NO frame)
    sheetCoverCard.className = `sheet-book-card reflective-book-preview ${book.coverClass || ''}`;
    const accent = book.accentColor || '#deb05c';
    const hasRealCover = !!(book.cover && book.cover.trim() !== '');
    sheetCoverCard.innerHTML = `
      ${hasRealCover ? `
        <div class="reflective-book-wrapper">
          <img src="${encodeURI(book.cover)}" alt="${escapeHtml(book.title)} cover" class="sheet-real-cover reflective-book-cover-img" decoding="async" onerror="this.parentElement.style.display='none'; this.parentElement.nextElementSibling.style.display='flex';" />
          <div class="reflective-lighting-surface" aria-hidden="true">
            <div class="reflective-spine-crease"></div>
            <div class="reflective-glare-layer"></div>
            <div class="reflective-sweep-layer"></div>
            <div class="reflective-sheen-layer"></div>
          </div>
        </div>
        <div class="book-cover-content sheet-fallback-cover" style="display: none; padding: 32px 28px 24px 32px; background: linear-gradient(135deg, ${accent}33, #1a1a24);">
      ` : `
        <div class="book-cover-content sheet-fallback-cover" style="display: flex; padding: 32px 28px 24px 32px; background: linear-gradient(135deg, ${accent}33, #1a1a24);">
      `}
        <div class="cover-header-meta" style="padding-bottom: 12px;">
          <span class="cover-header-tag" style="font-size: 11px;">BookLoop · ${book.number || '§ 01'}</span>
          <span style="color: ${accent}">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
          </span>
        </div>
        <div class="cover-center-motif" style="padding: 24px 0;">
          <div class="cover-icon-emblem" style="width: 60px; height: 60px; margin-bottom: 16px; color: ${accent}; border-color: ${accent}66;">
            ${getBookSvg(book.motif || 'moon-stars', 30)}
          </div>
          <h2 class="cover-title" style="font-size: 26px; margin-bottom: 8px;">${book.title}</h2>
          <p class="cover-author" style="font-size: 13px;">${book.author}</p>
        </div>
        <div class="cover-footer-meta" style="padding-top: 14px;">
          <span class="cover-edition-tag" style="font-size: 11px;">${book.edition || 'Paperback Edition'}</span>
          <span class="cover-price-badge" style="font-size: 16px;">${book.buyPrice}</span>
        </div>
      </div>
    `;

    // Attach reflective book cover controller
    if (window.reflectiveCoverController) {
      window.reflectiveCoverController.attach(sheetCoverCard, book);
    }

    detailSheet.style.visibility = 'visible';
    detailSheet.setAttribute('aria-hidden', 'false');

    if (instant) {
      detailSheet.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
      detailSheet.style.transform = 'rotate(0deg)';
      const maskedLines = detailSheet.querySelectorAll('.sheet-mask-wrap > *');
      maskedLines.forEach(line => {
        line.style.transform = 'translateY(0%)';
      });
      return;
    }

    const originX = rect.left + rect.width / 2;
    const originY = rect.top + rect.height / 2;
    detailSheet.style.transformOrigin = `${originX}px ${originY}px`;

    // Growth Web Animation from cover rect & -4.5deg tilt to full screen & 0deg
    const insetTop = Math.max(0, rect.top);
    const insetRight = Math.max(0, window.innerWidth - rect.right);
    const insetBottom = Math.max(0, window.innerHeight - rect.bottom);
    const insetLeft = Math.max(0, rect.left);

    const growthAnim = detailSheet.animate([
      {
        clipPath: `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round 4px)`,
        transform: 'rotate(-4.5deg)'
      },
      {
        clipPath: 'inset(0px 0px 0px 0px round 0px)',
        transform: 'rotate(0deg)'
      }
    ], {
      duration: 1050,
      easing: 'cubic-bezier(.76, 0, .18, 1)',
      fill: 'both'
    });

    growthAnim.onfinish = () => {
      detailSheet.style.clipPath = 'none';
      detailSheet.style.transform = 'none';
    };

    // Staggered text lines rise out of their masks
    const maskedLines = detailSheet.querySelectorAll('.sheet-mask-wrap > *');
    maskedLines.forEach((line, idx) => {
      line.animate([
        { transform: 'translateY(110%)' },
        { transform: 'translateY(0%)' }
      ], {
        duration: 900,
        delay: 600 + idx * 70,
        easing: 'cubic-bezier(.2, .8, .2, 1)',
        fill: 'both'
      });
    });
  }

  function closeDetail() {
    if (!isOpen) return;

    const activeTape = tapeObjects.find(t => t.v === Math.round(s));
    const activeCover = activeTape ? activeTape.cvFace : document.querySelector('.face.cv');
    const rect = activeCover ? activeCover.getBoundingClientRect() : null;

    const insetTop = rect ? Math.max(0, rect.top) : 0;
    const insetRight = rect ? Math.max(0, window.innerWidth - rect.right) : 0;
    const insetBottom = rect ? Math.max(0, window.innerHeight - rect.bottom) : 0;
    const insetLeft = rect ? Math.max(0, rect.left) : 0;

    const originX = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
    const originY = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
    detailSheet.style.transformOrigin = `${originX}px ${originY}px`;

    const closeAnim = detailSheet.animate([
      {
        clipPath: 'inset(0px 0px 0px 0px round 0px)',
        transform: 'rotate(0deg)'
      },
      {
        clipPath: `inset(${insetTop}px ${insetRight}px ${insetBottom}px ${insetLeft}px round 4px)`,
        transform: 'rotate(-4.5deg)'
      }
    ], {
      duration: 850,
      easing: 'cubic-bezier(.76, 0, .18, 1)',
      fill: 'both'
    });

    closeAnim.onfinish = () => {
      detailSheet.style.visibility = 'hidden';
      detailSheet.setAttribute('aria-hidden', 'true');
      detailSheet.style.clipPath = 'none';
      detailSheet.style.transform = 'none';
      if (window.reflectiveCoverController) {
        window.reflectiveCoverController.stopLoop();
      }
      isOpen = false;
      document.body.classList.remove('sheet-open');
      if (customCursor) customCursor.classList.remove('hidden-cursor');
      if (window.iridescenceController) window.iridescenceController.wake();
      if (document.body.getAttribute('data-view') === 'browse') {
        const q = document.getElementById('browse-search-input')?.value.trim();
        const activeChip = document.querySelector('.browse-genre-chip.active')?.getAttribute('data-genre') || 'all';
        if (!q && activeChip === 'all' && window.driftWallController) {
          window.driftWallController.resume();
        }
      }
      wakeShelfLoop();
    };
  }

  if (sheetCloseBtn) sheetCloseBtn.addEventListener('click', closeDetail);
  if (sheetBackHomeBtn) {
    sheetBackHomeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      closeDetail();
    });
  }
  if (sheetBackHomeBottomBtn) {
    sheetBackHomeBottomBtn.addEventListener('click', (e) => {
      e.preventDefault();
      closeDetail();
    });
  }
    window.closeBookDetail = closeDetail;
  window.openBookDetailById = function(bookId) {
    const targetBook = getBookById(bookId);
    if (targetBook) {
      openDetail(false, targetBook);
    }
  };

  if (playRing) playRing.addEventListener('click', (e) => {
    e.stopPropagation();
    openDetail();
  });

  // --- 9. POINTER & CURSOR TRACKING ---
  let lastPointerTarget = null;
  let cursorHiddenByOverlay = false;

  window.addEventListener('pointermove', (e) => {
    mx = e.clientX;
    my = e.clientY;

    if (isDragging) {
      const dx = mx - dragStartX;
      dragDistance = Math.abs(dx);
      T = dragT0 - dx / (ws + gap);
    }

    const target = e.target;
    if (target !== lastPointerTarget) {
      lastPointerTarget = target;
      isHoveringInteractive = !!(target && target.closest('button, a, select, input'));
      cursorHiddenByOverlay = !!(
        (target && target.closest('.slide-drawer, .checkout-modal, .book-detail-sheet, .drawer-backdrop, .checkout-modal-backdrop')) ||
        document.body.classList.contains('drawer-open') ||
        document.body.classList.contains('modal-open') ||
        document.body.classList.contains('sheet-open')
      );
    }

    wakeShelfLoop();
  }, { passive: true });

  // Track pointer on fine pointers
  document.addEventListener('pointerdown', (e) => {
    if (isOpen) return;
    if (e.target.closest('#shelf-3d-stage') || e.target.closest('.shelf-arrow-btn') || e.target.closest('.hero-shelf-container')) {
      if (e.target.closest('.shelf-arrow-btn') || e.target.closest('#hero-play-ring')) return;
      isDragging = true;
      dragStartX = e.clientX;
      dragT0 = T;
      dragDistance = 0;
      wakeShelfLoop();
    }
  });

  window.addEventListener('pointerup', () => {
    if (isDragging) {
      isDragging = false;
      T = Math.round(T);
      if (dragDistance > 6) {
        dragJustEnded = true;
        setTimeout(() => { dragJustEnded = false; }, 100);
      }
      wakeShelfLoop();
    }
  });

  window.addEventListener('pointercancel', () => {
    if (isDragging) {
      isDragging = false;
      T = Math.round(T);
      wakeShelfLoop();
    }
  });

  // Dedicated Mobile Touch Drag Physics on shelfStage
  let isTouching = false;
  let touchStartX = 0;
  let touchT0 = 0;
  let touchDistance = 0;

  shelfStage.addEventListener('touchstart', (e) => {
    if (isOpen) return;
    if (e.target.closest('.shelf-arrow-btn') || e.target.closest('#hero-play-ring')) return;
    if (e.touches && e.touches.length === 1) {
      isTouching = true;
      touchStartX = e.touches[0].clientX;
      touchT0 = T;
      touchDistance = 0;
    }
  }, { passive: true });

  shelfStage.addEventListener('touchmove', (e) => {
    if (!isTouching || !e.touches || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartX;
    touchDistance = Math.abs(dx);
    if (touchDistance > 6) {
      T = touchT0 - dx / (ws + gap);
      wakeShelfLoop();
    }
  }, { passive: true });

  shelfStage.addEventListener('touchend', () => {
    if (isTouching) {
      isTouching = false;
      T = Math.round(T);
      if (touchDistance > 6) {
        dragJustEnded = true;
        setTimeout(() => { dragJustEnded = false; }, 120);
      }
      wakeShelfLoop();
    }
  });

  shelfStage.addEventListener('touchcancel', () => {
    if (isTouching) {
      isTouching = false;
      T = Math.round(T);
      wakeShelfLoop();
    }
  });

  // Shelf stage click handler (handles clicks on open cover, play ring, and spines)
  shelfStage.addEventListener('click', (e) => {
    if (isOpen) return;
    if (dragJustEnded) return;

    // Play ring clicked
    if (e.target.closest('#hero-play-ring')) {
      openDetail();
      return;
    }

    const stageRect = shelfStage.getBoundingClientRect();
    const shelfCenterX = window.innerWidth / 2;
    const shelfCenterY = stageRect.top + stageRect.height / 2;

    // Check if clicked inside active cover area (or active cover face)
    const isClickOnCover = (
      e.target.closest('.face.cv') ||
      (Math.abs(e.clientX - shelfCenterX) < (0.55 * d) &&
       Math.abs(e.clientY - shelfCenterY) < (0.55 * H) &&
       Math.abs(T - s) < 0.45)
    );

    if (isClickOnCover) {
      openDetail();
      return;
    }

    // Check if clicked on a book spine
    const clickedTape = e.target.closest('.tape');
    if (clickedTape) {
      const v = parseInt(clickedTape.getAttribute('data-v'), 10);
      const tapeObj = tapeObjects.find(t => t.v === v);
      if (tapeObj) {
        if (Math.abs(tapeObj.r) < 0.5) {
          openDetail();
        } else {
          T = Math.round(T + tapeObj.r);
        }
        return;
      }
    }

    // If clicked on the shelf area to the left or right of the cover
    const relX = e.clientX - shelfCenterX;
    if (Math.abs(relX) > 0.55 * d) {
      const step = ws + gap;
      const clickedR = Math.round(relX / step);
      if (clickedR !== 0) {
        T = Math.round(T + clickedR);
      }
    }
  });

  // Mouse wheel scrolling
  shelfStage.addEventListener('wheel', (e) => {
    if (isOpen) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    T += (delta / (ws + gap)) * 0.45;
    wakeShelfLoop();

    clearTimeout(wheelSnapTimer);
    wheelSnapTimer = setTimeout(() => {
      T = Math.round(T);
      wakeShelfLoop();
    }, 160);
  }, { passive: false });

  // Arrow buttons
  if (prevBtn) prevBtn.addEventListener('click', () => { T = Math.round(T) - 1; wakeShelfLoop(); });
  if (nextBtn) nextBtn.addEventListener('click', () => { T = Math.round(T) + 1; wakeShelfLoop(); });

  // Keyboard navigation
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;

    if (e.key === 'Escape' && isOpen) {
      closeDetail();
    } else if (e.key === 'Enter' && !isOpen) {
      e.preventDefault();
      openDetail();
    } else if (e.key === 'ArrowLeft' && !isOpen) {
      T = Math.round(T) - 1;
      wakeShelfLoop();
    } else if (e.key === 'ArrowRight' && !isOpen) {
      T = Math.round(T) + 1;
      wakeShelfLoop();
    }
  });

  // --- 10. DEMAND-DRIVEN, IDLE-SLEEPING REQUEST ANIMATION FRAME PHYSICS LOOP ---
  shelfLoopReady = true;

  function wakeShelfLoop() {
    if (shelfRafId || document.hidden) return;
    lastTime = performance.now();
    shelfRafId = requestAnimationFrame(tick);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (shelfRafId) {
        cancelAnimationFrame(shelfRafId);
        shelfRafId = 0;
      }
    } else {
      stageRectDirty = true;
      wakeShelfLoop();
    }
  });

  function setCursorClass(nextClass) {
    if (!customCursor || nextClass === lastCursorClass) return;
    lastCursorClass = nextClass;
    customCursor.className = nextClass;
  }

  function tick(now) {
    shelfRafId = 0;
    if (document.hidden) return;

    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    // Spring physics for scroll s towards target T
    const k = isDragging ? 18 : 5.2;
    s += (T - s) * (1 - Math.exp(-k * dt));
    const scrollMoving = Math.abs(T - s) >= 1e-4 || isDragging;
    if (!scrollMoving) {
      s = T;
    }

    const M = shelfBooks.length;
    if (M === 0) return;

    // Smooth custom cursor even across views (only mutate style when moved)
    const dcx = mx - cx;
    const dcy = my - cy;
    const cursorMoving = Math.abs(dcx) > 0.05 || Math.abs(dcy) > 0.05;
    if (cursorMoving) {
      const cFactor = 1 - Math.exp(-16 * dt);
      cx += dcx * cFactor;
      cy += dcy * cFactor;
    } else {
      cx = mx;
      cy = my;
    }
    const nextCursorTf = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0)`;
    if (customCursor && nextCursorTf !== lastCursorTransform) {
      lastCursorTransform = nextCursorTf;
      customCursor.style.transform = nextCursorTf;
    }

    const currentView = document.body.getAttribute('data-view');
    const overlayActive = (
      isOpen ||
      cursorHiddenByOverlay ||
      document.body.classList.contains('drawer-open') ||
      document.body.classList.contains('modal-open') ||
      document.body.classList.contains('sheet-open')
    );

    if (currentView && currentView !== 'home') {
      if (overlayActive) {
        setCursorClass('custom-cursor hidden-cursor');
      } else if (isHoveringInteractive) {
        setCursorClass('custom-cursor state-btn');
      } else {
        setCursorClass('custom-cursor');
      }
      if (cursorMoving) {
        shelfRafId = requestAnimationFrame(tick);
      }
      return;
    }

    // Normalise loops seamlessly modulo shelfBooks length
    if (s > 2 * M) {
      s -= M;
      T -= M;
    } else if (s < M) {
      s += M;
      T += M;
    }

    const centerV = Math.round(s);
    syncShelfWindow(centerV);

    // Active book change detection mapped back to canonical books array index
    const activeShelfIdx = ((centerV % M) + M) % M;
    const currentBook = shelfBooks[activeShelfIdx];
    const mappedBookIdx = currentBook ? books.indexOf(currentBook) : -1;
    if (mappedBookIdx !== -1 && mappedBookIdx !== activeBookIndex) {
      const dir = Math.sign(T - s) || 1;
      activeBookIndex = mappedBookIdx;
      updateMaskedCaption(books[activeBookIndex], dir);
      syncTabWithBook(books[activeBookIndex]);
    }

    // Read cached stage geometry ONLY if invalidated (eliminates per-frame forced reflow)
    if (stageRectDirty) {
      refreshStageMetrics();
    }
    const shelfCenterX = cachedWinWidth / 2;
    const shelfCenterY = cachedStageTop + cachedStageHeight / 2;

    const onCover = (
      isHeroVisible &&
      Math.abs(mx - shelfCenterX) < (0.55 * d) &&
      Math.abs(my - shelfCenterY) < (0.55 * H) &&
      !isOpen &&
      Math.abs(T - s) < 0.35
    );

    const targetTiltY = onCover
      ? ((mx - shelfCenterX) / (0.55 * d)) * 9
      : ((mx - shelfCenterX) / Math.max(1, cachedWinWidth)) * 5;
    const targetTiltX = onCover
      ? -((my - shelfCenterY) / (H * 0.5)) * 6
      : 0;

    const tiltMoving = Math.abs(targetTiltY - tiltY) > 0.01 || Math.abs(targetTiltX - tiltX) > 0.01;
    if (tiltMoving) {
      const tFactor = 1 - Math.exp(-7 * dt);
      tiltY += (targetTiltY - tiltY) * tFactor;
      tiltX += (targetTiltX - tiltX) * tFactor;
    } else {
      tiltY = targetTiltY;
      tiltX = targetTiltX;
    }

    // Custom cursor state update (writes className only on change)
    if (overlayActive) {
      setCursorClass('custom-cursor hidden-cursor');
    } else if (onCover) {
      setCursorClass('custom-cursor state-view');
    } else if (isHoveringInteractive) {
      setCursorClass('custom-cursor state-btn');
    } else if (hoveredTapeObj && Math.abs(hoveredTapeObj.r) > 0.5) {
      setCursorClass('custom-cursor state-spine');
    } else {
      setCursorClass('custom-cursor');
    }

    // Update Floating Play Ring on active cover (once, only when changed)
    if (playRing) {
      const playScale = isOpen ? 0 : smoothstep(Math.max(0, 1 - Math.abs(T - s) * 3));
      const nextPlayTf = `translate(-50%, -50%) scale(${playScale.toFixed(3)})`;
      const nextPlayPtr = playScale > 0.5 ? 'auto' : 'none';
      if (nextPlayTf !== lastPlayTransform) {
        lastPlayTransform = nextPlayTf;
        playRing.style.transform = nextPlayTf;
      }
      if (nextPlayPtr !== lastPlayPointer) {
        lastPlayPointer = nextPlayPtr;
        playRing.style.pointerEvents = nextPlayPtr;
      }
    }

    // Update 3D shelf tapes ONLY if shelf is in view and moving/settling or initial pass
    let liftMoving = false;
    if (isHeroVisible || scrollMoving) {
      const W = cachedStageWidth || cachedWinWidth;
      const totalSmallTapes = 3 * M;
      const liftFactor = 1 - Math.exp(-12 * dt);

      for (let j = 0; j < tapeObjects.length; j++) {
        const tape = tapeObjects[j];
        const v = tape.v;

        let r;
        if (M < SHELF_POOL_SIZE) {
          r = (v - s) % totalSmallTapes;
          if (r > totalSmallTapes / 2) r -= totalSmallTapes;
          if (r < -totalSmallTapes / 2) r += totalSmallTapes;
        } else {
          r = v - s;
        }
        tape.r = r;

        let Br;
        if (Math.abs(r) < 1) {
          Br = (r + Math.sin(Math.PI * r) / Math.PI) / 2;
        } else {
          Br = 0.5 * Math.sign(r);
        }

        const x = r * (ws + gap) + (d - ws + 1.6 * gap) * Br;

        // Culling off-screen tapes
        if (Math.abs(x) > W / 2 + 1.6 * d) {
          if (tape.lastVis !== 'hidden') {
            tape.lastVis = 'hidden';
            tape.el.style.visibility = 'hidden';
          }
          continue;
        }
        if (tape.lastVis !== 'visible') {
          tape.lastVis = 'visible';
          tape.el.style.visibility = 'visible';
        }

        const rawO = Math.max(0, 1 - Math.abs(r));
        const o = smoothstep(rawO);

        if (Math.abs(tape.targetLift - tape.lift) > 0.002) {
          tape.lift += (tape.targetLift - tape.lift) * liftFactor;
          liftMoving = true;
        } else {
          tape.lift = tape.targetLift;
        }

        const rotY = -90 * o + tiltY * o;
        const rotX = tiltX * o;
        const rotZ = -4.5 * o;
        const transZ = o * 0.2 * H;
        const transY = -o * 0.025 * H - tape.lift * 0.045 * H;

        const nextTf = `translate3d(${x.toFixed(1)}px, ${transY.toFixed(1)}px, ${transZ.toFixed(1)}px) rotateZ(${rotZ.toFixed(2)}deg) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
        if (nextTf !== tape.lastTransform) {
          tape.lastTransform = nextTf;
          tape.el.style.transform = nextTf;
        }
        const nextZ = String(Math.round(100 - Math.abs(r) * 4));
        if (nextZ !== tape.lastZ) {
          tape.lastZ = nextZ;
          tape.el.style.zIndex = nextZ;
        }

        const nextSpShade = (o * 0.55).toFixed(2);
        if (nextSpShade !== tape.lastSpShade) {
          tape.lastSpShade = nextSpShade;
          if (tape.spShade) tape.spShade.style.opacity = nextSpShade;
        }
        const nextCvShade = ((1 - o) * 0.5).toFixed(2);
        if (nextCvShade !== tape.lastCvShade) {
          tape.lastCvShade = nextCvShade;
          if (tape.cvShade) tape.cvShade.style.opacity = nextCvShade;
        }
      }
    }

    // Sleep cleanly once settled; wake on next interaction
    if (scrollMoving || cursorMoving || tiltMoving || liftMoving) {
      shelfRafId = requestAnimationFrame(tick);
    }
  }

  // Initial synchronous layout pass on startup so 3D tapes never stack at (0,0) before rAF
  shelfLoopReady = true;
  tick(performance.now());
  wakeShelfLoop();

  // --- 11. PRICE PARSER & TOAST NOTIFICATION ---
  function parsePrice(str) {
    if (typeof str === 'number') return str;
    if (!str) return 0;
    const num = parseInt(String(str).replace(/[^\d]/g, ''), 10);
    return isNaN(num) ? 0 : num;
  }

  function showToast(message) {
    let toast = document.querySelector('.bookloop-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.className = 'bookloop-toast';
      document.body.appendChild(toast);
    }
    toast.innerHTML = `
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#deb05c" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
      <span>${message}</span>
    `;
    toast.classList.add('show');

    clearTimeout(toast.timeout);
    toast.timeout = setTimeout(() => {
      toast.classList.remove('show');
    }, 2400);
  }

  // --- 12. WISHLIST MANAGEMENT (Hybrid: LocalStorage for Guests, Supabase for Logged-In Users) ---
  const STORAGE_WISHLIST = 'bookloop_wishlist';
  let currentWishlistUser = null;
  let activeWishlist = getGuestWishlist();

  function getGuestWishlist() {
    try {
      const raw = localStorage.getItem(STORAGE_WISHLIST);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveGuestWishlist(list) {
    try {
      localStorage.setItem(STORAGE_WISHLIST, JSON.stringify(list));
    } catch (e) {}
  }

  function getWishlist() {
    return activeWishlist;
  }

  function saveWishlist(list) {
    activeWishlist = list;
    if (!currentWishlistUser) {
      saveGuestWishlist(list);
    }
  }

  async function toggleWishlist(bookId) {
    const list = [...activeWishlist];
    const idx = list.indexOf(bookId);
    let added = false;
    if (idx !== -1) {
      list.splice(idx, 1);
      added = false;
    } else {
      list.push(bookId);
      added = true;
    }
    activeWishlist = list;
    updateWishlistUI();
    showToast(added ? 'Saved to Wishlist' : 'Removed from Wishlist');

    if (currentWishlistUser) {
      const client = window.supabaseClient;
      if (client) {
        try {
          if (added) {
            const { error } = await client
              .from('wishlist')
              .insert([{ user_id: currentWishlistUser.id, book_id: bookId }]);
            if (error && error.code !== '23505') {
              console.warn('Supabase wishlist insert warning:', error);
            }
          } else {
            const { error } = await client
              .from('wishlist')
              .delete()
              .eq('user_id', currentWishlistUser.id)
              .eq('book_id', bookId);
            if (error) {
              console.warn('Supabase wishlist delete warning:', error);
            }
          }
        } catch (err) {
          console.error('Supabase wishlist toggle error:', err);
        }
      }
    } else {
      saveGuestWishlist(list);
    }
  }

  async function removeFromWishlist(bookId) {
    activeWishlist = activeWishlist.filter(id => id !== bookId);
    updateWishlistUI();
    showToast('Removed from Wishlist');

    if (currentWishlistUser) {
      const client = window.supabaseClient;
      if (client) {
        try {
          const { error } = await client
            .from('wishlist')
            .delete()
            .eq('user_id', currentWishlistUser.id)
            .eq('book_id', bookId);
          if (error) {
            console.warn('Supabase wishlist remove warning:', error);
          }
        } catch (err) {
          console.error('Supabase wishlist remove error:', err);
        }
      }
    } else {
      saveGuestWishlist(activeWishlist);
    }
  }

  async function clearWishlist() {
    activeWishlist = [];
    updateWishlistUI();
    showToast('Wishlist cleared');

    if (currentWishlistUser) {
      const client = window.supabaseClient;
      if (client) {
        try {
          const { error } = await client
            .from('wishlist')
            .delete()
            .eq('user_id', currentWishlistUser.id);
          if (error) {
            console.warn('Supabase wishlist clear warning:', error);
          }
        } catch (err) {
          console.error('Supabase wishlist clear error:', err);
        }
      }
    } else {
      saveGuestWishlist([]);
    }
  }

  // Sync Supabase wishlist for logged-in user and merge guest items
  async function syncUserWishlistOnLogin(user) {
    if (!user || !user.id) return;
    currentWishlistUser = user;
    const client = window.supabaseClient;
    if (!client) return;

    try {
      const { data, error } = await client
        .from('wishlist')
        .select('book_id')
        .eq('user_id', user.id);

      if (error) {
        console.warn('Supabase wishlist fetch warning:', error);
        return;
      }

      let dbIds = data ? data.map(r => r.book_id).filter(Boolean) : [];
      const guestIds = getGuestWishlist();

      // Merge guest items not in user's DB wishlist without duplicates
      const toMerge = [...new Set(guestIds)].filter(id => !dbIds.includes(id));
      if (toMerge.length > 0) {
        const rows = toMerge.map(id => ({ user_id: user.id, book_id: id }));
        const { error: insertErr } = await client
          .from('wishlist')
          .insert(rows);

        if (!insertErr) {
          dbIds = [...dbIds, ...toMerge];
        } else {
          console.warn('Supabase wishlist merge warning:', insertErr);
        }
      }

      activeWishlist = dbIds;
      updateWishlistUI();
    } catch (err) {
      console.error('Error syncing user wishlist with Supabase:', err);
    }
  }

  // Restore guest wishlist when user logs out
  function syncWishlistOnLogout() {
    currentWishlistUser = null;
    activeWishlist = getGuestWishlist();
    updateWishlistUI();
  }

  let wishlistDrawerDirty = true;
  let wishlistContainerDelegated = false;

  function renderWishlistDrawerBody() {
    const container = document.getElementById('wishlist-items-container');
    if (!container) return;

    if (!wishlistContainerDelegated) {
      wishlistContainerDelegated = true;
      container.addEventListener('click', (e) => {
        const remBtn = e.target.closest('[data-remove-wishlist]');
        if (remBtn) {
          e.stopPropagation();
          removeFromWishlist(remBtn.getAttribute('data-remove-wishlist'));
          return;
        }
        const buyBtn = e.target.closest('[data-wishlist-buy]');
        if (buyBtn) {
          e.stopPropagation();
          addToCart(buyBtn.getAttribute('data-wishlist-buy'), 'buy');
          return;
        }
        const rentBtn = e.target.closest('[data-wishlist-rent]');
        if (rentBtn) {
          e.stopPropagation();
          addToCart(rentBtn.getAttribute('data-wishlist-rent'), 'rent', 1);
        }
      });
    }

    const list = getWishlist();
    if (list.length === 0) {
      container.innerHTML = `
        <div class="drawer-empty-state">
          <div class="drawer-empty-icon">
            <img src="assets/stickers/heart.png" alt="" class="sticker-icon" style="width: 44px; height: 44px; object-fit: contain;" />
          </div>
          <h4 class="drawer-empty-title">Your wishlist is empty</h4>
          <p class="drawer-empty-desc">Tap the heart on any book to save it for later.</p>
        </div>
      `;
      wishlistDrawerDirty = false;
      return;
    }

    const savedBooks = list.map(id => getBookById(id)).filter(Boolean);
    container.innerHTML = savedBooks.map(book => {
      const thumb = book.cover && book.cover.trim() !== '' ? encodeURI(book.cover) : 'assets/covers/midnight-library.jpg';
      return `
      <div class="drawer-item-card" data-book-id="${book.id}">
        <img src="${thumb}" alt="${escapeHtml(book.title)}" class="drawer-item-thumb" loading="lazy" decoding="async" onerror="this.src='assets/covers/midnight-library.jpg';" />
        <div class="drawer-item-info">
          <div class="drawer-item-top">
            <h4 class="drawer-item-title">${escapeHtml(book.title)}</h4>
            <span class="drawer-item-author">By ${escapeHtml(book.author)}</span>
            <div class="drawer-badge-row">
              <span class="drawer-condition-pill">${escapeHtml(book.condition || 'GOOD')}</span>
              <span class="drawer-item-calc">${escapeHtml(book.genre || 'Literature')}</span>
            </div>
          </div>
          <div class="drawer-item-actions">
            <button class="drawer-remove-btn" type="button" data-remove-wishlist="${book.id}">
              <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
              Remove
            </button>
            <div class="drawer-action-split-btns">
              <button class="drawer-mini-btn buy" type="button" data-wishlist-buy="${book.id}">BUY ${escapeHtml(book.buyPrice)}</button>
              <button class="drawer-mini-btn rent" type="button" data-wishlist-rent="${book.id}">RENT ${escapeHtml(book.rentPrice)}</button>
            </div>
          </div>
        </div>
      </div>
    `;
    }).join('');
    wishlistDrawerDirty = false;
  }

  function updateWishlistUI() {
    const list = getWishlist();
    const count = list.length;

    // Header badge
    const headerWishlistBadge = document.getElementById('wishlist-badge');
    if (headerWishlistBadge) {
      headerWishlistBadge.textContent = count;
      headerWishlistBadge.style.display = count > 0 ? 'flex' : 'none';
    }

    // Mobile drawer count
    const mobileWishlistCount = document.getElementById('mobile-wishlist-count');
    if (mobileWishlistCount) {
      mobileWishlistCount.textContent = count;
    }

    // Drawer count chip
    const drawerCountChip = document.getElementById('wishlist-drawer-count');
    if (drawerCountChip) {
      drawerCountChip.textContent = `${count} saved`;
    }

    // Drawer footer visibility
    const wishlistFooter = document.getElementById('wishlist-footer');
    if (wishlistFooter) {
      wishlistFooter.style.display = count > 0 ? 'flex' : 'none';
    }

    // Sync visible card heart icons only when Browse grid is displayed
    if (currentView === 'browse') {
      const browseGridEl = document.getElementById('browse-books-grid');
      if (browseGridEl && browseGridEl.style.display !== 'none' && browseGridEl.children.length > 0) {
        const listSet = new Set(list);
        browseGridEl.querySelectorAll('.book-card').forEach(card => {
          const bookId = card.getAttribute('data-book-id');
          const heartBtn = card.querySelector('.card-wishlist-btn');
          const heartSvgPath = heartBtn ? heartBtn.querySelector('svg path') : null;
          if (heartBtn && bookId) {
            const isSaved = listSet.has(bookId);
            heartBtn.classList.toggle('active', isSaved);
            if (heartSvgPath) heartSvgPath.setAttribute('fill', isSaved ? 'currentColor' : 'none');
          }
        });
      }
    }

    const wd = document.getElementById('wishlist-drawer');
    if (wd && wd.classList.contains('open')) {
      renderWishlistDrawerBody();
    } else {
      wishlistDrawerDirty = true;
    }
  }

  // --- 13. CART MANAGEMENT (localStorage only) ---
  const STORAGE_CART = 'bookloop_cart';

  function getCart() {
    try {
      const raw = localStorage.getItem(STORAGE_CART);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try {
      localStorage.setItem(STORAGE_CART, JSON.stringify(cart));
    } catch (e) {}
  }

  function addToCart(bookId, type = 'buy', weeks = 1) {
    const book = books.find(b => b.id === bookId);
    if (!book) return;

    const cart = getCart();
    const existing = cart.find(i => i.bookId === bookId && i.type === type);

    if (existing) {
      if (type === 'buy') {
        existing.quantity = (existing.quantity || 1) + 1;
      } else {
        existing.quantity = (existing.quantity || 1) + 1;
      }
    } else {
      cart.push({
        id: `${bookId}_${type}_${Date.now()}`,
        bookId: bookId,
        type: type,
        quantity: 1,
        weeks: type === 'rent' ? Math.max(1, Math.min(8, weeks || 1)) : 1
      });
    }

    saveCart(cart);
    updateCartUI();
    showToast('Added to cart');
  }

  function removeFromCart(itemId) {
    const cart = getCart().filter(i => i.id !== itemId);
    saveCart(cart);
    updateCartUI();
    showToast('Removed from cart');
  }

  function updateCartItemQty(itemId, delta) {
    const cart = getCart();
    const item = cart.find(i => i.id === itemId);
    if (item) {
      item.quantity = (item.quantity || 1) + delta;
      if (item.quantity <= 0) {
        removeFromCart(itemId);
        return;
      }
      saveCart(cart);
      updateCartUI();
    }
  }

  function updateCartItemWeeks(itemId, weeks) {
    const cart = getCart();
    const item = cart.find(i => i.id === itemId);
    if (item && item.type === 'rent') {
      item.weeks = Math.max(1, Math.min(8, parseInt(weeks, 10) || 1));
      saveCart(cart);
      updateCartUI();
    }
  }

  function clearCart() {
    saveCart([]);
    updateCartUI();
  }

  let cartDrawerDirty = true;
  let cartContainerDelegated = false;

  function renderCartDrawerBody(cart = getCart()) {
    const cartFooter = document.getElementById('cart-footer');
    const container = document.getElementById('cart-items-container');
    if (!container) return;

    if (!cartContainerDelegated) {
      cartContainerDelegated = true;
      container.addEventListener('change', (e) => {
        const sel = e.target.closest('.rental-weeks-select');
        if (sel) {
          updateCartItemWeeks(sel.getAttribute('data-cart-id'), sel.value);
        }
      });
      container.addEventListener('click', (e) => {
        const minusBtn = e.target.closest('.cart-qty-minus');
        if (minusBtn) {
          e.stopPropagation();
          updateCartItemQty(minusBtn.getAttribute('data-cart-id'), -1);
          return;
        }
        const plusBtn = e.target.closest('.cart-qty-plus');
        if (plusBtn) {
          e.stopPropagation();
          updateCartItemQty(plusBtn.getAttribute('data-cart-id'), 1);
          return;
        }
        const remBtn = e.target.closest('[data-remove-cart]');
        if (remBtn) {
          e.stopPropagation();
          removeFromCart(remBtn.getAttribute('data-remove-cart'));
        }
      });
    }

    if (cart.length === 0) {
      container.innerHTML = `
        <div class="drawer-empty-state">
          <div class="drawer-empty-icon">
            <img src="assets/stickers/cart.png" alt="" class="sticker-icon" style="width: 44px; height: 44px; object-fit: contain;" />
          </div>
          <h4 class="drawer-empty-title">Your bag is empty</h4>
          <p class="drawer-empty-desc">Find books to buy or rent for a few weeks.</p>
        </div>
      `;
      if (cartFooter) cartFooter.style.display = 'none';
      const subtotalEl = document.getElementById('cart-subtotal-val');
      const totalEl = document.getElementById('cart-total-val');
      if (subtotalEl) subtotalEl.textContent = '₹0';
      if (totalEl) totalEl.textContent = '₹0';
      cartDrawerDirty = false;
      return;
    }

    if (cartFooter) cartFooter.style.display = 'flex';
    let grandTotal = 0;

    container.innerHTML = cart.map(item => {
      const book = getBookById(item.bookId) || {
        id: item.bookId,
        title: 'Book Volume',
        author: 'Author',
        buyPrice: '₹299',
        rentPrice: '₹40/week',
        cover: 'assets/covers/midnight-library.jpg',
        condition: 'GOOD'
      };

      const isRent = item.type === 'rent';
      const weeks = isRent ? (item.weeks || 1) : 1;
      const qty = item.quantity || 1;
      let linePrice = 0;
      let calcNote = '';

      if (isRent) {
        const weeklyRate = parsePrice(book.rentPrice);
        linePrice = weeklyRate * weeks * qty;
        calcNote = `₹${weeklyRate}/wk × ${weeks} ${weeks === 1 ? 'wk' : 'wks'}${qty > 1 ? ` × ${qty}` : ''}`;
      } else {
        const unitPrice = parsePrice(book.buyPrice);
        linePrice = unitPrice * qty;
        calcNote = qty > 1 ? `₹${unitPrice} × ${qty}` : `Buy price`;
      }

      grandTotal += linePrice;

      return `
        <div class="drawer-item-card" data-cart-id="${item.id}">
          <img src="${encodeURI(book.cover || 'assets/covers/midnight-library.jpg')}" alt="${escapeHtml(book.title)}" class="drawer-item-thumb" loading="lazy" decoding="async" onerror="this.src='assets/covers/midnight-library.jpg';" />
          <div class="drawer-item-info">
            <div class="drawer-item-top">
              <h4 class="drawer-item-title">${escapeHtml(book.title)}</h4>
              <span class="drawer-item-author">By ${escapeHtml(book.author)}</span>
              <div class="drawer-badge-row">
                <span class="cart-type-pill ${item.type}">${isRent ? 'RENTAL' : 'PURCHASE'}</span>
                <span class="drawer-condition-pill">${escapeHtml(book.condition || 'GOOD')}</span>
              </div>
            </div>

            <div class="drawer-item-controls">
              ${isRent ? `
                <div class="rental-weeks-wrap">
                  <span class="rental-weeks-label">Duration:</span>
                  <select class="rental-weeks-select" data-cart-id="${item.id}">
                    ${[1, 2, 3, 4, 5, 6, 7, 8].map(w => `
                      <option value="${w}" ${w === weeks ? 'selected' : ''}>${w} ${w === 1 ? 'week' : 'weeks'}</option>
                    `).join('')}
                  </select>
                </div>
              ` : `
                <div class="cart-qty-wrap">
                  <button type="button" class="cart-qty-btn cart-qty-minus" data-cart-id="${item.id}" aria-label="Decrease quantity">-</button>
                  <span class="cart-qty-val">${qty}</span>
                  <button type="button" class="cart-qty-btn cart-qty-plus" data-cart-id="${item.id}" aria-label="Increase quantity">+</button>
                </div>
              `}

              <div class="drawer-item-price-block">
                <div class="drawer-item-price">₹${linePrice}</div>
                <div class="drawer-item-calc">${calcNote}</div>
              </div>
            </div>

            <div class="drawer-item-actions">
              <button class="drawer-remove-btn" type="button" data-remove-cart="${item.id}">
                <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
                Remove
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    const subtotalEl = document.getElementById('cart-subtotal-val');
    const totalEl = document.getElementById('cart-total-val');
    if (subtotalEl) subtotalEl.textContent = `₹${grandTotal}`;
    if (totalEl) totalEl.textContent = `₹${grandTotal}`;
    cartDrawerDirty = false;
  }

  function updateCartUI() {
    const cart = getCart();
    const totalCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);

    // Header Cart Badge
    const headerCartBadge = document.getElementById('cart-badge');
    if (headerCartBadge) {
      headerCartBadge.textContent = totalCount;
      headerCartBadge.style.display = totalCount > 0 ? 'flex' : 'none';
    }

    // Drawer count chip
    const cartDrawerCount = document.getElementById('cart-drawer-count');
    if (cartDrawerCount) {
      cartDrawerCount.textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;
    }

    const cd = document.getElementById('cart-drawer');
    if (cd && cd.classList.contains('open')) {
      renderCartDrawerBody(cart);
    } else {
      cartDrawerDirty = true;
    }
  }

  // --- 14. DRAWERS & MODAL OPEN/CLOSE SYSTEM ---
  const wishlistDrawer = document.getElementById('wishlist-drawer');
  const wishlistBackdrop = document.getElementById('wishlist-backdrop');
  const wishlistBtn = document.getElementById('header-wishlist-btn');
  const wishlistCloseBtn = document.getElementById('wishlist-close-btn');
  const wishlistClearBtn = document.getElementById('wishlist-clear-btn');

  const cartDrawer = document.getElementById('cart-drawer');
  const cartBackdrop = document.getElementById('cart-backdrop');
  const cartBtn = document.getElementById('header-cart-btn');
  const cartCloseBtn = document.getElementById('cart-close-btn');

  function openWishlistDrawer() {
    closeCartDrawer();
    closeCheckoutModal();
    if (wishlistDrawerDirty) {
      renderWishlistDrawerBody();
    }
    document.body.classList.add('drawer-open');
    if (customCursor) customCursor.classList.add('hidden-cursor');
    if (wishlistDrawer && wishlistBackdrop) {
      wishlistBackdrop.classList.add('open');
      wishlistDrawer.classList.add('open');
      wishlistDrawer.setAttribute('aria-hidden', 'false');
    }
  }

  function closeWishlistDrawer() {
    document.body.classList.remove('drawer-open');
    if (customCursor) customCursor.classList.remove('hidden-cursor');
    if (wishlistDrawer && wishlistBackdrop) {
      wishlistBackdrop.classList.remove('open');
      wishlistDrawer.classList.remove('open');
      wishlistDrawer.setAttribute('aria-hidden', 'true');
    }
  }

  function openCartDrawer() {
    closeWishlistDrawer();
    closeCheckoutModal();
    if (cartDrawerDirty) {
      renderCartDrawerBody();
    }
    document.body.classList.add('drawer-open');
    if (customCursor) customCursor.classList.add('hidden-cursor');
    if (cartDrawer && cartBackdrop) {
      cartBackdrop.classList.add('open');
      cartDrawer.classList.add('open');
      cartDrawer.setAttribute('aria-hidden', 'false');
    }
  }

  function closeCartDrawer() {
    document.body.classList.remove('drawer-open');
    if (customCursor) customCursor.classList.remove('hidden-cursor');
    if (cartDrawer && cartBackdrop) {
      cartBackdrop.classList.remove('open');
      cartDrawer.classList.remove('open');
      cartDrawer.setAttribute('aria-hidden', 'true');
    }
  }

  if (wishlistBtn) wishlistBtn.addEventListener('click', openWishlistDrawer);
  if (wishlistCloseBtn) wishlistCloseBtn.addEventListener('click', closeWishlistDrawer);
  if (wishlistBackdrop) wishlistBackdrop.addEventListener('click', closeWishlistDrawer);
  if (wishlistClearBtn) wishlistClearBtn.addEventListener('click', clearWishlist);

  if (cartBtn) cartBtn.addEventListener('click', openCartDrawer);
  if (cartCloseBtn) cartCloseBtn.addEventListener('click', closeCartDrawer);
  if (cartBackdrop) cartBackdrop.addEventListener('click', closeCartDrawer);

  // --- 15. CHECKOUT FLOW ---
  const checkoutBackdrop = document.getElementById('checkout-backdrop');
  const checkoutCloseBtn = document.getElementById('checkout-close-btn');
  const checkoutFormView = document.getElementById('checkout-form-view');
  const checkoutSuccessView = document.getElementById('checkout-success-view');
  const checkoutForm = document.getElementById('checkout-form');
  const checkoutSummaryCount = document.getElementById('checkout-summary-count');
  const checkoutSummaryTotal = document.getElementById('checkout-summary-total');
  const btnSuccessClose = document.getElementById('btn-success-close');
  const cartCheckoutBtn = document.getElementById('cart-checkout-btn');

  function openCheckoutModal() {
    const cart = getCart();
    if (cart.length === 0) {
      showToast('Your cart is empty');
      return;
    }
    closeCartDrawer();
    closeWishlistDrawer();

    document.body.classList.add('modal-open');
    if (customCursor) customCursor.classList.add('hidden-cursor');

    if (checkoutFormView) checkoutFormView.style.display = 'block';
    if (checkoutSuccessView) checkoutSuccessView.style.display = 'none';

    // Calculate checkout summary
    const totalCount = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
    let grandTotal = 0;
    cart.forEach(item => {
      const book = books.find(b => b.id === item.bookId);
      if (!book) return;
      if (item.type === 'rent') {
        grandTotal += parsePrice(book.rentPrice) * (item.weeks || 1) * (item.quantity || 1);
      } else {
        grandTotal += parsePrice(book.buyPrice) * (item.quantity || 1);
      }
    });

    if (checkoutSummaryCount) {
      checkoutSummaryCount.textContent = `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`;
    }
    if (checkoutSummaryTotal) {
      checkoutSummaryTotal.textContent = `Total: ₹${grandTotal}`;
    }

    if (checkoutBackdrop) {
      checkoutBackdrop.classList.add('open');
    }
  }

  function closeCheckoutModal() {
    document.body.classList.remove('modal-open');
    if (customCursor) customCursor.classList.remove('hidden-cursor');
    if (checkoutBackdrop) {
      checkoutBackdrop.classList.remove('open');
    }
  }

  if (cartCheckoutBtn) cartCheckoutBtn.addEventListener('click', openCheckoutModal);
  if (checkoutCloseBtn) checkoutCloseBtn.addEventListener('click', closeCheckoutModal);
  if (checkoutBackdrop) {
    checkoutBackdrop.addEventListener('click', (e) => {
      if (e.target === checkoutBackdrop) closeCheckoutModal();
    });
  }
  if (btnSuccessClose) btnSuccessClose.addEventListener('click', closeCheckoutModal);

  if (checkoutForm) {
    checkoutForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('checkout-name')?.value.trim() || 'Reader';
      const phone = document.getElementById('checkout-phone')?.value.trim() || '';
      const address = document.getElementById('checkout-address')?.value.trim() || 'Address';
      const submitBtn = document.getElementById('btn-place-order');

      const cart = getCart();
      if (!cart || cart.length === 0) {
        showToast('Your cart is empty');
        return;
      }

      let grandTotal = 0;
      const itemsSummary = cart.map(item => {
        const book = books.find(b => b.id === item.bookId);
        const title = book ? book.title : 'Volume';
        const author = book ? book.author : '';
        let cost = 0;
        let desc = '';
        if (item.type === 'rent') {
          cost = parsePrice(book?.rentPrice) * (item.weeks || 1) * (item.quantity || 1);
          desc = `${item.weeks || 1} wks rent`;
        } else {
          cost = parsePrice(book?.buyPrice) * (item.quantity || 1);
          desc = `${item.quantity || 1}x purchase`;
        }
        grandTotal += cost;
        return {
          book_id: item.bookId,
          title: title,
          author: author,
          desc: desc,
          cost: cost,
          quantity: item.quantity || 1,
          type: item.type || 'buy',
          weeks: item.type === 'rent' ? (item.weeks || 1) : null,
          recipient: name,
          phone: phone,
          address: address
        };
      });

      // Prevent accidental duplicate submissions
      const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '<span>Place Order</span>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Processing Order...</span>';
      }

      const user = getStoredUser();
      const client = window.supabaseClient;

      try {
        if (user && user.loggedIn && client) {
          // --- Authenticated Checkout: Persist to Supabase ---
          let userId = user.id;
          try {
            const { data: { session } } = await client.auth.getSession();
            if (session?.user?.id) {
              userId = session.user.id;
            }
          } catch (sessionErr) {
            console.warn('Session check warning:', sessionErr);
          }

          if (!userId) {
            showToast('Authentication session not found. Please log in again.');
            return;
          }

          const { data: insertedOrder, error: insertError } = await client
            .from('orders')
            .insert([{
              user_id: userId,
              items: itemsSummary,
              total_amount: grandTotal,
              status: 'Placed'
            }])
            .select()
            .single();

          if (insertError) {
            console.error('Supabase order creation error:', insertError);
            showToast(insertError.message || 'Could not place order. Please try again.');
            return;
          }

          const orderId = insertedOrder.id ? (insertedOrder.id.length > 8 ? insertedOrder.id.slice(0, 8).toUpperCase() : insertedOrder.id) : 'CONFIRMED';
          const orderDate = insertedOrder.created_at
            ? new Date(insertedOrder.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
            : new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

          const successUserMsg = document.getElementById('success-user-msg');
          if (successUserMsg) {
            successUserMsg.textContent = `Thank you, ${name}! Your order #${orderId} has been confirmed and saved to your account.`;
          }

          const successDetailsCard = document.getElementById('success-details-card');
          if (successDetailsCard) {
            successDetailsCard.innerHTML = `
              <div class="success-detail-row">
                <span>Order Number:</span>
                <strong>#${orderId}</strong>
              </div>
              <div class="success-detail-row">
                <span>Date:</span>
                <span>${orderDate}</span>
              </div>
              <div class="success-detail-row">
                <span>Deliver to:</span>
                <span>${escapeHtml(address.slice(0, 36))}${address.length > 36 ? '...' : ''}</span>
              </div>
              <div class="success-items-list">
                ${itemsSummary.map(i => `
                  <div class="success-item-entry">
                    <span>${escapeHtml(i.title)} (${escapeHtml(i.desc)})</span>
                    <strong>₹${escapeHtml(String(i.cost))}</strong>
                  </div>
                `).join('')}
              </div>
              <div class="success-detail-row bold">
                <span>Total Paid (Zero Charge):</span>
                <span>₹${grandTotal}</span>
              </div>
            `;
          }

          if (checkoutFormView) checkoutFormView.style.display = 'none';
          if (checkoutSuccessView) checkoutSuccessView.style.display = 'block';

          // Clear cart only after successful database confirmation
          clearCart();
          checkoutForm.reset();
          showToast('Order placed successfully!');
        } else {
          // --- Guest Demo Checkout: Save to localStorage ---
          const demoId = `GUEST-${Math.floor(100000 + Math.random() * 900000)}`;
          const orderDate = new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

          const successUserMsg = document.getElementById('success-user-msg');
          if (successUserMsg) {
            successUserMsg.textContent = `Thank you, ${name}! Your guest demo order #${demoId} has been confirmed.`;
          }

          const successDetailsCard = document.getElementById('success-details-card');
          if (successDetailsCard) {
            successDetailsCard.innerHTML = `
              <div class="success-detail-row">
                <span>Order Number:</span>
                <strong>#${demoId}</strong>
              </div>
              <div class="success-detail-row">
                <span>Order Type:</span>
                <span style="color: var(--hot-pink); font-weight: 700;">GUEST DEMO ORDER</span>
              </div>
              <div class="success-detail-row">
                <span>Date:</span>
                <span>${orderDate}</span>
              </div>
              <div class="success-detail-row">
                <span>Deliver to:</span>
                <span>${escapeHtml(address.slice(0, 36))}${address.length > 36 ? '...' : ''}</span>
              </div>
              <div class="success-items-list">
                ${itemsSummary.map(i => `
                  <div class="success-item-entry">
                    <span>${escapeHtml(i.title)} (${escapeHtml(i.desc)})</span>
                    <strong>₹${escapeHtml(String(i.cost))}</strong>
                  </div>
                `).join('')}
              </div>
              <div class="success-detail-row bold">
                <span>Total Paid (Zero Charge):</span>
                <span>₹${grandTotal}</span>
              </div>
            `;
          }

          if (checkoutFormView) checkoutFormView.style.display = 'none';
          if (checkoutSuccessView) checkoutSuccessView.style.display = 'block';

          // Persist guest demo order to localStorage
          try {
            const pastOrders = JSON.parse(localStorage.getItem('bookloop_orders') || '[]');
            pastOrders.unshift({
              id: demoId,
              date: orderDate,
              recipient: name,
              phone: phone,
              address: address,
              items: itemsSummary,
              total: grandTotal,
              status: 'Demo Order',
              isGuestDemo: true,
              timestamp: Date.now()
            });
            localStorage.setItem('bookloop_orders', JSON.stringify(pastOrders));
          } catch (err) {
            console.error('Error saving guest demo order:', err);
          }

          // Clear cart only after successful order creation
          clearCart();
          checkoutForm.reset();
          showToast('Guest demo order placed!');
        }
      } catch (err) {
        console.error('Checkout error:', err);
        showToast(err.message || 'An error occurred during checkout');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHtml;
        }
      }
    });
  }

  // Global Escape key to dismiss drawers or modal
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeWishlistDrawer();
      closeCartDrawer();
      closeCheckoutModal();
      closeModal('sell-modal-backdrop');
      closeModal('treasure-modal-backdrop');
      closeModal('auth-modal-backdrop');
      closeModal('orders-modal-backdrop');
      closeModal('info-modal-backdrop');
      closeModal('delete-modal-backdrop');
      if (typeof closeMobileNav === 'function') closeMobileNav();
      if (isOpen) closeDetail();
      document.body.classList.remove('drawer-open', 'modal-open', 'sheet-open');
      if (customCursor) customCursor.classList.remove('hidden-cursor');
    }
  });

  // --- 16. HERO CTA & DETAIL SHEET BUY/RENT CLICKS ---
  if (heroBuyBtn) {
    heroBuyBtn.addEventListener('click', () => {
      const book = books[activeBookIndex];
      if (book) {
        openDetail(false, book);
      }
    });
  }

  if (heroRentBtn) {
    heroRentBtn.addEventListener('click', () => {
      const book = books[activeBookIndex];
      if (book) addToCart(book.id, 'rent', 1);
    });
  }

  if (sheetBuyBtn) {
    sheetBuyBtn.addEventListener('click', () => {
      const book = currentSheetBook || books[activeBookIndex];
      if (book) {
        addToCart(book.id, 'buy');
        closeDetail();
      }
    });
  }

  if (sheetRentBtn) {
    sheetRentBtn.addEventListener('click', () => {
      const book = currentSheetBook || books[activeBookIndex];
      if (book) {
        addToCart(book.id, 'rent', 1);
        closeDetail();
      }
    });
  }

  // Search Buy/Rent toggle
  const searchToggles = document.querySelectorAll('.buy-rent-toggle-btn');
  searchToggles.forEach(btn => {
    btn.addEventListener('click', () => {
      searchToggles.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
    });
  });

  const GENRE_ALIASES = {
    all: 'all',
    'all-genres': 'all',
    fiction: 'fiction',
    'non-fiction': 'non-fiction',
    nonfiction: 'non-fiction',
    educational: 'non-fiction',
    mystery: 'mystery',
    'mystery-thriller': 'mystery',
    'mystery-&-thriller': 'mystery',
    'sci-fi': 'sci-fi',
    scifi: 'sci-fi',
    'science-fiction': 'sci-fi',
    'self-help': 'self-help',
    selfhelp: 'self-help',
    manga: 'manga',
    comics: 'comics',
    fantasy: 'fantasy',
    horror: 'horror',
    romance: 'romance',
    thriller: 'thriller',
    'young-adult': 'young-adult',
    youngadult: 'young-adult',
    classics: 'classics',
    adventure: 'adventure'
  };

  const GENRE_DISPLAY_LABELS = {
    all: 'All Genres',
    fiction: 'Fiction',
    'non-fiction': 'Non-Fiction',
    mystery: 'Mystery',
    'sci-fi': 'Sci-Fi',
    'self-help': 'Self-Help',
    manga: 'Manga',
    comics: 'Comics',
    fantasy: 'Fantasy',
    horror: 'Horror',
    romance: 'Romance',
    thriller: 'Thriller',
    'young-adult': 'Young Adult',
    classics: 'Classics',
    adventure: 'Adventure'
  };

  function normalizeGenreSlug(rawGenre) {
    if (!rawGenre) return 'all';
    const slug = String(rawGenre).trim().toLowerCase().replace(/\s+/g, '-');
    return GENRE_ALIASES[slug] || slug;
  }

  function bookMatchesGenre(book, targetGenre) {
    const g = normalizeGenreSlug(targetGenre);
    if (!g || g === 'all') return true;
    if (normalizeGenreSlug(book.genre) === g) return true;
    if (Array.isArray(book.genres)) {
      return book.genres.some(tag => normalizeGenreSlug(tag) === g);
    }
    return false;
  }

  // Genre aisle 7-tile carousel navigation buttons (Desktop, Tablet & Mobile)
  const genrePrev = document.getElementById('genre-prev');
  const genreNext = document.getElementById('genre-next');
  const genresGrid = document.querySelector('#browse-genres .genres-grid');
  const GENRE_PAGE_SIZE = 7;
  let genreCarouselPage = 0;

  function renderGenreCarouselPage(animate = false) {
    if (!genresGrid) return;
    const cards = Array.from(genresGrid.querySelectorAll('.genre-card'));
    if (!cards.length) return;
    const totalPages = Math.max(1, Math.ceil(cards.length / GENRE_PAGE_SIZE));
    genreCarouselPage = ((genreCarouselPage % totalPages) + totalPages) % totalPages;
    const startIdx = genreCarouselPage * GENRE_PAGE_SIZE;
    const endIdx = startIdx + GENRE_PAGE_SIZE;

    if (animate) {
      genresGrid.classList.remove('is-paging');
      void genresGrid.offsetWidth;
      genresGrid.classList.add('is-paging');
    }

    cards.forEach((card, idx) => {
      const inPage = idx >= startIdx && idx < endIdx;
      card.classList.toggle('genre-card-page-hidden', !inPage);
      card.setAttribute('aria-hidden', inPage ? 'false' : 'true');
      if (inPage) {
        card.classList.add('revealed');
      }
    });

    if (animate && genresGrid.scrollLeft > 0) {
      genresGrid.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }

  renderGenreCarouselPage(false);

  if (genrePrev && genreNext && genresGrid) {
    genrePrev.addEventListener('click', () => {
      genreCarouselPage -= 1;
      renderGenreCarouselPage(true);
    });
    genreNext.addEventListener('click', () => {
      genreCarouselPage += 1;
      renderGenreCarouselPage(true);
    });
  }

  function updateGenreTileCounts() {
    const cacheKey = `${books.length}:${lastSupabaseSignature}`;
    if (genreTileCountsCacheKey === cacheKey) return;
    genreTileCountsCacheKey = cacheKey;

    const counts = Object.create(null);
    for (let i = 0; i < books.length; i++) {
      const b = books[i];
      const seenForBook = new Set();
      const primary = normalizeGenreSlug(b.genre);
      if (primary && primary !== 'all') seenForBook.add(primary);
      if (Array.isArray(b.genres)) {
        for (let k = 0; k < b.genres.length; k++) {
          const g = normalizeGenreSlug(b.genres[k]);
          if (g && g !== 'all') seenForBook.add(g);
        }
      }
      seenForBook.forEach(g => {
        counts[g] = (counts[g] || 0) + 1;
      });
    }

    const cards = document.querySelectorAll('#browse-genres .genre-card');
    cards.forEach(card => {
      const rawGenre = card.getAttribute('data-genre');
      if (!rawGenre) return;
      const slug = normalizeGenreSlug(rawGenre);
      const count = counts[slug] || 0;
      const countEl = card.querySelector('.genre-card-count');
      const nextText = `${count} ${count === 1 ? 'title' : 'titles'}`;
      if (countEl && countEl.textContent !== nextText) {
        countEl.textContent = nextText;
      }
    });
    const counterLabel = document.getElementById('genre-aisles-count-label');
    if (counterLabel && cards.length > 0) {
      counterLabel.textContent = `${cards.length} categories`;
    }
  }
  updateGenreTileCounts();

  // --- 17. DYNAMIC FEATURED BOOKS GRID ("Stories Worth Sharing") ---
  let showAllFeatured = true;
  let activeGridGenre = 'all';
  let activeGridSearch = '';

  function renderFeaturedGrid() {
    const grid = document.getElementById('featured-books-grid');
    if (!grid) return;

    const wishlist = getWishlist();

    // User-submitted listings (always shown first regardless of filters)
    let userListings = books.filter(b => b.isUserListing);

    // All canonical (non-user) books
    let canonicalFeatured = books.filter(b => !b.isUserListing);

    // If user clicked toggle to show only 6 picks (and no genre or search filter is active)
    if (!showAllFeatured && activeGridGenre === 'all' && !activeGridSearch) {
      const featuredIds = ['midnight-library', 'atomic-habits', 'silent-patient', 'ikigai', 'alchemist', 'harry-potter'];
      canonicalFeatured = featuredIds.map(id => books.find(b => b.id === id)).filter(Boolean);
    }

    // Apply genre filter to canonical books
    if (activeGridGenre && activeGridGenre !== 'all') {
      canonicalFeatured = canonicalFeatured.filter(b =>
        Array.isArray(b.genres) && b.genres.includes(activeGridGenre)
      );
    }

    // Apply search filter to both canonical and user listings
    if (activeGridSearch) {
      const q = activeGridSearch.toLowerCase();
      canonicalFeatured = canonicalFeatured.filter(b =>
        (b.title || '').toLowerCase().includes(q) ||
        (b.fullTitle || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q) ||
        (b.genre || '').toLowerCase().includes(q) ||
        (Array.isArray(b.genres) ? b.genres.join(' ') : '').toLowerCase().includes(q)
      );
      userListings = userListings.filter(b =>
        (b.title || '').toLowerCase().includes(q) ||
        (b.author || '').toLowerCase().includes(q)
      );
    }

    const displayBooks = [...userListings, ...canonicalFeatured];

    if (displayBooks.length === 0) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 48px 20px; color: var(--outline); font-family: var(--font-mono); font-size: 14px;">
          No books found matching this filter. Try selecting another genre or clearing the search.
        </div>
      `;
      return;
    }

    grid.innerHTML = displayBooks.map(book => {
      const isSaved = wishlist.includes(book.id);
      const isUser = !!book.isUserListing;
      const accent = book.accentColor || '#deb05c';
      const safeTitle = escapeHtml(book.title);
      const safeAuthor = escapeHtml(book.author);
      const safeBuyPrice = escapeHtml(book.buyPrice);
      const safeRentPrice = escapeHtml(book.rentPrice);
      const safeCondition = escapeHtml(book.condition);
      const safeEdition = escapeHtml(book.edition || 'Paperback Edition');
      const hasRealCover = !!(book.cover && book.cover.trim() !== '');
      const safeCover = hasRealCover ? encodeURI(book.cover) : '';
      return `
        <div class="book-card" data-book-id="${book.id}">
          <div>
            <div class="book-card-cover ${book.coverClass || ''}">
              ${hasRealCover ? `
                <img src="${safeCover}" alt="${safeTitle} cover" class="card-real-cover" loading="lazy" decoding="async" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                <div class="card-fallback-cover" style="display: none;">
              ` : `
                <div class="card-fallback-cover" style="display: flex;">
              `}
                <div class="cover-header-meta">
                  <span class="cover-header-tag" style="color: ${accent};">BOOKLOOP</span>
                  <span style="color: ${accent};">
                    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"></path><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"></path></svg>
                  </span>
                </div>
                <div class="cover-center-motif">
                  <div class="cover-icon-emblem" style="color: ${accent}; border-color: ${accent}66;">
                    ${getBookSvg(book.motif || 'moon-stars', 22)}
                  </div>
                  <h4 class="cover-title" style="font-size: 17px;">${safeTitle}</h4>
                  <p class="cover-author">${safeAuthor}</p>
                </div>
                <div class="cover-footer-meta">
                  <span class="cover-edition-tag">${safeEdition}</span>
                  <span class="cover-price-badge">${safeBuyPrice}</span>
                </div>
              </div>
              <button aria-label="Add to wishlist" class="card-wishlist-btn ${isSaved ? 'active' : ''}" type="button">
                <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
              </button>
            </div>
            <div class="book-card-meta">
              <div class="book-card-meta-row">
                <span>${safeAuthor}</span>
                <div style="display: inline-flex; align-items: center; gap: 6px;">
                  ${isUser ? `
                    <span class="user-listing-tag">Your listing</span>
                    <button class="btn-delete-listing" type="button" data-id="${book.id}" aria-label="Delete listing" title="Delete this listing">
                      <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path><line x1="10" y1="11" x2="10" y2="17"></line><line x1="14" y1="11" x2="14" y2="17"></line></svg>
                    </button>
                  ` : ''}
                  <span class="book-condition-badge">${safeCondition}</span>
                </div>
              </div>
              <h3 class="book-card-title">${safeTitle}</h3>
              <p class="book-card-price">${safeBuyPrice} / ${safeRentPrice}</p>
            </div>
          </div>
          <div class="book-card-actions">
            <button class="btn-card-buy" type="button" data-id="${book.id}">BUY</button>
            <button class="btn-card-rent" type="button" data-id="${book.id}">RENT</button>
          </div>
        </div>
      `;
    }).join('');

    // Attach event listeners for wishlist buttons inside grid
    grid.querySelectorAll('.card-wishlist-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const card = btn.closest('.book-card');
        const bookId = card ? card.getAttribute('data-book-id') : null;
        if (bookId) {
          btn.style.transform = 'scale(1.25)';
          setTimeout(() => btn.style.transform = '', 200);
          toggleWishlist(bookId);
        }
      });
    });

    // Attach event listeners for BUY / RENT buttons inside grid
    grid.querySelectorAll('.btn-card-buy').forEach(button => {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        const bookId = button.getAttribute('data-id');
        addToCart(bookId, 'buy');
      });
    });

    grid.querySelectorAll('.btn-card-rent').forEach(button => {
      button.addEventListener('click', (e) => {
        e.stopPropagation();
        const bookId = button.getAttribute('data-id');
        addToCart(bookId, 'rent', 1);
      });
    });

    // Attach event listeners for delete listing buttons inside grid
    grid.querySelectorAll('.btn-delete-listing').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const bookId = btn.getAttribute('data-id');
        if (bookId) {
          promptDeleteListing(bookId);
        }
      });
    });

    // Clicking a book card opens the detail sheet for that book
    grid.querySelectorAll('.book-card').forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        const bookId = card.getAttribute('data-book-id');
        const targetIdx = books.findIndex(b => b.id === bookId);
        if (targetIdx !== -1) {
          if (targetIdx < 12) {
            jumpToBookIndex(targetIdx);
            setTimeout(() => openDetail(), 350);
          } else {
            openDetail(false, books[targetIdx]);
          }
        }
      });
    });
  }

  // View All toggle
  const viewAllLink = document.querySelector('.view-all-link');
  if (viewAllLink) {
    const span = viewAllLink.querySelector('span');
    if (span) {
      span.textContent = showAllFeatured ? 'Show 6 Picks' : 'View All Active Listings';
    }
    viewAllLink.addEventListener('click', (e) => {
      e.preventDefault();
      showAllFeatured = !showAllFeatured;
      if (span) {
        span.textContent = showAllFeatured ? 'Show 6 Picks' : 'View All Active Listings';
      }
      renderFeaturedGrid();
    });
  }

  // =========================================================================
  // --- 18. GENERAL MODAL INFRASTRUCTURE ---
  // =========================================================================
  function openModal(backdropId) {
    const el = document.getElementById(backdropId);
    if (!el) return;
    el.classList.add('open');
    document.body.classList.add('modal-open');
    if (customCursor) customCursor.classList.add('hidden-cursor');
  }

  function closeModal(backdropId) {
    const el = document.getElementById(backdropId);
    if (!el) return;
    el.classList.remove('open');
    const anyModalOpen = document.querySelector('.modal-backdrop.open, .checkout-modal-backdrop.open');
    if (!anyModalOpen && !document.querySelector('.slide-drawer.open') && !isOpen) {
      document.body.classList.remove('modal-open');
      if (customCursor) customCursor.classList.remove('hidden-cursor');
    }
  }

  // Backdrop click dismiss for all modals
  ['sell-modal-backdrop', 'treasure-modal-backdrop', 'auth-modal-backdrop', 'orders-modal-backdrop', 'info-modal-backdrop', 'delete-modal-backdrop'].forEach(id => {
    const backdrop = document.getElementById(id);
    if (backdrop) {
      backdrop.addEventListener('click', (e) => {
        if (e.target === backdrop) closeModal(id);
      });
    }
  });

  // =========================================================================
  // --- 19. "SELL A BOOK" CONTROLLER (LOCALSTORAGE ONLY) ---
  // =========================================================================
  let uploadedCoverDataUrl = null;
  const sellForm = document.getElementById('sell-book-form');
  const sellSuccessView = document.getElementById('sell-success-view');
  const sellSuccessMsg = document.getElementById('sell-success-msg');
  const sellPhotoInput = document.getElementById('sell-photo-input');
  const photoUploadPlaceholder = document.getElementById('photo-upload-placeholder');
  const photoPreviewWrap = document.getElementById('photo-preview-wrap');
  const sellPreviewImg = document.getElementById('sell-preview-img');
  const btnChangePhoto = document.getElementById('btn-change-photo');
  const photoUploadBox = document.getElementById('photo-upload-box');

  function openSellModal() {
    const user = getStoredUser();
    if (!user || !user.loggedIn) {
      showToast('Please log in or sign up to sell a book');
      showLoginForm();
      openModal('auth-modal-backdrop');
      return;
    }
    if (sellForm) sellForm.style.display = 'block';
    if (sellSuccessView) sellSuccessView.style.display = 'none';
    openModal('sell-modal-backdrop');
  }

  // Photo Upload Preview
  if (photoUploadBox && sellPhotoInput) {
    photoUploadBox.addEventListener('click', (e) => {
      if (e.target !== btnChangePhoto && !e.target.closest('#btn-change-photo')) {
        sellPhotoInput.click();
      }
    });
  }

  if (sellPhotoInput) {
    sellPhotoInput.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) {
        const reader = new FileReader();
        reader.onload = (event) => {
          uploadedCoverDataUrl = event.target.result;
          if (sellPreviewImg) sellPreviewImg.src = uploadedCoverDataUrl;
          if (photoUploadPlaceholder) photoUploadPlaceholder.style.display = 'none';
          if (photoPreviewWrap) photoPreviewWrap.style.display = 'flex';
        };
        reader.readAsDataURL(file);
      }
    });
  }

  if (btnChangePhoto && sellPhotoInput) {
    btnChangePhoto.addEventListener('click', (e) => {
      e.stopPropagation();
      sellPhotoInput.click();
    });
  }

  // Sell form triggers
  const navSellLink = document.getElementById('nav-sell-link');
  const heroSellBtn = document.getElementById('hero-sell-btn');
  const footerSellLink = document.getElementById('footer-sell-link');
  const sellCloseBtn = document.getElementById('sell-close-btn');
  const btnSellDone = document.getElementById('btn-sell-done');

  if (navSellLink) navSellLink.addEventListener('click', (e) => { e.preventDefault(); openSellModal(); });
  if (heroSellBtn) heroSellBtn.addEventListener('click', () => openSellModal());
  if (footerSellLink) footerSellLink.addEventListener('click', (e) => { e.preventDefault(); openSellModal(); });
  if (sellCloseBtn) sellCloseBtn.addEventListener('click', () => closeModal('sell-modal-backdrop'));
  if (btnSellDone) {
    btnSellDone.addEventListener('click', () => {
      closeModal('sell-modal-backdrop');
      document.getElementById('featured-books-grid')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Sell form submission
  if (sellForm) {
    sellForm.addEventListener('submit', async (e) => {
      e.preventDefault();

      const user = getStoredUser();
      const client = window.supabaseClient;
      if (!user || !user.loggedIn) {
        showToast('Please log in or sign up to sell a book');
        closeModal('sell-modal-backdrop');
        showLoginForm();
        openModal('auth-modal-backdrop');
        return;
      }

      const title = document.getElementById('sell-title')?.value.trim();
      const author = document.getElementById('sell-author')?.value.trim();
      const genre = document.getElementById('sell-genre')?.value;
      const condition = document.getElementById('sell-condition')?.value;
      const buyPrice = parseFloat(document.getElementById('sell-buy-price')?.value);
      const rentPrice = parseFloat(document.getElementById('sell-rent-price')?.value);
      const submitBtn = document.getElementById('btn-submit-listing');

      // Validation
      if (!title || !author) {
        showToast('Please provide both book title and author');
        return;
      }
      if (isNaN(buyPrice) || buyPrice <= 0) {
        showToast('Please enter a valid buy price greater than 0');
        return;
      }
      if (isNaN(rentPrice) || rentPrice <= 0) {
        showToast('Please enter a valid weekly rent price greater than 0');
        return;
      }

      // UI Loading state
      const originalBtnHtml = submitBtn ? submitBtn.innerHTML : '<span>List Book</span>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Listing Book...</span>';
      }

      const coverUrl = uploadedCoverDataUrl || 'assets/covers/midnight-library.jpg';

      try {
        let savedDbRecord = null;
        let userId = user.id;

        // Ensure session user ID from Supabase
        if (client) {
          const { data: { session } } = await client.auth.getSession();
          if (session?.user) {
            userId = session.user.id;
          }

          if (!userId) {
            showToast('Authentication session not found. Please log in again.');
            closeModal('sell-modal-backdrop');
            showLoginForm();
            openModal('auth-modal-backdrop');
            return;
          }

          const { data: inserted, error: insertError } = await client
            .from('user_listings')
            .insert([{
              user_id: userId,
              title: title,
              author: author,
              genre: genre,
              condition: condition,
              buy_price: buyPrice,
              rent_price: rentPrice,
              cover_url: coverUrl
            }])
            .select()
            .single();

          if (insertError) {
            console.error('Supabase listing insert error:', insertError);
            showToast(insertError.message || 'Could not save listing to database.');
            return;
          }
          savedDbRecord = inserted;
        }

        const newListing = savedDbRecord ? formatDbListing(savedDbRecord) : {
          id: 'user-' + Date.now(),
          number: '§ USR',
          title: title,
          fullTitle: title,
          author: author,
          authorShort: author.split(' ').pop(),
          genre: genre,
          genres: [genre.toLowerCase()],
          buyPrice: `₹${buyPrice}`,
          rentPrice: `₹${rentPrice}/week`,
          condition: condition,
          edition: 'Paperback Edition',
          pages: '320 pages',
          rating: '5.0 / 5.0 (Reader Listing)',
          synopsis: `Listed by a BookLoop reader in ${condition} condition. Clean pages and solid binding.`,
          quote: 'Read more, spend less, share stories.',
          cover: coverUrl,
          spineColor: '#244C3B',
          spineTextColor: '#faf8f5',
          spineBorderColor: '#deb05c',
          spineTheme: 'spine-theme-1',
          coverClass: 'cover-midnight-library',
          motif: 'magic-crest',
          accentColor: '#deb05c',
          isUserListing: true,
          timestamp: Date.now()
        };

        // Also persist copy to localStorage as cached backup
        try {
          const stored = getUserListings();
          stored.unshift(newListing);
          localStorage.setItem('bookloop_user_listings', JSON.stringify(stored));
        } catch (err) {
          console.warn('LocalStorage listing backup warning:', err);
        }

        // Add to active in-memory catalog
        const existingIdx = books.findIndex(b => b.id === newListing.id || (newListing.dbId && b.dbId === newListing.dbId));
        if (existingIdx !== -1) {
          books[existingIdx] = newListing;
        } else {
          books.unshift(newListing);
        }
        invalidateCatalogueCaches();
        updateGenreTileCounts();

        // Refresh featured grid
        renderFeaturedGrid();

        // Show success view
        if (sellSuccessMsg) {
          sellSuccessMsg.textContent = `"${title}" by ${author} has been added to the BookLoop catalog with a "Your listing" badge.`;
        }
        sellForm.style.display = 'none';
        if (sellSuccessView) sellSuccessView.style.display = 'block';

        // Reset form fields
        sellForm.reset();
        uploadedCoverDataUrl = null;
        if (sellPreviewImg) sellPreviewImg.src = '';
        if (photoPreviewWrap) photoPreviewWrap.style.display = 'none';
        if (photoUploadPlaceholder) photoUploadPlaceholder.style.display = 'flex';

        showToast('Book listed successfully in BookLoop!');
      } catch (err) {
        console.error('Listing submission error:', err);
        showToast(err.message || 'Error occurred while saving listing.');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalBtnHtml;
        }
      }
    });
  }

  // =========================================================================
  // --- 19.1. DELETE LISTINGS CONTROLLER (LOCALSTORAGE ONLY) ---
  // =========================================================================
  let pendingDeleteBookId = null;
  let isDeletingAll = false;

  const deleteModalBackdrop = document.getElementById('delete-modal-backdrop');
  const deleteModalTitle = document.getElementById('delete-modal-title');
  const deleteModalDesc = document.getElementById('delete-modal-desc');
  const btnDeleteCancel = document.getElementById('btn-delete-cancel');
  const btnDeleteConfirm = document.getElementById('btn-delete-confirm');
  const deleteModalCloseBtn = document.getElementById('delete-modal-close-btn');

  function promptDeleteListing(bookId) {
    const book = books.find(b => b.id === bookId);
    pendingDeleteBookId = bookId;
    isDeletingAll = false;
    if (deleteModalTitle) deleteModalTitle.textContent = 'Delete this listing?';
    if (deleteModalDesc) {
      deleteModalDesc.textContent = book
        ? `Are you sure you want to remove "${book.title}" from the BookLoop catalog? This cannot be undone.`
        : 'Are you sure you want to remove this listing from the BookLoop catalog? This cannot be undone.';
    }
    openModal('delete-modal-backdrop');
  }

  function promptDeleteAllListings() {
    const userListings = books.filter(b => b.isUserListing);
    if (userListings.length === 0) {
      showToast('You have no active listings to delete');
      return;
    }
    pendingDeleteBookId = null;
    isDeletingAll = true;
    if (deleteModalTitle) deleteModalTitle.textContent = 'Delete all my listings?';
    if (deleteModalDesc) {
      deleteModalDesc.textContent = `Are you sure you want to remove all ${userListings.length} of your listings from the BookLoop catalog? This will also remove them from your bag and saved books.`;
    }
    openModal('delete-modal-backdrop');
  }

  function cancelDelete() {
    pendingDeleteBookId = null;
    isDeletingAll = false;
    closeModal('delete-modal-backdrop');
  }

  function deleteListing(bookId) {
    const bookIndex = books.findIndex(b => b.id === bookId);
    const bookTitle = bookIndex !== -1 ? books[bookIndex].title : 'Listing';

    // 1. Remove from in-memory books
    if (bookIndex !== -1) {
      books.splice(bookIndex, 1);
      invalidateCatalogueCaches();
      updateGenreTileCounts();
    }

    // 2. Remove from localStorage 'bookloop_user_listings'
    try {
      const stored = getUserListings().filter(b => b.id !== bookId);
      localStorage.setItem('bookloop_user_listings', JSON.stringify(stored));
    } catch (err) {
      console.error('Error updating localStorage user listings:', err);
    }

    // 3. Remove from cart if present
    try {
      const cart = getCart().filter(item => item.bookId !== bookId && item.id !== bookId);
      saveCart(cart);
      updateCartUI();
    } catch (err) {
      console.error('Error removing listing from cart:', err);
    }

    // 4. Remove from wishlist if present
    try {
      removeFromWishlist(bookId);
    } catch (err) {
      console.error('Error removing listing from wishlist:', err);
    }

    // 5. Close detail sheet if open for this book
    if (isOpen && currentSheetBook && currentSheetBook.id === bookId) {
      closeDetail();
    }

    // 6. Immediately re-render the featured grid
    renderFeaturedGrid();

    showToast(`"${bookTitle}" listing deleted`);
  }

  function deleteAllUserListings() {
    const userListingIds = new Set(books.filter(b => b.isUserListing).map(b => b.id));
    const count = userListingIds.size;
    if (count === 0) return;

    // 1. Remove from in-memory books
    for (let i = books.length - 1; i >= 0; i--) {
      if (books[i].isUserListing) {
        books.splice(i, 1);
      }
    }
    invalidateCatalogueCaches();
    updateGenreTileCounts();

    // 2. Clear localStorage user listings
    try {
      localStorage.setItem('bookloop_user_listings', JSON.stringify([]));
    } catch (err) {
      console.error('Error clearing user listings:', err);
    }

    // 3. Remove from cart
    try {
      const cart = getCart().filter(item => !userListingIds.has(item.bookId) && !userListingIds.has(item.id));
      saveCart(cart);
      updateCartUI();
    } catch (err) {
      console.error('Error updating cart:', err);
    }

    // 4. Remove from wishlist
    try {
      userListingIds.forEach(id => removeFromWishlist(id));
    } catch (err) {
      console.error('Error updating wishlist:', err);
    }

    // 5. Close detail sheet if open on a deleted user book
    if (isOpen && currentSheetBook && currentSheetBook.isUserListing) {
      closeDetail();
    }

    // 6. Immediately re-render the featured grid
    renderFeaturedGrid();

    showToast(`Deleted ${count} listing${count > 1 ? 's' : ''}`);
  }

  if (btnDeleteCancel) btnDeleteCancel.addEventListener('click', cancelDelete);
  if (deleteModalCloseBtn) deleteModalCloseBtn.addEventListener('click', cancelDelete);

  if (btnDeleteConfirm) {
    btnDeleteConfirm.addEventListener('click', () => {
      if (isDeletingAll) {
        deleteAllUserListings();
      } else if (pendingDeleteBookId) {
        deleteListing(pendingDeleteBookId);
      }
      cancelDelete();
    });
  }

  // Expose delete functions for testability
  window.promptDeleteListing = promptDeleteListing;
  window.promptDeleteAllListings = promptDeleteAllListings;
  window.deleteListing = deleteListing;
  window.deleteAllUserListings = deleteAllUserListings;

  // =========================================================================
  // --- 20. TREASURE HUNT QUEST CONTROLLER (LOCALSTORAGE ONLY) ---
  // =========================================================================
  const CLUES_DATA = [
    {
      id: 'clue-1',
      code: 'LOOP01',
      title: 'Clue #01: The Old Clock & The Filter Coffee',
      riddle: 'Where cold filter coffee meets yellowed leaves, find shelf 4B behind the vintage clock tower.',
      coords: '12.9716° N, 77.5946° E · Church Street Bangalore',
      points: 150,
      reward: 'Free Bookmark Pack'
    },
    {
      id: 'clue-2',
      code: 'LOOP02',
      title: 'Clue #02: The Attic Beneath the Banyan',
      riddle: 'Beneath the roots of the ancient banyan in the colonial courtyard, look for the spine bound in indigo silk.',
      coords: '9.9656° N, 76.2421° E · Fort Kochi Heritage',
      points: 200,
      reward: '15% Off Your Next Rental'
    },
    {
      id: 'clue-3',
      code: 'LOOP03',
      title: 'Clue #03: The Silver Bookmark at Sunset',
      riddle: 'As the sea breeze rustles the pavement stalls, a hidden alcove keeps the signed memoirs safe.',
      coords: '19.0596° N, 72.8295° E · Bandra Sea Breeze Walk',
      points: 250,
      reward: 'Free Canvas Book Tote'
    }
  ];

  function getKarma() {
    try {
      const k = localStorage.getItem('bookloop_karma');
      return k !== null ? parseInt(k, 10) : 500;
    } catch (e) {
      return 500;
    }
  }

  function setKarma(pts) {
    try {
      localStorage.setItem('bookloop_karma', String(pts));
    } catch (e) {
      console.error(e);
    }
  }

  function getUnlockedClues() {
    try {
      return JSON.parse(localStorage.getItem('bookloop_unlocked_clues') || '[]');
    } catch (e) {
      return [];
    }
  }

  function setUnlockedClues(arr) {
    try {
      localStorage.setItem('bookloop_unlocked_clues', JSON.stringify(arr));
    } catch (e) {
      console.error(e);
    }
  }

  function getKarmaRank(pts) {
    if (pts < 600) return 'Reader';
    if (pts < 850) return 'Active Reader';
    if (pts < 1100) return 'Book Scout';
    return 'Top Scout';
  }

  function renderTreasureHuntUI() {
    const pts = getKarma();
    const karmaPtsVal = document.getElementById('karma-points-val');
    const karmaRankTitle = document.getElementById('karma-rank-title');
    if (karmaPtsVal) karmaPtsVal.textContent = pts;
    if (karmaRankTitle) karmaRankTitle.textContent = getKarmaRank(pts);

    const unlocked = getUnlockedClues();
    const activeClue = CLUES_DATA.find(c => !unlocked.includes(c.id));

    const clueBadge = document.getElementById('clue-badge-status');
    const clueCoords = document.getElementById('clue-coords-text');
    const clueTitle = document.getElementById('clue-title-text');
    const clueRiddle = document.getElementById('clue-riddle-text');

    if (!activeClue) {
      if (clueBadge) {
        clueBadge.textContent = 'HUNT COMPLETE';
        clueBadge.style.background = 'linear-gradient(135deg, #deb05c 0%, #c9933b 100%)';
        clueBadge.style.color = '#1b1c18';
      }
      if (clueCoords) clueCoords.textContent = 'All Clues Found';
      if (clueTitle) clueTitle.textContent = 'You have solved all clues!';
      if (clueRiddle) {
        clueRiddle.innerHTML = '&ldquo;You have unlocked every community drop point across Bangalore, Kochi, and Mumbai. Check back next Saturday for new clues!&rdquo;';
      }
    } else {
      if (clueBadge) {
        clueBadge.textContent = 'CURRENT ACTIVE CLUE';
        clueBadge.style.background = '';
        clueBadge.style.color = '';
      }
      if (clueCoords) clueCoords.textContent = activeClue.coords;
      if (clueTitle) clueTitle.textContent = activeClue.title;
      if (clueRiddle) clueRiddle.innerHTML = `&ldquo;${activeClue.riddle}&rdquo;`;
    }

    // Render Unlocked Clues List
    const cluesList = document.getElementById('unlocked-clues-list');
    if (cluesList) {
      if (unlocked.length === 0) {
        cluesList.innerHTML = `<div class="hunt-item locked"><span>No clues solved yet. Enter demo code LOOP01 or scan QR above!</span></div>`;
      } else {
        cluesList.innerHTML = CLUES_DATA.filter(c => unlocked.includes(c.id)).map(c => `
          <div class="hunt-item unlocked">
            <div style="display: flex; align-items: center; gap: 8px;">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#244C3B" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
              <span>${c.title}</span>
            </div>
            <strong style="color: #244C3B; font-size: 12px;">+${c.points} pts</strong>
          </div>
        `).join('');
      }
    }

    // Render Rewards List
    const rewardsList = document.getElementById('unlocked-rewards-list');
    if (rewardsList) {
      const rewardsThresholds = [
        { pts: 500, title: 'Free Bookmark Pack' },
        { pts: 650, title: '15% Off Your Next Rental' },
        { pts: 850, title: 'Free Canvas Book Tote' },
        { pts: 1100, title: 'Free 1-Month Rental Pass' }
      ];

      rewardsList.innerHTML = rewardsThresholds.map(r => {
        const isUnlocked = pts >= r.pts;
        return `
          <div class="hunt-item ${isUnlocked ? 'unlocked' : 'locked'}">
            <div style="display: flex; align-items: center; gap: 8px;">
              ${isUnlocked
                ? `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#244C3B" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>`
                : `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#999" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`
              }
              <span>${r.title}</span>
            </div>
            <span style="font-size: 11px; font-weight: 600; color: ${isUnlocked ? '#244C3B' : '#888'};">
              ${isUnlocked ? 'CLAIMABLE' : `${r.pts} pts`}
            </span>
          </div>
        `;
      }).join('');
    }
  }

  // Clue Form Submit
  const clueCodeForm = document.getElementById('clue-code-form');
  const clueCodeInput = document.getElementById('clue-code-input');
  const huntFeedbackMsg = document.getElementById('hunt-feedback-msg');

  if (clueCodeForm) {
    clueCodeForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const code = (clueCodeInput?.value || '').trim().toUpperCase();
      if (!code) return;

      const matchedClue = CLUES_DATA.find(c => c.code === code);
      const unlocked = getUnlockedClues();

      if (matchedClue) {
        if (unlocked.includes(matchedClue.id)) {
          if (huntFeedbackMsg) {
            huntFeedbackMsg.style.display = 'block';
            huntFeedbackMsg.style.background = 'rgba(222, 176, 92, 0.15)';
            huntFeedbackMsg.style.borderColor = 'rgba(222, 176, 92, 0.4)';
            huntFeedbackMsg.style.color = '#885117';
            huntFeedbackMsg.textContent = `You have already redeemed code ${code}!`;
          }
        } else {
          unlocked.push(matchedClue.id);
          setUnlockedClues(unlocked);
          const newKarma = getKarma() + matchedClue.points;
          setKarma(newKarma);
          renderTreasureHuntUI();

          if (huntFeedbackMsg) {
            huntFeedbackMsg.style.display = 'block';
            huntFeedbackMsg.style.background = 'rgba(36, 76, 59, 0.12)';
            huntFeedbackMsg.style.borderColor = 'rgba(36, 76, 59, 0.3)';
            huntFeedbackMsg.style.color = '#244C3B';
            huntFeedbackMsg.textContent = `✨ Clue solved! +${matchedClue.points} Karma Points added!`;
          }
          showToast(`+${matchedClue.points} Karma Points earned!`);
          clueCodeForm.reset();
        }
      } else {
        if (huntFeedbackMsg) {
          huntFeedbackMsg.style.display = 'block';
          huntFeedbackMsg.style.background = 'rgba(186, 26, 26, 0.08)';
          huntFeedbackMsg.style.borderColor = 'rgba(186, 26, 26, 0.25)';
          huntFeedbackMsg.style.color = '#ba1a1a';
          huntFeedbackMsg.textContent = `Code "${code}" is invalid. Demo clue codes: LOOP01, LOOP02, LOOP03.`;
        }
      }
    });
  }

  // Scan QR Simulation
  const btnScanQr = document.getElementById('btn-scan-qr');
  const scanBtnLabel = document.getElementById('scan-btn-label');

  if (btnScanQr) {
    btnScanQr.addEventListener('click', () => {
      btnScanQr.disabled = true;
      if (scanBtnLabel) scanBtnLabel.textContent = 'Scanning Book QR...';
      btnScanQr.style.opacity = '0.7';

      setTimeout(() => {
        btnScanQr.disabled = false;
        btnScanQr.style.opacity = '1';
        if (scanBtnLabel) scanBtnLabel.textContent = 'Scan Book QR (Simulate Scan)';

        const unlocked = getUnlockedClues();
        const nextClue = CLUES_DATA.find(c => !unlocked.includes(c.id));

        if (nextClue) {
          unlocked.push(nextClue.id);
          setUnlockedClues(unlocked);
          const newKarma = getKarma() + nextClue.points;
          setKarma(newKarma);
          renderTreasureHuntUI();

          if (huntFeedbackMsg) {
            huntFeedbackMsg.style.display = 'block';
            huntFeedbackMsg.style.background = 'rgba(36, 76, 59, 0.12)';
            huntFeedbackMsg.style.borderColor = 'rgba(36, 76, 59, 0.3)';
            huntFeedbackMsg.style.color = '#244C3B';
            huntFeedbackMsg.textContent = `📸 Verified! You scanned ${nextClue.title}: +${nextClue.points} Karma awarded!`;
          }
          showToast(`QR Code Verified! +${nextClue.points} Karma!`);
        } else {
          // Bonus scan
          const bonusPts = 100;
          setKarma(getKarma() + bonusPts);
          renderTreasureHuntUI();
          if (huntFeedbackMsg) {
            huntFeedbackMsg.style.display = 'block';
            huntFeedbackMsg.style.background = 'rgba(36, 76, 59, 0.12)';
            huntFeedbackMsg.style.borderColor = 'rgba(36, 76, 59, 0.3)';
            huntFeedbackMsg.style.color = '#244C3B';
            huntFeedbackMsg.textContent = `📸 Verified! All current clues already solved. +${bonusPts} Bonus Karma awarded!`;
          }
          showToast(`+${bonusPts} Bonus Karma awarded!`);
        }
      }, 750);
    });
  }

  // Treasure hunt modal triggers
  function openTreasureHuntModal() {
    renderTreasureHuntUI();
    if (huntFeedbackMsg) huntFeedbackMsg.style.display = 'none';
    openModal('treasure-modal-backdrop');
  }

  const btnStartHunt = document.getElementById('btn-start-hunt');
  const navHuntLink = document.getElementById('nav-hunt-link');
  const footerHuntLink = document.getElementById('footer-hunt-link');
  const ticketQrTrigger = document.getElementById('ticket-qr-trigger');
  const treasureCloseBtn = document.getElementById('treasure-close-btn');

  if (btnStartHunt) btnStartHunt.addEventListener('click', openTreasureHuntModal);
  if (navHuntLink) navHuntLink.addEventListener('click', (e) => { e.preventDefault(); openTreasureHuntModal(); });
  if (footerHuntLink) footerHuntLink.addEventListener('click', (e) => { e.preventDefault(); openTreasureHuntModal(); });
  if (ticketQrTrigger) ticketQrTrigger.addEventListener('click', openTreasureHuntModal);
  if (treasureCloseBtn) treasureCloseBtn.addEventListener('click', () => closeModal('treasure-modal-backdrop'));

  // =========================================================================
  // --- 21. AUTHENTICATION (LOG IN & SIGN UP) CONTROLLER (SUPABASE AUTH) ---
  // =========================================================================
  function getStoredUser() {
    try {
      const u = localStorage.getItem('bookloop_user');
      return u ? JSON.parse(u) : null;
    } catch (e) {
      return null;
    }
  }

  function setStoredUser(u) {
    try {
      if (u) localStorage.setItem('bookloop_user', JSON.stringify(u));
      else localStorage.removeItem('bookloop_user');
    } catch (e) {
      console.error(e);
    }
  }

  const headerLoginBtn = document.getElementById('header-login-btn');
  const headerSignupBtn = document.getElementById('header-signup-btn');
  const headerAvatarWrap = document.getElementById('header-avatar-wrap');
  const headerAvatarBtn = document.getElementById('header-avatar-btn');
  const avatarDropdown = document.getElementById('avatar-dropdown');
  const dropdownUserName = document.getElementById('dropdown-user-name');
  const dropdownUserEmail = document.getElementById('dropdown-user-email');

  function updateAuthUI() {
    const user = getStoredUser();
    const mobileUserStatus = document.getElementById('mobile-user-status');
    const mobileAuthActions = document.getElementById('mobile-auth-actions');
    const mobileWishlistCount = document.getElementById('mobile-wishlist-count');
    if (mobileWishlistCount) {
      mobileWishlistCount.textContent = getWishlist().length;
    }

    if (user && user.loggedIn) {
      if (headerLoginBtn) headerLoginBtn.style.display = 'none';
      if (headerSignupBtn) headerSignupBtn.style.display = 'none';
      if (headerAvatarWrap) headerAvatarWrap.style.display = 'block';
      if (headerAvatarBtn) headerAvatarBtn.textContent = user.initial || user.name.charAt(0).toUpperCase();
      if (dropdownUserName) dropdownUserName.textContent = user.name || 'Member Bibliophile';
      if (dropdownUserEmail) dropdownUserEmail.textContent = user.email || 'reader@bookloop.in';

      if (mobileUserStatus) {
        mobileUserStatus.innerHTML = `
          <div class="mobile-user-card">
            <div class="mobile-user-initial">${user.initial || user.name.charAt(0).toUpperCase()}</div>
            <div class="mobile-user-details">
              <span class="mobile-user-name">${user.name || 'Member Bibliophile'}</span>
              <span class="mobile-user-email">${user.email || 'reader@bookloop.in'}</span>
            </div>
          </div>
        `;
      }

      if (mobileAuthActions) {
        mobileAuthActions.innerHTML = `
          <button type="button" class="btn-mobile-auth logout" id="btn-mobile-logout">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
            <span>Log Out</span>
          </button>
        `;
        const mobLogout = document.getElementById('btn-mobile-logout');
        if (mobLogout) {
          mobLogout.addEventListener('click', async () => {
            await handleSignOut();
            if (typeof closeMobileNav === 'function') closeMobileNav();
          });
        }
      }
    } else {
      if (headerLoginBtn) headerLoginBtn.style.display = 'inline-block';
      if (headerSignupBtn) headerSignupBtn.style.display = 'inline-block';
      if (headerAvatarWrap) headerAvatarWrap.style.display = 'none';
      if (avatarDropdown) avatarDropdown.style.display = 'none';

      if (mobileUserStatus) {
        mobileUserStatus.innerHTML = `
          <p style="font-size: 13px; color: var(--on-surface-variant); padding: 4px 6px; line-height: 1.5;">
            Join BookLoop to save wishlists, manage rentals, and track orders.
          </p>
        `;
      }

      if (mobileAuthActions) {
        mobileAuthActions.innerHTML = `
          <button type="button" class="btn-mobile-auth primary" id="btn-mobile-login">Log In</button>
          <button type="button" class="btn-mobile-auth secondary" id="btn-mobile-signup">Create Account</button>
        `;
        const mobLogin = document.getElementById('btn-mobile-login');
        const mobSignup = document.getElementById('btn-mobile-signup');
        if (mobLogin) {
          mobLogin.addEventListener('click', () => {
            if (typeof closeMobileNav === 'function') closeMobileNav();
            showLoginForm();
            openModal('auth-modal-backdrop');
          });
        }
        if (mobSignup) {
          mobSignup.addEventListener('click', () => {
            if (typeof closeMobileNav === 'function') closeMobileNav();
            showSignupForm();
            openModal('auth-modal-backdrop');
          });
        }
      }
    }
  }

  // Helper to fetch user display name from profiles table or user metadata
  async function resolveUserProfile(sbUser) {
    if (!sbUser) return null;
    let displayName = sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || '';
    
    const client = window.supabaseClient;
    if (client) {
      try {
        const { data: profile } = await client
          .from('profiles')
          .select('full_name, name, username')
          .eq('id', sbUser.id)
          .maybeSingle();

        if (profile) {
          displayName = profile.full_name || profile.name || profile.username || displayName;
        }
      } catch (err) {
        console.warn('Profile fetch warning:', err);
      }
    }

    if (!displayName) {
      const emailName = (sbUser.email || 'Reader').split('@')[0].replace(/[._]/g, ' ');
      displayName = emailName.charAt(0).toUpperCase() + emailName.slice(1);
    }

    return {
      id: sbUser.id,
      name: displayName,
      email: sbUser.email,
      initial: displayName.charAt(0).toUpperCase(),
      loggedIn: true
    };
  }

  // Global SignOut
  async function handleSignOut() {
    const client = window.supabaseClient;
    if (client) {
      try {
        await client.auth.signOut();
      } catch (err) {
        console.warn('Supabase signOut error:', err);
      }
    }
    // Clear user cart on logout to prevent guest access to previous user's cart
    clearCart();
    // Clear authenticated user's wishlist and restore guest wishlist
    syncWishlistOnLogout();
    setStoredUser(null);
    updateAuthUI();
    showToast('Logged out successfully');
  }

  // Restore Supabase Session on Load & listen to Auth Changes
  async function initSupabaseAuth() {
    const client = window.supabaseClient;
    if (!client) return;

    // 1. Check for any error captured during early recovery token parsing (e.g. otp_expired)
    const recoveryError = (typeof window.isRecoveryModeActive === 'function' && window.__bookloopRecoveryError) ||
                          sessionStorage.getItem('bookloop_recovery_error');
    if (recoveryError) {
      if (typeof window.clearRecoveryMode === 'function') window.clearRecoveryMode();
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', window.location.origin + window.location.pathname);
      }
      setTimeout(() => {
        showToast(recoveryError);
        showForgotForm();
        openModal('auth-modal-backdrop');
        const forgotMsg = document.getElementById('forgot-msg-container');
        if (forgotMsg) {
          forgotMsg.className = 'auth-status-banner error';
          forgotMsg.textContent = recoveryError;
          forgotMsg.style.display = 'block';
        }
      }, 350);
      return;
    }

    // 2. Check if URL contains password recovery hash/params or early detected flag
    const hash = window.location.hash || '';
    const params = new URLSearchParams(window.location.search);
    const isRecovery = (typeof window.isRecoveryModeActive === 'function' && window.isRecoveryModeActive()) ||
                       hash.includes('type=recovery') ||
                       params.get('type') === 'recovery';

    if (isRecovery) {
      console.log('BookLoop: Active password recovery session detected.');
      sessionStorage.setItem('bookloop_recovery_mode', 'true');
      setTimeout(openResetPasswordModal, 250);
    }

    try {
      const { data: { session } } = await client.auth.getSession();
      if (session?.user) {
        // If in recovery mode, DO NOT treat the user as logged in yet!
        if (sessionStorage.getItem('bookloop_recovery_mode') === 'true') {
          console.log('BookLoop: Recovery session active. Enforcing Set New Password modal.');
          setTimeout(openResetPasswordModal, 150);
        } else {
          const userObj = await resolveUserProfile(session.user);
          setStoredUser(userObj);
          updateAuthUI();
          await syncUserWishlistOnLogin(session.user);
        }
      } else if (!getStoredUser()?.loggedIn) {
        setStoredUser(null);
        updateAuthUI();
        syncWishlistOnLogout();
      }

      client.auth.onAuthStateChange(async (event, newSession) => {
        if (event === 'PASSWORD_RECOVERY') {
          console.log('Supabase PASSWORD_RECOVERY event received');
          sessionStorage.setItem('bookloop_recovery_mode', 'true');
          openResetPasswordModal();
        } else if (event === 'SIGNED_IN' && newSession?.user) {
          // If in recovery mode, enforce the Set New Password modal and do not show normal logged-in state
          if (sessionStorage.getItem('bookloop_recovery_mode') === 'true') {
            console.log('BookLoop: SIGNED_IN during recovery mode. Showing Set New Password modal.');
            openResetPasswordModal();
            return;
          }
          const userObj = await resolveUserProfile(newSession.user);
          setStoredUser(userObj);
          updateAuthUI();
          await syncUserWishlistOnLogin(newSession.user);
        } else if (event === 'SIGNED_OUT') {
          clearCart();
          syncWishlistOnLogout();
          setStoredUser(null);
          updateAuthUI();
        }
      });
    } catch (err) {
      console.warn('Supabase getSession warning:', err);
    }
  }

  initSupabaseAuth();

  // Auth modal tabs & forms
  const tabLoginBtn = document.getElementById('tab-login-btn');
  const tabSignupBtn = document.getElementById('tab-signup-btn');
  const loginForm = document.getElementById('login-form');
  const signupForm = document.getElementById('signup-form');
  const forgotForm = document.getElementById('forgot-form');
  const authTabsBar = document.getElementById('auth-tabs-bar');
  const authModalPill = document.getElementById('auth-modal-pill');
  const authModalTitle = document.getElementById('auth-modal-title');
  const linkForgotPassword = document.getElementById('link-forgot-password');
  const switchFromForgotToLogin = document.getElementById('switch-from-forgot-to-login');
  const switchToSignup = document.getElementById('switch-to-signup');
  const switchToLogin = document.getElementById('switch-to-login');
  const authCloseBtn = document.getElementById('auth-close-btn');

  // Reset Password Modal elements
  const resetPasswordBackdrop = document.getElementById('reset-password-backdrop');
  const resetPasswordForm = document.getElementById('reset-password-form');
  const resetCloseBtn = document.getElementById('reset-close-btn');
  const resetMsgContainer = document.getElementById('reset-msg-container');
  const resetSuccessBox = document.getElementById('reset-success-box');
  const btnResetDoneLogin = document.getElementById('btn-reset-done-login');

  function showLoginForm() {
    if (tabLoginBtn) tabLoginBtn.classList.add('active');
    if (tabSignupBtn) tabSignupBtn.classList.remove('active');
    if (loginForm) loginForm.style.display = 'flex';
    if (signupForm) signupForm.style.display = 'none';
    if (forgotForm) forgotForm.style.display = 'none';
    if (authTabsBar) authTabsBar.style.display = 'flex';
    if (authModalPill) authModalPill.textContent = 'ACCOUNT';
    if (authModalTitle) authModalTitle.textContent = 'Welcome to BookLoop';
    const forgotMsg = document.getElementById('forgot-msg-container');
    if (forgotMsg) forgotMsg.style.display = 'none';
  }

  function showSignupForm() {
    if (tabSignupBtn) tabSignupBtn.classList.add('active');
    if (tabLoginBtn) tabLoginBtn.classList.remove('active');
    if (signupForm) signupForm.style.display = 'flex';
    if (loginForm) loginForm.style.display = 'none';
    if (forgotForm) forgotForm.style.display = 'none';
    if (authTabsBar) authTabsBar.style.display = 'flex';
    if (authModalPill) authModalPill.textContent = 'ACCOUNT';
    if (authModalTitle) authModalTitle.textContent = 'Welcome to BookLoop';
    const forgotMsg = document.getElementById('forgot-msg-container');
    if (forgotMsg) forgotMsg.style.display = 'none';
  }

  function showForgotForm() {
    if (loginForm) loginForm.style.display = 'none';
    if (signupForm) signupForm.style.display = 'none';
    if (forgotForm) {
      forgotForm.style.display = 'flex';
      const forgotEmail = document.getElementById('forgot-email');
      const loginEmail = document.getElementById('login-email');
      if (forgotEmail && loginEmail && loginEmail.value) {
        forgotEmail.value = loginEmail.value;
      }
    }
    if (authTabsBar) authTabsBar.style.display = 'none';
    if (authModalPill) authModalPill.textContent = 'RECOVERY';
    if (authModalTitle) authModalTitle.textContent = 'Reset Password';
    const forgotMsg = document.getElementById('forgot-msg-container');
    if (forgotMsg) forgotMsg.style.display = 'none';
  }

  function openResetPasswordModal() {
    closeModal('auth-modal-backdrop');
    if (resetPasswordForm) {
      resetPasswordForm.style.display = 'flex';
      resetPasswordForm.reset();
    }
    if (resetSuccessBox) resetSuccessBox.style.display = 'none';
    if (resetMsgContainer) resetMsgContainer.style.display = 'none';
    openModal('reset-password-backdrop');
  }

  window.openResetPasswordModal = openResetPasswordModal;
  window.showForgotForm = showForgotForm;
  window.showLoginForm = showLoginForm;
  window.showSignupForm = showSignupForm;

  if (tabLoginBtn) tabLoginBtn.addEventListener('click', showLoginForm);
  if (tabSignupBtn) tabSignupBtn.addEventListener('click', showSignupForm);
  if (linkForgotPassword) linkForgotPassword.addEventListener('click', (e) => { e.preventDefault(); showForgotForm(); });
  if (switchFromForgotToLogin) switchFromForgotToLogin.addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });
  if (switchToSignup) switchToSignup.addEventListener('click', (e) => { e.preventDefault(); showSignupForm(); });
  if (switchToLogin) switchToLogin.addEventListener('click', (e) => { e.preventDefault(); showLoginForm(); });

  if (resetCloseBtn) {
    resetCloseBtn.addEventListener('click', async () => {
      closeModal('reset-password-backdrop');
      if (typeof window.isRecoveryModeActive === 'function' && window.isRecoveryModeActive()) {
        if (typeof window.clearRecoveryMode === 'function') window.clearRecoveryMode();
        if (window.supabaseClient) {
          try { await window.supabaseClient.auth.signOut(); } catch (e) {}
        }
        setStoredUser(null);
        updateAuthUI();
      }
    });
  }

  if (btnResetDoneLogin) {
    btnResetDoneLogin.addEventListener('click', () => {
      closeModal('reset-password-backdrop');
      if (typeof window.clearRecoveryMode === 'function') window.clearRecoveryMode();
      showLoginForm();
      openModal('auth-modal-backdrop');
    });
  }

  // Handle Forgot Password Submit
  if (forgotForm) {
    forgotForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('forgot-email')?.value.trim();
      const submitBtn = document.getElementById('btn-forgot-submit');
      const msgBox = document.getElementById('forgot-msg-container');

      if (!email) {
        showToast('Please enter your email address');
        return;
      }

      const client = window.supabaseClient;
      if (!client) {
        showToast('Supabase client not initialized');
        return;
      }

      const originalText = submitBtn ? submitBtn.innerHTML : '<span>Send Reset Link</span>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Sending Link...</span>';
      }

      try {
        // Construct recovery redirect URL dynamically for localhost and Netlify production
        const redirectTo = window.location.origin + window.location.pathname;
        const { error } = await client.auth.resetPasswordForEmail(email, {
          redirectTo: redirectTo
        });

        if (error) {
          console.warn('Supabase resetPasswordForEmail warning:', error);
          if (error.status === 429) {
            showToast('Too many requests. Please wait a moment before trying again.');
          }
        }

        // Always display clear confirmation message
        if (msgBox) {
          msgBox.className = 'auth-status-banner success';
          msgBox.textContent = 'If an account exists with this email, a password reset link has been sent.';
          msgBox.style.display = 'block';
        }
        showToast('Password reset link sent to your email');
      } catch (err) {
        console.error('Password reset error:', err);
        if (msgBox) {
          msgBox.className = 'auth-status-banner success';
          msgBox.textContent = 'If an account exists with this email, a password reset link has been sent.';
          msgBox.style.display = 'block';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalText;
        }
      }
    });
  }

  // Handle Reset Password Form Submit (updateUser)
  if (resetPasswordForm) {
    resetPasswordForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const newPassword = document.getElementById('reset-new-password')?.value;
      const confirmPassword = document.getElementById('reset-confirm-password')?.value;
      const submitBtn = document.getElementById('btn-reset-password-submit');
      const msgBox = document.getElementById('reset-msg-container');

      if (!newPassword || newPassword.length < 6) {
        if (msgBox) {
          msgBox.className = 'auth-status-banner error';
          msgBox.textContent = 'Password must be at least 6 characters.';
          msgBox.style.display = 'block';
        }
        showToast('Password must be at least 6 characters');
        return;
      }

      if (newPassword !== confirmPassword) {
        if (msgBox) {
          msgBox.className = 'auth-status-banner error';
          msgBox.textContent = 'Passwords do not match. Please re-enter.';
          msgBox.style.display = 'block';
        }
        showToast('Passwords do not match');
        return;
      }

      const client = window.supabaseClient;
      if (!client) {
        showToast('Supabase client not initialized');
        return;
      }

      const originalText = submitBtn ? submitBtn.innerHTML : '<span>Save New Password</span>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Updating Password...</span>';
      }

      try {
        const { data, error } = await client.auth.updateUser({
          password: newPassword
        });

        if (error) {
          if (msgBox) {
            msgBox.className = 'auth-status-banner error';
            msgBox.textContent = error.message || 'Failed to update password. Session may have expired.';
            msgBox.style.display = 'block';
          }
          showToast(error.message || 'Failed to update password');
          return;
        }

        // Clean up recovery mode flag and URL tokens without reloading
        if (typeof window.clearRecoveryMode === 'function') {
          window.clearRecoveryMode();
        } else {
          sessionStorage.removeItem('bookloop_recovery_mode');
        }

        if (window.history && window.history.replaceState) {
          const cleanUrl = window.location.origin + window.location.pathname;
          window.history.replaceState(null, '', cleanUrl);
        }

        if (resetPasswordForm) resetPasswordForm.style.display = 'none';
        if (resetSuccessBox) resetSuccessBox.style.display = 'block';
        showToast('Password updated successfully!');

        if (data?.user) {
          const userObj = await resolveUserProfile(data.user);
          setStoredUser(userObj);
          updateAuthUI();
        }
      } catch (err) {
        console.error('Update password error:', err);
        if (msgBox) {
          msgBox.className = 'auth-status-banner error';
          msgBox.textContent = err.message || 'An error occurred while updating your password.';
          msgBox.style.display = 'block';
        }
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalText;
        }
      }
    });
  }

  if (headerLoginBtn) {
    headerLoginBtn.addEventListener('click', () => {
      showLoginForm();
      openModal('auth-modal-backdrop');
    });
  }

  if (headerSignupBtn) {
    headerSignupBtn.addEventListener('click', () => {
      showSignupForm();
      openModal('auth-modal-backdrop');
    });
  }

  const btnCommunityJoin = document.getElementById('btn-community-join');
  if (btnCommunityJoin) {
    btnCommunityJoin.addEventListener('click', () => {
      showSignupForm();
      openModal('auth-modal-backdrop');
    });
  }

  if (authCloseBtn) authCloseBtn.addEventListener('click', () => closeModal('auth-modal-backdrop'));

  // Handle Login Submit with Supabase Auth
  if (loginForm) {
    loginForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('login-email')?.value.trim();
      const password = document.getElementById('login-password')?.value;
      const submitBtn = document.getElementById('btn-login-submit');

      if (!email || !password) {
        showToast('Please provide your email and password');
        return;
      }

      const client = window.supabaseClient;
      if (!client) {
        showToast('Supabase client not initialized');
        return;
      }

      // UI Loading State
      const originalText = submitBtn ? submitBtn.innerHTML : '<span>Log In</span>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Logging in...</span>';
      }

      try {
        const { data, error } = await client.auth.signInWithPassword({
          email: email,
          password: password
        });

        if (error) {
          showToast(error.message || 'Login failed. Please check your credentials.');
          return;
        }

        const userObj = await resolveUserProfile(data.user);
        setStoredUser(userObj);
        updateAuthUI();
        await syncUserWishlistOnLogin(data.user);
        closeModal('auth-modal-backdrop');
        loginForm.reset();
        showToast(`Welcome back, ${userObj.name}!`);
      } catch (err) {
        console.error('Supabase login error:', err);
        showToast(err.message || 'Network error during login');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalText;
        }
      }
    });
  }

  // Handle Signup Submit with Supabase Auth
  if (signupForm) {
    signupForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('signup-name')?.value.trim();
      const email = document.getElementById('signup-email')?.value.trim();
      const password = document.getElementById('signup-password')?.value;
      const submitBtn = document.getElementById('btn-signup-submit');

      if (!name || !email || !password || password.length < 6) {
        showToast('Please fill all fields (password min. 6 characters)');
        return;
      }

      const client = window.supabaseClient;
      if (!client) {
        showToast('Supabase client not initialized');
        return;
      }

      // UI Loading State
      const originalText = submitBtn ? submitBtn.innerHTML : '<span>Create Account</span>';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.innerHTML = '<span>Creating Account...</span>';
      }

      try {
        const { data, error } = await client.auth.signUp({
          email: email,
          password: password,
          options: {
            data: {
              full_name: name,
              name: name
            }
          }
        });

        if (error) {
          showToast(error.message || 'Registration failed.');
          return;
        }

        // Check if email confirmation is required or session was created
        if (data.session && data.user) {
          const userObj = await resolveUserProfile(data.user);
          setStoredUser(userObj);
          updateAuthUI();
          await syncUserWishlistOnLogin(data.user);
          closeModal('auth-modal-backdrop');
          signupForm.reset();
          showToast(`Account created! Welcome to BookLoop, ${name}.`);
        } else if (data.user) {
          closeModal('auth-modal-backdrop');
          signupForm.reset();
          showToast('Account created! Please check your email to confirm registration.');
        }
      } catch (err) {
        console.error('Supabase signup error:', err);
        showToast(err.message || 'Network error during registration');
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.innerHTML = originalText;
        }
      }
    });
  }

  // Avatar Dropdown Toggle & Outside Click
  if (headerAvatarBtn) {
    headerAvatarBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (avatarDropdown) {
        avatarDropdown.style.display = avatarDropdown.style.display === 'block' ? 'none' : 'block';
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (avatarDropdown && !avatarDropdown.contains(e.target) && e.target !== headerAvatarBtn) {
      avatarDropdown.style.display = 'none';
    }
  });

  // Avatar Dropdown Actions
  const dropdownWishlistBtn = document.getElementById('dropdown-wishlist-btn');
  const dropdownOrdersBtn = document.getElementById('dropdown-orders-btn');
  const dropdownHuntBtn = document.getElementById('dropdown-hunt-btn');
  const dropdownDeleteAllBtn = document.getElementById('dropdown-delete-all-listings-btn');
  const dropdownLogoutBtn = document.getElementById('dropdown-logout-btn');

  if (dropdownWishlistBtn) {
    dropdownWishlistBtn.addEventListener('click', () => {
      if (avatarDropdown) avatarDropdown.style.display = 'none';
      openWishlistDrawer();
    });
  }

  if (dropdownOrdersBtn) {
    dropdownOrdersBtn.addEventListener('click', () => {
      if (avatarDropdown) avatarDropdown.style.display = 'none';
      renderOrdersModal();
      openModal('orders-modal-backdrop');
    });
  }

  if (dropdownHuntBtn) {
    dropdownHuntBtn.addEventListener('click', () => {
      if (avatarDropdown) avatarDropdown.style.display = 'none';
      openTreasureHuntModal();
    });
  }

  if (dropdownDeleteAllBtn) {
    dropdownDeleteAllBtn.addEventListener('click', () => {
      if (avatarDropdown) avatarDropdown.style.display = 'none';
      promptDeleteAllListings();
    });
  }

  if (dropdownLogoutBtn) {
    dropdownLogoutBtn.addEventListener('click', async () => {
      if (avatarDropdown) avatarDropdown.style.display = 'none';
      await handleSignOut();
    });
  }

  // =========================================================================
  // --- 22. MY ORDERS MODAL CONTROLLER (SUPABASE + GUEST DEMO) ---
  // =========================================================================
  const ordersCloseBtn = document.getElementById('orders-close-btn');
  if (ordersCloseBtn) ordersCloseBtn.addEventListener('click', () => closeModal('orders-modal-backdrop'));

  async function renderOrdersModal() {
    const listContainer = document.getElementById('orders-list-container');
    if (!listContainer) return;

    const user = getStoredUser();
    const client = window.supabaseClient;

    if (user && user.loggedIn && client) {
      // 1. Authenticated User: Fetch user's orders from Supabase
      listContainer.innerHTML = `
        <div class="orders-empty-state" style="padding: 40px 20px;">
          <svg style="animation: spin 1.2s linear infinite;" viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="var(--forest-green)" stroke-width="2">
            <circle cx="12" cy="12" r="10" stroke-dasharray="32" stroke-linecap="round"></circle>
          </svg>
          <h4>Loading your orders...</h4>
          <p style="font-size: 12px; color: var(--outline);">Connecting to BookLoop secure database</p>
        </div>
      `;

      try {
        const { data, error } = await client
          .from('orders')
          .select('*')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false });

        if (error) {
          console.error('Supabase fetch orders error:', error);
          listContainer.innerHTML = `
            <div class="orders-empty-state">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#ba1a1a" stroke-width="1.5"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
              <h4>Could not load orders</h4>
              <p style="font-size: 13px; color: var(--outline);">${escapeHtml(error.message || 'Please check your connection and try again.')}</p>
            </div>
          `;
          return;
        }

        if (!data || data.length === 0) {
          listContainer.innerHTML = `
            <div class="orders-empty-state">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--forest-green)" stroke-width="1.5"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
              <h4>No Orders or Active Rentals</h4>
              <p>You haven't ordered any books yet. Explore our collection to start reading.</p>
              <button class="btn-modal-submit" id="btn-orders-explore" type="button" style="width: auto; padding: 10px 24px; margin-top: 14px;">Explore Books</button>
            </div>
          `;
          document.getElementById('btn-orders-explore')?.addEventListener('click', () => {
            closeModal('orders-modal-backdrop');
            document.getElementById('featured-books-grid')?.scrollIntoView({ behavior: 'smooth' });
          });
          return;
        }

        listContainer.innerHTML = data.map(ord => {
          const orderDate = ord.created_at
            ? new Date(ord.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
            : 'Recent Order';
          const items = Array.isArray(ord.items) ? ord.items : [];
          const orderIdShort = ord.id ? (ord.id.length > 8 ? ord.id.slice(0, 8).toUpperCase() : ord.id) : 'ORDER';
          const recipientName = items[0]?.recipient || user.name || 'Reader';
          const dest = items[0]?.address || 'Confirmed Delivery Address';
          const statusText = ord.status || 'Placed';

          return `
            <div class="order-card">
              <div class="order-card-header">
                <div>
                  <span class="order-id">#${escapeHtml(orderIdShort)}</span>
                  <span class="order-date" style="margin-left: 8px; color: var(--outline); font-size: 12px;">${escapeHtml(orderDate)}</span>
                </div>
                <span class="order-status-badge" style="font-size: 10px; font-weight: 800; padding: 3px 10px; border-radius: 9999px; background: rgba(36, 76, 59, 0.12); color: var(--forest-green); letter-spacing: 0.06em;">${escapeHtml(statusText.toUpperCase())}</span>
              </div>
              <div class="order-items-list" style="display: flex; flex-direction: column; gap: 6px; padding: 10px 0;">
                ${items.map(item => `
                  <div class="order-item-row" style="display: flex; justify-content: space-between; font-size: 13px;">
                    <span><strong>${escapeHtml(item.title || 'Book Volume')}</strong> ${item.desc ? `(${escapeHtml(item.desc)})` : ''}</span>
                    <span style="font-weight: 600;">₹${escapeHtml(String(item.cost || '0'))}</span>
                  </div>
                `).join('')}
              </div>
              <div class="order-card-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed var(--border-light); padding-top: 8px; font-size: 12px;">
                <span class="order-dest" style="color: var(--outline);">Delivering to: ${escapeHtml(recipientName)}, ${escapeHtml(dest.slice(0, 32))}${dest.length > 32 ? '...' : ''}</span>
                <span class="order-total-val" style="font-weight: 800; font-size: 13px; color: var(--on-surface);">Total: ₹${escapeHtml(String(ord.total_amount || '0'))}</span>
              </div>
            </div>
          `;
        }).join('');
      } catch (err) {
        console.error('Error in renderOrdersModal:', err);
        listContainer.innerHTML = `
          <div class="orders-empty-state">
            <h4>Error Loading Orders</h4>
            <p style="font-size: 13px; color: var(--outline);">${escapeHtml(err.message || 'An unexpected error occurred.')}</p>
          </div>
        `;
      }
    } else {
      // 2. Guest User: Load demo orders from localStorage
      let orders = [];
      try {
        orders = JSON.parse(localStorage.getItem('bookloop_orders') || '[]');
      } catch (e) {
        orders = [];
      }

      if (orders.length === 0) {
        listContainer.innerHTML = `
          <div class="orders-empty-state">
            <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="var(--forest-green)" stroke-width="1.5"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>
            <h4>No Orders or Active Rentals</h4>
            <p>You haven't ordered any books yet. Explore our collection to start reading.</p>
            <button class="btn-modal-submit" id="btn-orders-explore" type="button" style="width: auto; padding: 10px 24px; margin-top: 14px;">Explore Books</button>
          </div>
        `;
        document.getElementById('btn-orders-explore')?.addEventListener('click', () => {
          closeModal('orders-modal-backdrop');
          document.getElementById('featured-books-grid')?.scrollIntoView({ behavior: 'smooth' });
        });
        return;
      }

      listContainer.innerHTML = `
        <div style="font-size: 12px; background: rgba(255, 42, 133, 0.08); border: 1px dashed var(--hot-pink); border-radius: 8px; padding: 9px 14px; margin-bottom: 14px; color: var(--on-surface); display: flex; justify-content: space-between; align-items: center;">
          <span>Showing local guest demo orders. <a href="#" id="guest-order-login-link" style="color: var(--hot-pink); font-weight: 700; text-decoration: underline;">Log In</a> to save and track orders in your cloud account.</span>
        </div>
        ${orders.map(ord => {
          const items = Array.isArray(ord.items) ? ord.items : [];
          return `
            <div class="order-card">
              <div class="order-card-header">
                <div>
                  <span class="order-id">#${escapeHtml(ord.id || 'DEMO')}</span>
                  <span class="order-date" style="margin-left: 8px; color: var(--outline); font-size: 12px;">${escapeHtml(ord.date || '')}</span>
                </div>
                <span class="order-status-badge" style="font-size: 10px; font-weight: 800; padding: 3px 10px; border-radius: 9999px; background: rgba(255, 42, 133, 0.12); color: var(--hot-pink); letter-spacing: 0.06em;">DEMO ORDER</span>
              </div>
              <div class="order-items-list" style="display: flex; flex-direction: column; gap: 6px; padding: 10px 0;">
                ${items.map(item => `
                  <div class="order-item-row" style="display: flex; justify-content: space-between; font-size: 13px;">
                    <span><strong>${escapeHtml(item.title || 'Volume')}</strong> ${item.desc ? `(${escapeHtml(item.desc)})` : ''}</span>
                    <span style="font-weight: 600;">₹${escapeHtml(String(item.cost || '0'))}</span>
                  </div>
                `).join('')}
              </div>
              <div class="order-card-footer" style="display: flex; justify-content: space-between; align-items: center; border-top: 1px dashed var(--border-light); padding-top: 8px; font-size: 12px;">
                <span class="order-dest" style="color: var(--outline);">Delivering to: ${escapeHtml(ord.recipient || 'Guest')}, ${escapeHtml((ord.address || '').slice(0, 32))}${(ord.address || '').length > 32 ? '...' : ''}</span>
                <span class="order-total-val" style="font-weight: 800; font-size: 13px; color: var(--on-surface);">Total: ₹${escapeHtml(String(ord.total || '0'))}</span>
              </div>
            </div>
          `;
        }).join('')}
      `;

      document.getElementById('guest-order-login-link')?.addEventListener('click', (e) => {
        e.preventDefault();
        closeModal('orders-modal-backdrop');
        showLoginForm();
        openModal('auth-modal-backdrop');
      });
    }
  }

  // =========================================================================
  // --- 23. NEWSLETTER SUBSCRIBE (LOCALSTORAGE ONLY) ---
  // =========================================================================
  const newsletterForm = document.getElementById('newsletter-form');
  const newsletterEmail = document.getElementById('newsletter-email');
  const newsletterThankyou = document.getElementById('newsletter-thankyou');

  if (newsletterForm) {
    newsletterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = newsletterEmail?.value.trim();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      if (!email || !emailRegex.test(email)) {
        showToast('Please enter a valid email address');
        return;
      }

      try {
        const list = JSON.parse(localStorage.getItem('bookloop_newsletter') || '[]');
        if (!list.includes(email)) {
          list.push(email);
          localStorage.setItem('bookloop_newsletter', JSON.stringify(list));
        }
      } catch (err) {
        console.error(err);
      }

      newsletterForm.style.display = 'none';
      if (newsletterThankyou) newsletterThankyou.style.display = 'flex';
      showToast('Subscribed to the newsletter!');
    });
  }

  // =========================================================================
  // --- 24. EDITORIAL INFO MODAL & NO DEAD LINKS ---
  // =========================================================================
  const INFO_ARTICLES = {
    antiquarian: {
      pill: 'RARE FINDS',
      title: 'Rare & Vintage Books',
      body: `
        <p>Find collectible first prints, vintage classics, and out-of-print titles listed by collectors and readers across India.</p>
        <p>Sellers upload real photos of book covers, corners, and pages so you can inspect the exact condition before ordering.</p>
        <p>Have an old classic or hardbound volume to pass on? List it in under 60 seconds with zero listing fees.</p>
      `
    },
    salon: {
      pill: 'MEETUPS',
      title: 'Reading Clubs & Meetups',
      body: `
        <p>We organize casual reading sessions and student meetups across Bangalore, Mumbai, Pune, and Delhi.</p>
        <p>Meet other readers, swap book recommendations over chai or coffee, and borrow books directly from each other.</p>
        <p>Check the community board on the first Sunday of each month for meetup locations and upcoming book picks.</p>
      `
    },
    exchange: {
      pill: 'SWAP',
      title: 'Book Exchange',
      body: `
        <p>The BookLoop Exchange lets readers swap finished novels and course textbooks directly.</p>
        <p>List the books you have finished, browse what other readers near you are offering, and trade directly without middlemen.</p>
        <p>Keep your shelf fresh, save money, and make sure good books never sit idle.</p>
      `
    },
    spotlights: {
      pill: 'FEATURED',
      title: 'Bestsellers & Recommendations',
      body: `
        <p>Explore popular titles and community favorites recommended by students and readers across India.</p>
        <p>From competitive exam prep and tech guides to best-selling fiction and memoirs, see what people are reading right now.</p>
        <p>Finished a great book? Share your review to help fellow readers pick their next read.</p>
      `
    },
    privacy: {
      pill: 'PRIVACY',
      title: 'Privacy Policy',
      body: `
        <p>At BookLoop, we keep your personal data simple and private. We only collect what is needed to process your orders and listings.</p>
        <p>We never sell your contact info to data brokers. Your wishlist, cart items, and karma points are stored locally in your own browser.</p>
        <p>Delivery addresses and phone numbers are used solely for shipping and courier handoff.</p>
      `
    },
    terms: {
      pill: 'TERMS',
      title: 'Terms of Rental & Sale',
      body: `
        <p>Rent books for 1 to 8 weeks. Need extra time to finish reading? Simply extend your rental at your regular weekly rate.</p>
        <p>Please take good care of borrowed books. Avoid dog-earing pages, pencil markings, and liquid spills so the next student can enjoy them too.</p>
        <p>Doorstep courier pickups are scheduled when your rental period ends.</p>
      `
    },
    standards: {
      pill: 'QUALITY',
      title: 'Condition Standards',
      body: `
        <p>Every book on BookLoop is graded using our 4 simple condition levels:</p>
        <ul style="margin-left: 20px; margin-top: 10px; line-height: 1.8; color: var(--on-surface);">
          <li><strong>LIKE NEW:</strong> Crisp cover, clean unmarked pages, tight binding. Looks unread.</li>
          <li><strong>VERY GOOD:</strong> Minor shelf wear, clean interior, intact spine with no heavy creases.</li>
          <li><strong>GOOD:</strong> Light normal reading wear, possible mild tanning or neat owner name, solid readable copy.</li>
          <li><strong>VINTAGE:</strong> Older or collectible copies with normal age wear, fully intact and readable.</li>
        </ul>
      `
    }
  };

  const infoModalPill = document.getElementById('info-modal-pill');
  const infoModalTitle = document.getElementById('info-modal-title');
  const infoModalContent = document.getElementById('info-modal-content');
  const infoCloseBtn = document.getElementById('info-close-btn');
  const btnInfoDismiss = document.getElementById('btn-info-dismiss');

  function openInfoModal(key) {
    const article = INFO_ARTICLES[key] || {
      pill: 'ABOUT',
      title: 'About BookLoop',
      body: '<p>Buy, rent and resell second-hand books. Read more, spend less, share stories.</p>'
    };

    if (infoModalPill) infoModalPill.textContent = article.pill;
    if (infoModalTitle) infoModalTitle.textContent = article.title;
    if (infoModalContent) infoModalContent.innerHTML = article.body;

    openModal('info-modal-backdrop');
  }

  if (infoCloseBtn) infoCloseBtn.addEventListener('click', () => closeModal('info-modal-backdrop'));
  if (btnInfoDismiss) btnInfoDismiss.addEventListener('click', () => closeModal('info-modal-backdrop'));

  // Wire all [data-info] links
  document.querySelectorAll('[data-info]').forEach(el => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      const key = el.getAttribute('data-info');
      if (key) openInfoModal(key);
    });
  });

  // =========================================================================
  // --- 24b. VIEW SWITCHING SYSTEM (Home / Browse Books) ---
  // =========================================================================
  const navHomeLink    = document.getElementById('nav-home-link');
  const navBrowseLink  = document.getElementById('nav-browse-link') || document.getElementById('nav-explore-link');
  const navSearchLink  = document.getElementById('nav-search-link');
  const navExploreLink = document.getElementById('nav-explore-link');
  const footerCuratedLink = document.getElementById('footer-curated-link');
  const footerRentalLink  = document.getElementById('footer-rental-link');
  const headerSearchBtn   = document.getElementById('header-search-btn');
  const brandLogos        = document.querySelectorAll('.brand-logo');

  // Navigation link collections
  const allNavLinks = [
    document.getElementById('nav-home-link'),
    document.getElementById('nav-browse-link') || document.getElementById('nav-explore-link'),
  ];
  const allMobileNavLinks = [
    document.getElementById('mobile-nav-home'),
    document.getElementById('mobile-nav-browse') || document.getElementById('mobile-nav-explore'),
  ];

  let currentView = 'home';
  let activeBrowseQuery = '';
  let activeBrowseGenre = 'all';

  function setNavActive(viewName) {
    const idx = (viewName === 'home') ? 0 : 1;
    allNavLinks.forEach((el, i) => {
      if (!el) return;
      el.classList.toggle('active', i === idx);
    });
    allMobileNavLinks.forEach((el, i) => {
      if (!el) return;
      el.classList.toggle('active', i === idx);
    });
  }

  // Force manual scroll restoration to prevent browser from restoring past positions
  if ('scrollRestoration' in history) {
    try {
      history.scrollRestoration = 'manual';
    } catch (_) {}
  }

  function scrollToPageTop() {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }

  function buildBrowseHash(genreSlug = activeBrowseGenre) {
    const g = normalizeGenreSlug(genreSlug);
    return (g && g !== 'all') ? `#browse?genre=${encodeURIComponent(g)}` : '#browse';
  }

  function parseViewHash(rawHash = window.location.hash) {
    const clean = String(rawHash || '').replace(/^#/, '');
    if (!clean) return { view: 'home', genre: null };
    const [rawPath, rawQuery] = clean.split('?');
    const parts = rawPath.split('/').filter(Boolean);
    let view = (parts[0] || 'home').toLowerCase();
    if (view === 'search' || view === 'explore') view = 'browse';

    let genre = null;
    if (rawQuery) {
      const params = new URLSearchParams(rawQuery);
      const qGenre = params.get('genre');
      if (qGenre) genre = normalizeGenreSlug(qGenre);
    } else if (view === 'browse' && parts[1]) {
      genre = normalizeGenreSlug(parts[1]);
    }
    return { view, genre };
  }

  let currentQuestionIndex = 0;
  let blinkTimeoutId = null;
  let bubbleTimeoutId = null;
  let podCycleState = 'VISIBLE'; // 'VISIBLE' | 'HIDDEN'
  let podCycleTimeRemaining = 60000;
  let podCycleStartedAt = Date.now();
  let isPodCycleRunning = false;

  const browseChipNodes = Array.from(document.querySelectorAll('.browse-genre-chip, .search-genre-chip'));

  function syncBrowseChips(genreSlug = activeBrowseGenre) {
    const g = normalizeGenreSlug(genreSlug);
    if (lastSyncedChipSlug === g) return;
    lastSyncedChipSlug = g;
    for (let i = 0; i < browseChipNodes.length; i++) {
      const c = browseChipNodes[i];
      const chipGenre = normalizeGenreSlug(c.getAttribute('data-genre') || 'all');
      c.classList.toggle('active', chipGenre === g);
    }
  }

  function getBooksForGenre(genreSlug) {
    const g = normalizeGenreSlug(genreSlug || 'all');
    if (genreBooksCache.has(g)) return genreBooksCache.get(g);
    const list = (g === 'all') ? books : books.filter(b => bookMatchesGenre(b, g));
    genreBooksCache.set(g, list);
    return list;
  }

  function switchView(viewName, updateHistory = true, explicitGenre = null) {
    // Normalise legacy 'search' and 'explore' views into unified 'browse'
    if (viewName === 'search' || viewName === 'explore') viewName = 'browse';
    if (viewName !== 'home' && viewName !== 'browse') viewName = 'home';

    if (explicitGenre !== null && explicitGenre !== undefined) {
      activeBrowseGenre = normalizeGenreSlug(explicitGenre);
    } else {
      activeBrowseGenre = normalizeGenreSlug(activeBrowseGenre);
    }

    const viewChanged = currentView !== viewName;
    currentView = viewName;
    if (viewChanged || document.body.getAttribute('data-view') !== viewName) {
      document.body.setAttribute('data-view', viewName);
    }
    setNavActive(viewName);
    stageRectDirty = true;
    wakeShelfLoop();

    if (window.scrollY > 0) {
      scrollToPageTop();
    }

    if (updateHistory) {
      const nextHash = (viewName === 'browse') ? buildBrowseHash(activeBrowseGenre) : '#home';
      history.pushState({ view: viewName, genre: activeBrowseGenre }, '', nextHash);
    }

    if (viewName === 'browse') {
      if (typeof pausePodCycle === 'function') pausePodCycle();
      syncBrowseChips(activeBrowseGenre);
      renderBrowseBooks();
    } else {
      if (window.driftWallController) {
        window.driftWallController.pause();
      }
      if (typeof resumePodCycle === 'function') resumePodCycle();
    }
  }

  function navigateToBrowse({ genre = 'all', query = undefined, updateHistory = true } = {}) {
    activeBrowseGenre = normalizeGenreSlug(genre);
    if (query !== undefined) {
      activeBrowseQuery = String(query || '').trim();
      const inputEl = document.getElementById('browse-search-input') || document.getElementById('dedicated-search-input');
      const clearEl = document.getElementById('browse-search-clear-btn') || document.getElementById('search-clear-btn');
      if (inputEl && inputEl.value !== activeBrowseQuery) inputEl.value = activeBrowseQuery;
      if (clearEl) clearEl.style.display = activeBrowseQuery ? 'inline-flex' : 'none';
    }
    syncBrowseChips(activeBrowseGenre);
    switchView('browse', updateHistory, activeBrowseGenre);
  }

  // Handle browser back/forward
  window.addEventListener('popstate', (e) => {
    const parsed = parseViewHash(window.location.hash);
    const view = (e.state && e.state.view) ? e.state.view : parsed.view;
    const genre = (e.state && e.state.genre) ? e.state.genre : parsed.genre;
    switchView(view, false, genre);
  });

  // Initial load: read hash
  (function initViewFromHash() {
    const { view, genre } = parseViewHash(window.location.hash);
    if (view === 'browse' || view === 'home') {
      switchView(view, false, genre);
    } else {
      document.body.setAttribute('data-view', 'home');
      setNavActive('home');
      scrollToPageTop();
    }
  })();

  // =========================================================================
  // --- 24c. COMBINED BROWSE BOOKS VIEW LOGIC ---
  // =========================================================================

  function formatGenreLabel(g) {
    const slug = normalizeGenreSlug(g);
    return GENRE_DISPLAY_LABELS[slug] || slug.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  // Setup ONE delegated click handler on #browse-books-grid instead of attaching 800+ per-card listeners every render
  let browseGridDelegatedEl = null;
  function ensureBrowseGridDelegation(grid) {
    if (!grid || browseGridDelegatedEl === grid) return;
    browseGridDelegatedEl = grid;
    grid.addEventListener('click', (e) => {
      const wishBtn = e.target.closest('.card-wishlist-btn');
      if (wishBtn) {
        e.stopPropagation();
        const card = wishBtn.closest('.book-card');
        const id = card?.getAttribute('data-book-id');
        if (id) {
          toggleWishlist(id);
          const nowSaved = getWishlist().includes(id);
          wishBtn.classList.toggle('active', nowSaved);
          const svg = wishBtn.querySelector('svg');
          if (svg) svg.setAttribute('fill', nowSaved ? 'currentColor' : 'none');
        }
        return;
      }

      const buyBtn = e.target.closest('.btn-card-buy');
      if (buyBtn) {
        e.stopPropagation();
        addToCart(buyBtn.getAttribute('data-id'), 'buy');
        return;
      }

      const rentBtn = e.target.closest('.btn-card-rent');
      if (rentBtn) {
        e.stopPropagation();
        addToCart(rentBtn.getAttribute('data-id'), 'rent', 1);
        return;
      }

      const card = e.target.closest('.book-card');
      if (card && !e.target.closest('button')) {
        const bookId = card.getAttribute('data-book-id');
        const targetBook = getBookById(bookId);
        if (targetBook) {
          openDetail(false, targetBook);
        }
      }
    });
  }

  function renderBrowseBooks() {
    const grid = document.getElementById('browse-books-grid') || document.getElementById('search-results-grid') || document.getElementById('featured-books-grid');
    const emptyState = document.getElementById('browse-empty-state') || document.getElementById('search-empty-state');
    const countText = document.getElementById('browse-count-text') || document.getElementById('search-count-text');
    if (!grid) return;

    ensureBrowseGridDelegation(grid);

    const wishlistSet = new Set(getWishlist());
    const q = activeBrowseQuery.toLowerCase().trim();
    const genre = normalizeGenreSlug(activeBrowseGenre || 'all');
    syncBrowseChips(genre);

    // DriftWall Toggle: When no search & genre='all', display DriftWall and skip hidden 211-card DOM work
    const isDefaultBrowse = (!q && (genre === 'all' || !genre));
    const driftContainer = document.getElementById('drift-wall-container');
    if (driftContainer) {
      if (isDefaultBrowse) {
        driftContainer.style.display = 'block';
        if (window.driftWallController) {
          window.driftWallController.resume();
        }
        grid.style.display = 'none';
        if (emptyState) emptyState.style.display = 'none';
        if (countText && countText.parentElement) {
          countText.parentElement.style.display = 'none';
        }
        return;
      } else {
        driftContainer.style.display = 'none';
        if (window.driftWallController) {
          window.driftWallController.pause();
        }
        grid.style.display = 'grid';
        if (countText && countText.parentElement) {
          countText.parentElement.style.display = 'flex';
        }
      }
    }

    const genrePool = getBooksForGenre(genre);
    const results = !q ? genrePool : genrePool.filter(b => (
      (b.title      || '').toLowerCase().includes(q) ||
      (b.fullTitle  || '').toLowerCase().includes(q) ||
      (b.author     || '').toLowerCase().includes(q) ||
      (b.genre      || '').toLowerCase().includes(q) ||
      (Array.isArray(b.genres) ? b.genres.join(' ') : '').toLowerCase().includes(q)
    ));

    // Update count feedback
    if (countText) {
      if (!q && genre === 'all') {
        countText.textContent = `Showing all ${results.length} catalogue volumes`;
      } else if (!q) {
        countText.textContent = `Showing ${results.length} ${formatGenreLabel(genre)} volume${results.length === 1 ? '' : 's'}`;
      } else {
        const genreContext = (genre !== 'all') ? ` in ${formatGenreLabel(genre)}` : '';
        countText.textContent = `Found ${results.length} volume${results.length === 1 ? '' : 's'} matching "${activeBrowseQuery}"${genreContext}`;
      }
    }

    if (results.length === 0) {
      lastRenderedBrowseKey = '';
      grid.innerHTML = '';
      if (emptyState) emptyState.style.display = 'flex';
      const emptyDesc = document.getElementById('browse-empty-desc') || document.getElementById('search-empty-desc');
      if (emptyDesc) {
        emptyDesc.textContent = q
          ? `We couldn't find any books matching "${activeBrowseQuery}". Try checking the spelling or selecting another genre filter.`
          : `No books currently found for ${formatGenreLabel(genre)}. Try selecting another genre filter.`;
      }
      return;
    }

    if (emptyState) emptyState.style.display = 'none';

    const nextBrowseKey = `${genre}::${q}::${books.length}`;
    if (lastRenderedBrowseKey === nextBrowseKey && grid.children.length === results.length) {
      // Already rendered for this exact filter — only sync wishlist hearts cleanly
      grid.querySelectorAll('.book-card').forEach(card => {
        const id = card.getAttribute('data-book-id');
        const btn = card.querySelector('.card-wishlist-btn');
        if (!btn) return;
        const saved = wishlistSet.has(id);
        btn.classList.toggle('active', saved);
        const path = btn.querySelector('svg path');
        if (path) path.setAttribute('fill', saved ? 'currentColor' : 'none');
      });
      return;
    }
    lastRenderedBrowseKey = nextBrowseKey;

    const htmlChunks = new Array(results.length);
    for (let idx = 0; idx < results.length; idx++) {
      const book = results[idx];
      const isSaved = wishlistSet.has(book.id);
      const accent = book.accentColor || '#deb05c';
      const safeTitle = escapeHtml(book.title);
      const safeAuthor = escapeHtml(book.author);
      const safeBuyPrice = escapeHtml(book.buyPrice);
      const safeRentPrice = escapeHtml(book.rentPrice);
      const safeCondition = escapeHtml(book.condition);
      const safeEdition = escapeHtml(book.edition || 'Paperback Edition');
      const hasRealCover = !!(book.cover && book.cover.trim() !== '');
      const safeCover = hasRealCover ? encodeURI(book.cover) : '';
      const loadAttr = idx < 8 ? 'eager' : 'lazy';
      const prioAttr = idx < 4 ? ' fetchpriority="high"' : '';

      htmlChunks[idx] = `
        <div class="book-card" data-book-id="${book.id}">
          <div>
            <div class="book-card-cover ${book.coverClass || ''}">
              ${hasRealCover ? `
                <img src="${safeCover}" alt="${safeTitle} cover" class="card-real-cover" loading="${loadAttr}" decoding="async"${prioAttr} onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';" />
                <div class="card-fallback-cover" style="display: none;">
                  <div class="cover-center-motif">
                    <h4 class="cover-title" style="font-size: 17px;">${safeTitle}</h4>
                    <p class="cover-author">${safeAuthor}</p>
                  </div>
                </div>
              ` : `
                <div class="card-fallback-cover" style="display: flex;">
                  <div class="cover-header-meta">
                    <span class="cover-header-tag" style="color: ${accent};">BOOKLOOP</span>
                  </div>
                  <div class="cover-center-motif">
                    <h4 class="cover-title" style="font-size: 17px;">${safeTitle}</h4>
                    <p class="cover-author">${safeAuthor}</p>
                  </div>
                  <div class="cover-footer-meta">
                    <span class="cover-edition-tag">${safeEdition}</span>
                    <span class="cover-price-badge">${safeBuyPrice}</span>
                  </div>
                </div>
              `}
              <button aria-label="Add to wishlist" class="card-wishlist-btn ${isSaved ? 'active' : ''}" type="button">
                <svg viewBox="0 0 24 24" fill="${isSaved ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>
              </button>
            </div>
            <div class="book-card-meta">
              <div class="book-card-meta-row">
                <span>${safeAuthor}</span>
                <span class="book-condition-badge">${safeCondition}</span>
              </div>
              <h3 class="book-card-title">${safeTitle}</h3>
              <p class="book-card-price">${safeBuyPrice} <span style="opacity:0.4;font-size:11px;">/</span> ${safeRentPrice}</p>
            </div>
          </div>
          <div class="book-card-actions">
            <button class="btn-card-buy" data-id="${book.id}" type="button">BUY</button>
            <button class="btn-card-rent" data-id="${book.id}" type="button">RENT</button>
          </div>
        </div>
      `;
    }
    grid.innerHTML = htmlChunks.join('');
  }

  // Backward-compatibility aliases for existing calls throughout script
  function renderFeaturedGrid() {
    renderBrowseBooks();
  }
  function renderSearchResults() {
    renderBrowseBooks();
  }

  // Wire search input & buttons
  const browseSearchInput = document.getElementById('browse-search-input') || document.getElementById('dedicated-search-input');
  const browseSearchClear = document.getElementById('browse-search-clear-btn') || document.getElementById('search-clear-btn');
  const browseSearchSubmit = document.getElementById('browse-search-submit-btn') || document.getElementById('dedicated-search-submit-btn');
  const browseResetBtn    = document.getElementById('browse-reset-btn') || document.getElementById('search-reset-btn');

  let browseSearchDebounce = 0;
  if (browseSearchInput) {
    browseSearchInput.addEventListener('input', () => {
      activeBrowseQuery = browseSearchInput.value.trim();
      if (browseSearchClear) browseSearchClear.style.display = activeBrowseQuery ? 'inline-flex' : 'none';
      clearTimeout(browseSearchDebounce);
      browseSearchDebounce = setTimeout(renderBrowseBooks, 140);
    });
    browseSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        clearTimeout(browseSearchDebounce);
        renderBrowseBooks();
      }
    });
  }

  if (browseSearchClear) {
    browseSearchClear.addEventListener('click', () => {
      clearTimeout(browseSearchDebounce);
      activeBrowseQuery = '';
      if (browseSearchInput) browseSearchInput.value = '';
      browseSearchClear.style.display = 'none';
      renderBrowseBooks();
    });
  }

  if (browseSearchSubmit) {
    browseSearchSubmit.addEventListener('click', () => {
      clearTimeout(browseSearchDebounce);
      if (browseSearchInput) activeBrowseQuery = browseSearchInput.value.trim();
      renderBrowseBooks();
    });
  }

  if (browseResetBtn) {
    browseResetBtn.addEventListener('click', () => {
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  // Wire genre filter chips in Browse Books view
  document.querySelectorAll('.browse-genre-chip, .search-genre-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      activeBrowseGenre = normalizeGenreSlug(chip.getAttribute('data-genre') || 'all');
      syncBrowseChips(activeBrowseGenre);
      if (currentView === 'browse') {
        history.replaceState({ view: 'browse', genre: activeBrowseGenre }, '', buildBrowseHash(activeBrowseGenre));
      }
      renderBrowseBooks();
    });
  });

  // Wire Home Browse-by-Genre Tiles & Marquee via shared navigation logic
  document.querySelectorAll('.genre-card, .genre-marquee-item').forEach(card => {
    card.addEventListener('click', () => {
      const g = card.getAttribute('data-genre');
      if (!g) return;
      navigateToBrowse({ genre: g, query: '' });
    });
  });

  // =========================================================================
  // --- 24d. NAV LINK CLICK LISTENERS ---
  // =========================================================================
  if (navHomeLink) {
    navHomeLink.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('home');
    });
  }

  if (navBrowseLink) {
    navBrowseLink.addEventListener('click', (e) => {
      e.preventDefault();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  if (navSearchLink) {
    navSearchLink.addEventListener('click', (e) => {
      e.preventDefault();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  if (navExploreLink) {
    navExploreLink.addEventListener('click', (e) => {
      e.preventDefault();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  brandLogos.forEach(logo => {
    logo.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('home');
    });
  });

  if (footerCuratedLink) {
    footerCuratedLink.addEventListener('click', (e) => {
      e.preventDefault();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  if (footerRentalLink) {
    footerRentalLink.addEventListener('click', (e) => {
      e.preventDefault();
      switchView('home');
      setTimeout(() => {
        document.getElementById('shelf-container')?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    });
  }

  if (headerSearchBtn) {
    headerSearchBtn.addEventListener('click', () => {
      navigateToBrowse({ genre: 'all', query: '' });
      setTimeout(() => {
        const input = document.getElementById('browse-search-input') || document.getElementById('dedicated-search-input');
        if (input) input.focus();
      }, 150);
    });
  }

  // Hero "Browse Books" CTA → Browse view
  const heroBrowseCta = document.getElementById('hero-browse-cta') || document.getElementById('hero-explore-cta');
  if (heroBrowseCta) {
    heroBrowseCta.addEventListener('click', (e) => {
      e.preventDefault();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  // =========================================================================
  // --- 25. MOBILE NAVIGATION DRAWER CONTROLLER ---
  // =========================================================================
  const hamburgerBtn = document.getElementById('hamburger-btn');
  const mobileNavDrawer = document.getElementById('mobile-nav-drawer');
  const mobileNavBackdrop = document.getElementById('mobile-nav-backdrop');
  const mobileNavClose = document.getElementById('mobile-nav-close');

  function openMobileNav() {
    if (mobileNavDrawer) mobileNavDrawer.classList.add('open');
    if (mobileNavBackdrop) mobileNavBackdrop.classList.add('open');
    document.body.classList.add('drawer-open');
    if (hamburgerBtn) hamburgerBtn.setAttribute('aria-expanded', 'true');
    if (customCursor) customCursor.classList.add('hidden-cursor');
  }

  function closeMobileNav() {
    if (mobileNavDrawer) mobileNavDrawer.classList.remove('open');
    if (mobileNavBackdrop) mobileNavBackdrop.classList.remove('open');
    if (hamburgerBtn) hamburgerBtn.setAttribute('aria-expanded', 'false');
    const anyOpen = document.querySelector('.slide-drawer.open, .modal-backdrop.open');
    if (!anyOpen) {
      document.body.classList.remove('drawer-open');
      if (customCursor) customCursor.classList.remove('hidden-cursor');
    }
  }

  if (hamburgerBtn) hamburgerBtn.addEventListener('click', openMobileNav);
  if (mobileNavClose) mobileNavClose.addEventListener('click', closeMobileNav);
  if (mobileNavBackdrop) mobileNavBackdrop.addEventListener('click', closeMobileNav);

  const mobHome = document.getElementById('mobile-nav-home');
  const mobBrowse = document.getElementById('mobile-nav-browse') || document.getElementById('mobile-nav-explore');
  const mobSearch = document.getElementById('mobile-nav-search');
  const mobExplore = document.getElementById('mobile-nav-explore');
  const mobSell = document.getElementById('mobile-nav-sell');
  const mobHunt = document.getElementById('mobile-nav-hunt');
  const mobWishlist = document.getElementById('mobile-nav-wishlist');
  const mobOrders = document.getElementById('mobile-nav-orders');
  const mobStandards = document.getElementById('mobile-nav-standards');
  const mobDeleteAll = document.getElementById('mobile-nav-delete-all');

  if (mobHome) {
    mobHome.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileNav();
      switchView('home');
    });
  }

  if (mobBrowse) {
    mobBrowse.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileNav();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  if (mobSearch) {
    mobSearch.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileNav();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  if (mobExplore) {
    mobExplore.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileNav();
      navigateToBrowse({ genre: 'all', query: '' });
    });
  }

  if (mobSell) {
    mobSell.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileNav();
      openSellModal();
    });
  }

  if (mobHunt) {
    mobHunt.addEventListener('click', (e) => {
      e.preventDefault();
      closeMobileNav();
      openTreasureHuntModal();
    });
  }

  if (mobWishlist) {
    mobWishlist.addEventListener('click', () => {
      closeMobileNav();
      openWishlistDrawer();
    });
  }

  if (mobOrders) {
    mobOrders.addEventListener('click', () => {
      closeMobileNav();
      renderOrdersModal();
      openModal('orders-modal-backdrop');
    });
  }

  if (mobStandards) {
    mobStandards.addEventListener('click', () => {
      closeMobileNav();
      openInfoModal('standards');
    });
  }

  if (mobDeleteAll) {
    mobDeleteAll.addEventListener('click', () => {
      closeMobileNav();
      promptDeleteAllListings();
    });
  }

  // =========================================================================
  // --- 26. SCROLL-IN REVEAL & PREFERS-REDUCED-MOTION ---
  // =========================================================================
  const revealTargets = document.querySelectorAll(
    '.section-header-row, .search-interactive-container, .genre-card, .book-card, .treasure-banner-card, .hunt-step-card, .testimonial-card, .footer-top-grid > div'
  );
  revealTargets.forEach(el => el.classList.add('scroll-reveal'));

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!prefersReducedMotion && 'IntersectionObserver' in window) {
    const scrollObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('revealed');
          scrollObserver.unobserve(entry.target);
        }
      });
    }, {
      root: null,
      threshold: 0.08,
      rootMargin: '0px 0px -20px 0px'
    });

    revealTargets.forEach(el => scrollObserver.observe(el));
  } else {
    revealTargets.forEach(el => el.classList.add('revealed'));
  }

  // Observe off-screen hero & marquee so idle CSS animations + shelf ticks pause automatically
  if ('IntersectionObserver' in window) {
    const heroSecEl = document.querySelector('.hero-section');
    const marqueeEl = document.querySelector('.genre-marquee-ribbon');
    const visObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        entry.target.classList.toggle('is-offscreen', !entry.isIntersecting);
        if (entry.target === heroSecEl) {
          isHeroVisible = entry.isIntersecting;
          if (entry.isIntersecting) wakeShelfLoop();
        }
      });
    }, { threshold: 0, rootMargin: '120px 0px' });
    if (heroSecEl) visObserver.observe(heroSecEl);
    if (marqueeEl) visObserver.observe(marqueeEl);
  }

  // --- 27. INITIALIZATION & TEST HOOKS ---
  updateAuthUI();
  updateWishlistUI();
  updateCartUI();
  if (document.body.getAttribute('data-view') === 'browse') {
    renderBrowseBooks();
  }

  // URL Hash testing hooks
  if (window.location.hash === '#open-detail') {
    openDetail(false);
  } else if (window.location.hash === '#open-detail-instant') {
    openDetail(true);
  } else if (window.location.hash === '#open-cart') {
    openCartDrawer();
  } else if (window.location.hash === '#open-wishlist') {
    openWishlistDrawer();
  } else if (window.location.hash === '#open-checkout') {
    openCheckoutModal();
  } else if (window.location.hash === '#open-sell') {
    openSellModal();
  } else if (window.location.hash === '#open-hunt') {
    openTreasureHuntModal();
  } else if (window.location.hash === '#open-auth') {
    openModal('auth-modal-backdrop');
  } else if (window.location.hash === '#open-orders') {
    renderOrdersModal();
    openModal('orders-modal-backdrop');
  } else if (window.location.hash === '#open-info') {
    openInfoModal('standards');
  } else if (window.location.hash === '#open-mobile-nav') {
    openMobileNav();
  }


  // =========================================================================
  // INTERACTIVE POD COMPANION (Blinking & Periodic Question Bubbles)
  // =========================================================================
  const podFace = document.getElementById('pod-face') || document.querySelector('.pixel-smiley-face');
  const podBubble = document.getElementById('pod-screen-msg') || document.getElementById('pod-speech-bubble');
  const podBubbleText = document.getElementById('pod-screen-text') || document.getElementById('pod-bubble-text');

  const POD_QUESTIONS = [
    "What's your mood today?",
    "What are we reading lately?",
    "Feeling adventurous today?",
    "Romance or sci-fi tonight?",
    "Found anything interesting today?",
    "What's your next reading adventure?"
  ];

  // POD state initialized above so switchView / initViewFromHash never hits TDZ
  isPodCycleRunning = true;

  // 1. Natural Blinking System
  function triggerPodBlink(onDone) {
    if (!podFace) return;
    podFace.classList.add('pod-blinking');
    setTimeout(() => {
      podFace.classList.remove('pod-blinking');
      // Occasional natural double blink (25% chance)
      if (Math.random() < 0.25) {
        setTimeout(() => {
          podFace.classList.add('pod-blinking');
          setTimeout(() => {
            podFace.classList.remove('pod-blinking');
            if (typeof onDone === 'function') onDone();
          }, 110);
        }, 140);
      } else {
        if (typeof onDone === 'function') onDone();
      }
    }, 130);
  }

  function scheduleNextBlink() {
    if (blinkTimeoutId) clearTimeout(blinkTimeoutId);
    if (!isPodCycleRunning || document.hidden || podCycleState === "VISIBLE") return;

    // Natural varied interval: 3.2 to 6.8 seconds
    const interval = 3200 + Math.random() * 3600;
    blinkTimeoutId = setTimeout(() => {
      triggerPodBlink(() => {
        if (podCycleState === "HIDDEN") scheduleNextBlink();
      });
    }, interval);
  }

  // 2. Question Speech Bubble System
  function showNextPodQuestion() {
    if (!podBubble || !podBubbleText) return;

    const question = POD_QUESTIONS[currentQuestionIndex % POD_QUESTIONS.length];
    currentQuestionIndex++;
    podBubbleText.textContent = question;

    // Swap: hide eyes, show question in eye area
    const crtScreen = document.querySelector('.pc-crt-screen');
    if (crtScreen) crtScreen.classList.add('has-question');
    if (podFace) podFace.classList.add('pod-eyes-hidden');
    podBubble.classList.add('is-visible');

    podCycleState = 'VISIBLE';
    podCycleTimeRemaining = 60000; // 1 minute
    podCycleStartedAt = Date.now();

    if (bubbleTimeoutId) clearTimeout(bubbleTimeoutId);
    bubbleTimeoutId = setTimeout(() => {
      hidePodQuestion();
    }, podCycleTimeRemaining);
  }

  function hidePodQuestion() {
    if (!podBubble) return;

    podBubble.classList.remove('is-visible');
    const crtScreen = document.querySelector('.pc-crt-screen');
    if (crtScreen) crtScreen.classList.remove('has-question');
    if (podFace) podFace.classList.remove('pod-eyes-hidden');

    podCycleState = 'HIDDEN';
    podCycleTimeRemaining = 300000; // 5 minutes
    podCycleStartedAt = Date.now();

    if (bubbleTimeoutId) clearTimeout(bubbleTimeoutId);
    bubbleTimeoutId = setTimeout(() => {
      triggerPodBlink(() => {
        showNextPodQuestion();
      });
    }, podCycleTimeRemaining);
  }

  function pausePodCycle() {
    isPodCycleRunning = false;
    if (blinkTimeoutId) {
      clearTimeout(blinkTimeoutId);
      blinkTimeoutId = null;
    }
    if (bubbleTimeoutId) {
      clearTimeout(bubbleTimeoutId);
      bubbleTimeoutId = null;
      const elapsed = Date.now() - podCycleStartedAt;
      podCycleTimeRemaining = Math.max(1000, podCycleTimeRemaining - elapsed);
    }
  }

  function resumePodCycle() {
    if (isPodCycleRunning) return;
    const isHome = !document.body.getAttribute('data-view') || document.body.getAttribute('data-view') === 'home';
    if (!isHome || document.hidden) return;

    isPodCycleRunning = true;
    podCycleStartedAt = Date.now();
    scheduleNextBlink();

    if (bubbleTimeoutId) clearTimeout(bubbleTimeoutId);
    bubbleTimeoutId = setTimeout(() => {
      if (podCycleState === 'VISIBLE') {
        hidePodQuestion();
      } else {
        showNextPodQuestion();
      }
    }, podCycleTimeRemaining);
  }

  // Hook into document visibilitychange
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      pausePodCycle();
    } else {
      resumePodCycle();
    }
  });

  // Start POD when on Home view (pause/resume handled cleanly inside switchView + visibilitychange)
  if (podFace && podBubble) {
    const initialHome = !document.body.getAttribute('data-view') || document.body.getAttribute('data-view') === 'home';
    if (initialHome) {
      showNextPodQuestion();
      scheduleNextBlink();
    } else {
      pausePodCycle();
    }
  }

  // Expose test helpers for debugging / testing
  window.podCompanion = {
    triggerBlink: triggerPodBlink,
    showNextQuestion: showNextPodQuestion,
    hideQuestion: hidePodQuestion,
    getQuestions: () => [...POD_QUESTIONS],
    getState: () => ({
      state: podCycleState,
      timeRemaining: podCycleTimeRemaining,
      isRunning: isPodCycleRunning,
      currentQuestion: podBubbleText ? podBubbleText.textContent : null,
      isVisible: podBubble ? podBubble.classList.contains('is-visible') : false
    })
  };

});
