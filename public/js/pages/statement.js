/* ============================================================
   statement.ejs — page script
   ============================================================ */

(function () {
  const modalElement = document.getElementById('statementMovementModal');
  const body = document.getElementById('statementMovementBody');
  const modal = modalElement ? new bootstrap.Modal(modalElement) : null;

  const money = (value) => Number(value || 0).toLocaleString('ar-EG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });

  const dateTime = (value) => {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('ar-EG', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[character]));

  const paymentMethodLabel = (value) => {
    if (value === 'cash') return 'نقدي';
    if (value === 'card') return 'بطاقة';
    if (value === 'other') return 'أخرى';
    return value || '—';
  };

  const summaryRow = (label, value, className = '') => `
    <div class="d-flex justify-content-between gap-3 py-1 border-bottom">
      <span class="text-muted">${label}</span>
      <strong class="${className}">${value}</strong>
    </div>`;

  const loading = () => {
    body.innerHTML = '<div class="text-center py-4"><div class="spinner-border text-primary"></div></div>';
  };

  const showError = (message) => {
    body.innerHTML = `<div class="alert alert-danger mb-0">${escapeHtml(message)}</div>`;
  };

  const itemsTable = (items) => {
    if (!items || !items.length) {
      return '<div class="text-muted small">لا توجد أصناف مرتبطة بهذه الحركة.</div>';
    }

    return `
      <div class="table-responsive">
        <table class="table table-sm align-middle mb-0">
          <thead>
            <tr>
              <th>#</th>
              <th>الصنف</th>
              <th>الكمية</th>
              <th>السعر</th>
              <th class="text-end">الإجمالي</th>
            </tr>
          </thead>
          <tbody>
            ${items.map((item, index) => {
              const subtotal = item.subtotal ?? item.total ?? (Number(item.quantity) * Number(item.unit_price));
              return `
                <tr>
                  <td class="text-muted">${index + 1}</td>
                  <td>${escapeHtml(item.product_name || item.name || '—')}</td>
                  <td>${Number(item.quantity || 0)}</td>
                  <td>${money(item.unit_price)}</td>
                  <td class="text-end"><strong>${money(subtotal)}</strong></td>
                </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>`;
  };

  async function openMovement(button) {
    if (!modal || !body) return;

    const data = button.dataset;
    const source = data.source;
    const refId = Number(data.refId);
    const reference = data.reference || '';
    const description = data.description || '';
    const debit = Number(data.debit || 0);
    const credit = Number(data.credit || 0);
    const notes = data.notes || '';
    const createdBy = data.createdBy || '';
    const happenedAt = data.happenedAt || '';
    const paymentMethod = data.paymentMethod || '';

    loading();
    modal.show();

    if (source === 'payment') {
      body.innerHTML = `
        <div class="mb-3">
          <div class="fw-bold">${escapeHtml(description || 'سداد حساب')}</div>
          <div class="small text-muted">المستند: <span dir="ltr">${escapeHtml(reference)}</span></div>
        </div>
        <div class="border rounded p-3">
          ${summaryRow('التاريخ', dateTime(happenedAt))}
          ${summaryRow('المبلغ', `${money(credit || debit)} ج.م`, 'text-success')}
          ${summaryRow('طريقة الدفع', paymentMethodLabel(paymentMethod))}
          ${summaryRow('بواسطة', escapeHtml(createdBy || '—'))}
          ${notes ? summaryRow('ملاحظات', escapeHtml(notes)) : ''}
        </div>`;
      return;
    }

    try {
      if (source === 'invoice') {
        const response = await fetch(`/api/invoices/${refId}`);
        const payload = await response.json();
        if (!payload.success || !payload.data) throw new Error(payload.message || 'تعذر تحميل الفاتورة');

        const invoice = payload.data;
        const items = invoice.items || [];
        const remaining = Math.max(0, Number(invoice.net_total) - Number(invoice.paid_amount));

        body.innerHTML = `
          <div class="d-flex justify-content-between align-items-start gap-3 flex-wrap mb-3">
            <div>
              <div class="fw-bold">فاتورة مبيعات</div>
              <div class="small text-muted">رقم المستند: <span dir="ltr">${escapeHtml(invoice.invoice_number || reference)}</span></div>
            </div>
            <div class="text-end small text-muted">${dateTime(invoice.created_at || happenedAt)}</div>
          </div>
          ${itemsTable(items)}
          <div class="border rounded p-3 mt-3">
            ${summaryRow('إجمالي الفاتورة', `${money(invoice.net_total)} ج.م`)}
            ${summaryRow('المدفوع', `${money(invoice.paid_amount)} ج.م`, 'text-success')}
            ${summaryRow('المتبقي', `${money(remaining)} ج.م`, remaining > 0 ? 'text-danger' : 'text-primary')}
            ${summaryRow('طريقة الدفع', paymentMethodLabel(invoice.payment_method))}
            ${invoice.notes ? summaryRow('ملاحظات', escapeHtml(invoice.notes)) : ''}
            ${invoice.cashier_name ? summaryRow('بواسطة', escapeHtml(invoice.cashier_name)) : ''}
          </div>`;
        return;
      }

      if (source === 'purchase' || source === 'return') {
        const response = await fetch(`/api/stock/documents/${refId}`);
        const payload = await response.json();
        if (!payload.success || !payload.data) throw new Error(payload.message || 'تعذر تحميل المستند');

        const document = payload.data;
        const items = document.items || [];
        const total = items.reduce((sum, item) => {
          const subtotal = item.total ?? (Number(item.quantity) * Number(item.unit_price));
          return sum + Number(subtotal || 0);
        }, 0);
        const title = source === 'purchase' ? 'إذن إضافة مشتريات' : 'مرتجع مورد';

        body.innerHTML = `
          <div class="d-flex justify-content-between align-items-start gap-3 flex-wrap mb-3">
            <div>
              <div class="fw-bold">${title}</div>
              <div class="small text-muted">رقم المستند: <span dir="ltr">${escapeHtml(document.document_number || reference)}</span></div>
            </div>
            <div class="text-end small text-muted">${dateTime(document.created_at || happenedAt)}</div>
          </div>
          ${itemsTable(items)}
          <div class="border rounded p-3 mt-3">
            ${summaryRow('إجمالي المستند', `${money(total)} ج.م`)}
            ${document.supplier_name ? summaryRow('المورد', escapeHtml(document.supplier_name)) : ''}
            ${source === 'purchase' ? summaryRow('المدفوع', `${money(document.paid_amount)} ج.م`, 'text-success') : ''}
            ${document.notes ? summaryRow('ملاحظات', escapeHtml(document.notes)) : ''}
            ${document.created_by_name ? summaryRow('بواسطة', escapeHtml(document.created_by_name)) : ''}
          </div>`;
        return;
      }

      body.innerHTML = `
        <div class="border rounded p-3">
          ${summaryRow('البيان', escapeHtml(description || reference))}
          ${summaryRow('التاريخ', dateTime(happenedAt))}
          ${debit ? summaryRow('مدين', `${money(debit)} ج.م`) : ''}
          ${credit ? summaryRow('دائن', `${money(credit)} ج.م`, 'text-success') : ''}
          ${notes ? summaryRow('ملاحظات', escapeHtml(notes)) : ''}
          ${createdBy ? summaryRow('بواسطة', escapeHtml(createdBy)) : ''}
        </div>`;
    } catch (error) {
      showError(error.message || 'تعذر تحميل تفاصيل الحركة');
    }
  }

  document.addEventListener('click', (event) => {
    const printButton = event.target.closest('[data-action="print"]');
    if (printButton) {
      event.preventDefault();
      window.print();
      return;
    }

    const movementButton = event.target.closest('[data-statement-movement]');
    if (movementButton) {
      event.preventDefault();
      openMovement(movementButton);
    }
  });
})();
