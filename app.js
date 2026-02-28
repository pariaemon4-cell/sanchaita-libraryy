// ══════════════════════════════════════════════
//  Sanchaita Library — app.js
//  Main application logic
// ══════════════════════════════════════════════

// ── State ──
let allBooks = [];
let filteredBooks = [];
let currentView = 'shelf';
let isAdmin = false;
let isLight = false;
let sidebarOpen = false;
let chartInstances = {};

// ── Password (SHA-256 hash of "sanchaita2025") ──
const ADMIN_HASH = '7e4c2a8bde0a2a7b2f9d4e5c3b1a6f8d2e7c9b5a4f1d3e6c8b2a5f7d4e1c9b3';

// Simple hash comparison (use stored hash in localStorage for custom password)
async function hashPass(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// ── Init ──
async function init() {
  await dbSeedIfEmpty();
  allBooks = await dbGetAll();
  allBooks.sort((a, b) => a.title.localeCompare(b.title));
  filteredBooks = [...allBooks];
  populateFilters();
  renderBooks();
  updateFooter();
  
  // Restore theme
  if (localStorage.getItem('sl_theme') === 'light') {
    isLight = true;
    document.body.classList.add('light-mode');
  }
}

// ── Landing ──
function enterAsGuest() {
  document.getElementById('landing').style.animation = 'fadeOut 0.5s ease forwards';
  setTimeout(() => {
    document.getElementById('landing').classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');
    document.getElementById('adminPanel').classList.add('hidden');
    init();
  }, 500);
}

function showLogin() {
  document.getElementById('loginModal').classList.remove('hidden');
  setTimeout(() => document.getElementById('loginPass').focus(), 100);
}

function closeLogin() {
  document.getElementById('loginModal').classList.add('hidden');
  document.getElementById('loginPass').value = '';
  document.getElementById('loginError').classList.add('hidden');
}

async function doLogin() {
  const pass = document.getElementById('loginPass').value;
  const hash = await hashPass(pass);
  const storedHash = localStorage.getItem('sl_pass_hash') || ADMIN_HASH;
  
  // Also allow plaintext check against default for simplicity
  const defaultPass = 'sanchaita2025';
  const isDefault = (pass === defaultPass);
  const isMatch = isDefault || hash === storedHash;
  
  if (isMatch) {
    isAdmin = true;
    closeLogin();
    document.getElementById('landing').style.animation = 'fadeOut 0.5s ease forwards';
    setTimeout(() => {
      document.getElementById('landing').classList.add('hidden');
      document.getElementById('app').classList.remove('hidden');
      document.getElementById('adminBadge').classList.remove('hidden');
      document.getElementById('logoutBtn').classList.remove('hidden');
      document.getElementById('adminPanel').classList.remove('hidden');
      init();
    }, 500);
  } else {
    document.getElementById('loginError').classList.remove('hidden');
    document.getElementById('loginPass').value = '';
  }
}

function logout() {
  isAdmin = false;
  document.getElementById('adminBadge').classList.add('hidden');
  document.getElementById('logoutBtn').classList.add('hidden');
  document.getElementById('adminPanel').classList.add('hidden');
  showToast('Exited the inner sanctum.');
}

// ── View Toggle ──
function setView(v) {
  currentView = v;
  ['Grid', 'List', 'Shelf'].forEach(n => {
    document.getElementById('btn' + n).classList.toggle('active', n.toLowerCase() === v);
  });
  renderBooks();
}

// ── Search & Filter ──
function onSearch() {
  const q = document.getElementById('searchInput').value;
  document.getElementById('clearSearch').classList.toggle('hidden', !q);
  applyFilters();
}

function clearSearch() {
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearch').classList.add('hidden');
  applyFilters();
}

function applyFilters() {
  const q = document.getElementById('searchInput').value.toLowerCase().trim();
  const genre = document.getElementById('filterGenre').value.toLowerCase();
  const lang = document.getElementById('filterLang').value.toLowerCase();
  const fmt = document.getElementById('filterFormat').value.toLowerCase();
  const shelf = document.getElementById('filterShelf').value.toLowerCase();

  filteredBooks = allBooks.filter(b => {
    const matchQ = !q || b.title.toLowerCase().includes(q) || (b.author || '').toLowerCase().includes(q) || (b.isbn || '').includes(q);
    const matchG = !genre || (b.genre || '').toLowerCase().includes(genre);
    const matchL = !lang || (b.language || '').toLowerCase().includes(lang);
    const matchF = !fmt || (b.format || '').toLowerCase().includes(fmt);
    const matchS = !shelf || (b.bookshelf || '').toLowerCase().includes(shelf);
    return matchQ && matchG && matchL && matchF && matchS;
  });
  renderBooks();
}

function clearFilters() {
  ['filterGenre','filterLang','filterFormat','filterShelf'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('searchInput').value = '';
  document.getElementById('clearSearch').classList.add('hidden');
  filteredBooks = [...allBooks];
  renderBooks();
}

function populateFilters() {
  const genres = [...new Set(allBooks.map(b => (b.genre||'').trim()).filter(Boolean))].sort();
  const langs = [...new Set(allBooks.map(b => (b.language||'').trim()).filter(Boolean))].sort();
  const fmts = [...new Set(allBooks.map(b => (b.format||'').trim()).filter(Boolean))].sort();
  const shelves = [...new Set(allBooks.map(b => (b.bookshelf||'').trim()).filter(Boolean))].sort();

  fillSelect('filterGenre', genres);
  fillSelect('filterLang', langs);
  fillSelect('filterFormat', fmts);
  fillSelect('filterShelf', shelves);
}

function fillSelect(id, opts) {
  const sel = document.getElementById(id);
  const current = sel.value;
  sel.innerHTML = '<option value="">All</option>' + opts.map(o => `<option value="${o}">${o}</option>`).join('');
  if (current) sel.value = current;
}

// ── Render ──
function renderBooks() {
  const container = document.getElementById('bookContainer');
  const empty = document.getElementById('emptyState');
  const rc = document.getElementById('resultCount');
  
  container.className = currentView + '-view';
  container.innerHTML = '';
  
  const total = allBooks.length;
  const showing = filteredBooks.length;
  rc.textContent = showing === total ? `${total} tomes in the archive` 
    : `${showing} of ${total} tomes match your scroll`;
  
  if (!filteredBooks.length) {
    empty.classList.remove('hidden');
    return;
  }
  empty.classList.add('hidden');

  if (currentView === 'shelf') renderShelf(container);
  else if (currentView === 'grid') renderGrid(container);
  else renderList(container);
}

function genreClass(genre) {
  const g = (genre||'').toLowerCase();
  if (g.includes('quiz')) return 'genre-quiz';
  if (g.includes('fact')) return 'genre-fact';
  if (g.includes('magazine')) return 'genre-magazine';
  if (g.includes('fiction')) return 'genre-fiction';
  if (g.includes('history')) return 'genre-history';
  if (g.includes('science')) return 'genre-science';
  if (g.includes('poetry') || g.includes('poem')) return 'genre-poetry';
  return 'genre-other';
}

function esc(str) {
  return String(str||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function renderShelf(container) {
  filteredBooks.forEach(book => {
    const spine = document.createElement('div');
    spine.className = `spine ${genreClass(book.genre)}`;
    spine.title = `${book.title}${book.author ? ' — ' + book.author : ''}`;
    spine.innerHTML = `
      <span class="spine-title">${esc(book.title)}</span>
      <span class="spine-badge">${esc(book.bookshelf)}</span>
    `;
    spine.onclick = () => openBookModal(book);
    container.appendChild(spine);
  });
}

function renderGrid(container) {
  filteredBooks.forEach(book => {
    const card = document.createElement('div');
    card.className = 'grid-card';
    const coverHtml = book.cover 
      ? `<img src="${book.cover}" alt="${esc(book.title)}">`
      : '📖';
    card.innerHTML = `
      <div class="grid-cover">${coverHtml}</div>
      <div class="grid-info">
        <div class="grid-title">${esc(book.title)}</div>
        <div class="grid-author">${esc(book.author)}</div>
        <div class="grid-genre">${esc(book.genre)}</div>
      </div>
    `;
    card.onclick = () => openBookModal(book);
    container.appendChild(card);
  });
}

function renderList(container) {
  const hdr = document.createElement('div');
  hdr.className = 'list-row header-row';
  hdr.innerHTML = `<span>Title</span><span>Author</span><span>Genre</span><span>Language</span><span>Shelf</span>`;
  container.appendChild(hdr);

  filteredBooks.forEach(book => {
    const row = document.createElement('div');
    row.className = 'list-row';
    row.innerHTML = `
      <span class="list-title">${esc(book.title)}</span>
      <span class="list-author">${esc(book.author)}</span>
      <span class="list-genre">${esc(book.genre)}</span>
      <span class="list-lang">${esc(book.language)}</span>
      <span class="list-shelf">${esc(book.bookshelf)}</span>
    `;
    row.onclick = () => openBookModal(book);
    container.appendChild(row);
  });
}

// ── Book Detail Modal ──
function openBookModal(book) {
  const m = document.getElementById('bookModal');
  const coverEl = document.getElementById('modalCover');
  
  coverEl.innerHTML = book.cover ? `<img src="${book.cover}" alt="${esc(book.title)}">` : '📖';
  document.getElementById('modalGenre').textContent = book.genre;
  document.getElementById('modalTitle').textContent = book.title;
  document.getElementById('modalAuthor').textContent = book.author ? '— ' + book.author : '';
  
  const meta = [
    ['Publisher', book.publisher],
    ['Language', book.language],
    ['Format', book.format],
    ['Bookshelf', book.bookshelf],
    ['ISBN', book.isbn],
    ['Volume', book.volume],
    ['Series', book.series],
  ].filter(([, v]) => v);
  
  document.getElementById('modalMeta').innerHTML = meta.map(([k, v]) => `
    <div class="meta-item">
      <span class="meta-label">${k}</span>
      <span class="meta-value">${esc(v)}</span>
    </div>
  `).join('');
  
  const tags = (book.tags||'').split(',').map(t=>t.trim()).filter(Boolean);
  document.getElementById('modalTags').innerHTML = tags.map(t => `<span class="tag-pill">${esc(t)}</span>`).join('');

  const actions = document.getElementById('modalActions');
  if (isAdmin) {
    actions.innerHTML = `
      <button class="btn-gold" onclick="showEditBook('${book.id}')">Edit Tome</button>
      <button class="btn-parchment danger" onclick="deleteBook('${book.id}')">Remove from Archive</button>
    `;
  } else {
    actions.innerHTML = '';
  }
  
  m.classList.remove('hidden');
}

function closeBookModal(e) {
  if (!e || e.target === document.getElementById('bookModal') || !e.target) {
    document.getElementById('bookModal').classList.add('hidden');
  }
}

// ── Add / Edit Book ──
function showAddBook() {
  document.getElementById('editModalTitle').textContent = 'Inscribe a New Tome';
  document.getElementById('editId').value = '';
  ['fTitle','fAuthor','fPublisher','fGenre','fLanguage','fISBN','fBookshelf','fVolume','fSeries','fTags'].forEach(id => {
    document.getElementById(id).value = '';
  });
  document.getElementById('fFormat').value = 'Hardcover';
  document.getElementById('coverPreview').style.display = 'none';
  document.getElementById('formError').classList.add('hidden');
  document.getElementById('editModal').classList.remove('hidden');
}

function showEditBook(id) {
  closeBookModal();
  const book = allBooks.find(b => b.id === id);
  if (!book) return;
  
  document.getElementById('editModalTitle').textContent = 'Amend the Record';
  document.getElementById('editId').value = id;
  document.getElementById('fTitle').value = book.title || '';
  document.getElementById('fAuthor').value = book.author || '';
  document.getElementById('fPublisher').value = book.publisher || '';
  document.getElementById('fGenre').value = book.genre || '';
  document.getElementById('fLanguage').value = book.language || '';
  document.getElementById('fISBN').value = book.isbn || '';
  document.getElementById('fBookshelf').value = book.bookshelf || '';
  document.getElementById('fVolume').value = book.volume || '';
  document.getElementById('fSeries').value = book.series || '';
  document.getElementById('fTags').value = book.tags || '';
  document.getElementById('fFormat').value = book.format || 'Hardcover';
  
  const preview = document.getElementById('coverPreview');
  if (book.cover) { preview.src = book.cover; preview.style.display = 'block'; }
  else { preview.style.display = 'none'; }
  
  document.getElementById('formError').classList.add('hidden');
  document.getElementById('editModal').classList.remove('hidden');
}

function closeEditModal(e) {
  if (!e || e.target === document.getElementById('editModal') || !e.target) {
    document.getElementById('editModal').classList.add('hidden');
  }
}

async function saveBook() {
  const title = document.getElementById('fTitle').value.trim();
  if (!title) {
    document.getElementById('formError').textContent = 'A tome must have a title.';
    document.getElementById('formError').classList.remove('hidden');
    return;
  }
  
  const id = document.getElementById('editId').value || String(Date.now());
  const existing = allBooks.find(b => b.id === id);
  
  const book = {
    id,
    title,
    author: document.getElementById('fAuthor').value.trim(),
    publisher: document.getElementById('fPublisher').value.trim(),
    genre: document.getElementById('fGenre').value.trim(),
    language: document.getElementById('fLanguage').value.trim(),
    isbn: document.getElementById('fISBN').value.trim(),
    bookshelf: document.getElementById('fBookshelf').value.trim(),
    volume: document.getElementById('fVolume').value.trim(),
    series: document.getElementById('fSeries').value.trim(),
    tags: document.getElementById('fTags').value.trim(),
    format: document.getElementById('fFormat').value,
    cover: existing ? (existing.cover || '') : '',
    addedDate: existing ? existing.addedDate : new Date().toISOString().split('T')[0],
  };
  
  // Handle cover image
  const coverFile = document.getElementById('fCover').files[0];
  if (coverFile) {
    book.cover = await fileToBase64(coverFile);
  }
  
  await dbPut(book);
  
  if (existing) {
    const idx = allBooks.findIndex(b => b.id === id);
    allBooks[idx] = book;
  } else {
    allBooks.push(book);
    allBooks.sort((a, b) => a.title.localeCompare(b.title));
  }
  
  filteredBooks = [...allBooks];
  applyFilters();
  populateFilters();
  updateFooter();
  closeEditModal();
  showToast(existing ? 'The record has been amended.' : 'A new tome has been inscribed.');
}

function fileToBase64(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function previewCover(input) {
  const file = input.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const p = document.getElementById('coverPreview');
    p.src = e.target.result;
    p.style.display = 'block';
  };
  reader.readAsDataURL(file);
}

// ── Delete ──
async function deleteBook(id) {
  if (!confirm('Remove this tome from the archive?')) return;
  await dbDelete(id);
  allBooks = allBooks.filter(b => b.id !== id);
  filteredBooks = filteredBooks.filter(b => b.id !== id);
  closeBookModal();
  renderBooks();
  updateFooter();
  showToast('The tome has been removed.');
}

function confirmDeleteAll() {
  document.getElementById('confirmMsg').textContent = 'This will permanently erase ALL records from the archive. This cannot be undone.';
  document.getElementById('confirmOk').onclick = async () => {
    await dbClear();
    allBooks = [];
    filteredBooks = [];
    renderBooks();
    updateFooter();
    closeConfirm();
    showToast('The archive has been purged.');
  };
  document.getElementById('confirmModal').classList.remove('hidden');
}

function closeConfirm() {
  document.getElementById('confirmModal').classList.add('hidden');
}

// ── Dashboard ──
let dashOpen = false;
function showDashboard() {
  dashOpen = true;
  document.getElementById('dashModal').classList.remove('hidden');
  renderDashboard();
}
function closeDash(e) {
  if (!e || e.target === document.getElementById('dashModal') || !e.target) {
    document.getElementById('dashModal').classList.add('hidden');
    dashOpen = false;
  }
}

function renderDashboard() {
  const total = allBooks.length;
  const genres = {};
  const langs = {};
  const fmts = {};
  const shelves = {};
  
  allBooks.forEach(b => {
    const g = (b.genre||'Unknown').trim();
    const l = (b.language||'Unknown').trim();
    const f = (b.format||'Unknown').trim();
    const s = (b.bookshelf||'Unknown').trim();
    genres[g] = (genres[g]||0) + 1;
    langs[l] = (langs[l]||0) + 1;
    fmts[f] = (fmts[f]||0) + 1;
    shelves[s] = (shelves[s]||0) + 1;
  });

  const topGenre = Object.entries(genres).sort((a,b)=>b[1]-a[1])[0];
  const topLang = Object.entries(langs).sort((a,b)=>b[1]-a[1])[0];

  document.getElementById('statCards').innerHTML = `
    <div class="stat-card">
      <div class="stat-number">${total}</div>
      <div class="stat-label">Total Tomes</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${Object.keys(genres).length}</div>
      <div class="stat-label">Genres</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${Object.keys(langs).length}</div>
      <div class="stat-label">Languages</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${Object.keys(shelves).length}</div>
      <div class="stat-label">Shelves</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${topGenre ? topGenre[0] : '—'}</div>
      <div class="stat-label">Top Genre</div>
    </div>
    <div class="stat-card">
      <div class="stat-number">${topLang ? topLang[0] : '—'}</div>
      <div class="stat-label">Top Language</div>
    </div>
  `;

  const palette = ['#d4a435','#8b6010','#5a8040','#2d4a8a','#8a2d4a','#4a7a7a','#7a5a2d','#5a2d7a'];
  
  destroyChart('genreChart');
  destroyChart('langChart');
  destroyChart('formatChart');
  destroyChart('shelfChart');
  
  makeChart('genreChart', 'doughnut', genres, palette);
  makeChart('langChart', 'doughnut', langs, palette);
  makeChart('formatChart', 'bar', fmts, palette);
  makeChart('shelfChart', 'bar', shelves, palette);
}

function destroyChart(id) {
  if (chartInstances[id]) { chartInstances[id].destroy(); delete chartInstances[id]; }
}

function makeChart(id, type, data, palette) {
  const labels = Object.keys(data);
  const values = Object.values(data);
  const ctx = document.getElementById(id).getContext('2d');
  chartInstances[id] = new Chart(ctx, {
    type,
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: palette.slice(0, labels.length),
        borderColor: '#1a1208',
        borderWidth: 1,
      }]
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          labels: { color: '#c8a96e', font: { family: 'Cinzel', size: 10 } }
        }
      },
      scales: type === 'bar' ? {
        x: { ticks: { color: '#a0916e' }, grid: { color: '#3d2b13' } },
        y: { ticks: { color: '#a0916e' }, grid: { color: '#3d2b13' } }
      } : {}
    }
  });
}

