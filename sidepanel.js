// ────────────────────────────────────────────────────────────
//  TV Watchlist Pro — Side Panel Logic
// ────────────────────────────────────────────────────────────

// ── State ──────────────────────────────────────────────────

/** @type {Object.<string, { name: string, symbols: string[] }>} */
let watchlists = {};
let activeId = null;

// ── DOM refs ───────────────────────────────────────────────

const elSelect       = document.getElementById('watchlist-select');
const elSymbolList   = document.getElementById('symbol-list');
const elEmptyState   = document.getElementById('empty-state');
const elSymbolCount  = document.getElementById('symbol-count');
const elSymbolInput  = document.getElementById('symbol-input');
const elAddBtn       = document.getElementById('btn-add-symbol');
const elNewListBtn   = document.getElementById('btn-new-list');
const elRenameBtn    = document.getElementById('btn-rename-list');
const elDeleteBtn    = document.getElementById('btn-delete-list');
const elRenameBar    = document.getElementById('rename-bar');
const elRenameInput  = document.getElementById('rename-input');
const elRenameConfirm= document.getElementById('btn-rename-confirm');
const elRenameCancel = document.getElementById('btn-rename-cancel');
const elToast        = document.getElementById('toast');

// ── Init ───────────────────────────────────────────────────

async function init() {
  const stored = await chrome.storage.local.get(['watchlists', 'activeId']);
  watchlists = stored.watchlists || {};
  activeId   = stored.activeId   || null;

  // Bootstrap with a default list if storage is empty
  if (Object.keys(watchlists).length === 0) {
    await createWatchlist('My Watchlist', false);
    return;
  }

  // Validate saved activeId
  if (!activeId || !watchlists[activeId]) {
    activeId = Object.keys(watchlists)[0];
  }

  render();
}

// ── Persistence ────────────────────────────────────────────

async function save() {
  await chrome.storage.local.set({ watchlists, activeId });
}

// ── ID generation ──────────────────────────────────────────

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ── Watchlist CRUD ─────────────────────────────────────────

async function createWatchlist(name, rerender = true) {
  const id = uid();
  watchlists[id] = { name: name.trim(), symbols: [] };
  activeId = id;
  await save();
  if (rerender) render();
}

async function renameWatchlist(id, newName) {
  const trimmed = newName.trim();
  if (!trimmed) return;
  watchlists[id].name = trimmed;
  await save();
  renderSelect();
}

async function deleteWatchlist(id) {
  const keys = Object.keys(watchlists);
  if (keys.length <= 1) {
    showToast('Cannot delete the last watchlist.', 'error');
    return;
  }
  delete watchlists[id];
  if (activeId === id) {
    activeId = Object.keys(watchlists)[0];
  }
  await save();
  render();
}

// ── Symbol CRUD ────────────────────────────────────────────

async function addSymbol(raw) {
  const symbol = raw.trim().toUpperCase();
  if (!symbol) return;

  const list = watchlists[activeId];
  if (!list) return;

  if (list.symbols.includes(symbol)) {
    showToast('Symbol already in this watchlist.', 'error');
    return;
  }

  list.symbols.push(symbol);
  await save();
  renderSymbols();
  elSymbolInput.value = '';
  elSymbolInput.focus();
  showToast(`Added ${symbol}`, 'success');
}

async function removeSymbol(symbol) {
  const list = watchlists[activeId];
  if (!list) return;
  list.symbols = list.symbols.filter(s => s !== symbol);
  await save();
  renderSymbols();
}

// ── Navigation ─────────────────────────────────────────────

async function navigateSymbol(symbol) {
  try {
    await chrome.runtime.sendMessage({ action: 'navigateSymbol', symbol });
  } catch (err) {
    showToast('Could not reach TradingView tab.', 'error');
  }
}

// ── Render ─────────────────────────────────────────────────

function render() {
  renderSelect();
  renderSymbols();
}

function renderSelect() {
  elSelect.innerHTML = '';
  for (const [id, list] of Object.entries(watchlists)) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = list.name;
    if (id === activeId) opt.selected = true;
    elSelect.appendChild(opt);
  }
}

function renderSymbols() {
  elSymbolList.innerHTML = '';
  const list = watchlists[activeId];
  const symbols = list ? list.symbols : [];

  // Update count badge
  const n = symbols.length;
  elSymbolCount.textContent = `${n} ${n === 1 ? 'symbol' : 'symbols'}`;

  // Toggle empty state
  if (symbols.length === 0) {
    elEmptyState.classList.remove('hidden');
    elSymbolList.classList.add('hidden');
    return;
  }

  elEmptyState.classList.add('hidden');
  elSymbolList.classList.remove('hidden');

  for (const symbol of symbols) {
    elSymbolList.appendChild(buildSymbolItem(symbol));
  }
}

