/* ============================================================
   stock-report.ejs — page script (synced from view)
   ============================================================ */

let reportData = null;
let activeReportTab = 'all';
const stockReportConfig = JSON.parse(document.getElementById('stockReportConfig')?.textContent || '{}');
const canManageCategories = Boolean(stockReportConfig.canManageCategories);

const reportHeaders = {
  products: `
    <tr>
      <th>#</th>
      <th>الصنف</th>
      <th>الباركود</th>
      <th>الفئة</th>
      <th>الرصيد</th>
      <th>الحد الأدنى</th>
      <th>الحالة</th>
      <th>سعر البيع</th>
      <th>القيمة</th>
    </tr>`,
  movements: `
    <tr>
      <th>#</th>
      <th>التاريخ</th>
      <th>النوع</th>
      <th>رقم المستند</th>
      <th>المورد</th>
      <th>الصنف</th>
      <th>الكمية</th>
    </tr>`,
  categories: `
    <tr>
      <th>#</th>
      <th>التصنيف</th>
      <th>عدد الأصناف</th>
      <th>إجمالي الوحدات</th>
      <th>قيمة التكلفة</th>
      <th>قيمة البيع</th>
      <th>على وشك النفاذ</th>
      <th>ناقص</th>
      ${canManageCategories ? '<th>إجراءات</th>' : ''}
    </tr>`
};

