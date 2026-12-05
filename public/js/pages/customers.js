/* ============================================================
   customers.ejs — page script (extracted)
   ============================================================ */

const customersData = JSON.parse(document.getElementById('customersData').textContent);
const customersById = new Map(customersData.map((customer) => [Number(customer.id), customer]));
let debTimer;
const customerModal = new bootstrap.Modal(document.getElementById('customerModal'));
const detailModal   = new bootstrap.Modal(document.getElementById('detailModal'));

function applyFilters() {
  const searchInput = document.getElementById('searchInput');
  let q = (searchInput.value || '').trim();
  // Customer search supports names and phone numbers; ignore email autofill from the browser.
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) {
    searchInput.value = '';
    q = '';
  }
  q = q.toLowerCase();
  const type = document.getElementById('typeFilter').value;
  const rows = Array.from(document.querySelectorAll('#tableBody tr[data-id]'));

  let visible = 0;
  let credit = 0;
  let cash = 0;
  let outstanding = 0;

  rows.forEach((row) => {
    const matches = (!q
      || row.dataset.name.toLowerCase().includes(q)
      || (row.dataset.phone || '').includes(q))
      && (!type || row.dataset.type === type);

    row.style.display = matches ? '' : 'none';
    if (!matches) return;

    visible += 1;
    if (row.dataset.type === 'credit') credit += 1;
    if (row.dataset.type === 'cash' && row.dataset.id !== '1') cash += 1;
    outstanding += parseFloat(row.dataset.outstanding || 0);
  });

  document.getElementById('kpiTotal').textContent = visible;
  document.getElementById('kpiCredit').textContent = credit;
  document.getElementById('kpiCash').textContent = cash;
  document.getElementById('kpiOutstanding').textContent = visible ? fmt(outstanding) : '—';

  const emptyRow = document.getElementById('emptyRow');
  if (emptyRow) emptyRow.style.display = visible ? 'none' : '';
}

function debounceFilter() {
  clearTimeout(debTimer);
  debTimer = setTimeout(applyFilters, 250);
}

function openCustomerModal() {
  document.getElementById('editId').value   = '';
  document.getElementById('fName').value    = '';
  document.getElementById('fPhone').value   = '';
  document.getElementById('fAddress').value = '';
  document.getElementById('fNotes').value   = '';
  document.getElementById('fType').value    = 'cash';
  document.getElementById('customerModalTitle').textContent = 'عميل جديد';
  customerModal.show();
}

function editCustomer(id) {
  const data = customersById.get(Number(id));
  if (!data) return;
  document.getElementById('editId').value   = id;
  document.getElementById('fName').value    = data.name || '';
  document.getElementById('fPhone').value   = data.phone || '';
  document.getElementById('fAddress').value = data.address || '';
  document.getElementById('fNotes').value   = data.notes || '';
  document.getElementById('fType').value    = data.customer_type || 'cash';
  document.getElementById('customerModalTitle').textContent = 'تعديل عميل';
  customerModal.show();
}

async function saveCustomer() {
  const id   = document.getElementById('editId').value;
  const body = {
    name:          document.getElementById('fName').value.trim(),
    phone:         document.getElementById('fPhone').value.trim(),
    address:       document.getElementById('fAddress').value.trim(),
    customer_type: document.getElementById('fType').value,
    notes:         document.getElementById('fNotes').value.trim()
  };
  if (!body.name) { toast('الاسم مطلوب','error'); return; }

  const r = await api(id?'PUT':'POST', id?`/api/customers/${id}`:'/api/customers', body);
  if (r.success) {
    toast(r.message);
    customerModal.hide();
    setTimeout(() => location.reload(), 400);
  } else {
    toast(r.message,'error');
  }
}

async function delCustomer(id) {
  const data = customersById.get(Number(id));
  if (!data) return;
  if (!confirm(`حذف العميل "${data.name}"؟`)) return;
  const r = await api('DELETE', `/api/customers/${id}`);
  if (r.success) {
    toast(r.message);
    setTimeout(() => location.reload(), 400);
  } else {
    toast(r.message,'error');
  }
}

async function showCustomerDetail(id) {
  const data = customersById.get(Number(id));
  const name = data ? data.name : '';
  document.getElementById('detailName').textContent = name;
  document.getElementById('detailStatementLink').href = `/customers/${id}/statement`;
  document.getElementById('detailBody').innerHTML =
    '<div class="text-center py-4"><div class="spinner-border text-primary"></div></div>';
  detailModal.show();

  const r = await fetch(`/api/customers/${id}`);
  const { data: detail } = await r.json();

  document.getElementById('detailBody').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-sm-6">
        <div class="kpi-card">
          <div class="kpi-label">إجمالي مشتريات</div>
          <div class="kpi-value text-primary">${detail.invoices?.length||0} فاتورة</div>
        </div>
      </div>
      <div class="col-sm-6">
        <div class="kpi-card">
          <div class="kpi-label">إجمالي الرصيد المستحق</div>
          <div class="kpi-value ${parseFloat(detail.outstanding)>0?'text-danger':'text-primary'}">
            ${fmt(detail.outstanding)}
          </div>
        </div>
      </div>
    </div>
    <div class="card">
      <div class="card-header"><i class="bi bi-receipt text-primary"></i> آخر الفواتير</div>
      <div class="table-responsive">
        <table class="table mb-0">
          <thead><tr><th>#</th><th>الإجمالي</th><th>المدفوع</th><th>المتبقي</th><th>طريقة الدفع</th><th>التاريخ</th></tr></thead>
          <tbody>
            ${(detail.invoices||[]).map(inv=>`
              <tr>
                <td>${inv.id}</td>
                <td><strong>${fmt(inv.total)}</strong></td>
                <td>${fmt(inv.paid_amount)}</td>
                <td class="${Number(inv.net_total)-Number(inv.paid_amount)>0?'text-danger fw-bold':''}">${fmt(Math.max(0, Number(inv.net_total)-Number(inv.paid_amount)))}</td>
                <td>${inv.payment_method||'نقدي'}</td>
                <td class="text-muted">${fmtDate(inv.created_at)}</td>
              </tr>`).join('') || '<tr><td colspan="6" class="text-center text-muted py-3">لا يوجد فواتير</td></tr>'}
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

  if (action === 'new-customer') openCustomerModal();
  else if (action === 'save-customer') saveCustomer();
  else if (action === 'detail') showCustomerDetail(id);
  else if (action === 'edit') editCustomer(id);
  else if (action === 'delete') delCustomer(id);
});

document.getElementById('searchInput').addEventListener('input', debounceFilter);
document.getElementById('typeFilter').addEventListener('change', applyFilters);

applyFilters();