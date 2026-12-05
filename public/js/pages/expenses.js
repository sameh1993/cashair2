/* ============================================================
   expenses.ejs — page script (extracted)
   ============================================================ */

const expModal = new bootstrap.Modal(document.getElementById('expenseModal'));

/* بما أن الـ API الحالي لا يرجع أسماء الموظفين، نجلب المستخدمين لعرض "بواسطة"
   عند وجود created_by — نكتفي برقم بسيط بدون تجهيز إضافي لعدم وجود endpoint. */

const today    = new Date();
const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
const todayStr = today.toISOString().split('T')[0];
const firstStr = firstDay.toISOString().split('T')[0];

document.getElementById('expFrom').value = firstStr;
document.getElementById('expTo').value   = todayStr;
document.getElementById('eDate').value   = todayStr;

async function loadExpenses() {
  const from = document.getElementById('expFrom').value;
  const to   = document.getElementById('expTo').value;
  const r = await fetch(`/api/reports/expenses?from=${from}&to=${to}`);
  const { data, total } = await r.json();

  document.getElementById('expTotal').textContent = fmt(total);
  document.getElementById('expCount').textContent = (data || []).length;

  const days = Math.max(1, Math.round((new Date(to) - new Date(from)) / 86400000) + 1);
  document.getElementById('expAvg').textContent = fmt(total / days);

  const tb = document.getElementById('expBody');
  if (!data.length) {
    tb.innerHTML = '<tr><td colspan="7" class="text-center text-muted py-4">لا توجد مصروفات في هذه الفترة</td></tr>';
  } else {
    tb.innerHTML = data.map((e, i) => `
      <tr>
        <td>${i+1}</td>
        <td class="small">${fmtDate(e.expense_date)}</td>
        <td><span class="badge badge-pending px-2">${e.category}</span></td>
        <td class="small text-muted">${e.description || '—'}</td>
        <td class="text-end fw-700 text-danger">${fmt(e.amount)}</td>
        <td class="small text-muted">${e.created_by ? '#' + e.created_by : '—'}</td>
        <td class="text-end">
          <button class="btn btn-sm btn-outline-danger" onclick="delExpense(${e.id})"><i class="bi bi-trash"></i></button>
        </td>
      </tr>`).join('');
  }

  renderCategories(data);
  renderImpact(total);
}

function renderCategories(data) {
  const box = document.getElementById('expCategories');
  const byCat = {};
  (data || []).forEach(e => byCat[e.category] = (byCat[e.category] || 0) + Number(e.amount));
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [,v]) => s + v, 0) || 1;

  box.innerHTML = !entries.length
    ? '<p class="text-muted mb-0">لا توجد بيانات</p>'
    : entries.map(([cat, val]) => `
        <div class="d-flex justify-content-between align-items-center mb-2">
          <span class="small">${cat}</span>
          <span class="small fw-700">${fmt(val)}</span>
        </div>
        <div class="progress mb-2" style="height:6px">
          <div class="progress-bar bg-danger" style="width:${(val/total*100).toFixed(1)}%"></div>
        </div>`).join('')
      + `<hr><div class="d-flex justify-content-between align-items-center">
          <span class="fw-700">الإجمالي</span>
          <span class="fw-800 text-danger">${fmt(total)}</span>
        </div>`;
}

async function renderImpact(expenseTotal) {
  const box = document.getElementById('expImpact');
  if (!expenseTotal) { box.innerHTML = '<p class="text-muted mb-0">أضف مصروفات لعرض أثرها</p>'; return; }
  try {
    const r = await fetch('/api/reports/profit-loss');
    const { data } = await r.json();
    if (!data) { box.innerHTML = '<p class="text-muted mb-0">لا يوجد تقرير حالي</p>'; return; }
    const profit = Number(data.net_profit);
    box.innerHTML = `
      <div class="d-flex justify-content-between mb-2">
        <span>مجمل الربح (قبل المصروفات)</span>
        <span class="fw-700">${fmt(data.gross_profit)}</span>
      </div>
      <div class="d-flex justify-content-between mb-2">
        <span>المصروفات</span>
        <span class="fw-700 text-danger">(${fmt(expenseTotal)})</span>
      </div>
      <hr>
      <div class="d-flex justify-content-between">
        <span class="fw-800">صافي الربح</span>
        <span class="fw-800 ${profit >= 0 ? 'text-success' : 'text-danger'}">${fmt(profit)}</span>
      </div>`;
  } catch (_) { box.innerHTML = ''; }
}

function openExpenseModal() { expModal.show(); }

async function saveExpense() {
  const body = {
    category:     document.getElementById('eCategory').value,
    amount:       document.getElementById('eAmount').value,
    expense_date: document.getElementById('eDate').value,
    description:  document.getElementById('eDesc').value
  };
  if (!body.category || !body.amount || !body.expense_date)
    return toast('يرجى ملء الحقول المطلوبة', 'error');

  const r = await api('POST', '/api/reports/expenses', body);
  if (r.success) {
    toast(r.message);
    expModal.hide();
    document.getElementById('eCategory').value = '';
    document.getElementById('eAmount').value = '';
    document.getElementById('eDesc').value = '';
    loadExpenses();
  } else toast(r.message, 'error');
}

async function delExpense(id) {
  if (!confirm('حذف هذا المصروف؟')) return;
  const r = await api('DELETE', `/api/reports/expenses/${id}`);
  if (r.success) { toast(r.message); loadExpenses(); }
  else toast(r.message, 'error');
}

loadExpenses();