function setReportHeader(kind) {
  const head = document.getElementById('reportHead');
  if (head) head.innerHTML = reportHeaders[kind] || '';
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function countBadge(value, className) {
  return Number(value) > 0
    ? `<span class="badge ${className} px-2">${value}</span>`
    : '<span class="text-muted">0</span>';
}

document.getElementById('reportTabs').addEventListener('click', e => {
  const btn = e.target.closest('.nav-link');
  if (!btn) return;
  activateReportTab(btn.dataset.tab);
});

function activateReportTab(tab) {
  activeReportTab = tab;
  document.querySelectorAll('#reportTabs .nav-link').forEach(l => l.classList.remove('active'));
  document.querySelector(`#reportTabs .nav-link[data-tab="${tab}"]`)?.classList.add('active');
  renderTable(tab);
}

async function addStockCategory() {
  if (!canManageCategories) return;
  const name = window.prompt('اكتب اسم التصنيف الجديد')?.trim();
  if (!name) return;
  const response = await api('POST', '/api/products/categories', { name });
  if (!response?.success) return toast(response?.message || 'تعذرت إضافة التصنيف', 'error');
  toast(response.message);
  activateReportTab('categories');
  await load();
}

async function editStockCategory(id, currentName) {
  const name = window.prompt('اكتب اسم التصنيف الجديد', currentName)?.trim();
  if (!name || name === currentName) return;
  const response = await api('PUT', `/api/products/categories/${id}`, { name });
  if (!response?.success) return toast(response?.message || 'تعذر تعديل التصنيف', 'error');
  toast(response.message);
  await load();
}

async function deleteStockCategory(id, name) {
  if (!window.confirm(`حذف تصنيف "${name}"؟ ستُنقل أصنافه إلى تصنيف عام.`)) return;
  const response = await api('DELETE', `/api/products/categories/${id}`);
  if (!response?.success) return toast(response?.message || 'تعذر حذف التصنيف', 'error');
  toast(response.message);
  await load();
}

document.getElementById('reportBody').addEventListener('click', (event) => {
  const button = event.target.closest('button[data-category-action]');
  if (!button) return;
  const id = Number(button.dataset.id);
  const name = button.dataset.name;
  if (button.dataset.categoryAction === 'edit') editStockCategory(id, name);
  else if (button.dataset.categoryAction === 'delete') deleteStockCategory(id, name);
});

document.getElementById('addStockCategoryBtn')?.addEventListener('click', addStockCategory);

async function load() {
  const [reportResponse, categoriesResponse] = await Promise.all([
    fetch('/api/stock/report', { credentials: 'same-origin' }),
    fetch('/api/products/categories', { credentials: 'same-origin' }).catch(() => null)
  ]);
  const res = await reportResponse.json();
  if (!res.success) return toast(res.message, 'error');
  reportData = res.data;
  if (categoriesResponse?.ok) {
    const categoriesResult = await categoriesResponse.json();
    reportData.category_records = categoriesResult.success && Array.isArray(categoriesResult.data)
      ? categoriesResult.data
      : [];
  } else {
    reportData.category_records = [];
  }

  const { stats } = reportData;
  document.getElementById('summaryCards').innerHTML = `
    <div class="col-6 col-md-3">
      <div class="kpi-card d-flex align-items-center gap-3">
        <div class="kpi-icon kpi-blue"><i class="bi bi-box-seam"></i></div>
        <div><div class="kpi-label">إجمالي الأصناف</div><div class="kpi-value" id="kpiTotal">${stats.total_products}</div></div>
      </div>
    </div>
    <div class="col-6 col-md-3">
      <div class="kpi-card d-flex align-items-center gap-3">
        <div class="kpi-icon kpi-amber"><i class="bi bi-cubes"></i></div>
        <div><div class="kpi-label">إجمالي الوحدات</div><div class="kpi-value" id="kpiItems">${stats.total_items}</div></div>
      </div>
    </div>
    <div class="col-6 col-md-3">
      <div class="kpi-card d-flex align-items-center gap-3">
        <div class="kpi-icon kpi-red"><i class="bi bi-exclamation-triangle"></i></div>
        <div><div class="kpi-label">على وشك النفاذ</div><div class="kpi-value" id="kpiLow">${stats.low_stock_count}</div></div>
      </div>
    </div>
    <div class="col-6 col-md-3">
      <div class="kpi-card d-flex align-items-center gap-3">
        <div class="kpi-icon ${stats.out_of_stock_count > 0 ? 'kpi-red' : 'kpi-green'}"><i class="bi bi-x-circle"></i></div>
        <div><div class="kpi-label">ناقص</div><div class="kpi-value" id="kpiOut">${stats.out_of_stock_count}</div></div>
      </div>
    </div>`;

  renderTable(activeReportTab);
}

function renderTable(tab) {
  if (!reportData) return;
  const tbody = document.getElementById('reportBody');
  const titleMap = { all: 'كل الأصناف', categories: 'التصنيفات', low: 'على وشك النفاذ', out: 'ناقص', movements: 'آخر الحركات' };
  document.getElementById('tableTitle').textContent = titleMap[tab] || '';

  let list;
  if (tab === 'low') list = reportData.low_stock;
  else if (tab === 'out') list = reportData.out_of_stock;
  else if (tab === 'movements') return renderMovements();
  else if (tab === 'categories') return renderCategories();
  else list = reportData.products;
  setReportHeader('products');

  document.getElementById('rowCount').textContent = list.length;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="text-center text-muted py-4"><i class="bi bi-check-circle text-success fs-3 d-block mb-2"></i>جميع الأصناف متوفرة بكميات كافية</td></tr>';
    return;
  }

  tbody.innerHTML = list.map((p, i) => {
    const stock = Number(p.stock);
    const min = Number(p.min_quantity || 5);
    const price = Number(p.price);
    const cost = Number(p.cost_price || price);
    const value = stock * cost;
    let status, badgeClass;
    if (stock <= 0) { status = 'ناقص'; badgeClass = 'bg-danger'; }
    else if (stock <= min) { status = 'على وشك النفاذ'; badgeClass = 'bg-warning text-dark'; }
    else { status = 'متوفر'; badgeClass = 'badge-paid'; }

    return `<tr>
      <td class="text-muted small">${i+1}</td>
      <td><strong>${p.name}</strong></td>
      <td class="ltr small text-muted">${p.barcode || '—'}</td>
      <td>${p.category ? `<span class="badge badge-cash px-2">${p.category}</span>` : '—'}</td>
      <td class="fw-bold ${stock <= 0 ? 'text-danger' : stock <= min ? 'text-warning' : ''}">${stock}</td>
      <td class="text-muted small">${min}</td>
      <td><span class="badge ${badgeClass} px-2">${status}</span></td>
      <td class="fw-700 text-primary">${fmt(price)}</td>
      <td class="text-muted small">${fmt(value)}</td>
    </tr>`;
  }).join('');
}

