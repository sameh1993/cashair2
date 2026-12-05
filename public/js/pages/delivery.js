/* ============================================================
   delivery.ejs — page script (extracted)
   ============================================================ */

const deliveryProducts = JSON.parse(document.getElementById('deliveryProducts').textContent);
const newOrderModal = new bootstrap.Modal(document.getElementById('newOrderModal'));
const detailModal   = new bootstrap.Modal(document.getElementById('detailModal'));
let cart = [];
let currentOrder = null;
let queuedItems = [];

const moneyFmt = (value) => Number(value || 0).toLocaleString('ar-EG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateFmt = (value) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('ar-EG');
};

function cartTotal() {
  return cart.reduce((sum, item) => sum + Number(item.quantity) * Number(item.unit_price), 0);
}

function orderTotals() {
  const itemsTotal = cartTotal();
  const manufacturing = Number(document.getElementById('orderManufacturing').value || 0);
  const deliveryFee = Number(document.getElementById('orderDeliveryFee').value || 0);
  const discount = Number(document.getElementById('orderDiscount').value || 0);
  const total = Math.max(0, itemsTotal + manufacturing + deliveryFee - discount);
  const paid = Number(document.getElementById('orderPaid').value || 0);
  return { itemsTotal, total, paid, remaining: Math.max(0, total - paid) };
}

function renderCart() {
  const body = document.getElementById('cartBody');
  if (!cart.length) {
    body.innerHTML = '<tr id="cartEmpty"><td colspan="5" class="text-center text-muted py-3">لم تُضف أصناف بعد</td></tr>';
  } else {
    body.innerHTML = cart.map((item, index) => `
      <tr>
        <td>${item.product_name}</td>
        <td><input type="number" class="form-control form-control-sm" min="0.001" step="0.001" value="${item.quantity}" data-cart-qty="${index}"></td>
        <td><input type="number" class="form-control form-control-sm" min="0" step="0.01" value="${item.unit_price}" data-cart-price="${index}"></td>
        <td><strong>${moneyFmt(Number(item.quantity) * Number(item.unit_price))}</strong></td>
        <td><button type="button" class="btn btn-sm btn-outline-danger" data-action="remove-item" data-index="${index}"><i class="bi bi-x-lg"></i></button></td>
      </tr>`).join('');
  }
  const totals = orderTotals();
  document.getElementById('summaryItems').textContent = moneyFmt(totals.itemsTotal);
  document.getElementById('summaryTotal').textContent = moneyFmt(totals.total);
  document.getElementById('summaryRemaining').textContent = moneyFmt(totals.remaining);
}

function resetNewOrder() {
  cart = [];
  document.getElementById('orderCustomer').value = '';
  document.getElementById('orderCustomerName').value = '';
  document.getElementById('orderCustomerPhone').value = '';
  document.getElementById('orderCustomerAddress').value = '';
  document.getElementById('itemQuantity').value = '1';
  document.getElementById('orderManufacturing').value = '0';
  document.getElementById('orderDeliveryFee').value = '0';
  document.getElementById('orderDiscount').value = '0';
  document.getElementById('orderPaid').value = '0';
  document.getElementById('orderPaymentMethod').value = 'cash';
  document.getElementById('orderNotes').value = '';
  syncItemPrice();
  renderCart();
}

function syncItemPrice() {
  const select = document.getElementById('itemProduct');
  const option = select.options[select.selectedIndex];
  if (option) document.getElementById('itemPrice').value = Number(option.dataset.price || 0);
}

function addItem() {
  const select = document.getElementById('itemProduct');
  const option = select.options[select.selectedIndex];
  if (!option || !option.value) { toast('اختر صنفًا أولاً', 'error'); return; }

  const quantity = Number(document.getElementById('itemQuantity').value);
  const unitPrice = Number(document.getElementById('itemPrice').value);
  if (!Number.isFinite(quantity) || quantity <= 0) { toast('الكمية غير صالحة', 'error'); return; }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) { toast('السعر غير صالح', 'error'); return; }

  const productId = Number(option.value);
  const existing = cart.find((item) => item.product_id === productId && Number(item.unit_price) === unitPrice);
  if (existing) {
    existing.quantity = Number(existing.quantity) + quantity;
  } else {
    cart.push({
      product_id: productId,
      product_name: option.dataset.name,
      quantity,
      unit_price: unitPrice
    });
  }

  document.getElementById('itemQuantity').value = '1';
  renderCart();
}

