/* ============================================================
   invoices.ejs — page script (extracted)
   ============================================================ */

const { createApp, ref, onMounted, computed } = Vue;

createApp({
  setup() {
    const currentUser = ref(null);
    const invoices = ref([]);
    const loading  = ref(true);
    const total    = ref(0);
    const currentPage = ref(1);
    const limit    = ref(20);
    const searchQuery = ref('');
    const fromDate = ref('');
    const toDate   = ref('');
    const todayStats = ref({});
    const currency   = ref('ج.م');
    const curPos     = ref('after');
    const shopName   = ref('');
    const receiptFooter = ref('شكراً لزيارتكم');
    const shopInfo   = ref({});
    const showDetail = ref(false);
    const selectedInvoice = ref(null);
    const showEdit = ref(false);
    const editSaving = ref(false);
    const deletingInvoiceId = ref(null);
    const editError = ref('');
    const productsCatalog = ref([]);
    const reopenDetailAfterEdit = ref(false);
    const activeQuickFilter = ref('');
    const editInvoice = ref(createEditDraft());
    // Keep an older request from overwriting the list or stats after a delete.
    let invoicesRequestId = 0;
    let statsRequestId = 0;
    const isCashier = computed(() => currentUser.value?.role === 'cashier');
    const barcodeProducts = computed(() => productsCatalog.value.filter((product) => product.barcode));

    function createEditItem(item = {}) {
      return {
        uid: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
        product_id: item.product_id ? Number(item.product_id) : null,
        product_name: item.product_name || '',
        linked_name: item.product_name || '',
        barcode: item.barcode || '',
        quantity: Number(item.quantity ?? 1) || 1,
        unit_price: Number(item.unit_price ?? 0) || 0
      };
    }

    function createEditDraft(invoice = {}) {
      const invoiceNetTotal = Math.max(0, Number(invoice.net_total) || 0);
      const existingPaidAmount = Number(invoice.paid_amount) || 0;
      return {
        id: invoice.id || null,
        invoice_number: invoice.invoice_number || '',
        payment_method: invoice.payment_method || 'cash',
        discount: Number(invoice.discount) || 0,
        paid_amount: invoice.paid_amount === undefined || invoice.paid_amount === null || invoice.paid_amount === ''
          ? invoiceNetTotal : Math.max(invoiceNetTotal, existingPaidAmount),
        notes: invoice.notes || '',
        items: Array.isArray(invoice.items) ? invoice.items.map(createEditItem) : []
      };
    }

    const editInvoiceTotal = computed(() => editInvoice.value.items.reduce((sum, item) => sum + editLineSubtotal(item), 0));
    const editInvoiceNetTotal = computed(() => Math.max(0, editInvoiceTotal.value - (Number(editInvoice.value.discount) || 0)));
    const editInvoiceChange = computed(() => Math.max(0, (Number(editInvoice.value.paid_amount) || 0) - editInvoiceNetTotal.value));
    const editInvoiceRemaining = computed(() => Math.max(0, editInvoiceNetTotal.value - (Number(editInvoice.value.paid_amount) || 0)));
    const visibleNetTotal = computed(() => invoices.value.reduce((sum, inv) => sum + (Number(inv.net_total) || 0), 0));
    const visiblePaidTotal = computed(() => invoices.value.reduce((sum, inv) => sum + (Number(inv.paid_amount) || 0), 0));
    const visibleChangeTotal = computed(() => invoices.value.reduce((sum, inv) => sum + (Number(inv.change_amount) || 0), 0));

    const quickFilterTitle = computed(() => {
      if (activeQuickFilter.value === 'today-sales') return isCashier.value ? 'إيرادك اليوم وفواتيرك' : 'مبيعات اليوم وفواتيره';
      if (activeQuickFilter.value === 'today-invoices') return isCashier.value ? 'فواتيرك اليوم' : 'فواتير اليوم';
      if (activeQuickFilter.value === 'all') return isCashier.value ? 'كل فواتيرك' : 'كل الفواتير';
      return '';
    });

    function formatMoney(v) {
      const val = parseFloat(v || 0).toFixed(2);
      return curPos.value === 'before' ? `${currency.value} ${val}` : `${val} ${currency.value}`;
    }

    function formatDate(s) {
      if (!s) return '-';
      return new Date(s).toLocaleDateString('ar-EG', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
    }

    function paymentMethodLabel(method) {
      return method === 'cash' ? 'نقدي' : method === 'card' || method === 'visa' ? 'بطاقة' : method === 'instapay' ? 'انستاباي' : method || 'نقدي';
    }

    function getLocalDateValue() {
      const now = new Date();
      return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    }

    function focusTable() {
      requestAnimationFrame(() => document.querySelector('.data-table')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    }

    function editLineSubtotal(item) {
      return (Number(item.quantity) || 0) * (Number(item.unit_price) || 0);
    }

    async function loadInvoices(page = 1) {
      const requestId = ++invoicesRequestId;
      currentPage.value = page;
      loading.value = true;
      try {
        const params = new URLSearchParams({ page, limit: limit.value });
        if (searchQuery.value) params.append('search', searchQuery.value);
        if (fromDate.value) params.append('from', fromDate.value);
        if (toDate.value) params.append('to', toDate.value);
        const r = await fetch('/api/invoices?' + params);
        const d = await r.json();
        if (!r.ok || !d.success || !Array.isArray(d.data)) throw new Error(d.message || 'تعذر تحديث قائمة الفواتير');

        if (requestId === invoicesRequestId) {
          invoices.value = d.data;
          total.value = Number(d.total) || 0;
        }
      } catch (error) {
        if (requestId === invoicesRequestId) showToast(error.message || 'تعذر تحديث قائمة الفواتير', 'error');
      } finally {
        if (requestId === invoicesRequestId) loading.value = false;
      }
    }

    async function loadProductsCatalog() {
      if (productsCatalog.value.length) return;
      const r = await fetch('/api/products');
      const d = await r.json();
      if (d.success) productsCatalog.value = d.data;
    }

    function resetFilters() {
      searchQuery.value = ''; fromDate.value = ''; toDate.value = '';
      activeQuickFilter.value = '';
      loadInvoices(1);
    }

    async function applyTodayInvoicesFilter() {
      const today = getLocalDateValue();
      fromDate.value = today; toDate.value = today;
      activeQuickFilter.value = 'today-invoices';
      await loadInvoices(1);
      focusTable();
    }

    async function applyTodaySalesFilter() {
      const today = getLocalDateValue();
      fromDate.value = today; toDate.value = today;
      activeQuickFilter.value = 'today-sales';
      await loadInvoices(1);
      focusTable();
    }

    async function showAllInvoices() {
      searchQuery.value = ''; fromDate.value = ''; toDate.value = '';
      activeQuickFilter.value = 'all';
      await loadInvoices(1);
      focusTable();
    }

    async function loadTodayStats() {
      const requestId = ++statsRequestId;
      try {
        const r = await fetch('/api/invoices/stats/today');
        const d = await r.json();
        if (!r.ok || !d.success || !d.data) throw new Error(d.message || 'تعذر تحديث الإحصائيات');
        if (requestId === statsRequestId) todayStats.value = d.data;
      } catch (error) {
        if (requestId === statsRequestId) showToast(error.message || 'تعذر تحديث الإحصائيات', 'error');
      }
    }

    async function viewInvoice(id) {
      const r = await fetch(`/api/invoices/${id}`);
      const d = await r.json();
      if (d.success) { selectedInvoice.value = d.data; showDetail.value = true; }
    }

    function addEditItem() { editInvoice.value.items.push(createEditItem()); }
    function removeEditItem(index) { editInvoice.value.items.splice(index, 1); }

    function findProductById(productId) {
      return productsCatalog.value.find((product) => Number(product.id) === Number(productId)) || null;
    }

    function findProductStock(productId) {
      const product = findProductById(productId);
      return product ? Number(product.stock) : null;
    }

    function findProductByLookup(keyword) {
      const value = String(keyword || '').trim();
      if (!value) return null;
      return productsCatalog.value.find((product) => product.name === value || (product.barcode && product.barcode === value)) || null;
    }

    function syncEditItemProduct(item) {
      const typedValue = String(item.product_name || '').trim();
      const product = findProductByLookup(typedValue);
      if (!product) {
        if (typedValue !== String(item.linked_name || '').trim()) { item.product_id = null; item.barcode = ''; }
        return;
      }
      item.product_id = Number(product.id);
      item.product_name = product.name;
      item.linked_name = product.name;
      item.barcode = product.barcode || '';
      if (!(Number(item.unit_price) > 0)) item.unit_price = Number(product.price) || 0;
    }

    function closeEditModal() {
      showEdit.value = false; editSaving.value = false; editError.value = '';
      reopenDetailAfterEdit.value = false;
      editInvoice.value = createEditDraft();
    }

    async function openEditInvoice(id) {
      await loadProductsCatalog();
      const r = await fetch(`/api/invoices/${id}`);
      const d = await r.json();
      if (!d.success) { showToast(d.message || 'تعذر تحميل بيانات الفاتورة', 'error'); return; }
      reopenDetailAfterEdit.value = showDetail.value && selectedInvoice.value?.id === d.data.id;
      showDetail.value = false; editError.value = '';
      editInvoice.value = createEditDraft(d.data);
      if (!editInvoice.value.items.length) addEditItem();
      showEdit.value = true;
    }

    async function saveInvoiceEdit() {
      const preparedItems = editInvoice.value.items.map((item) => {
        const typedName = String(item.product_name || '').trim();
        const matchedProduct = findProductByLookup(typedName);
        const keepLinkedProduct = item.product_id && typedName === String(item.linked_name || '').trim();
        return {
          product_id: matchedProduct ? Number(matchedProduct.id) : keepLinkedProduct ? Number(item.product_id) : null,
          product_name: matchedProduct ? matchedProduct.name : typedName,
          barcode: matchedProduct ? (matchedProduct.barcode || null) : (String(item.barcode || '').trim() || null),
          quantity: Number(item.quantity), unit_price: Number(item.unit_price)
        };
      }).filter((item) => item.product_name || item.quantity || item.unit_price);

      if (!preparedItems.length) { editError.value = 'أضف صنفًا واحدًا على الأقل'; return; }
      const invalidItem = preparedItems.find((item) => !item.product_name || !Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.unit_price) || item.unit_price < 0);
      if (invalidItem) { editError.value = 'راجع اسم الصنف والكمية والسعر قبل الحفظ'; return; }

      editSaving.value = true; editError.value = '';
      const finalPaidAmount = Math.min(editInvoiceNetTotal.value, Math.max(0, Number(editInvoice.value.paid_amount) || 0));
      editInvoice.value.paid_amount = finalPaidAmount;
      const r = await fetch(`/api/invoices/${editInvoice.value.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          payment_method: editInvoice.value.payment_method,
          discount: Math.max(0, Number(editInvoice.value.discount) || 0),
          paid_amount: finalPaidAmount,
          notes: String(editInvoice.value.notes || '').trim(),
          items: preparedItems
        })
      });
      const d = await r.json();
      editSaving.value = false;
      if (!d.success) { editError.value = d.message || 'تعذر حفظ التعديل'; return; }
      showToast(d.message || 'تم تحديث الفاتورة', 'success');
      showEdit.value = false;
      await loadTodayStats();
      await loadInvoices(currentPage.value);
      if (reopenDetailAfterEdit.value) await viewInvoice(editInvoice.value.id);
      reopenDetailAfterEdit.value = false;
      editInvoice.value = createEditDraft();
    }

    async function deleteInvoice(invoice) {
      if (!invoice?.id || deletingInvoiceId.value) return;
      if (!confirm(`حذف الفاتورة ${invoice.invoice_number || ''}؟ سيتم عكس حركة المخزون المرتبطة بها.`)) return;
      deletingInvoiceId.value = invoice.id;
      try {
        const r = await fetch(`/api/invoices/${invoice.id}`, { method: 'DELETE' });
        const d = await r.json();
        if (!d.success) { showToast(d.message || 'تعذر حذف الفاتورة', 'error'); return; }
        showToast(d.message || 'تم حذف الفاتورة', 'success');
        showDetail.value = false; selectedInvoice.value = null;
        if (showEdit.value && editInvoice.value.id === invoice.id) closeEditModal();
        const nextPage = invoices.value.length === 1 && currentPage.value > 1 ? currentPage.value - 1 : currentPage.value;
        await Promise.all([loadTodayStats(), loadInvoices(nextPage)]);
      } catch { showToast('خطأ في الاتصال بالخادم', 'error'); }
      finally { deletingInvoiceId.value = null; }
    }

    function openReturnForInvoice(id) {
      showDetail.value = false;
      if (window.openInvoiceReturnModal) window.openInvoiceReturnModal(id);
    }
    /* نفس مكوّن الطباعة الحرارية في صفحة الكاشير (pos.ejs):
       بنبني إيصال بنفس تركيب .receipt ونرسله لخدمة الطابعة (9111/9112)،
       ولو الخدمة مش شغالة ننزل على الطباعة من المتصفح. */
    function thermalPrintUrl() {
      const base = location.protocol === 'https:' ? 'https://' + location.hostname + ':9112' : 'http://' + location.hostname + ':9111';
      return base + '/print';
    }

    function buildInvoiceReceiptHtml() {
      const inv = selectedInvoice.value;
      if (!inv) return '';
      const date = formatDate(inv.created_at);
      const payLabel = paymentMethodLabel(inv.payment_method);
      const change = Number(inv.change_amount || 0);
      const discount = Number(inv.discount || 0);
      const cashier = inv.cashier_name || '-';
      const invNumber = inv.invoice_number || ('#' + (inv.id ?? ''));
      const custName = (inv.customer_name || '').trim();
      const custPhone = (inv.customer_phone || '').trim();
      const custAddress = (inv.customer_address || '').trim();
      const hasCustomer = custName || custPhone || custAddress;
      const rows = (inv.items || []).map(it => `
          <tr>
            <td class="it-name">${it.product_name}</td>
            <td>${it.quantity}</td>
            <td>${formatMoney(it.unit_price)}</td>
            <td>${formatMoney(it.subtotal)}</td>
          </tr>`).join('');
      return `
    <div class="receipt">

      <div class="receipt-inv-header">
        <div class="ri-label">رقم الفاتورة</div>
        <div class="ri-number">${invNumber}</div>
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-info">
        <div class="ri-cell"><span>الدفع</span><b>${payLabel}</b></div>
        <div class="ri-cell"><span>المستخدم</span><b>${cashier}</b></div>
        <div class="ri-full"><span>التاريخ</span><b>${date}</b></div>
      </div>

      ${hasCustomer ? `
      <div class="receipt-divider"></div>

      <div class="receipt-cust">
        ${custName ? `<div class="rc-line"><span>العميل</span><b>${custName}</b></div>` : ''}
        ${custAddress ? `<div class="rc-line"><span>العنوان</span><b>${custAddress}</b></div>` : ''}
        ${custPhone ? `<div class="rc-line"><span>التليفون</span><b>${custPhone}</b></div>` : ''}
      </div>` : ''}

      <div class="receipt-divider"></div>

      <table class="receipt-items">
        <thead>
          <tr><th>الصنف</th><th>كمية</th><th>سعر</th><th>إجمالي</th></tr>
        </thead>
        <tbody>
          ${rows}
        </tbody>
      </table>

      <div class="receipt-divider"></div>

      <div class="receipt-row"><span>المجموع</span><span>${formatMoney(inv.total)}</span></div>
      ${discount > 0 ? `<div class="receipt-row"><span>خصم</span><span style="color:#dc2626">-${formatMoney(discount)}</span></div>` : ''}
      <div class="receipt-row receipt-total">
        <span>الإجمالي</span>
        <span style="color:var(--primary)">${formatMoney(inv.net_total)}</span>
      </div>
      ${inv.total_returned > 0 ? `<div class="receipt-row"><span>مرتجع</span><span style="color:#dc2626">-${formatMoney(inv.total_returned)}</span></div>` : ''}
      ${change > 0 ? `
      <div class="receipt-row"><span>المدفوع</span><span>${formatMoney(inv.paid_amount)}</span></div>
      <div class="receipt-row"><span>الباقي</span><span style="color:#2563eb;font-weight:700">${formatMoney(change)}</span></div>` : ''}

      <div class="receipt-divider"></div>

      <div class="receipt-shopinfo">
        <div class="rs-name">${shopInfo.shop_name || shopName.value || 'المحل'}</div>
        ${shopInfo.address ? `<div class="rs-line">${shopInfo.address}</div>` : ''}
        ${shopInfo.phone ? `<div class="rs-line">📞 ${shopInfo.phone}</div>` : ''}
        ${shopInfo.phone2 ? `<div class="rs-line">📞 ${shopInfo.phone2}</div>` : ''}
        ${shopInfo.tax_number ? `<div class="rs-line">رقم ضريبي: ${shopInfo.tax_number}</div>` : ''}
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-footer">${receiptFooter.value || 'شكراً لتعاملكم معنا'}</div>
    </div>`;
    }

    function printToThermal() {
      const html = buildInvoiceReceiptHtml();
      if (!html) return Promise.reject(new Error('لا توجد فاتورة'));
      const css = document.getElementById('receiptPrintStyles')?.textContent || '';
      return fetch(thermalPrintUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ html, css })
      }).then(r => {
        if (!r.ok) return r.json().then(j => { throw new Error(j.error || 'فشلت الطباعة'); });
        return r.json();
      });
    }

    function printInvoice() {
      printToThermal().then(() => {
        showToast('تم إرسال الفاتورة إلى الطابعة', 'success');
      }).catch(err => {
        console.warn('Thermal service unavailable:', err && err.message);
        window.print();
      });
    }
    function doLogout() { if (confirm('تسجيل الخروج؟')) logout(); }

    onMounted(async () => {
      currentUser.value = await getCurrentUser();
      const r = await fetch('/api/settings');
      const d = await r.json();
      if (d.success) {
        currency.value = d.data.currency || 'ج.م';
        curPos.value = d.data.currency_position || 'after';
        shopName.value = d.data.shop_name || '';
        receiptFooter.value = d.data.receipt_footer || 'شكراً لزيارتكم';
      }
      const shopR = await fetch('/api/settings/shop');
      const shopD = await shopR.json();
      if (shopD.success) shopInfo.value = shopD.data || {};
      await loadTodayStats();
      await loadInvoices(1);
    });

    return {
      currentUser, invoices, loading, total, currentPage, limit, searchQuery, fromDate, toDate,
      todayStats, shopName, receiptFooter, showDetail, selectedInvoice,
      showEdit, editSaving, deletingInvoiceId, editError, editInvoice, productsCatalog,
      activeQuickFilter, isCashier, barcodeProducts, visibleNetTotal, visiblePaidTotal, visibleChangeTotal, quickFilterTitle,
      editInvoiceTotal, editInvoiceNetTotal, editInvoiceChange, editInvoiceRemaining,
      formatMoney, formatDate, paymentMethodLabel, editLineSubtotal,
      loadInvoices, resetFilters, applyTodayInvoicesFilter, applyTodaySalesFilter, showAllInvoices,
      viewInvoice, openEditInvoice, closeEditModal,
      addEditItem, removeEditItem, syncEditItemProduct, findProductStock,
      saveInvoiceEdit, deleteInvoice, openReturnForInvoice, printInvoice, doLogout,
    };
  }
}).mount('#app');

const invRetModal = new bootstrap.Modal(document.getElementById('invReturnModal'));
let invRetInvoiceData = null;
let invRetAdditions = [];
let invRetProductsLoaded = false;

function invRetEsc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

async function invRetLoadProducts() {
  if (invRetProductsLoaded) return;
  const r = await fetch('/api/products?active=1');
  const d = await r.json();
  if (!d.success) return;
  const select = document.getElementById('invRetAddProduct');
  select.innerHTML = '<option value="">اختر صنفًا...</option>' + (d.data || []).map((p) => {
    const stock = Number(p.stock) || 0;
    return `<option value="${p.id}" data-name="${invRetEsc(p.name)}" data-price="${Number(p.price) || 0}" data-stock="${stock}">${invRetEsc(p.name)} — متاح ${stock}</option>`;
  }).join('');
  invRetProductsLoaded = true;
}

function invRetSyncAddPrice() {
  const select = document.getElementById('invRetAddProduct');
  const option = select.options[select.selectedIndex];
  if (option && option.value) {
    document.getElementById('invRetAddPrice').value = option.dataset.price || '0';
  }
}

function invRetRenderAdditions() {
  const box = document.getElementById('invRetAddList');
  if (!invRetAdditions.length) {
    box.innerHTML = '<div class="small text-muted">لا توجد أصناف مضافة.</div>';
    invCalcRetTotal();
    return;
  }
  box.innerHTML = `
    <div class="table-responsive">
      <table class="table table-sm align-middle mb-0">
        <thead><tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th><th></th></tr></thead>
        <tbody>
          ${invRetAdditions.map((item, index) => `
            <tr>
              <td>${invRetEsc(item.product_name)}</td>
              <td>${Number(item.quantity)}</td>
              <td>${fmt(item.unit_price)}</td>
              <td><strong>${fmt(Number(item.quantity) * Number(item.unit_price))}</strong></td>
              <td><button type="button" class="btn btn-sm btn-outline-danger" onclick="invRetRemoveAddItem(${index})"><i class="bi bi-x-lg"></i></button></td>
            </tr>`).join('')}
        </tbody>
      </table>
    </div>`;
  invCalcRetTotal();
}

function invRetRemoveAddItem(index) {
  invRetAdditions.splice(Number(index), 1);
  invRetRenderAdditions();
}

function invRetQueueAddItem() {
  const select = document.getElementById('invRetAddProduct');
  const option = select.options[select.selectedIndex];
  if (!option || !option.value) return toast('اختر صنفًا أولاً', 'error');

  const quantity = Number(document.getElementById('invRetAddQty').value);
  const unitPrice = Number(document.getElementById('invRetAddPrice').value);
  if (!Number.isFinite(quantity) || quantity <= 0) return toast('الكمية غير صالحة', 'error');
  if (!Number.isFinite(unitPrice) || unitPrice < 0) return toast('السعر غير صالح', 'error');

  const productId = Number(option.value);
  const stock = Number(option.dataset.stock || 0);
  const queued = invRetAdditions
    .filter((item) => Number(item.product_id) === productId)
    .reduce((sum, item) => sum + Number(item.quantity), 0);
  if (queued + quantity > stock) return toast(`الكمية المتاحة للصنف ${option.dataset.name} هي ${stock}`, 'error');

  invRetAdditions.push({
    product_id: productId,
    product_name: option.dataset.name,
    quantity,
    unit_price: unitPrice
  });
  document.getElementById('invRetAddQty').value = '1';
  invRetRenderAdditions();
}

window.openInvoiceReturnModal = async function(invoiceId) {
  const r = await fetch(`/api/returns/invoice/${invoiceId}`);
  const res = await r.json();
  if (!res.success) return toast(res.message, 'error');
  invRetInvoiceData = res.data;
  const { invoice, items } = res.data;

  invRetAdditions = [];
  invRetRenderAdditions();
  await invRetLoadProducts();
  document.getElementById('invRetAddArea').classList.toggle('d-none', invoice.order_type === 'delivery');
  document.getElementById('invRetAddSummary').classList.toggle('d-none', invoice.order_type === 'delivery');

  document.getElementById('invRetInvoiceNumber').textContent = invoiceId;
  document.getElementById('invRetInvoiceInfo').classList.remove('d-none');
  document.getElementById('invRetInvoiceInfo').innerHTML =
    `<strong>فاتورة رقم:</strong> ${invoice.invoice_number} | <strong>العميل:</strong> ${invoice.customer_name || 'نقدي'} | <strong>الإجمالي:</strong> ${fmt(invoice.net_total)}`;

  const tbody = document.getElementById('invRetItemsBody');
  const hasAvail = items.some(it => it.available_to_return > 0);
  tbody.innerHTML = items.map(it => `
    <tr>
      <td><input type="checkbox" class="form-check-input" onchange="invToggleRetItem(this)" ${it.available_to_return <= 0 ? 'disabled' : ''}></td>
      <td>${it.product_name || '—'}</td>
      <td>${fmt(it.unit_price)}</td>
      <td>${it.quantity}</td>
      <td>${it.already_returned || 0}</td>
      <td>${it.available_to_return}</td>
      <td><input type="number" class="form-control form-control-sm inv-ret-qty" data-id="${it.product_id}" data-price="${it.unit_price}" data-name="${it.product_name || '—'}" min="0" max="${it.available_to_return}" step="0.001" style="width:80px" disabled oninput="invCalcRetTotal()"></td>
    </tr>`).join('');

  document.getElementById('invRetItemsArea').classList.remove('d-none');
  document.getElementById('invRetConfirmBtn').style.display = hasAvail ? '' : 'none';
  invCalcRetTotal();
  invRetModal.show();
};

function invToggleRetItem(cb) {
  const row = cb.closest('tr');
  const qtyInput = row.querySelector('.inv-ret-qty');
  qtyInput.disabled = !cb.checked;
  if (!cb.checked) qtyInput.value = '';
  invCalcRetTotal();
}

function invCalcRetTotal() {
  let total = 0;
  document.querySelectorAll('.inv-ret-qty:not(:disabled)').forEach(inp => {
    const qty = parseFloat(inp.value) || 0;
    const price = parseFloat(inp.dataset.price) || 0;
    if (qty > 0) total += qty * price;
  });
  const added = invRetAdditions.reduce((sum, item) => sum + (Number(item.quantity) || 0) * (Number(item.unit_price) || 0), 0);
  document.getElementById('invRetTotal').textContent = fmt(total);
  document.getElementById('invRetAddTotal').textContent = fmt(added);
  document.getElementById('invRetNetTotal').textContent = fmt(added - total);
}

async function invConfirmReturn() {
  if (!invRetInvoiceData) return toast('الرجاء تحميل بيانات الفاتورة أولاً', 'error');
  const invoiceId = invRetInvoiceData.invoice.id;
  const items = [];
  document.querySelectorAll('.inv-ret-qty:not(:disabled)').forEach(inp => {
    const qty = parseFloat(inp.value) || 0;
    if (qty > 0) items.push({ product_id: parseInt(inp.dataset.id), product_name: inp.dataset.name, quantity: qty, unit_price: parseFloat(inp.dataset.price) });
  });
  if (!items.length) return toast('اختر أصناف وأدخل كميات للإرجاع', 'error');

  const addItems = invRetAdditions.map((item) => ({
    product_id: Number(item.product_id),
    product_name: item.product_name,
    quantity: Number(item.quantity),
    unit_price: Number(item.unit_price)
  }));

  const settingsR = await fetch('/api/settings');
  const settingsData = await settingsR.json();
  const returnPin = settingsData.data?.return_pin || '';
  let pin = '';
  if (returnPin) {
    pin = await promptPin();
    if (!pin) return;
    const verifyR = await fetch('/api/returns/verify-pin', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin })
    });
    const verifyRes = await verifyR.json();
    if (!verifyRes.success) return toast(verifyRes.message, 'error');
  }

  const payload = { original_invoice_id: invoiceId, items, reason: document.getElementById('invRetReason').value.trim(), pin };
  if (addItems.length) payload.add_items = addItems;

  const r = await fetch('/api/returns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });
  const res = await r.json();
  if (res.success) {
    toast(res.message);
    invRetModal.hide();
    setTimeout(() => window.location.reload(), 500);
  } else toast(res.message, 'error');
}
