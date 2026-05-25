import { CATEGORIES } from './constants.js';
import { initFirebase, getAuthInstance } from './firebase.js';
import {
  subscribeToProducts,
  addProduct,
  updateProduct,
  deleteProduct,
  uploadProductImage,
  getProductCount,
  seedProducts,
} from './products-service.js';
import { SEED_PRODUCTS } from './seed-data.js';
import { formatPrice, parsePriceNumber, normalizePriceForStorage } from './price-utils.js';
import {
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';

let adminProducts = [];
let filteredProducts = [];
let isLoading = true;
let searchQuery = '';
let pendingImageFile = null;
let previewObjectUrl = null;

const $ = (id) => document.getElementById(id);

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function initLucide() {
  if (typeof lucide !== 'undefined') lucide.createIcons();
}

/* ——— Toasts ——— */
function showToast(message, type = 'success') {
  const container = $('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast-enter pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-xl border shadow-lg text-sm ${
    type === 'error'
      ? 'bg-red-500/15 border-red-500/40 text-red-300'
      : 'bg-card border-border text-primary'
  }`;
  toast.innerHTML = `
    <span class="shrink-0 w-2 h-2 rounded-full ${type === 'error' ? 'bg-red-400' : 'bg-accent'}"></span>
    <span class="flex-1">${escapeHtml(message)}</span>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.remove('toast-enter');
    toast.classList.add('toast-exit');
    setTimeout(() => toast.remove(), 250);
  }, 3500);
}

/* ——— Loading / views ——— */
function setLoading(loading) {
  isLoading = loading;
  $('products-loading')?.classList.toggle('hidden', !loading);
  if (loading) {
    $('products-table-wrap')?.classList.add('hidden');
    $('products-empty')?.classList.add('hidden');
  }
}

function showLoginView() {
  $('login-view')?.classList.remove('hidden');
  $('dashboard-view')?.classList.add('hidden');
  closeSidebar();
}

function showDashboardView(user) {
  $('login-view')?.classList.add('hidden');
  $('dashboard-view')?.classList.remove('hidden');
  if ($('admin-user-email') && user?.email) {
    $('admin-user-email').textContent = user.email;
  }
  initCategorySelect();
  setLoading(true);

  subscribeToProducts(
    (list) => {
      adminProducts = list;
      applyAdminSearch();
      setLoading(false);
      renderProductsTable();
      initLucide();
    },
    (err) => {
      setLoading(false);
      showToast(err?.message || 'Failed to load products', 'error');
    }
  );
}

/* ——— Sidebar ——— */
function openSidebar() {
  $('admin-sidebar')?.classList.remove('-translate-x-full');
  $('sidebar-overlay')?.classList.remove('invisible', 'opacity-0');
  $('sidebar-overlay')?.classList.add('opacity-100');
  document.body.classList.add('overflow-hidden');
}

function closeSidebar() {
  $('admin-sidebar')?.classList.add('-translate-x-full');
  $('sidebar-overlay')?.classList.add('invisible', 'opacity-0');
  $('sidebar-overlay')?.classList.remove('opacity-100');
  document.body.classList.remove('overflow-hidden');
}

