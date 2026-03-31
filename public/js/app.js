const grid = document.getElementById('grid');
const cardTemplate = document.getElementById('outfit-card-template');
const productTemplate = document.getElementById('product-item-template');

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

    renderOutfits(data.outfits);
  } catch (err) {
    grid.classList.remove('loading');
    grid.classList.add('empty');
    console.error('Failed to load outfits:', err);
  }
}

function renderOutfits(outfits) {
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

    const productsList = card.querySelector('.products-list');
    for (const product of outfit.products) {
      const item = productTemplate.content.cloneNode(true);

      const pImg = item.querySelector('.product-image');
      if (product.image) {
        pImg.src = product.image;
        pImg.alt = product.name;
      }

      item.querySelector('.product-name').textContent = product.name;
      item.querySelector('.btn-tiktok').href = product.tiktokUrl;

      productsList.appendChild(item);
    }

    fragment.appendChild(card);
  }

  grid.appendChild(fragment);
}

// Event delegation for expand/collapse
grid.addEventListener('click', (e) => {
  const btn = e.target.closest('.btn-see-items');
  if (!btn) return;

  const card = btn.closest('.outfit-card');

  // Close any other expanded card
  const currentExpanded = grid.querySelector('.outfit-card.expanded');
  if (currentExpanded && currentExpanded !== card) {
    currentExpanded.classList.remove('expanded');
  }

  card.classList.toggle('expanded');
});

// Handle broken images gracefully
document.addEventListener('error', (e) => {
  if (e.target.tagName === 'IMG') {
    e.target.style.display = 'none';
  }
}, true);

init();
