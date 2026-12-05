/* ============================================================
   suppliers.ejs — page script (extracted)
   ============================================================ */

const suppliersData = JSON.parse(document.getElementById('suppliersData').textContent);
const suppliersById = new Map(suppliersData.map((supplier) => [Number(supplier.id), supplier]));
let supDebTimer;
const supplierModal   = new bootstrap.Modal(document.getElementById('supplierModal'));
const supDetailModal  = new bootstrap.Modal(document.getElementById('supDetailModal'));

function applySupFilters() {
  const q = (document.getElementById('supSearchInput').value || '').trim().toLowerCase();
  const rows = Array.from(document.querySelectorAll('#supTableBody tr[data-id]'));

  let visible = 0;
  let active = 0;
  let purchases = 0;
  let dues = 0;

  rows.forEach((row) => {
    const matches = !q
      || row.dataset.name.toLowerCase().includes(q)
      || (row.dataset.phone || '').includes(q);

    row.style.display = matches ? '' : 'none';
    if (!matches) return;

    visible += 1;
    if (row.dataset.active !== '0') active += 1;
    purchases += parseFloat(row.dataset.purchased || 0);
    dues += parseFloat(row.dataset.balance || 0);
  });

  document.getElementById('kpiSupTotal').textContent = visible;
  document.getElementById('kpiSupActive').textContent = active;
  document.getElementById('kpiSupPurchases').textContent = visible ? fmt(purchases) : '—';
  document.getElementById('kpiSupDues').textContent = visible ? fmt(dues) : '—';

  const emptyRow = document.getElementById('supEmptyRow');
  if (emptyRow) emptyRow.style.display = visible ? 'none' : '';
}

function debounceSupFilter() {
  clearTimeout(supDebTimer);
  supDebTimer = setTimeout(applySupFilters, 250);
}

function openSupplierModal() {
  document.getElementById('supEditId').value = '';
  document.getElementById('sName').value     = '';
  document.getElementById('sPhone').value    = '';
  document.getElementById('sPhone2').value   = '';
  document.getElementById('sAddress').value  = '';
  document.getElementById('sTax').value      = '';
  document.getElementById('sNotes').value    = '';
  document.getElementById('supplierModalTitle').textContent = 'مورد جديد';
  supplierModal.show();
}

function editSupplier(id) {
  const data = suppliersById.get(Number(id));
  if (!data) return;
  document.getElementById('supEditId').value = id;
  document.getElementById('sName').value     = data.name || '';
  document.getElementById('sPhone').value    = data.phone || '';
  document.getElementById('sPhone2').value   = data.phone2 || '';
  document.getElementById('sAddress').value  = data.address || '';
  document.getElementById('sTax').value      = data.tax_number || '';
  document.getElementById('sNotes').value    = data.notes || '';
  document.getElementById('supplierModalTitle').textContent = 'تعديل مورد';
  supplierModal.show();
}

async function saveSupplier() {
  const id   = document.getElementById('supEditId').value;
  const body = {
    name:       document.getElementById('sName').value.trim(),
    phone:      document.getElementById('sPhone').value.trim(),
    phone2:     document.getElementById('sPhone2').value.trim(),
    address:    document.getElementById('sAddress').value.trim(),
    tax_number: document.getElementById('sTax').value.trim(),
    notes:      document.getElementById('sNotes').value.trim()
  };
  if (!body.name) { toast('الاسم مطلوب','error'); return; }

  const r = await api(id?'PUT':'POST', id?`/api/suppliers/${id}`:'/api/suppliers', body);
  if (r.success) {
    toast(r.message);
    supplierModal.hide();
    setTimeout(() => location.reload(), 400);
  } else {
    toast(r.message,'error');
  }
}

