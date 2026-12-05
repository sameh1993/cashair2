const productsConfig = JSON.parse(document.getElementById('products-config')?.textContent || '{}');
const isAdmin = Boolean(productsConfig.isAdmin);
const prodModal  = new bootstrap.Modal(document.getElementById('prodModal'));
const stockModal = new bootstrap.Modal(document.getElementById('stockModal'));
let debTimer;
let latestProductsRequestId = 0;
let allCategories = Array.from(document.querySelectorAll('#catFilter option'))
  .map((o) => o.value)
  .filter(Boolean);
let showDeleted = false;

function esc(value) {
  return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

/* ── Client rendering (used only after API calls) ───────────────── */
function renderKpis(rows) {
  document.getElementById('kpiTotal').textContent = rows.length;
  document.getElementById('kpiAvail').textContent = rows.filter((p) => Number(p.stock) > 0).length;
  document.getElementById('kpiOut').textContent   = rows.filter((p) => Number(p.stock) <= 0).length;
  const value = rows.reduce((sum, p) => sum + Number(p.cost_price || 0) * Number(p.stock || 0), 0);
  document.getElementById('kpiValue').textContent = fmt(value);
}

function rowHtml(p) {
  const stock = Number(p.stock);
  const min = Number(p.min_quantity || 5);
  const badge = stock <= 0 ? 'bg-danger' : stock <= min ? 'bg-warning text-dark' : 'badge-paid';
  const actions = isAdmin
    ? `<button class="btn btn-sm btn-outline-secondary" data-action="stock" data-id="${esc(p.id)}" data-name="${esc(p.name)}" title="تعديل مخزون"><i class="bi bi-boxes"></i></button>
       <button class="btn btn-sm btn-outline-primary ms-1" data-action="edit" data-id="${esc(p.id)}" title="تعديل الصنف"><i class="bi bi-pencil"></i></button>
       <button class="btn btn-sm btn-outline-danger ms-1" data-action="delete" data-id="${esc(p.id)}" data-name="${esc(p.name)}" title="حذف الصنف"><i class="bi bi-trash"></i></button>`
    : '<span class="text-muted small">—</span>';
  return `<tr data-product-row data-name="${esc(p.name)}" data-category="${esc(p.category || '')}" data-barcode="${esc(p.barcode || '')}" data-description="${esc(p.description || '')}" data-stock="${esc(p.stock)}" data-cost-price="${esc(p.cost_price || 0)}" data-min-quantity="${esc(p.min_quantity || 5)}">
    <td class="text-muted">${esc(p.id)}</td>
    <td><strong>${esc(p.name)}</strong>${p.description ? `<br><small class="text-muted">${esc(p.description)}</small>` : ''}</td>
    <td class="text-muted small">${esc(p.barcode) || '—'}</td>
    <td>${p.category ? `<span class="badge badge-cash px-2">${esc(p.category)}</span>` : '—'}</td>
    <td class="text-muted">${fmt(p.cost_price || 0)}</td>
    <td class="fw-700 text-primary">${fmt(p.price)}</td>
    <td><span class="badge ${badge} px-2">${esc(p.stock)} ${esc(p.unit) || 'قطعة'}</span></td>
    <td class="text-muted small">${esc(p.unit) || 'قطعة'}</td>
    <td>${actions}</td>
  </tr>`;
}

function renderProducts(data) {
  const rows = Array.isArray(data) ? data : [];
  renderKpis(rows);

  const tb = document.getElementById('tableBody');
  if (!rows.length) {
    const q = document.getElementById('searchInput').value.trim();
    const cat = document.getElementById('catFilter').value;
    tb.innerHTML = (q || cat)
      ? '<tr><td colspan="9" class="text-center text-muted py-4">لا توجد أصناف مطابقة للبحث</td></tr>'
      : '<tr><td colspan="9" class="text-center text-muted py-4">لا توجد أصناف — اضغط «صنف جديد» للإضافة</td></tr>';
    return;
  }
  tb.innerHTML = rows.map(rowHtml).join('');
}

function normalizeArabic(value) {
  return String(value || '').toLowerCase().replace(/[أإآ]/g, 'ا').replace(/ي/g, 'ى').replace(/ة/g, 'ه').trim();
}

function filterProducts() {
  if (showDeleted) return;
  const tableBody = document.getElementById('tableBody');
  const rows = [...tableBody.querySelectorAll('tr[data-product-row]')];
  tableBody.querySelector('[data-filter-empty]')?.remove();
  if (!rows.length) return;

  const query = normalizeArabic(document.getElementById('searchInput').value);
  const category = normalizeArabic(document.getElementById('catFilter').value);
  const visibleRows = [];
  rows.forEach((row) => {
    const matchesCategory = !category || normalizeArabic(row.dataset.category) === category;
    const searchableText = normalizeArabic([
      row.dataset.name,
      row.dataset.barcode,
      row.dataset.description,
      row.dataset.category
    ].join(' '));
    const matchesQuery = !query || searchableText.includes(query);
    row.hidden = !(matchesCategory && matchesQuery);
    if (!row.hidden) visibleRows.push(row);
  });

  document.getElementById('kpiTotal').textContent = visibleRows.length;
  document.getElementById('kpiAvail').textContent = visibleRows.filter((row) => Number(row.dataset.stock) > 0).length;
  document.getElementById('kpiOut').textContent = visibleRows.filter((row) => Number(row.dataset.stock) <= 0).length;
  document.getElementById('kpiValue').textContent = fmt(visibleRows.reduce(
    (sum, row) => sum + Number(row.dataset.costPrice || 0) * Number(row.dataset.stock || 0), 0
  ));

  if (!visibleRows.length) {
    tableBody.insertAdjacentHTML('beforeend', '<tr data-filter-empty><td colspan="9" class="text-center text-muted py-4">لا توجد أصناف مطابقة للبحث أو الفئة المحددة</td></tr>');
  }
}

function renderCategories(categories) {
  const categoryRecords = Array.isArray(categories)
    ? categories.map((category) => typeof category === 'string' ? { id: null, name: category } : category)
    : [];
  allCategories = categoryRecords.map((category) => category.name);
  const catSel = document.getElementById('catFilter');
  const curVal = catSel.value;
  catSel.innerHTML = '<option value="">كل الفئات</option>' +
    allCategories.map((c) => `<option value="${esc(c)}"${c === curVal ? ' selected' : ''}>${esc(c)}</option>`).join('');
  document.getElementById('catList').innerHTML =
    allCategories.map((c) => `<option value="${esc(c)}">`).join('');
}

async function loadCategories() {
  try {
    const response = await fetch('/api/products/categories', { credentials: 'same-origin' });
    const res = await response.json();
    if (!response.ok || !res.success) throw new Error(res.message || 'تعذر تحميل التصنيفات');
    renderCategories(res.data || []);
    return true;
  } catch (error) {
    toast(error.message || 'تعذر تحميل التصنيفات', 'error');
    return false;
  }
}

/* ── API reads (only for subsequent refreshes) ──────────────────── */
async function load() {
  const requestId = ++latestProductsRequestId;

  try {
    const response = await fetch('/api/products', { credentials: 'same-origin' });
    if (!response.ok) throw new Error('تعذر تحميل الأصناف');

    const res = await response.json();
    if (requestId !== latestProductsRequestId) return;
    if (!res.success) {
      toast(res.message || 'فشل تحميل الأصناف', 'error');
      return;
    }
    if (!Array.isArray(res.data)) throw new Error('بيانات الأصناف غير صالحة');

    if (showDeleted) { await renderDeleted(); return; }
    renderProducts(res.data);
    filterProducts();
  } catch {
    if (requestId === latestProductsRequestId) {
      toast('فشل تحميل الأصناف — تحقق من الاتصال بالسيرفر', 'error');
    }
  }
}

async function renderDeleted() {
  const tb = document.getElementById('tableBody');
  let deleted = [];
  try {
    const res = await fetch('/api/products/deleted').then((r) => r.json());
    if (!res.success) {
      tb.innerHTML = '<tr><td colspan="9" class="text-center text-danger py-4">فشل تحميل المحذوفات</td></tr>';
      return;
    }
    deleted = res.data || [];
  } catch {
    tb.innerHTML = '<tr><td colspan="9" class="text-center text-danger py-4">فشل تحميل المحذوفات</td></tr>';
    return;
  }

  if (!deleted.length) {
    tb.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-4">لا توجد أصناف محذوفة</td></tr>';
    return;
  }

  tb.innerHTML = deleted.map((p) => `
    <tr class="table-light">
      <td class="text-muted">${esc(p.id)}</td>
      <td><strong class="text-decoration-line-through">${esc(p.name)}</strong></td>
      <td class="text-muted small">${esc(p.barcode) || '—'}</td>
      <td>${p.category ? `<span class="badge bg-secondary px-2">${esc(p.category)}</span>` : '—'}</td>
      <td class="text-muted">${fmt(p.cost_price || 0)}</td>
      <td class="fw-700 text-primary">${fmt(p.price)}</td>
      <td colspan="2" class="text-center text-muted">محذوف</td>
      <td>
        <button class="btn btn-sm btn-success" data-action="restore" data-id="${esc(p.id)}" title="استرجاع الصنف">
          <i class="bi bi-arrow-counterclockwise me-1"></i> استعادة
        </button>
      </td>
    </tr>`).join('');
}

function toggleDeleted() {
  showDeleted = !showDeleted;
  const btn = document.getElementById('delToggleBtn');
  btn.classList.toggle('active', showDeleted);
  btn.innerHTML = showDeleted
    ? '<i class="bi bi-arrow-left-right"></i> رجوع للأصناف النشطة'
    : '<i class="bi bi-trash3"></i> المحذوفة';
  document.getElementById('searchInput').value = '';
  load();
}

async function restore(id) {
  const r = await api('PUT', `/api/products/${id}/restore`);
  if (r && r.success) { toast(r.message); load(); }
  else toast((r && r.message) || 'فشل في استرجاع الصنف', 'error');
}

/* ── Actions ────────────────────────────────────────────────────── */
function openModal() {
  ['editId','fName','fBarcode','fCategory','fCost','fPrice','fQty','fMinQty','fDesc']
    .forEach((id) => { document.getElementById(id).value = ''; });
  document.getElementById('fUnit').value = 'قطعة';
  document.getElementById('modalTitle').textContent = 'صنف جديد';
  stopBarcodeScan();
  prodModal.show();
  /* بعد ما المودال يخلص يظهر (transition) → نفعل فوكس على الباركود عشان السكانر الخارجي يكتب مباشرة */
  document.getElementById('prodModal').addEventListener('shown.bs.modal', function handler() {
    const b = document.getElementById('fBarcode');
    if (b) { b.focus(); b.select(); }
    this.removeEventListener('shown.bs.modal', handler);
  });
}

async function edit(id) {
  const res = await fetch(`/api/products/${id}`).then((r) => r.json());
  const p = res.data || res.product || res;
  if (!res.success || !p) return toast(res.message || 'تعذر تحميل بيانات الصنف', 'error');

  document.getElementById('editId').value      = id;
  document.getElementById('fName').value       = p.name || '';
  document.getElementById('fBarcode').value    = p.barcode || '';
  document.getElementById('fCategory').value   = p.category || '';
  document.getElementById('fCost').value       = p.cost_price || 0;
  document.getElementById('fPrice').value      = p.price || 0;
  document.getElementById('fQty').value        = p.stock || 0;
  document.getElementById('fMinQty').value     = p.min_quantity || 5;
  document.getElementById('fUnit').value       = p.unit || 'قطعة';
  document.getElementById('fDesc').value       = p.description || '';
  document.getElementById('modalTitle').textContent = 'تعديل الصنف';
  prodModal.show();
}

async function save() {
  const id   = document.getElementById('editId').value;
  const body = {
    name:        document.getElementById('fName').value.trim(),
    barcode:     document.getElementById('fBarcode').value.trim(),
    category:    document.getElementById('fCategory').value.trim(),
    cost_price:  parseFloat(document.getElementById('fCost').value) || 0,
    price:       parseFloat(document.getElementById('fPrice').value) || 0,
    quantity:    parseFloat(document.getElementById('fQty').value) || 0,
    min_quantity:parseFloat(document.getElementById('fMinQty').value) || 5,
    unit:        document.getElementById('fUnit').value,
    description: document.getElementById('fDesc').value.trim()
  };
  if (!body.name) return toast('الاسم مطلوب', 'error');
  if (!body.price) return toast('سعر البيع مطلوب', 'error');

  const r = await api(id ? 'PUT' : 'POST', id ? `/api/products/${id}` : '/api/products', body);
  if (r && r.success) {
    toast(r.message);
    prodModal.hide();
    document.getElementById('searchInput').value = '';
    document.getElementById('catFilter').value = '';
    await Promise.all([load(), loadCategories()]);
  } else {
    toast((r && r.message) || 'فشل في حفظ الصنف', 'error');
  }
}

function openStock(id, name) {
  document.getElementById('stockProdId').value     = id;
  document.getElementById('stockProdName').textContent = name;
  document.getElementById('stockQty').value        = '';
  stockModal.show();
}

async function saveStock() {
  const id  = document.getElementById('stockProdId').value;
  const op  = document.getElementById('stockOp').value;
  const qty = parseFloat(document.getElementById('stockQty').value);
  if (!qty && op !== 'set') return toast('أدخل الكمية', 'error');

  const r = await api('PUT', `/api/products/${id}/stock`, { operation: op, quantity: qty });
  if (r && r.success) {
    toast(r.message);
    stockModal.hide();
    await load();
  } else {
    toast((r && r.message) || 'فشل في تعديل المخزون', 'error');
  }
}

async function del(id, name) {
  if (!confirm(`حذف الصنف "${name}"؟\n\nالصنف هيتم نقله للمحذوفات ويمكن استعادته من زر «المحذوفة» في أي وقت.`)) return;
  const r = await api('DELETE', `/api/products/${id}`);
  if (r && r.success) {
    toast(r.message);
    await Promise.all([load(), loadCategories()]);
  } else {
    toast((r && r.message) || 'فشل في حذف الصنف', 'error');
  }
}

/* ═══ قراءة الباركود بالسكانر ═══
   - سكانر خارجي (USB/بلوتوث): مفروض حقل fBarcode ياخد الفوكس وهو بيكتب الرقم + Enter.
   - على الموبايل: بنستخدم كاميرا (BarcodeDetector) عشان نمسح من غير ما تكتب. */
let _barcodeStream = null;

function showBarcodeHint(msg, ok = true) {
  const h = document.getElementById('barcodeScanHint');
  if (!h) return;
  h.style.display = 'block';
  h.textContent = msg;
  h.style.color = ok ? 'var(--primary)' : 'var(--danger)';
}

async function scanBarcode() {
  const input = document.getElementById('fBarcode');

  /* الأذونات والكاميرا ممنوعة أصلًا على HTTP — نحل المشكلة قبل ما نستدعي أي شيء */
  const secure = window.isSecureContext; /* true فقط على HTTPS/localhost */
  const hasCamApi = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  if (!secure || !hasCamApi) {
    /* الكاميرا مش هتشتغل → نوصل رسالة واضحة + بديل السكانر الخارجي */
    input.focus();
    input.select();
    const reason = !secure
      ? 'الكاميرا محتاجة اتصال آمن (HTTPS). المتصفح بيمنعها على HTTP عادي.'
      : 'المتصفح لا يدعم الكاميرا هنا.';
    showBarcodeHint(
      '⚠️ ' + reason + '\nالحلول: (1) فعّل HTTPS عشان الكاميرا تشتغل، أو (2) استخدم سكانر باركود خارجي — سكّن في الحقل اللي تحت وهيكتب الرقم، أو (3) اكتب الرقم يدويًا.',
      false);
    return;
  }

  /* ليستقرر احنا هانستخدم BarcodeDetector ولا jsQR (fallback) */
  const useNative = 'BarcodeDetector' in window;

  /* نبدأ الكاميرا ونعرضها داخل صندوق */
  let stream;
  let video;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    _barcodeStream = stream;
    video = document.createElement('video');
    video.srcObject = stream;
    video.style.cssText = 'width:100%;max-width:340px;border-radius:10px;margin:8px 0;';
    video.setAttribute('playsinline','');
    await video.play();
  } catch (err) {
    /* الكاميرا رفضت/مش متاحة → رسالة واضحة حسب السبب */
    stopBarcodeScan();
    if (_barcodeStream) { try { _barcodeStream.getTracks().forEach(t=>t.stop()); } catch(_){} _barcodeStream = null; }
    const name = (err && (err.name || '')) ;
    input.focus();
    input.select();
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
      showBarcodeHint('⚠️ تم رفض إذن الكاميرا. اسمح للكاميرا من إعدادات المتصفح، أو اضغط مرتين.', false);
    } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      showBarcodeHint('⚠️ لا توجد كاميرا على الجهاز، أو الكاميرا مغلقة. استخدم سكانر خارجي أو اكتب الرقم.', false);
    } else {
      showBarcodeHint('⚠️ تعذر فتح الكاميرا (' + (name || err?.message || 'خطأ') + '). استخدم سكانر خارجي أو اكتب الرقم.', false);
    }
    return;
  }

  /* نعرض الفيديو جوه الحقل بصندوق */
  const hint = document.getElementById('barcodeScanHint');
  hint.style.display = 'block';
  hint.textContent = '';
  const scanBox = document.createElement('div');
  scanBox.id = 'barcodeScanBox';
  Object.assign(scanBox.style, { position:'relative', width:'100%', maxWidth:'340px', margin:'8px 0' });
  const cancelBtn = document.createElement('div');
  cancelBtn.textContent = '✕ إلغاء';
  Object.assign(cancelBtn.style, { position:'absolute', top:'6px', left:'6px', padding:'2px 10px', background:'rgba(0,0,0,.6)', color:'#fff', borderRadius:'6px', cursor:'pointer', fontSize:'12px', zIndex:'5' });
  cancelBtn.onclick = stopBarcodeScan;
  scanBox.appendChild(video);
  scanBox.appendChild(cancelBtn);
  hint.appendChild(scanBox);

  let done = false;
  const finish = (code) => {
    if (done) return;
    done = true;
    stopBarcodeScan();
    if (code) {
      input.value = code;
      input.focus();
      showBarcodeHint('تم التقاط الباركود: ' + code);
    }
  };

  if (useNative) {
    /* 1) BarcodeDetector (سريع، متاح في Chrome حديث) */
    const det = new BarcodeDetector({ formats: ['ean_13','ean_8','code_128','upc_a','upc_e','qr_code','code_39','itf','codabar'] });
    const tick = async () => {
      if (done) return;
      try {
        const codes = await det.detect(video);
        if (codes && codes.length) { finish(codes[0].rawValue); return; }
      } catch (_) {}
      setTimeout(tick, 180);
    };
    tick();
  } else if (window.jsQR) {
    /* 2) jsQR (fallback — يعمل على أي HTTPS بلا اعتماد) */
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const tick = () => {
      if (done) return;
      try {
        if (video.readyState >= 2 && video.videoWidth > 0) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
          if (code && code.data) { finish(code.data); return; }
        }
      } catch (_) {}
      setTimeout(tick, 200);
    };
    tick();
  } else {
    /* 3) مفروض مايحصلش — الملف jsQR موجود لكن المكتبة مش متوفراة */
    setTimeout(() => finish(null), 1);
    setTimeout(() => {
      if (!done) showBarcodeHint('⚠️ تعذر تحميل مكتبة المسح. أعد فتح الصفحة.', false);
    }, 3000);
  }
}