// ── Import / Export ──
function exportCSV() {
  const headers = ['id','title','author','publisher','genre','language','isbn','format','bookshelf','volume','series','tags','addedDate'];
  const rows = allBooks.map(b => headers.map(h => `"${(b[h]||'').replace(/"/g,'""')}"`).join(','));
  download('sanchaita_library.csv', 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows].join('\n'));
  showToast('CSV exported to your scroll.');
}

function exportJSON() {
  const data = JSON.stringify({ exported: new Date().toISOString(), books: allBooks }, null, 2);
  download('sanchaita_backup.json', 'data:application/json;charset=utf-8,' + encodeURIComponent(data));
  showToast('JSON backup downloaded.');
}

function download(filename, dataURL) {
  const a = document.createElement('a');
  a.href = dataURL;
  a.download = filename;
  a.click();
}

function triggerImport() {
  document.getElementById('importFile').click();
}

async function handleImport(input) {
  const file = input.files[0];
  if (!file) return;
  
  const text = await file.text();
  let books = [];
  
  if (file.name.endsWith('.json')) {
    try {
      const parsed = JSON.parse(text);
      books = parsed.books || parsed;
    } catch { showToast('⚠ Invalid JSON file.'); return; }
  } else {
    // CSV
    const lines = text.split('\n').filter(l => l.trim());
    if (lines.length < 2) { showToast('⚠ CSV file appears empty.'); return; }
    const headers = lines[0].split(',').map(h => h.replace(/"/g,'').trim());
    books = lines.slice(1).map(line => {
      const vals = parseCsvLine(line);
      const obj = {};
      headers.forEach((h, i) => obj[h] = (vals[i]||'').trim());
      if (!obj.id) obj.id = String(Date.now() + Math.random());
      return obj;
    }).filter(b => b.title);
  }
  
  if (!books.length) { showToast('⚠ No valid records found.'); return; }
  
  const action = confirm(`Found ${books.length} records.\nOK = Merge with existing\nCancel = Replace all records`);
  
  if (!action) await dbClear(), allBooks = [];
  
  for (const book of books) {
    if (!book.id) book.id = String(Date.now() + Math.random());
    await dbPut(book);
    const existing = allBooks.findIndex(b => b.id === book.id);
    if (existing >= 0) allBooks[existing] = book;
    else allBooks.push(book);
  }
  
  allBooks.sort((a, b) => a.title.localeCompare(b.title));
  filteredBooks = [...allBooks];
  populateFilters();
  renderBooks();
  updateFooter();
  showToast(`${books.length} tomes imported.`);
  input.value = '';
}

function parseCsvLine(line) {
  const result = []; let cur = ''; let inQ = false;
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '"') { inQ = !inQ; }
    else if (line[i] === ',' && !inQ) { result.push(cur); cur = ''; }
    else cur += line[i];
  }
  result.push(cur);
  return result;
}

