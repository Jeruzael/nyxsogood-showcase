// ── State ──
// Auth is handled server-side via httpOnly cookie.
// If this JS loads, user is already authenticated.
let outfits = [];
let currentFilter = 'active';
let editingId = null;

// ── DOM ──
const outfitList = document.getElementById('outfit-list');
const outfitModal = document.getElementById('outfit-modal');
const outfitForm = document.getElementById('outfit-form');
const modalTitle = document.getElementById('modal-title');
const productsContainer = document.getElementById('products-container');
const productRowTemplate = document.getElementById('product-row-template');

// ── API helper ──
async function api(path, opts = {}) {
  const headers = { ...opts.headers };
  if (opts.body && !(opts.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(opts.body);
  }
  const res = await fetch(path, { ...opts, headers });
  if (res.status === 401) {
    // Session expired — redirect to login
    window.location.href = '/admin';
    throw new Error('Unauthorized');
  }
  return res;
}

// ── Load & Render Outfits ──
async function loadOutfits() {
  try {
    const res = await api('/api/admin/outfits');
    const data = await res.json();
    outfits = data.outfits;
    renderOutfits();
  } catch { /* handled by api() */ }
}

function renderOutfits() {
  const filtered = outfits.filter(o => {
    if (currentFilter === 'all') return true;
    if (currentFilter === 'archived') return o.status === 'archived';
    return o.status !== 'archived';
  });

  if (filtered.length === 0) {
    outfitList.innerHTML = `<div class="outfit-list-empty">No ${currentFilter} outfits</div>`;
    return;
  }

  outfitList.innerHTML = filtered.map(o => `
    <div class="outfit-row ${o.status === 'archived' ? 'archived' : ''}" data-id="${o.id}">
      <div class="outfit-row-thumb">
        ${o.image ? `<img src="${o.image}" alt="">` : ''}
      </div>
      <div class="outfit-row-info">
        <div class="outfit-row-name">${esc(o.name)}</div>
        <div class="outfit-row-meta">${o.products.length} product${o.products.length !== 1 ? 's' : ''}</div>
        <span class="outfit-row-status status-${o.status}">${o.status}</span>
      </div>
      <div class="outfit-row-actions">
        <button class="btn-icon" onclick="editOutfit('${o.id}')" title="Edit">&#9998;</button>
        <button class="btn-icon btn-warning" onclick="toggleArchive('${o.id}')" title="${o.status === 'archived' ? 'Unarchive' : 'Archive'}">
          ${o.status === 'archived' ? '&#9735;' : '&#9874;'}
        </button>
        <button class="btn-icon btn-danger" onclick="deleteOutfit('${o.id}')" title="Delete">&#128465;</button>
      </div>
    </div>
  `).join('');
}

// ── Tabs ──
document.querySelector('.tabs').addEventListener('click', (e) => {
  const tab = e.target.closest('.tab');
  if (!tab) return;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  tab.classList.add('active');
  currentFilter = tab.dataset.filter;
  renderOutfits();
});

// ── Modal ──
function openModal(title, outfit = null) {
  editingId = outfit?.id || null;
  modalTitle.textContent = title;
  document.getElementById('f-name').value = outfit?.name || '';
  document.getElementById('f-description').value = outfit?.description || '';
  document.getElementById('f-image-url').value = outfit?.image || '';

  const preview = document.getElementById('f-image-preview');
  if (outfit?.image) {
    preview.src = outfit.image;
    preview.hidden = false;
  } else {
    preview.hidden = true;
    preview.src = '';
  }

  productsContainer.innerHTML = '';
  if (outfit?.products) {
    outfit.products.forEach(p => addProductRow(p));
  }

  outfitModal.hidden = false;
}

function closeModal() {
  outfitModal.hidden = true;
  editingId = null;
  outfitForm.reset();
  productsContainer.innerHTML = '';
}

document.getElementById('btn-add').addEventListener('click', () => openModal('Add Outfit'));
document.getElementById('btn-close-modal').addEventListener('click', closeModal);
document.getElementById('btn-cancel').addEventListener('click', closeModal);

outfitModal.addEventListener('click', (e) => {
  if (e.target === outfitModal) closeModal();
});

// ── Logout ──
document.getElementById('btn-logout').addEventListener('click', async () => {
  await fetch('/api/auth/logout', { method: 'POST' });
  window.location.href = '/admin';
});

// ── Product Rows ──
function addProductRow(product = null) {
  const row = productRowTemplate.content.cloneNode(true);
  const el = row.querySelector('.product-row');

  if (product) {
    el.querySelector('.product-name').value = product.name || '';
    el.querySelector('.product-tiktok').value = product.tiktokUrl || '';
    el.querySelector('.product-image-url').value = product.image || '';
    if (product.image) {
      const preview = el.querySelector('.product-preview');
      preview.src = product.image;
      preview.hidden = false;
    }
    el.dataset.productId = product.id || '';
  }

  el.querySelector('.product-file').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const url = await uploadImage(file, 'product');
    if (url) {
      el.querySelector('.product-image-url').value = url;
      const preview = el.querySelector('.product-preview');
      preview.src = url;
      preview.hidden = false;
    }
  });

  el.querySelector('.btn-remove-product').addEventListener('click', () => el.remove());
  productsContainer.appendChild(row);
}