function renderCategories() {
  setReportHeader('categories');
  const tbody = document.getElementById('reportBody');
  const statistics = new Map((reportData.categories || []).map((category) => [category.category, category]));
  const hiddenCategories = new Set(['عام', 'غير مصنف']);
  const list = (reportData.category_records || [])
    .filter((category) => !hiddenCategories.has(String(category.name || '').trim()))
    .map((category) => ({
      id: category.id,
      category: category.name,
      ...(statistics.get(category.name) || {})
    }));
  for (const category of reportData.categories || []) {
    if (hiddenCategories.has(category.category)) continue;
    if (!list.some((item) => item.category === category.category)) list.push(category);
  }
  document.getElementById('rowCount').textContent = list.length;

  if (!list.length) {
    tbody.innerHTML = `<tr><td colspan="${canManageCategories ? 9 : 8}" class="text-center text-muted py-4">لا توجد تصنيفات</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map((c, i) => `
    <tr>
      <td class="text-muted small">${i + 1}</td>
      <td><strong>${escapeHtml(c.category)}</strong></td>
      <td>${Number(c.products_count || 0)}</td>
      <td class="fw-bold">${Number(c.total_units || 0)}</td>
      <td class="text-muted small">${fmt(c.cost_value || 0)}</td>
      <td class="fw-700 text-primary">${fmt(c.retail_value || 0)}</td>
      <td>${countBadge(c.low_stock_count || 0, 'bg-warning text-dark')}</td>
      <td>${countBadge(c.out_of_stock_count || 0, 'bg-danger')}</td>
      ${canManageCategories ? `<td class="text-nowrap">
        <button type="button" class="btn btn-sm btn-outline-primary" data-category-action="edit" data-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.category)}" ${!c.id || c.category === 'عام' ? 'disabled title="التصنيف العام ثابت"' : ''}>
          <i class="bi bi-pencil"></i> تعديل
        </button>
        <button type="button" class="btn btn-sm btn-outline-danger ms-1" data-category-action="delete" data-id="${escapeHtml(c.id)}" data-name="${escapeHtml(c.category)}" ${!c.id || c.category === 'عام' ? 'disabled title="لا يمكن حذف التصنيف العام"' : ''}>
          <i class="bi bi-trash"></i> حذف
        </button>
      </td>` : ''}
    </tr>`).join('');
}

function renderMovements() {
  setReportHeader('movements');
  const tbody = document.getElementById('reportBody');
  const list = reportData.recent_movements || [];
  document.getElementById('rowCount').textContent = list.length;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">لا توجد حركات حديثة</td></tr>';
    return;
  }

  const typeMap = { purchase: 'إضافة', return_to_supplier: 'مرتجع', adjustment: 'تسوية' };
  const typeIcon = { purchase: 'bi-box-arrow-in-down text-success', return_to_supplier: 'bi-box-arrow-up text-danger', adjustment: 'bi-sliders text-secondary' };
  tbody.innerHTML = list.map((m, i) => {
    const isOut = m.type === 'return_to_supplier';
    return `<tr>
      <td class="text-muted small">${i+1}</td>
      <td class="small">${new Date(m.created_at).toLocaleString('ar-EG')}</td>
      <td><i class="${typeIcon[m.type] || 'bi-circle'} ms-1"></i>${typeMap[m.type] || m.type}</td>
      <td class="ltr small text-muted">${m.document_number || '—'}</td>
      <td>${m.supplier_name || '—'}</td>
      <td>${m.product_name}</td>
      <td class="${isOut ? 'text-danger' : 'text-success'} fw-bold">${isOut ? '−' : '+'}${m.quantity}</td>
    </tr>`;
  }).join('');
}

setReportHeader('products');
load();

const qpModal = new bootstrap.Modal(document.getElementById('quickProductModal'));

function quickProductModal() {
  ['qpName','qpBarcode','qpPrice','qpCategory'].forEach(id => document.getElementById(id).value = '');
  qpModal.show();
}

async function quickProductSave() {
  const name = document.getElementById('qpName').value.trim();
  const price = parseFloat(document.getElementById('qpPrice').value) || 0;
  if (!name || !price) return toast('الاسم وسعر البيع مطلوبان', 'error');
  const r = await fetch('/api/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name,
      barcode: document.getElementById('qpBarcode').value.trim(),
      price,
      category: document.getElementById('qpCategory').value.trim() || 'عام',
      quantity: 0
    })
  });
  const res = await r.json();
  if (res.success) { toast(res.message); qpModal.hide(); load(); }
  else toast(res.message, 'error');
}