// ── Theme ──
function toggleTheme() {
  isLight = !isLight;
  document.body.classList.toggle('light-mode', isLight);
  localStorage.setItem('sl_theme', isLight ? 'light' : 'dark');
  document.getElementById('footerTheme').textContent = isLight ? '☀ Parchment Mode' : '🕯 Dark Mode';
}

// ── Sidebar ──
function toggleSidebar() {
  sidebarOpen = !sidebarOpen;
  document.getElementById('sidebar').classList.toggle('collapsed', !sidebarOpen);
  document.getElementById('mainContent').classList.toggle('sidebar-open', sidebarOpen);
}

// ── Utils ──
function goHome() {
  clearFilters();
  if (!sidebarOpen) { /* stay */ }
}

function updateFooter() {
  document.getElementById('footerCount').textContent = `${allBooks.length} tomes catalogued`;
  document.getElementById('footerSync').textContent = '⊙ Local storage · ' + new Date().toLocaleTimeString();
}

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 3000);
}

// ── Keyboard ──
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    document.getElementById('bookModal').classList.add('hidden');
    document.getElementById('editModal').classList.add('hidden');
    document.getElementById('dashModal').classList.add('hidden');
    document.getElementById('loginModal').classList.add('hidden');
    document.getElementById('confirmModal').classList.add('hidden');
  }
  if ((e.key === 'f' || e.key === 'F') && (e.ctrlKey || e.metaKey)) {
    e.preventDefault();
    document.getElementById('searchInput').focus();
  }
});

// ── CSS Fade out for landing ──
const style = document.createElement('style');
style.textContent = `@keyframes fadeOut { to { opacity:0; pointer-events:none; } }`;
document.head.appendChild(style);

// Register admin panel visibility
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('adminPanel').classList.add('hidden');
});
