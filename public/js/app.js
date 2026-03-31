const grid = document.getElementById('grid');
const cardTemplate = document.getElementById('outfit-card-template');
const modal = document.getElementById('outfit-modal');
const modalImage = document.getElementById('modal-image');
const modalName = document.getElementById('modal-name');
const modalDesc = document.getElementById('modal-desc');
const modalProducts = document.getElementById('modal-products');

let outfitsData = [];

async function init() {
  grid.classList.add('loading');

  try {
    const res = await fetch('/api/outfits');
    const data = await res.json();

    grid.classList.remove('loading');

    if (!data.outfits || data.outfits.length === 0) {
      grid.classList.add('empty');
      return;
    }

    outfitsData = data.outfits;
    renderGrid(outfitsData);
  } catch (err) {
    grid.classList.remove('loading');
    grid.classList.add('empty');
    console.error('Failed to load outfits:', err);
  }
}

function renderGrid(outfits) {
  const fragment = document.createDocumentFragment();

  for (const outfit of outfits) {
    const card = cardTemplate.content.cloneNode(true);
    const article = card.querySelector('.outfit-card');

    article.dataset.id = outfit.id;

    const img = card.querySelector('.outfit-image');
    if (outfit.image) {
      img.src = outfit.image;
      img.alt = outfit.name;
    }

    card.querySelector('.outfit-name').textContent = outfit.name;
    fragment.appendChild(card);
  }

  grid.appendChild(fragment);
}

// Open modal when tapping a card
grid.addEventListener('click', (e) => {
  const card = e.target.closest('.outfit-card');
  if (!card) return;

  const outfit = outfitsData.find(o => o.id === card.dataset.id);
  if (outfit) openModal(outfit);
});

function openModal(outfit) {
  modalImage.src = outfit.image || '';
  modalImage.alt = outfit.name;
  modalName.textContent = outfit.name;
  modalDesc.textContent = outfit.description || '';

  modalProducts.innerHTML = outfit.products.map(p => `
    <div class="modal-product">
      <div class="modal-product-thumb">
        <img src="${p.image || ''}" alt="${esc(p.name)}" loading="lazy">
      </div>
      <span class="modal-product-name">${esc(p.name)}</span>
      <a class="btn-checkout" href="${esc(p.tiktokUrl)}" target="_blank" rel="noopener">Checkout</a>
    </div>
  `).join('');

  modal.hidden = false;
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = '';
}

// Close button
document.getElementById('modal-close').addEventListener('click', closeModal);

// Close on backdrop click (outside modal-body)
modal.addEventListener('click', (e) => {
  if (e.target === modal || e.target.classList.contains('modal-scroll')) {
    closeModal();
  }
});

// Close on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !modal.hidden) closeModal();
});

// Handle broken images
document.addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG') {
    e.target.style.display = 'none';
  }
}, true);

function esc(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

init();