document.getElementById('btn-add-product').addEventListener('click', () => addProductRow());

// ── Image Upload ──
async function uploadImage(file, type) {
  const form = new FormData();
  form.append('image', file);
  try {
    const res = await api(`/api/admin/upload?type=${type}`, { method: 'POST', body: form });
    const data = await res.json();
    return data.url;
  } catch {
    return null;
  }
}

document.getElementById('f-image-file').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const url = await uploadImage(file, 'outfit');
  if (url) {
    document.getElementById('f-image-url').value = url;
    const preview = document.getElementById('f-image-preview');
    preview.src = url;
    preview.hidden = false;
  }
});

// ── Save Outfit ──
outfitForm.addEventListener('submit', async (e) => {
  e.preventDefault();

  const products = [...productsContainer.querySelectorAll('.product-row')].map(row => ({
    id: row.dataset.productId || undefined,
    name: row.querySelector('.product-name').value,
    image: row.querySelector('.product-image-url').value,
    tiktokUrl: row.querySelector('.product-tiktok').value
  }));

  const body = {
    name: document.getElementById('f-name').value,
    description: document.getElementById('f-description').value,
    image: document.getElementById('f-image-url').value,
    products
  };

  try {
    if (editingId) {
      await api(`/api/admin/outfits/${editingId}`, { method: 'PUT', body });
    } else {
      await api('/api/admin/outfits', { method: 'POST', body });
    }
    closeModal();
    loadOutfits();
  } catch (err) {
    console.error('Save failed:', err);
  }
});

// ── Actions ──
window.editOutfit = function(id) {
  const outfit = outfits.find(o => o.id === id);
  if (outfit) openModal('Edit Outfit', outfit);
};

window.toggleArchive = async function(id) {
  const outfit = outfits.find(o => o.id === id);
  if (!outfit) return;
  const newStatus = outfit.status === 'archived' ? 'active' : 'archived';
  await api(`/api/admin/outfits/${id}/status`, {
    method: 'PATCH',
    body: { status: newStatus }
  });
  loadOutfits();
};

window.deleteOutfit = async function(id) {
  if (!confirm('Delete this outfit permanently?')) return;
  await api(`/api/admin/outfits/${id}`, { method: 'DELETE' });
  loadOutfits();
};

// ── Helpers ──
function esc(str) {
  const d = document.createElement('div');
  d.textContent = str;
  return d.innerHTML;
}

// ── Init ──
loadOutfits();