/* ——— Categories ——— */
function initCategorySelect() {
  const sel = $('f-category');
  if (!sel) return;
  sel.innerHTML = CATEGORIES.map(
    (c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`
  ).join('');
}

function getCategoryName(id) {
  return CATEGORIES.find((c) => c.id === id)?.name || id || '—';
}

/* ——— Search ——— */
function applyAdminSearch() {
  const q = searchQuery.trim().toLowerCase();
  if (!q) {
    filteredProducts = [...adminProducts];
    return;
  }
  filteredProducts = adminProducts.filter((p) => {
    const hay = [p.name, p.id, p.price, p.description, getCategoryName(p.category)]
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

/* ——— Render table ——— */
function renderProductsTable() {
  const total = $('stat-total');
  if (total) total.textContent = String(adminProducts.length);

  applyAdminSearch();
  const list = filteredProducts;

  if (!isLoading && list.length === 0) {
    $('products-table-wrap')?.classList.add('hidden');
    $('products-empty')?.classList.remove('hidden');
    return;
  }

  $('products-empty')?.classList.add('hidden');
  $('products-table-wrap')?.classList.remove('hidden');

  const tbody = $('products-table-body');
  if (!tbody) return;

  tbody.innerHTML = list
    .map(
      (p) => `
    <tr class="border-b border-border/80 hover:bg-surface/50 transition-colors">
      <td class="px-4 py-3">
        <div class="flex items-center gap-3 min-w-0">
          <img src="${escapeHtml(p.image)}" alt="" class="w-10 h-10 rounded-lg object-cover bg-surface shrink-0 border border-border" onerror="this.src='';this.classList.add('hidden')" />
          <div class="min-w-0">
            <p class="font-medium text-sm truncate max-w-[140px] sm:max-w-xs">${escapeHtml(p.name)}</p>
            <p class="text-[10px] text-muted truncate max-w-[160px]">${escapeHtml(p.description)}</p>
          </div>
        </div>
      </td>
      <td class="px-4 py-3 font-mono text-xs text-text-secondary">${escapeHtml(p.id)}</td>
      <td class="px-4 py-3 text-accent font-semibold text-sm whitespace-nowrap">${escapeHtml(formatPrice(p.price))}</td>
      <td class="px-4 py-3 hidden md:table-cell text-xs text-muted">${escapeHtml(getCategoryName(p.category))}</td>
      <td class="px-4 py-3">
        <div class="flex items-center justify-end gap-2">
          <button type="button" data-edit="${escapeHtml(p.firestoreId)}" class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-border text-xs text-text-secondary hover:border-accent hover:text-accent transition-colors">
            <i data-lucide="pencil" class="w-3.5 h-3.5"></i> Edit
          </button>
          <button type="button" data-delete="${escapeHtml(p.firestoreId)}" class="flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-500/40 text-xs text-red-400 hover:bg-red-500/10 transition-colors">
            <i data-lucide="trash-2" class="w-3.5 h-3.5"></i> Delete
          </button>
        </div>
      </td>
    </tr>
  `
    )
    .join('');

  tbody.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => openForm(btn.dataset.edit));
  });

  tbody.querySelectorAll('[data-delete]').forEach((btn) => {
    btn.addEventListener('click', () => handleDelete(btn.dataset.delete));
  });

  initLucide();
}

/* ——— Form validation ——— */
function clearValidation() {
  document.querySelectorAll('.admin-field').forEach((el) => {
    el.classList.remove('field-error');
  });
  document.querySelectorAll('.field-msg').forEach((el) => {
    el.classList.add('hidden');
    el.textContent = '';
  });
  $('form-error')?.classList.add('hidden');
}

function setFieldError(fieldId, message) {
  const field = $(fieldId);
  const msg = document.querySelector(`.field-msg[data-for="${fieldId}"]`);
  field?.classList.add('field-error');
  if (msg) {
    msg.textContent = message;
    msg.classList.remove('hidden');
  }
}

function validateForm(isEdit) {
  clearValidation();
  let valid = true;

  const name = $('f-name')?.value.trim();
  const code = $('f-code')?.value.trim();
  const price = $('f-price')?.value.trim();
  const category = $('f-category')?.value;
  const description = $('f-description')?.value.trim();
  const imageUrl = $('f-image-url')?.value.trim();
  const hasFile = $('f-image-file')?.files?.[0];
  const existingImage = $('f-image-url')?.dataset.existingUrl;

  if (!name || name.length < 2) {
    setFieldError('f-name', 'Enter a product name (min 2 characters).');
    valid = false;
  }

  if (!code || !/^[A-Za-z0-9-_]+$/.test(code)) {
    setFieldError('f-code', 'Enter a valid code (letters, numbers, - or _).');
    valid = false;
  }

  if (!price || Number.isNaN(parsePriceNumber(price))) {
    setFieldError('f-price', 'Enter a valid price (e.g. 999 or 1299).');
    valid = false;
  }

  if (!category) {
    setFieldError('f-category', 'Select a category.');
    valid = false;
  }

  if (!description || description.length < 5) {
    setFieldError('f-description', 'Description required (min 5 characters).');
    valid = false;
  }

  const hasPendingFile = Boolean(pendingImageFile || hasFile);
  const hasImage =
    hasPendingFile || Boolean(imageUrl) || Boolean(existingImage);

  if (!hasImage) {
    setFieldError('f-image-url', 'Upload an image or paste a URL.');
    valid = false;
  }

  if (imageUrl && !hasPendingFile) {
    try {
      new URL(imageUrl);
    } catch {
      setFieldError('f-image-url', 'Enter a valid image URL.');
      valid = false;
    }
  }

  return valid;
}

/* ——— Image upload UI ——— */
function resetUploadUI() {
  setUploadProgress(0, false);
  $('dropzone-idle')?.classList.remove('hidden');
  $('dropzone-uploading')?.classList.add('hidden');
}

function setUploadProgress(percent, uploading) {
  $('dropzone-idle')?.classList.toggle('hidden', uploading);
  $('dropzone-uploading')?.classList.toggle('hidden', !uploading);
  const pctEl = $('upload-percent');
  const bar = $('upload-progress-bar');
  if (pctEl) pctEl.textContent = String(percent);
  if (bar) bar.style.width = `${percent}%`;
}

function showImagePreview(src) {
  const wrap = $('image-preview-wrap');
  const preview = $('f-image-preview');
  if (!preview || !wrap) return;
  preview.src = src;
  wrap.classList.remove('hidden');
  initLucide();
}

function clearImageSelection() {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }
  pendingImageFile = null;
  const fileInput = $('f-image-file');
  if (fileInput) fileInput.value = '';
  const urlInput = $('f-image-url');
  if (urlInput) {
    urlInput.value = '';
    urlInput.dataset.pendingUrl = '';
  }
  $('image-preview-wrap')?.classList.add('hidden');
  resetUploadUI();
}

function handleImageFile(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showToast('Please choose an image file (JPG, PNG, WebP).', 'error');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showToast('Image must be under 5MB.', 'error');
    return;
  }

  if (previewObjectUrl) URL.revokeObjectURL(previewObjectUrl);
  pendingImageFile = file;
  previewObjectUrl = URL.createObjectURL(file);
  $('f-image-url').value = '';
  $('f-image-url').dataset.pendingUrl = '';
  showImagePreview(previewObjectUrl);
  resetUploadUI();
}

function initImageUpload() {
  const dropzone = $('image-dropzone');
  const fileInput = $('f-image-file');

  fileInput?.addEventListener('change', (e) => {
    handleImageFile(e.target.files?.[0]);
  });

  $('clear-image-btn')?.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    clearImageSelection();
    $('f-image-url').dataset.existingUrl = '';
  });

  $('f-image-url')?.addEventListener('input', () => {
    const url = $('f-image-url')?.value.trim();
    if (!url) return;
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
      previewObjectUrl = null;
    }
    pendingImageFile = null;
    if (fileInput) fileInput.value = '';
    $('f-image-url').dataset.pendingUrl = '1';
    showImagePreview(url);
  });

  if (!dropzone) return;

  ['dragenter', 'dragover'].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('border-accent', 'bg-accent/5');
    });
  });

  ['dragleave', 'drop'].forEach((ev) => {
    dropzone.addEventListener(ev, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('border-accent', 'bg-accent/5');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const file = e.dataTransfer?.files?.[0];
    handleImageFile(file);
  });
}

/* ——— Modal ——— */
function openForm(firestoreId = null) {
  const product = firestoreId
    ? adminProducts.find((p) => p.firestoreId === firestoreId)
    : null;

  $('form-title').textContent = product ? 'Edit Product' : 'Add Product';
  $('edit-firestore-id').value = firestoreId || '';
  $('f-name').value = product?.name || '';
  $('f-code').value = product?.id || '';
  const priceNum = parsePriceNumber(product?.price);
  $('f-price').value = Number.isNaN(priceNum) ? '' : String(Math.round(priceNum));
  $('f-category').value = product?.category || CATEGORIES[0]?.id || '';
  $('f-description').value = product?.description || '';

  clearImageSelection();
  pendingImageFile = null;
  if (product?.image) {
    $('f-image-url').value = product.image;
    $('f-image-url').dataset.existingUrl = product.image;
    showImagePreview(product.image);
  } else {
    $('f-image-url').dataset.existingUrl = '';
  }

  clearValidation();
  resetUploadUI();
  $('form-modal')?.classList.remove('hidden');
  document.body.classList.add('overflow-hidden');
  initLucide();
}

function closeForm() {
  $('form-modal')?.classList.add('hidden');
  document.body.classList.remove('overflow-hidden');
  $('product-form')?.reset();
  clearImageSelection();
  clearValidation();
}

function setFormSubmitting(loading) {
  const btn = $('form-submit');
  const text = $('form-submit-text');
  const spinner = $('form-submit-spinner');
  if (btn) btn.disabled = loading;
  if (text) text.classList.toggle('hidden', loading);
  if (spinner) spinner.classList.toggle('hidden', !loading);
}

/* ——— CRUD ——— */
async function handleDelete(firestoreId) {
  const product = adminProducts.find((p) => p.firestoreId === firestoreId);
  if (!product) return;
  if (!confirm(`Delete "${product.name}"? This cannot be undone.`)) return;

  try {
    await deleteProduct(firestoreId);
    showToast('Product deleted');
  } catch (err) {
    showToast(err.message, 'error');
  }
}

async function handleFormSubmit(e) {
  e.preventDefault();
  const isEdit = Boolean($('edit-firestore-id')?.value);
  if (!validateForm(isEdit)) {
    showToast('Please fix the form errors', 'error');
    return;
  }

  setFormSubmitting(true);
  $('form-error')?.classList.add('hidden');

  try {
    const code = $('f-code').value.trim().toUpperCase();
    let imageUrl = $('f-image-url').value.trim();
    const fileToUpload = pendingImageFile || $('f-image-file')?.files?.[0];

    if (fileToUpload) {
      setUploadProgress(0, true);
      imageUrl = await uploadProductImage(fileToUpload, code, (percent) => {
        setUploadProgress(percent, true);
      });
      setUploadProgress(100, false);
      $('f-image-url').value = imageUrl;
      showToast('Image uploaded to Firebase Storage');
    }

    if (!imageUrl && isEdit) {
      imageUrl = $('f-image-url')?.dataset.existingUrl || '';
    }

    if (!imageUrl) {
      throw new Error('Product image is required (upload or URL).');
    }

    const payload = {
      name: $('f-name').value.trim(),
      code,
      price: normalizePriceForStorage($('f-price').value.trim()),
      category: $('f-category').value,
      description: $('f-description').value.trim(),
      imageUrl,
      keywords: [],
      featured: false,
      trending: false,
      whatsappNote: '',
    };

    const id = $('edit-firestore-id').value;
    if (id) {
      await updateProduct(id, payload);
      showToast('Product updated successfully');
    } else {
      await addProduct(payload);
      showToast('Product added successfully');
    }
    closeForm();
  } catch (err) {
    const formError = $('form-error');
    if (formError) {
      formError.textContent = err.message;
      formError.classList.remove('hidden');
    }
    showToast(err.message, 'error');
  } finally {
    setFormSubmitting(false);
    resetUploadUI();
  }
}

/* ——— Auth & init ——— */
$('login-form')?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const btn = $('login-submit');
  const errEl = $('login-error');
  errEl?.classList.add('hidden');
  if (btn) btn.disabled = true;

  try {
    await signInWithEmailAndPassword(
      getAuthInstance(),
      $('admin-email').value.trim(),
      $('admin-password').value
    );
  } catch (err) {
    if (errEl) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
  } finally {
    if (btn) btn.disabled = false;
  }
});

$('logout-btn')?.addEventListener('click', async () => {
  await signOut(getAuthInstance());
  showToast('Signed out');
});

$('add-product-btn')?.addEventListener('click', () => openForm());
$('empty-add-btn')?.addEventListener('click', () => openForm());
$('form-close')?.addEventListener('click', closeForm);
$('form-backdrop')?.addEventListener('click', closeForm);
$('product-form')?.addEventListener('submit', handleFormSubmit);

$('sidebar-toggle')?.addEventListener('click', openSidebar);
$('sidebar-overlay')?.addEventListener('click', closeSidebar);

$('admin-search')?.addEventListener('input', (e) => {
  searchQuery = e.target.value;
  renderProductsTable();
});

$('seed-btn')?.addEventListener('click', async () => {
  const btn = $('seed-btn');
  if (btn) btn.disabled = true;
  try {
    const count = await getProductCount();
    if (count > 0 && !confirm('Products already exist. Add sample products anyway?')) return;
    await seedProducts(SEED_PRODUCTS);
    showToast('Sample products seeded');
  } catch (err) {
    showToast(err.message, 'error');
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    if (!$('form-modal')?.classList.contains('hidden')) closeForm();
    else closeSidebar();
  }
});

document.addEventListener('DOMContentLoaded', () => {
  try {
    initFirebase();
  } catch (err) {
    const errEl = $('login-error');
    if (errEl) {
      errEl.textContent = err.message;
      errEl.classList.remove('hidden');
    }
    return;
  }

  initLucide();
  initCategorySelect();
  initImageUpload();

  onAuthStateChanged(getAuthInstance(), (user) => {
    if (user) showDashboardView(user);
    else showLoginView();
  });
});
