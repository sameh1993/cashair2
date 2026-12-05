/* ============================================================
   stock-count.ejs — page script (extracted)
   ============================================================ */

let products = [];
let saving = false;

async function loadProducts() {
  const body = document.getElementById('itemsBody');
  body.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">جارٍ تحميل الأصناف...</td></tr>';
  try {
    const response = await fetch('/api/products');
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'تعذر تحميل الأصناف');
    products = (result.data || []).map(p => ({ ...p, actual_quantity: Number(p.stock || 0) }));
    renderRows();
  } catch (error) {
    body.innerHTML = `<tr><td colspan="5" class="text-center text-danger py-4">${error.message}</td></tr>`;
  }
}

function renderRows() {
  const query = document.getElementById('search').value.trim().toLocaleLowerCase('ar');
  const rows = products.filter(p => `${p.name || ''} ${p.barcode || ''}`.toLocaleLowerCase('ar').includes(query));
  document.getElementById('countBadge').textContent = `${products.length} صنف`;
  const body = document.getElementById('itemsBody');
  if (!rows.length) {
    body.innerHTML = `<tr><td colspan="5" class="text-center text-muted py-4">${products.length ? 'لا توجد أصناف مطابقة' : 'لا توجد أصناف'}</td></tr>`;
    return;
  }
  body.innerHTML = rows.map(p => {
    const diff = Number(p.actual_quantity) - Number(p.stock || 0);
    const color = diff > 0 ? 'text-success' : diff < 0 ? 'text-danger' : 'text-muted';
    const sign = diff > 0 ? '+' : '';
    return `<tr>
      <td class="fw-bold">${escapeHtml(p.name)}</td>
      <td class="small text-muted ltr">${escapeHtml(p.barcode || '-')}</td>
      <td>${Number(p.stock || 0)}</td>
      <td><input class="form-control form-control-sm" type="number" min="0" step="0.001" value="${Number(p.actual_quantity)}" aria-label="الكمية الفعلية ${escapeHtml(p.name)}" oninput="setActual(${Number(p.id)}, this.value)"></td>
      <td class="${color} fw-bold" id="diff-${Number(p.id)}">${sign}${diff}</td>
    </tr>`;
  }).join('');
}

function setActual(id, value) {
  const product = products.find(p => Number(p.id) === id);
  if (!product) return;
  product.actual_quantity = value === '' ? 0 : Number(value);
  const diff = product.actual_quantity - Number(product.stock || 0);
  const cell = document.getElementById(`diff-${id}`);
  if (cell) {
    cell.textContent = `${diff > 0 ? '+' : ''}${diff}`;
    cell.className = `${diff > 0 ? 'text-success' : diff < 0 ? 'text-danger' : 'text-muted'} fw-bold`;
  }
}

async function saveCount() {
  if (saving) return;
  if (!products.length) return toast('لا توجد أصناف لحفظ جردها', 'error');
  if (products.some(p => !Number.isFinite(Number(p.actual_quantity)) || Number(p.actual_quantity) < 0)) {
    return toast('تأكد من إدخال كميات صحيحة لكل الأصناف', 'error');
  }
  if (!confirm(`سيتم اعتماد الكميات الفعلية لـ ${products.length} صنف وتسوية أرصدة النظام. هل تريد المتابعة؟`)) return;

  saving = true;
  const button = document.getElementById('saveButton');
  button.disabled = true;
  try {
    const response = await fetch('/api/stock/count', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: document.getElementById('notes').value.trim(), items: products.map(p => ({ product_id: p.id, actual_quantity: Number(p.actual_quantity) })) })
    });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'تعذر حفظ الجرد');
    toast(`${result.message} — ${result.document_number}`);
    await loadProducts();
    document.getElementById('notes').value = '';
  } catch (error) {
    toast(error.message, 'error');
  } finally {
    saving = false;
    button.disabled = false;
  }
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[char]);
}

loadProducts();