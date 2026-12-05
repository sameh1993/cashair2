/* ============================================================
   reports.ejs — page script (extracted)
   ============================================================ */

const expModal = new bootstrap.Modal(document.getElementById('expenseModal'));

// Default dates
const today    = new Date();
const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
const todayStr = today.toISOString().split('T')[0];
const firstStr = firstDay.toISOString().split('T')[0];

['plFrom','expFrom'].forEach(id => document.getElementById(id).value = firstStr);
['plTo',  'expTo'  ].forEach(id => document.getElementById(id).value = todayStr);

// 90 days for products
const d90 = new Date(Date.now()-90*24*60*60*1000).toISOString().split('T')[0];
document.getElementById('prodFrom').value = d90;
document.getElementById('prodTo').value   = todayStr;
document.getElementById('eDate').value    = todayStr;

function switchTab(name, el) {
  document.querySelectorAll('.nav-tabs .nav-link').forEach(a=>a.classList.remove('active'));
  el.classList.add('active');
  ['pl','products','expenses'].forEach(t=>{
    document.getElementById(`tab-${t}`).style.display = t===name?'':'none';
  });
  if (name==='pl')       loadPL();
  if (name==='products') loadProducts();
  if (name==='expenses') loadExpenses();
  return false;
}

// ── P&L ──
async function loadPL() {
  const from = document.getElementById('plFrom').value;
  const to   = document.getElementById('plTo').value;
  document.getElementById('plBody').innerHTML =
    '<div class="text-center py-4"><div class="spinner-border text-primary"></div></div>';

  const r = await fetch(`/api/reports/profit-loss?from=${from}&to=${to}`);
  const { data } = await r.json();
  if (!data) return;

  const d = data;
  const profitColor = d.net_profit >= 0 ? 'var(--primary)' : 'var(--danger)';

  document.getElementById('plBody').innerHTML = `
    <!-- KPI Row -->
    <div class="row g-3 mb-4">
      <div class="col-6 col-md-3">
        <div class="kpi-card d-flex align-items-center gap-3">
          <div class="kpi-icon kpi-blue"><i class="bi bi-receipt"></i></div>
          <div>
            <div class="kpi-label">صافي المبيعات</div>
            <div class="kpi-value">${fmt(d.revenue.net_sales)}</div>
            <div class="small text-muted">${d.revenue.invoice_count} فاتورة</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="kpi-card d-flex align-items-center gap-3">
          <div class="kpi-icon kpi-amber"><i class="bi bi-box-seam"></i></div>
          <div>
            <div class="kpi-label">تكلفة البضاعة</div>
            <div class="kpi-value">${fmt(d.cost.total_cogs)}</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="kpi-card d-flex align-items-center gap-3">
          <div class="kpi-icon kpi-red"><i class="bi bi-wallet2"></i></div>
          <div>
            <div class="kpi-label">إجمالي المصروفات</div>
            <div class="kpi-value">${fmt(d.expenses.total)}</div>
          </div>
        </div>
      </div>
      <div class="col-6 col-md-3">
        <div class="kpi-card d-flex align-items-center gap-3">
          <div class="kpi-icon" style="background:${d.net_profit>=0?'var(--primary-light)':'#fee2e2'};color:${profitColor}">
            <i class="bi bi-graph-${d.net_profit>=0?'up':'down'}-arrow"></i>
          </div>
          <div>
            <div class="kpi-label">صافي الربح</div>
            <div class="kpi-value" style="color:${profitColor}">${fmt(d.net_profit)}</div>
            <div class="small" style="color:${profitColor}">${d.net_margin}٪ هامش</div>
          </div>
        </div>
      </div>
    </div>

    <!-- P&L Statement -->
    <div class="row g-4">
      <div class="col-md-7">
        <table class="table">
          <tbody>
            <tr class="table-light"><td colspan="2" class="fw-700">الإيرادات</td></tr>
            <tr><td>إجمالي المبيعات</td>  <td class="text-end fw-700">${fmt(d.revenue.total_sales)}</td></tr>
            <tr><td class="text-muted ps-4">خصومات ممنوحة</td><td class="text-end text-danger">(${fmt(d.revenue.total_discounts)})</td></tr>
            <tr><td class="text-muted ps-4">مرتجعات</td>       <td class="text-end text-danger">(${fmt(d.revenue.total_returns)})</td></tr>
            <tr class="fw-700" style="border-top:2px solid var(--border)"><td>صافي المبيعات</td><td class="text-end">${fmt(d.revenue.net_sales)}</td></tr>

            <tr><td colspan="2" class="pt-3"></td></tr>
            <tr class="table-light"><td colspan="2" class="fw-700">التكلفة</td></tr>
            <tr><td>تكلفة البضاعة المباعة</td><td class="text-end text-danger">(${fmt(d.cost.total_cogs)})</td></tr>
            <tr class="fw-700" style="border-top:2px solid var(--border);color:var(--primary-mid)">
              <td>مجمل الربح (${d.gross_margin}٪)</td>
              <td class="text-end">${fmt(d.gross_profit)}</td>
            </tr>

            <tr><td colspan="2" class="pt-3"></td></tr>
            <tr class="table-light"><td colspan="2" class="fw-700">المصروفات</td></tr>
            ${d.expenses.by_category.map(e=>`
              <tr><td class="ps-4">${e.category}</td><td class="text-end text-danger">(${fmt(e.total)})</td></tr>
            `).join('')}
            <tr><td>إجمالي المصروفات</td><td class="text-end text-danger">(${fmt(d.expenses.total)})</td></tr>

            <tr style="border-top:3px double var(--border)">
              <td class="fw-800 py-3" style="font-size:1.05rem">صافي الربح / الخسارة</td>
              <td class="text-end fw-800 py-3" style="font-size:1.05rem;color:${profitColor}">
                ${d.net_profit>=0?'':'-'}${fmt(Math.abs(d.net_profit))}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="col-md-5">
        <div class="card h-100" style="border:2px solid ${d.net_profit>=0?'var(--primary)':'var(--danger)'}">
          <div class="card-body text-center d-flex flex-column justify-content-center py-4">
            <div class="mb-2" style="font-size:2rem">${d.net_profit>=0?'📈':'📉'}</div>
            <div class="fw-700 text-muted mb-1">صافي الربح</div>
            <div style="font-size:2rem;font-weight:800;color:${profitColor}">${fmt(d.net_profit)}</div>
            <div class="mt-2 text-muted">هامش الربح الصافي: <strong style="color:${profitColor}">${d.net_margin}٪</strong></div>
            <hr>
            <div class="small text-muted">
              <div>هامش مجمل الربح: ${d.gross_margin}٪</div>
              <div>الفترة: ${d.period.from} → ${d.period.to}</div>
            </div>
          </div>
        </div>
      </div>
    </div>`;
}