async function saveOrder() {
  const customerSelect = document.getElementById('orderCustomer');
  const customerOption = customerSelect.options[customerSelect.selectedIndex];
  const customerId = customerSelect.value || null;
  const body = {
    customer_id: customerId,
    customer_name: document.getElementById('orderCustomerName').value.trim()
      || (customerOption && customerId ? customerOption.dataset.name : ''),
    customer_phone: document.getElementById('orderCustomerPhone').value.trim()
      || (customerOption && customerId ? customerOption.dataset.phone : ''),
    customer_address: document.getElementById('orderCustomerAddress').value.trim()
      || (customerOption && customerId ? customerOption.dataset.address : ''),
    items: cart.map((item) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price)
    })),
    manufacturing_cost: Number(document.getElementById('orderManufacturing').value || 0),
    delivery_fee: Number(document.getElementById('orderDeliveryFee').value || 0),
    discount: Number(document.getElementById('orderDiscount').value || 0),
    paid_amount: Number(document.getElementById('orderPaid').value || 0),
    payment_method: document.getElementById('orderPaymentMethod').value,
    notes: document.getElementById('orderNotes').value.trim()
  };

  if (!cart.length) { toast('أضف صنفًا واحدًا على الأقل', 'error'); return; }
  if (!body.customer_name) { toast('اسم العميل مطلوب', 'error'); return; }

  const totals = orderTotals();
  if (body.paid_amount > totals.total + 0.005) { toast('الدفعة الأولى أكبر من إجمالي الطلب', 'error'); return; }

  const response = await api('POST', '/api/delivery', body);
  if (response.success) {
    toast(response.message);
    newOrderModal.hide();
    setTimeout(() => location.reload(), 400);
  } else {
    toast(response.message, 'error');
  }
}

