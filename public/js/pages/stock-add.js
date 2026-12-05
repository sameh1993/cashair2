/* ============================================================
   stock-add.ejs — page script (extracted)
   ============================================================ */

const items = [];

async function loadProducts() {
  const r = await fetch('/api/products');
  const res = await r.json();
  const data = res.data || [];
  const sel = document.getElementById('productSelect');
  sel.innerHTML = '<option value="">-- اختر صنف --</option>' +
    data.map(p => `<option value="${p.id}" data-name="${p.name}" data-price="${p.price}">${p.name} (${p.barcode || '-'})</option>`).join('');
}

function addItem() {
  const sel = document.getElementById('productSelect');
  const qty = Number(document.getElementById('qty').value);
  const price = Number(document.getElementById('price').value);
  if (!sel.value || qty <= 0) return toast('اختر صنف وأدخل كمية صحيحة', 'error');
  const opt = sel.options[sel.selectedIndex];
  items.push({ product_id: Number(sel.value), product_name: opt.dataset.name, quantity: qty, unit_price: price || Number(opt.dataset.price) });
  sel.value = ''; document.getElementById('qty').value = ''; document.getElementById('price').value = '';
  renderItems();
}

function removeItem(i) { items.splice(i, 1); renderItems(); }

function renderItems() {
  const tbody = document.getElementById('itemsBody');
  let totalQty = 0, totalAmt = 0;
  tbody.innerHTML = items.map((it, i) => {
    const total = it.quantity * it.unit_price;
    totalQty += it.quantity; totalAmt += total;
    return `<tr>
      <td>${i+1}</td>
      <td>${it.product_name}</td>
      <td>${it.quantity}</td>
      <td>${it.unit_price}</td>
      <td>${total.toFixed(2)}</td>
      <td><button class="btn btn-sm btn-outline-danger" onclick="removeItem(${i})"><i class="bi bi-x"></i></button></td>
    </tr>`;
  }).join('');
  document.getElementById('totalItems').textContent = totalQty;
  document.getElementById('totalAmount').textContent = totalAmt.toFixed(2);
}

async function submitPurchase() {
  if (!items.length) return toast('أضف صنفًا واحدًا على الأقل', 'error');
  const r = await fetch('/api/stock/purchase', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      supplier_name: document.getElementById('supplierName').value.trim(),
      notes: document.getElementById('notes').value.trim(),
      paid_amount: Number(document.getElementById('paidAmount').value) || 0,
      items
    })
  });
  const res = await r.json();
  if (res.success) {
    toast(res.message);
    items.length = 0;
    renderItems();
    document.getElementById('supplierName').value = '';
    document.getElementById('notes').value = '';
    document.getElementById('paidAmount').value = '0';
    loadRecent();
  } else toast(res.message, 'error');
}

async function loadRecent() {
  const r = await fetch('/api/stock/documents');
  const res = await r.json();
  const data = res.data || [];
  const list = document.getElementById('recentList');
  const purchases = data.filter(d => d.type === 'purchase').slice(0, 10);
  if (!purchases.length) {
    list.innerHTML = '<div class="text-center text-muted small py-4">لا توجد إضافات سابقة</div>';
    return;
  }
  list.innerHTML = purchases.map(d => `
    <div class="border-bottom p-2 small">
      <div class="fw-bold">${d.document_number}</div>
      <div>${d.supplier_name || 'بدون مورد'} — ${d.items.length} صنف</div>
      <div class="text-muted" style="font-size:.7rem">${new Date(d.created_at).toLocaleString('ar-EG')}</div>
    </div>`).join('');
}

loadProducts();
loadRecent();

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
  if (res.success) { toast(res.message); qpModal.hide(); loadProducts(); }
  else toast(res.message, 'error');
}