function buildSymbolItem(symbol) {
  const li = document.createElement('li');
  li.className = 'symbol-item';
  li.title = `Click to load ${symbol} on TradingView`;

  // Format: if symbol has ':', split into exchange + ticker for distinct styling
  const nameSpan = document.createElement('span');
  nameSpan.className = 'symbol-name';
  const colonIdx = symbol.indexOf(':');
  if (colonIdx !== -1) {
    nameSpan.innerHTML =
      `<span class="symbol-exchange">${symbol.slice(0, colonIdx + 1)}</span>` +
      `<span class="symbol-ticker">${symbol.slice(colonIdx + 1)}</span>`;
  } else {
    nameSpan.innerHTML = `<span class="symbol-ticker">${symbol}</span>`;
  }

  // Delete button
  const delBtn = document.createElement('button');
  delBtn.className = 'symbol-delete';
  delBtn.title = `Remove ${symbol}`;
  delBtn.innerHTML = `<svg viewBox="0 0 16 16" fill="currentColor">
    <path d="M3.72 3.72a.75.75 0 0 1 1.06 0L8 6.94l3.22-3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.22 3.22a.75.75 0 1 1-1.06 1.06L8 9.06l-3.22 3.22a.75.75 0 0 1-1.06-1.06L6.94 8 3.72 4.78a.75.75 0 0 1 0-1.06z"/>
  </svg>`;

  // Events
  li.addEventListener('click', (e) => {
    if (e.target.closest('.symbol-delete')) return; // let delete handle it
    navigateSymbol(symbol);
  });

  delBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    removeSymbol(symbol);
  });

  li.appendChild(nameSpan);
  li.appendChild(delBtn);
  return li;
}

// ── Toast ──────────────────────────────────────────────────

let toastTimer = null;

function showToast(message, type = 'info') {
  clearTimeout(toastTimer);
  elToast.textContent = message;
  elToast.className = 'toast';
  if (type === 'error')   elToast.classList.add('toast--error');
  if (type === 'success') elToast.classList.add('toast--success');
  elToast.classList.remove('hidden');
  toastTimer = setTimeout(() => elToast.classList.add('hidden'), 2500);
}

// ── Rename Bar UI ──────────────────────────────────────────

function showRenameBar() {
  elRenameInput.value = watchlists[activeId]?.name || '';
  elRenameBar.classList.remove('hidden');
  elRenameInput.focus();
  elRenameInput.select();
}

function hideRenameBar() {
  elRenameBar.classList.add('hidden');
  elRenameInput.value = '';
}

async function confirmRename() {
  const newName = elRenameInput.value.trim();
  if (!newName) {
    showToast('Name cannot be empty.', 'error');
    return;
  }
  await renameWatchlist(activeId, newName);
  hideRenameBar();
  showToast('Watchlist renamed.', 'success');
}

// ── Event Listeners ────────────────────────────────────────

// Switch watchlist
elSelect.addEventListener('change', async () => {
  activeId = elSelect.value;
  await save();
  renderSymbols();
  hideRenameBar();
});

// New watchlist
elNewListBtn.addEventListener('click', async () => {
  const name = prompt('Enter a name for the new watchlist:');
  if (name && name.trim()) {
    await createWatchlist(name.trim());
    showToast(`"${name.trim()}" created.`, 'success');
  }
});

// Rename watchlist
elRenameBtn.addEventListener('click', () => {
  if (elRenameBar.classList.contains('hidden')) {
    showRenameBar();
  } else {
    hideRenameBar();
  }
});

elRenameConfirm.addEventListener('click', confirmRename);

elRenameCancel.addEventListener('click', hideRenameBar);

elRenameInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter')  confirmRename();
  if (e.key === 'Escape') hideRenameBar();
});

// Delete watchlist
elDeleteBtn.addEventListener('click', async () => {
  const name = watchlists[activeId]?.name || 'this watchlist';
  if (confirm(`Delete "${name}"? This cannot be undone.`)) {
    await deleteWatchlist(activeId);
  }
});

// Add symbol — button
elAddBtn.addEventListener('click', () => {
  addSymbol(elSymbolInput.value);
});

// Add symbol — Enter key
elSymbolInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') addSymbol(elSymbolInput.value);
});

// ── Boot ───────────────────────────────────────────────────

init();