async function delSupplier(id) {
  const data = suppliersById.get(Number(id));
  if (!data) return;
  if (!confirm(`حذف المورد "${data.name}"؟`)) return;
  const r = await api('DELETE', `/api/suppliers/${id}`);
  if (r.success) {
    toast(r.message);
    setTimeout(() => location.reload(), 400);
  } else {
    toast(r.message,'error');
  }
}

async function showSupplierDetail(id) {
  const supplier = suppliersById.get(Number(id));
  document.getElementById('supDetailName').textContent = supplier ? supplier.name : '';
  document.getElementById('supDetailStatementLink').href = `/suppliers/${id}/statement`;
  document.getElementById('supDetailBody').innerHTML =
    '<div class="text-center py-4"><div class="spinner-border text-primary"></div></div>';
  supDetailModal.show();

  const r = await fetch(`/api/suppliers/${id}`);
  const { data: detail } = await r.json();

  document.getElementById('supDetailBody').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-sm-3">
        <div class="kpi-card">
          <div class="kpi-label">إجمالي المشتريات</div>
          <div class="kpi-value text-primary">${fmt(detail.purchased)}</div>
        </div>
      </div>
      <div class="col-sm-3">
        <div class="kpi-card">
          <div class="kpi-label">إجمالي المرتجعات</div>
          <div class="kpi-value text-warning">${fmt(detail.returned)}</div>
        </div>
      </div>
      <div class="col-sm-3">
        <div class="kpi-card">
          <div class="kpi-label">إجمالي المسدد</div>
          <div class="kpi-value text-success">${fmt(detail.paid)}</div>
        </div>
      </div>
      <div class="col-sm-3">
        <div class="kpi-card">
          <div class="kpi-label">مستحقات له</div>
          <div class="kpi-value ${parseFloat(detail.balance)>0?'text-danger':'text-primary'}">${fmt(detail.balance)}</div>
        </div>
      </div>
    </div>
    <div class="mb-3 small text-muted">
      <span class="me-3"><i class="bi bi-telephone"></i> ${detail.phone||'—'}</span>
      ${detail.phone2?`<span class="me-3"><i class="bi bi-telephone"></i> ${detail.phone2}</span>`:''}
      ${detail.address?`<span class="me-3"><i class="bi bi-geo-alt"></i> ${detail.address}</span>`:''}
      ${detail.tax_number?`<span class="me-3"><i class="bi bi-receipt"></i> ضريبي: ${detail.tax_number}</span>`:''}
    </div>
    <div class="card">
      <div class="card-header"><i class="bi bi-box-arrow-in-down text-primary"></i> آخر أذون الإضافة والمرتجع</div>
      <div class="table-responsive">
        <table class="table mb-0">
          <thead><tr><th>النوع</th><th>رقم المستند</th><th>عدد الأصناف</th><th>بواسطة</th><th>التاريخ</th></tr></thead>
          <tbody>
            ${(detail.documents||[]).map(d=>`
              <tr>
                <td>
                  <span class="badge ${d.type==='purchase'?'badge-paid':'badge-pending'} px-2">
                    ${d.type==='purchase'?'إذن إضافة':'مرتجع مورد'}
                  </span>
                </td>
                <td><strong>${d.document_number}</strong></td>
                <td>${d.items_count} صنف</td>
                <td class="text-muted">${d.created_by_name||'—'}</td>
                <td class="text-muted">${fmtDate(d.created_at)}</td>
              </tr>`).join('') || '<tr><td colspan="5" class="text-center text-muted py-3">لا يوجد أذون لهذا المورد</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;

  const action = trigger.dataset.action;
  const id = Number(trigger.dataset.id);

  if (action === 'new-supplier') openSupplierModal();
  else if (action === 'save-supplier') saveSupplier();
  else if (action === 'detail') showSupplierDetail(id);
  else if (action === 'edit') editSupplier(id);
  else if (action === 'delete') delSupplier(id);
});

document.getElementById('supSearchInput').addEventListener('input', debounceSupFilter);

applySupFilters();