async function showDetail(id) {
  document.getElementById('detailTitle').textContent = 'تفاصيل الطلب';
  document.getElementById('detailBody').innerHTML =
    '<div class="text-center py-4"><div class="spinner-border text-primary"></div></div>';
  detailModal.show();

  const response = await fetch(`/api/delivery/${id}`);
  const payload = await response.json();
  if (!payload.success) {
    document.getElementById('detailBody').innerHTML = `<div class="alert alert-danger mb-0">${payload.message}</div>`;
    return;
  }

  const order = payload.data;
  currentOrder = order;
  queuedItems = [];
  const remaining = Math.max(0, Number(order.net_total) - Number(order.paid_amount));
  const isClosed = order.delivery_status === 'settled';
  const canSettle = order.delivery_status === 'delivered' && remaining <= 0.005;
  const statusOptions = [
    { value: 'preparing', label: 'قيد التحضير' },
    { value: 'delivered', label: 'تم التسليم' }
  ];
  const statusLabel = order.delivery_status === 'settled'
    ? 'تمت التسوية والإغلاق'
    : (statusOptions.find((item) => item.value === order.delivery_status) || statusOptions[0]).label;

  document.getElementById('detailTitle').textContent = `طلب ${order.invoice_number} — ${statusLabel}`;
  document.getElementById('detailBody').innerHTML = `
    <div class="row g-3 mb-3">
      <div class="col-6 col-md-3">
        <div class="kpi-card"><div class="kpi-label">إجمالي الطلب</div><div class="kpi-value">${moneyFmt(order.net_total)}</div></div>
      </div>
      <div class="col-6 col-md-3">
        <div class="kpi-card"><div class="kpi-label">المدفوع</div><div class="kpi-value text-success">${moneyFmt(order.paid_amount)}</div></div>
      </div>
      <div class="col-6 col-md-3">
        <div class="kpi-card"><div class="kpi-label">المتبقي</div><div class="kpi-value ${remaining > 0 ? 'text-danger' : 'text-primary'}">${moneyFmt(remaining)}</div></div>
      </div>
      <div class="col-6 col-md-3">
        <div class="kpi-card"><div class="kpi-label">المصناعية + المواصلات</div><div class="kpi-value">${moneyFmt(Number(order.manufacturing_cost) + Number(order.delivery_fee))}</div></div>
      </div>
    </div>

    <div class="row g-3 mb-3">
      <div class="col-md-6">
        <div class="small text-muted mb-1">العميل</div>
        <div class="fw-bold">${order.customer_name || '—'}</div>
        <div class="small text-muted">${order.customer_phone || '—'}</div>
        <div class="small text-muted">${order.customer_address || ''}</div>
      </div>
      <div class="col-md-6">
        <label class="form-label mb-1">حالة الطلب</label>
        ${isClosed
          ? `<div class="alert alert-success py-2 mb-0"><i class="bi bi-lock-fill me-1"></i>الطلب تمت تسويته وإغلاقه${order.settled_at ? ` بتاريخ ${dateFmt(order.settled_at)}` : ''}</div>`
          : `<div class="d-flex flex-wrap gap-2">
              <select class="form-select form-select-sm" id="detailStatus" style="max-width:200px">
                ${statusOptions.map((item) => `<option value="${item.value}" ${item.value === order.delivery_status ? 'selected' : ''}>${item.label}</option>`).join('')}
              </select>
              <button class="btn btn-sm btn-outline-primary" data-action="save-status" data-id="${order.id}">حفظ الحالة</button>
              ${canSettle ? `<button class="btn btn-sm btn-success" data-action="settle-order" data-id="${order.id}"><i class="bi bi-lock-fill me-1"></i>تسوية وإغلاق الطلب</button>` : ''}
            </div>
            ${!canSettle ? '<small class="text-muted d-block mt-1">التسوية النهائية متاحة بعد التسليم وسداد كامل المبلغ.</small>' : ''}`}
      </div>
    </div>

    <div class="card mb-3">
      <div class="card-header"><i class="bi bi-box-seam text-primary"></i> الأصناف</div>
      <div class="table-responsive">
        <table class="table table-sm mb-0">
          <thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr></thead>
          <tbody>
            ${(order.items || []).map((item) => `
              <tr>
                <td>${item.product_name}</td>
                <td>${Number(item.quantity)}</td>
                <td>${moneyFmt(item.unit_price)}</td>
                <td><strong>${moneyFmt(item.subtotal)}</strong></td>
              </tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card mb-3" ${isClosed ? 'hidden' : ''}>
      <div class="card-header"><i class="bi bi-plus-circle text-primary"></i> إضافة أصناف للطلب</div>
      <div class="card-body">
        <div class="row g-2 align-items-end">
          <div class="col-12 col-md-5">
            <label class="form-label mb-1">الصنف</label>
            <select class="form-select form-select-sm" id="addOrderProduct">
              ${deliveryProducts.map((product) => `<option value="${product.id}" data-name="${product.name}" data-price="${product.price}" data-stock="${product.stock}">${product.name}${Number(product.stock) <= 0 ? ' (غير متوفر)' : ''}</option>`).join('')}
            </select>
          </div>
          <div class="col-4 col-md-2">
            <label class="form-label mb-1">الكمية</label>
            <input type="number" class="form-control form-control-sm" id="addOrderQty" value="1" min="0.001" step="0.001">
          </div>
          <div class="col-4 col-md-2">
            <label class="form-label mb-1">السعر</label>
            <input type="number" class="form-control form-control-sm" id="addOrderPrice" min="0" step="0.01" value="${deliveryProducts[0] ? deliveryProducts[0].price : 0}">
          </div>
          <div class="col-4 col-md-3">
            <button class="btn btn-sm btn-outline-primary w-100" data-action="queue-item">
              <i class="bi bi-plus-lg me-1"></i>إضافة للقائمة
            </button>
          </div>
        </div>
        <div id="queuedItems" class="mt-2"></div>
        <div class="text-end mt-2">
          <button class="btn btn-sm btn-primary" data-action="save-added-items" data-id="${order.id}">
            <i class="bi bi-check2 me-1"></i>حفظ الأصناف المضافة
          </button>
        </div>
      </div>
    </div>

    <div class="card mb-3" ${isClosed ? 'hidden' : ''}>
      <div class="card-header"><i class="bi bi-arrow-return-right text-primary"></i> مرتجع أصناف</div>
      <div class="card-body">
        ${order.returnableItems.length ? `
          <div class="table-responsive mb-2">
            <table class="table table-sm align-middle mb-0">
              <thead><tr><th>الصنف</th><th>الكمية</th><th>مرتجع سابقًا</th><th>المتاح</th><th style="width:140px">كمية المرتجع</th></tr></thead>
              <tbody>
                ${order.returnableItems.map((item) => `
                  <tr>
                    <td>${item.product_name}</td>
                    <td>${item.quantity}</td>
                    <td>${item.already_returned}</td>
                    <td>${item.available_to_return}</td>
                    <td><input type="number" class="form-control form-control-sm" min="0" max="${item.available_to_return}" step="0.001" value="0" data-return-product="${item.product_id}"></td>
                  </tr>`).join('')}
              </tbody>
            </table>
          </div>
          <div class="row g-2 align-items-end">
            <div class="col-md-8">
              <label class="form-label mb-1">سبب المرتجع (اختياري)</label>
              <input type="text" class="form-control form-control-sm" id="returnReason" autocomplete="off">
            </div>
            <div class="col-md-4">
              <button class="btn btn-sm btn-warning w-100" data-action="save-return" data-id="${order.id}">
                <i class="bi bi-arrow-return-right me-1"></i>تسجيل المرتجع
              </button>
            </div>
          </div>` : '<div class="text-muted small">لا توجد أصناف متاحة للمرتجع.</div>'}
      </div>
    </div>

    ${order.returns.length ? `
      <div class="card mb-3">
        <div class="card-header"><i class="bi bi-clock-history text-primary"></i> المرتجعات السابقة</div>
        <div class="table-responsive">
          <table class="table table-sm mb-0">
            <thead><tr><th>#</th><th>المبلغ</th><th>السبب</th><th>بواسطة</th><th>التاريخ</th></tr></thead>
            <tbody>
              ${order.returns.map((record) => `
                <tr>
                  <td>${record.id}</td>
                  <td><strong>${moneyFmt(record.total_refund)}</strong></td>
                  <td>${record.reason || '—'}</td>
                  <td>${record.created_by_name || '—'}</td>
                  <td class="text-muted">${dateFmt(record.created_at)}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>` : ''}

    ${remaining > 0 && !isClosed ? `
      <div class="card mb-3">
        <div class="card-header"><i class="bi bi-cash-coin text-primary"></i> تحصيل المتبقي</div>
        <div class="card-body">
          <div class="row g-2 align-items-end">
            <div class="col-6 col-md-3">
              <label class="form-label mb-1">المبلغ</label>
              <input type="number" class="form-control form-control-sm" id="payAmount" min="0.01" step="0.01" value="${remaining.toFixed(2)}">
            </div>
            <div class="col-6 col-md-3">
              <label class="form-label mb-1">طريقة الدفع</label>
              <select class="form-select form-select-sm" id="payMethod">
                <option value="cash">نقدي</option>
                <option value="card">بطاقة</option>
                <option value="other">أخرى</option>
              </select>
            </div>
            <div class="col-md-3">
              <div class="form-check mt-3">
                <input class="form-check-input" type="checkbox" id="payDeliver" checked>
                <label class="form-check-label" for="payDeliver">تحديد الطلب كتم التسليم</label>
              </div>
            </div>
            <div class="col-md-3">
              <button class="btn btn-sm btn-success w-100" data-action="collect" data-id="${order.id}">
                <i class="bi bi-check2-circle me-1"></i>تسجيل الدفعة
              </button>
            </div>
          </div>
        </div>
      </div>` : ''}

    <div class="card">
      <div class="card-header"><i class="bi bi-clock-history text-primary"></i> سجل الدفعات</div>
      <div class="table-responsive">
        <table class="table table-sm mb-0">
          <thead><tr><th>#</th><th>المبلغ</th><th>الطريقة</th><th>ملاحظات</th><th>بواسطة</th><th>التاريخ</th></tr></thead>
          <tbody>
            ${(order.payments || []).map((payment) => {
              const isRefund = Number(payment.amount) < 0;
              return `
                <tr>
                  <td>${payment.id}</td>
                  <td class="${isRefund ? 'text-danger' : ''}"><strong>${moneyFmt(payment.amount)}</strong>${isRefund ? ' <span class="badge badge-overdue">مرتجع</span>' : ''}</td>
                  <td>${payment.payment_method === 'cash' ? 'نقدي' : payment.payment_method === 'card' ? 'بطاقة' : 'أخرى'}</td>
                  <td>${payment.notes || '—'}</td>
                  <td>${payment.created_by_name || '—'}</td>
                  <td class="text-muted">${dateFmt(payment.created_at)}</td>
                </tr>`;
            }).join('') || '<tr><td colspan="6" class="text-center text-muted py-3">لا توجد دفعات مسجلة</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>`;
}

async function saveStatus(id, statusOverride = '') {
  const status = statusOverride || document.getElementById('detailStatus').value;
  if (status === 'settled' && !confirm('تم تسليم الطلب وسداد كامل المتبقي؟ سيتم إغلاق الطلب نهائيًا.')) return;
  const response = await api('PATCH', `/api/delivery/${id}/status`, { status });
  if (response.success) {
    toast(response.message);
    setTimeout(() => location.reload(), 400);
  } else {
    toast(response.message, 'error');
  }
}

async function saveReturnItems(id) {
  const items = [...document.querySelectorAll('[data-return-product]')]
    .map((input) => ({ product_id: Number(input.dataset.returnProduct), quantity: Number(input.value) }))
    .filter((item) => item.quantity > 0);
  if (!items.length) return toast('حدد كمية مرتجع لصنف واحد على الأقل', 'error');

  let pin = '';
  const settingsResponse = await fetch('/api/settings');
  const settingsData = await settingsResponse.json();
  if (settingsData.data?.return_pin) {
    pin = await promptPin();
    if (!pin) return;
    const verifyResponse = await fetch('/api/returns/verify-pin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    const verifyData = await verifyResponse.json();
    if (!verifyData.success) return toast(verifyData.message, 'error');
  }

  const response = await api('POST', `/api/delivery/${id}/returns`, {
    items,
    reason: document.getElementById('returnReason')?.value.trim() || '',
    pin
  });
  if (!response.success) return toast(response.message, 'error');
  toast(response.message);
  await showDetail(id);
}

async function collectPayment(id) {
  const amount = Number(document.getElementById('payAmount').value);
  const paymentMethod = document.getElementById('payMethod').value;
  const markDelivered = document.getElementById('payDeliver').checked;
  if (!Number.isFinite(amount) || amount <= 0) { toast('المبلغ غير صالح', 'error'); return; }

  const response = await api('POST', `/api/delivery/${id}/payments`, {
    amount,
    payment_method: paymentMethod,
    mark_delivered: markDelivered
  });
  if (response.success) {
    toast(response.message);
    setTimeout(() => location.reload(), 400);
  } else {
    toast(response.message, 'error');
  }
}

function renderQueuedItems() {
  const container = document.getElementById('queuedItems');
  if (!container) return;

  if (!queuedItems.length) {
    container.innerHTML = '<div class="small text-muted">لا توجد أصناف مضافة بعد.</div>';
    return;
  }

  container.innerHTML = `
    <div class="table-responsive">
      <table class="table table-sm align-middle mb-0">
        <thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th></th></tr></thead>
        <tbody>
          ${queuedItems.map((item, index) => `
            <tr>
              <td>${item.product_name}</td>
              <td>${Number(item.quantity)}</td>
              <td>${moneyFmt(item.unit_price)}</td>
              <td><strong>${moneyFmt(Number(item.quantity) * Number(item.unit_price))}</strong></td>
              <td><button type="button" class="btn btn-sm btn-outline-danger" data-action="remove-queued-item" data-index="${index}"><i class="bi bi-x-lg"></i></button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
}

function queueOrderItem() {
  const select = document.getElementById('addOrderProduct');
  const option = select ? select.options[select.selectedIndex] : null;
  if (!option || !option.value) { toast('اختر صنفًا أولاً', 'error'); return; }

  const quantity = Number(document.getElementById('addOrderQty').value);
  const unitPrice = Number(document.getElementById('addOrderPrice').value);
  if (!Number.isFinite(quantity) || quantity <= 0) { toast('الكمية غير صالحة', 'error'); return; }
  if (!Number.isFinite(unitPrice) || unitPrice < 0) { toast('السعر غير صالح', 'error'); return; }

  queuedItems.push({
    product_id: Number(option.value),
    product_name: option.dataset.name,
    quantity,
    unit_price: unitPrice
  });
  document.getElementById('addOrderQty').value = '1';
  renderQueuedItems();
}

async function saveAddedItems(id) {
  if (!queuedItems.length) { toast('أضف صنفًا واحدًا على الأقل', 'error'); return; }

  const response = await api('POST', `/api/delivery/${id}/items`, {
    items: queuedItems.map((item) => ({
      product_id: item.product_id,
      product_name: item.product_name,
      quantity: Number(item.quantity),
      unit_price: Number(item.unit_price)
    }))
  });

  if (response.success) {
    toast(response.message);
    setTimeout(() => location.reload(), 400);
  } else {
    toast(response.message, 'error');
  }
}
async function deleteOrder(id, number) {
  if (!confirm(`إلغاء الطلب ${number} وإرجاع أصنافه للمخزون؟`)) return;
  const response = await api('DELETE', `/api/delivery/${id}`);
  if (response.success) {
    toast(response.message);
    setTimeout(() => location.reload(), 400);
  } else {
    toast(response.message, 'error');
  }
}

document.addEventListener('click', (event) => {
  const trigger = event.target.closest('[data-action]');
  if (!trigger) return;

  const action = trigger.dataset.action;
  const id = Number(trigger.dataset.id);

  if (action === 'new-order') { resetNewOrder(); newOrderModal.show(); }
  else if (action === 'add-item') addItem();
  else if (action === 'remove-item') { cart.splice(Number(trigger.dataset.index), 1); renderCart(); }
  else if (action === 'save-order') saveOrder();
  else if (action === 'detail') showDetail(id);
  else if (action === 'queue-item') queueOrderItem();
  else if (action === 'remove-queued-item') { queuedItems.splice(Number(trigger.dataset.index), 1); renderQueuedItems(); }
  else if (action === 'save-added-items') saveAddedItems(id);
  else if (action === 'save-return') saveReturnItems(id);
  else if (action === 'save-status') saveStatus(id);
  else if (action === 'settle-order') saveStatus(id, 'settled');
  else if (action === 'collect') collectPayment(id);
  else if (action === 'delete') deleteOrder(id, trigger.dataset.number);
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (target.matches('[data-cart-qty]')) {
    const index = Number(target.dataset.cartQty);
    cart[index].quantity = Number(target.value);
    renderCart();
  } else if (target.matches('[data-cart-price]')) {
    const index = Number(target.dataset.cartPrice);
    cart[index].unit_price = Number(target.value);
    renderCart();
  } else if (['orderManufacturing', 'orderDeliveryFee', 'orderDiscount', 'orderPaid'].includes(target.id)) {
    renderCart();
  }
});

document.getElementById('itemProduct').addEventListener('change', syncItemPrice);
document.getElementById('orderCustomer').addEventListener('change', (event) => {
  const option = event.target.options[event.target.selectedIndex];
  if (event.target.value) {
    document.getElementById('orderCustomerName').value = option.dataset.name || '';
    document.getElementById('orderCustomerPhone').value = option.dataset.phone || '';
    document.getElementById('orderCustomerAddress').value = option.dataset.address || '';
  }
});

syncItemPrice();
renderCart();