// ── Products ──
async function loadProducts() {
  const from = document.getElementById('prodFrom').value;
  const to   = document.getElementById('prodTo').value;

  const r = await fetch(`/api/reports/products?from=${from}&to=${to}`);
  const { data } = await r.json();
  if (!data) return;

  // Summary
  document.getElementById('prodSummary').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-4">
        <div class="kpi-card text-center">
          <div class="kpi-label">إجمالي الأصناف</div>
          <div class="kpi-value">${data.summary.total_products}</div>
        </div>
      </div>
      <div class="col-4">
        <div class="kpi-card text-center">
          <div class="kpi-label">أصناف نشطة</div>
          <div class="kpi-value text-primary">${data.summary.active_products}</div>
        </div>
      </div>
      <div class="col-4">
        <div class="kpi-card text-center">
          <div class="kpi-label">أصناف راكدة</div>
          <div class="kpi-value text-warning">${data.summary.dormant_products}</div>
        </div>
      </div>
    </div>`;

  // Top sellers
  const tb = document.getElementById('topSellersBody');
  if (!data.top_sellers.length) {
    tb.innerHTML = '<tr><td colspan="6" class="text-center text-muted py-3">لا توجد مبيعات في هذه الفترة</td></tr>';
  } else {
    tb.innerHTML = data.top_sellers.map((p,i)=>`
      <tr>
        <td>
          <span class="badge ${i===0?'bg-warning text-dark':i===1?'bg-secondary':i===2?'bg-dark':'badge-cash'} px-2">
            ${i+1}
          </span>
        </td>
        <td><strong>${p.name}</strong></td>
        <td class="fw-700 text-primary">${p.qty_sold}</td>
        <td>${fmt(p.revenue)}</td>
        <td>${p.times_sold} مرة</td>
        <td>
          <span class="badge ${p.stock<=0?'bg-danger':p.stock<=5?'bg-warning text-dark':'badge-paid'} px-2">
            ${p.stock}
          </span>
        </td>
      </tr>`).join('');
  }

  // Dormant
  const db = document.getElementById('dormantBody');
  if (!data.dormant.length) {
    db.innerHTML = '<tr><td colspan="5" class="text-center text-success py-3">✓ لا توجد أصناف راكدة</td></tr>';
  } else {
    db.innerHTML = data.dormant.map(p=>`
      <tr class="${p.stock>0?'table-warning':''}">
        <td><strong>${p.name}</strong></td>
        <td class="text-muted small">${p.barcode||'—'}</td>
        <td>${fmt(p.sell_price)}</td>
        <td>
          <span class="badge ${p.stock<=0?'bg-danger':'bg-warning text-dark'} px-2">${p.stock}</span>
        </td>
        <td>${fmt(p.stock * p.sell_price)}</td>
      </tr>`).join('');
  }
}

// ── Expenses ──
async function loadExpenses() {
  const from = document.getElementById('expFrom').value;
  const to   = document.getElementById('expTo').value;
  const r = await fetch(`/api/reports/expenses?from=${from}&to=${to}`);
  const { data, total } = await r.json();

  document.getElementById('expTotal').textContent = fmt(total);

  const tb = document.getElementById('expBody');
  if (!data.length) {
    tb.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-4">لا توجد مصروفات</td></tr>';
    return;
  }
  tb.innerHTML = data.map(e=>`
    <tr>
      <td><span class="badge badge-pending px-2">${e.category}</span></td>
      <td class="fw-700 text-danger">${fmt(e.amount)}</td>
      <td class="text-muted">${fmtDate(e.expense_date)}</td>
      <td class="text-muted small">${e.description||'—'}</td>
      <td>
        <button class="btn btn-sm btn-outline-danger" onclick="delExpense(${e.id})">
          <i class="bi bi-trash"></i>
        </button>
      </td>
    </tr>`).join('');
}

function openExpenseModal() { expModal.show(); }

async function saveExpense() {
  const body = {
    category:     document.getElementById('eCategory').value,
    amount:       document.getElementById('eAmount').value,
    expense_date: document.getElementById('eDate').value,
    description:  document.getElementById('eDesc').value
  };
  if (!body.category||!body.amount||!body.expense_date)
    return toast('يرجى ملء الحقول المطلوبة','error');

  const r = await api('POST','/api/reports/expenses', body);
  if (r.success) { toast(r.message); expModal.hide(); loadExpenses(); }
  else toast(r.message,'error');
}

async function delExpense(id) {
  if (!confirm('حذف هذا المصروف؟')) return;
  const r = await api('DELETE',`/api/reports/expenses/${id}`);
  if (r.success) { toast(r.message); loadExpenses(); }
  else toast(r.message,'error');
}

// Init
loadPL();