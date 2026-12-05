/* ============================================================
   warehouses.ejs — page script (extracted)
   ============================================================ */

async function load() {
  const r = await fetch('/api/warehouses');
  const res = await r.json();
  const warehouses = res.data || res.warehouses || [];
  const wh = warehouses[0];

  const info = document.getElementById('warehouseInfo');
  if (!wh) {
    info.innerHTML = '<div class="col-12"><div class="card"><div class="card-body text-center text-muted py-5"><i class="bi bi-building" style="font-size:3rem;opacity:.2"></i><div class="mt-2">لا يوجد مخزن</div></div></div></div>';
    return;
  }
  info.innerHTML = `<div class="col-md-6">
    <div class="card h-100">
      <div class="card-body">
        <h6 class="fw-800 mb-0"><i class="bi bi-building text-primary me-1"></i>${wh.name}</h6>
        ${wh.location ? `<div class="text-muted small mt-1"><i class="bi bi-geo-alt me-1"></i>${wh.location}</div>` : ''}
        ${wh.is_primary ? '<span class="badge bg-info mt-2">المخزن الرئيسي</span>' : ''}
      </div>
    </div>
  </div>`;

  const pr = await fetch('/api/products');
  const prRes = await pr.json();
  const products = prRes.data || [];
  const tbody = document.getElementById('stockTable');
  if (!products.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">لا توجد منتجات</td></tr>';
    return;
  }
  tbody.innerHTML = products.map((p, i) => `<tr>
    <td>${i + 1}</td>
    <td>${p.name}</td>
    <td class="ltr">${p.barcode || '-'}</td>
    <td>${p.category}</td>
    <td>${p.stock ?? 0}</td>
    <td>${p.price ?? 0}</td>
  </tr>`).join('');
}

load();