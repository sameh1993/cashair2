/* ============================================================
   accounts.ejs — page script (extracted)
   ============================================================ */

let accountType = 'customer';
let selectedAccount = null;
const accountsByType = JSON.parse(document.getElementById('accountsData').textContent);
accountType = accountsByType.accountType === 'supplier' ? 'supplier' : 'customer';
const paymentModal = new bootstrap.Modal(document.getElementById('paymentModal'));
const money = value => `${Number(value || 0).toLocaleString('ar-EG', {minimumFractionDigits:2, maximumFractionDigits:2})} ج.م`;

function currentAccounts() {
  return accountsByType[accountType] || [];
}

function renderType() {
  document.getElementById('customerTab').className = accountType === 'customer' ? 'btn btn-primary' : 'btn btn-outline-primary';
  document.getElementById('supplierTab').className = accountType === 'supplier' ? 'btn btn-primary' : 'btn btn-outline-primary';
  document.getElementById('listTitle').textContent = accountType === 'customer' ? 'أرصدة العملاء' : 'مستحقات الموردين';

  let visible = 0;
  document.querySelectorAll('#accountsBody tr[data-type]').forEach((row) => {
    const show = row.dataset.type === accountType;
    row.style.display = show ? '' : 'none';
    if (show) visible += 1;
  });

  document.getElementById('recordCount').textContent = visible;
  document.getElementById('accountsEmpty').style.display = visible ? 'none' : '';
}

function setType(type) {
  accountType = type === 'supplier' ? 'supplier' : 'customer';
  renderType();
  history.replaceState(null, '', `?type=${accountType}`);
}

function openPayment(id) {
  selectedAccount = currentAccounts().find(account => Number(account.id) === Number(id));
  if (!selectedAccount) return;
  document.getElementById('paymentTitle').textContent = `سداد ${selectedAccount.name}`;
  document.getElementById('paymentBalance').textContent = money(selectedAccount.balance);
  document.getElementById('paymentAmount').value = '';
  document.getElementById('paymentAmount').max = Number(selectedAccount.balance);
  document.getElementById('paymentMethod').value = 'cash';
  document.getElementById('paymentNotes').value = '';
  document.getElementById('paymentHistory').innerHTML = '';
  document.getElementById('submitPayment').style.display = '';
  paymentModal.show();
}

async function showHistory(id) {
  const account = currentAccounts().find(item => Number(item.id) === Number(id));
  if (!account) return;
  selectedAccount = account;
  document.getElementById('paymentTitle').textContent = `سجل سداد ${account.name}`;
  document.getElementById('paymentBalance').textContent = money(account.balance);
  document.getElementById('paymentAmount').value = '';
  document.getElementById('paymentNotes').value = '';
  document.getElementById('submitPayment').style.display = Number(account.balance) > 0 ? '' : 'none';
  document.getElementById('paymentHistory').innerHTML = '<div class="text-center text-muted">جارٍ التحميل...</div>';
  paymentModal.show();
  const response = await fetch(`/api/accounts/payments/${accountType}/${id}`);
  const result = await response.json();
  const history = result.data || [];
  document.getElementById('paymentHistory').innerHTML = `<div class="fw-bold small mb-2">آخر عمليات السداد</div><div class="table-responsive"><table class="table table-sm"><thead><tr><th>المبلغ</th><th>الطريقة</th><th>التاريخ</th></tr></thead><tbody>${history.map(payment => `<tr><td>${money(payment.amount)}</td><td>${payment.payment_method === 'cash' ? 'نقدي' : payment.payment_method === 'card' ? 'بطاقة' : 'أخرى'}</td><td>${new Date(payment.created_at).toLocaleString('ar-EG')}</td></tr>`).join('') || '<tr><td colspan="3" class="text-center text-muted">لا توجد دفعات مسجلة</td></tr>'}</tbody></table></div>`;
}

async function savePayment() {
  if (!selectedAccount) return;
  const button = document.getElementById('submitPayment');
  const amount = Number(document.getElementById('paymentAmount').value);
  if (!Number.isFinite(amount) || amount <= 0 || amount > Number(selectedAccount.balance)) return toast('أدخل مبلغًا صحيحًا لا يتجاوز الرصيد المستحق', 'error');
  button.disabled = true;
  try {
    const response = await fetch('/api/accounts/payments', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({party_type:accountType, party_id:selectedAccount.id, amount, payment_method:document.getElementById('paymentMethod').value, notes:document.getElementById('paymentNotes').value.trim()})});
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.message || 'تعذر تسجيل السداد');
    toast(result.message);
    paymentModal.hide();
    setTimeout(() => location.reload(), 400);
  } catch (error) { toast(error.message, 'error'); }
  finally { button.disabled = false; }
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;

  const action = trigger.dataset.action;
  const id = Number(trigger.dataset.id);

  if (action === 'type') setType(trigger.dataset.type);
  else if (action === 'refresh') location.reload();
  else if (action === 'history') showHistory(id);
  else if (action === 'pay') openPayment(id);
  else if (action === 'save-payment') savePayment();
});

renderType();