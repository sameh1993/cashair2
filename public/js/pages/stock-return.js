/* ============================================================
   stock-return.ejs — page script (extracted)
   ============================================================ */

const items = [];

async function loadProducts() {
  const r = await fetch('/api/products');
  const res = await r.json();
  const data = res.data || [];
  const sel = document.getElementById('productSelect');
  sel.innerHTML = '<option value="">-- اختر صنف --</option>' +
    data.map(p => `<option value="${p.id}" data-name="${p.name}">${p.name} (${p.barcode || '-'}) [المخزون: ${p.stock ?? 0}]</option>`).join('');
}

function addItem() {
  const sel = document.getElementById('productSelect');
  const qty = Number(document.getElementById('qty').value);
  const price = Number(document.getElementById('price').value);
  if (!sel.value || qty <= 0) return toast('اختر صنف وأدخل كمية صحيحة', 'error');
  const opt = sel.options[sel.selectedIndex];
  items.push({ product_id: Number(sel.value), product_name: opt.dataset.name, quantity: qty, unit_price: price });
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

async function submitReturn() {
  if (!items.length) return toast('أضف صنفًا واحدًا على الأقل', 'error');
  const r = await fetch('/api/stock/return', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      supplier_name: document.getElementById('supplierName').value.trim(),
      notes: document.getElementById('notes').value.trim(),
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
    loadRecent();
  } else toast(res.message, 'error');
}

async function loadRecent() {
  const r = await fetch('/api/stock/documents');
  const res = await r.json();
  const data = res.data || [];
  const list = document.getElementById('recentList');
  const returns = data.filter(d => d.type === 'return_to_supplier').slice(0, 10);
  if (!returns.length) {
    list.innerHTML = '<div class="text-center text-muted small py-4">لا توجد مرتجعات سابقة</div>';
    return;
  }
  list.innerHTML = returns.map(d => `
    <div class="border-bottom p-2 small">
      <div class="fw-bold">${d.document_number}</div>
      <div>${d.supplier_name || 'بدون مورد'} — ${d.items.length} صنف</div>
      <div class="text-muted" style="font-size:.7rem">${new Date(d.created_at).toLocaleString('ar-EG')}</div>
    </div>`).join('');
}

loadProducts();
loadRecent();