function stopBarcodeScan() {
  const box = document.getElementById('barcodeScanBox');
  if (box) box.remove();
  if (_barcodeStream) {
    try { _barcodeStream.getTracks().forEach(t => t.stop()); } catch(_) {}
    _barcodeStream = null;
  }
}

/* ── Events (no inline handlers) ────────────────────────────────── */
document.getElementById('tableBody').addEventListener('click', (event) => {
  const btn = event.target.closest('button[data-action]');
  if (!btn) return;
  const id = Number(btn.dataset.id);
  const name = btn.dataset.name || '';
  if (btn.dataset.action === 'edit') edit(id);
  else if (btn.dataset.action === 'stock') openStock(id, name);
  else if (btn.dataset.action === 'delete') del(id, name);
  else if (btn.dataset.action === 'restore') restore(id);
});

document.getElementById('catFilter').addEventListener('change', function () {
  const searchValue = productSearchInput.value.trim();
  const looksLikeBrowserEmailAutofill = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(searchValue);
  if (!this.value || looksLikeBrowserEmailAutofill) productSearchInput.value = '';
  filterProducts();
});
document.getElementById('searchInput').addEventListener('input', () => {
  clearTimeout(debTimer);
  debTimer = setTimeout(filterProducts, 150);
});
document.getElementById('addProductBtn').addEventListener('click', openModal);
document.getElementById('saveProductBtn').addEventListener('click', save);
document.getElementById('saveStockBtn').addEventListener('click', saveStock);
document.getElementById('scanBarcodeBtn').addEventListener('click', scanBarcode);
document.getElementById('fBarcode').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    document.getElementById('fName').focus();
  }
});

const delToggleBtn = document.getElementById('delToggleBtn');
if (delToggleBtn) delToggleBtn.addEventListener('click', toggleDeleted);

const productSearchInput = document.getElementById('searchInput');
function clearRestoredProductSearch() {
  if (!productSearchInput.value) return;
  productSearchInput.value = '';
  load();
}

// This page does not persist filters; clear values restored/autofilled by the browser.
clearRestoredProductSearch();
window.addEventListener('pageshow', clearRestoredProductSearch);
