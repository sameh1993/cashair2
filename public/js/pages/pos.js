/* ============================================================
   pos.ejs — page script (extracted)
   ============================================================ */

    let _receiptModal, _quickCustModal;
    function getReceiptModal() { if (!_receiptModal) _receiptModal = new bootstrap.Modal(document.getElementById('receiptModal')); return _receiptModal; }
    function getQuickCustModal() { if (!_quickCustModal) _quickCustModal = new bootstrap.Modal(document.getElementById('quickCustomerModal')); return _quickCustModal; }

    let allProducts = [];
    let cart = [];   // [{product, qty, unit_price}]
    let payMethod = 'cash';
    let orderType = 'local';
    let shopInfo = {};
    let allCustomers = [];
    let cashierName = JSON.parse(document.getElementById('posPageConfig').textContent).cashierName;

    // ── Init ──
    async function init() {
      const [prodRes, custRes, shopRes] = await Promise.all([
        fetch('/api/products?active=1', { credentials: 'same-origin' }).then(r => r.json()),
        fetch('/api/customers', { credentials: 'same-origin' }).then(r => r.json()),
        fetch('/api/settings/shop', { credentials: 'same-origin' }).then(r => r.json())
      ]);
      allProducts = (prodRes.data || prodRes.products || []).sort((a, b) => {
        const aOut = Number(a.stock) <= 0;
        const bOut = Number(b.stock) <= 0;
        if (aOut !== bOut) return aOut ? 1 : -1;
        const soldDifference = Number(b.total_sold || 0) - Number(a.total_sold || 0);
        if (soldDifference) return soldDifference;
        return String(a.name || '').localeCompare(String(b.name || ''), 'ar');
      });
      shopInfo = shopRes.data || {};
      allCustomers = custRes?.data || [];

      // Categories
      renderCategories();
      renderProducts(allProducts);

      // Customers
      const custSel = document.getElementById('cartCustomer');
      (custRes?.data || []).filter(c => c.id > 1).forEach(c => {
        const o = document.createElement('option'); o.value = c.id; o.textContent = c.name; custSel.appendChild(o);
      });

    }

    function setOrderType(type) {
      orderType = type === 'delivery' ? 'delivery' : 'local';
      const isDelivery = orderType === 'delivery';
      document.getElementById('orderLocalTab').classList.toggle('active', !isDelivery);
      document.getElementById('orderDeliveryTab').classList.toggle('active', isDelivery);
      document.getElementById('orderLocalTab').setAttribute('aria-selected', String(!isDelivery));
      document.getElementById('orderDeliveryTab').setAttribute('aria-selected', String(isDelivery));
      document.getElementById('deliveryFields').style.display = isDelivery ? '' : 'none';
      if (isDelivery) syncDeliveryCustomer();
    }

    function syncDeliveryCustomer() {
      if (orderType !== 'delivery') return;
      const customerId = Number(document.getElementById('cartCustomer').value);
      const customer = allCustomers.find(item => Number(item.id) === customerId);
      if (!customer || customerId <= 1) return;
      document.getElementById('deliveryName').value = customer.name || '';
      document.getElementById('deliveryPhone').value = customer.phone || '';
      document.getElementById('deliveryAddress').value = customer.address || '';
    }

    // ── Products ──
    function renderProducts(list) {
      const grid = document.getElementById('prodGrid');
      if (!list.length) {
        grid.innerHTML = '<div class="text-center text-muted py-4" style="grid-column:1/-1">لا توجد أصناف</div>';
        return;
      }
      grid.innerHTML = list.map(p => `
    <div class="prod-card ${Number(p.stock) <= 0 ? 'out-of-stock' : ''}" onclick="addToCart(${p.id})">
      <div class="prod-name">${p.name}</div>
      <div class="prod-price">${fmt(p.price)}</div>
      <div class="prod-stock">${Number(p.stock) <= 0 ? 'نفذ' : p.stock + ' متاح'}</div>
    </div>`).join('');
    }

    function filterProducts() {
      const q = document.getElementById('prodSearch').value.toLowerCase();
      const cat = document.querySelector('#catChips .active')?.dataset?.cat || '';
      let list = allProducts;
      if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || (p.barcode || '').includes(q));
      if (cat) list = list.filter(p => p.category === cat);
      renderProducts(list);
    }

    function renderCategories() {
      const cats = [...new Set(allProducts.map(p => p.category).filter(Boolean))];
      const container = document.getElementById('catChips');
      container.innerHTML = `<button class="cat-chip active" data-cat="" onclick="selectCategory(this)">الكل</button>`;
      cats.forEach(c => {
        const b = document.createElement('button');
        b.className = 'cat-chip'; b.dataset.cat = c; b.textContent = c;
        b.onclick = () => selectCategory(b);
        container.appendChild(b);
      });
    }

    function selectCategory(el) {
      document.querySelectorAll('#catChips .cat-chip').forEach(b => b.classList.remove('active'));
      el.classList.add('active');
      filterProducts();
    }

    // ── Cart ──
    function addToCart(id) {
      const prod = allProducts.find(p => p.id === id);
      if (!prod) return;
      const existing = cart.find(i => i.product.id === id);
      if (existing) {
        if (existing.qty >= Number(prod.stock)) { toast('لا يوجد مخزون كافي', 'error'); return; }
        existing.qty++;
      } else {
        cart.push({ product: prod, qty: 1, unit_price: Number(prod.price) });
      }
      renderCart();
    }

    // ═══ مسح الباركود بالكاميرا من صفحة الكاشير ═══
    let _posStream = null;

    function stopPosScan() {
      _posStream = null;
      const wrap = document.getElementById('posScanWrap');
      if (wrap) { wrap.style.display = 'none'; wrap.innerHTML = ''; }
    }

    function handlePosCode(code) {
      code = (code || '').trim();
      const prod = allProducts.find(p => (p.barcode || '') === code);
      const input = document.getElementById('prodSearch');
      if (prod) {
        addToCart(prod.id);
        input.value = '';
        filterProducts();
        toast('تمت إضافة: ' + prod.name);
      } else if (code) {
        input.value = code;
        filterProducts();
        toast('لم يوجد منتج بهذا الباركود', 'error');
      }
      stopPosScan();
    }

    async function scanBarcodePOS() {
      const secure = window.isSecureContext;
      const hasCamApi = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

      if (!secure || !hasCamApi) {
        const reason = !secure
          ? 'الكاميرا محتاجة اتصال آمن (HTTPS) — افتح النظام من https://...:3443'
          : 'المتصفح لا يدعم الكاميرا هنا.';
        toast(reason, 'error');
        return;
      }

      const wrap = document.getElementById('posScanWrap');
      wrap.style.display = 'block';
      wrap.innerHTML = '<div class="text-center text-muted py-2"><div class="spinner-border spinner-border-sm"></div> فتح الكاميرا...</div>';

      let video;
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
        _posStream = stream;
        video = document.createElement('video');
        video.srcObject = stream;
        video.style.cssText = 'width:100%;max-width:320px;height:auto;border-radius:10px;margin:8px auto;display:block;';
        video.setAttribute('playsinline', '');
        await video.play();
      } catch (err) {
        stopPosScan();
        const name = (err && err.name) || '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') toast('تم رفض إذن الكاميرا. اسمح لها من إعدادات المتصفح.', 'error');
        else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') toast('لا توجد كاميرا على الجهاز.', 'error');
        else toast('تعذر فتح الكاميرا: ' + (err.message || 'خطأ'), 'error');
        return;
      }

      const cancelBtn = document.createElement('div');
      cancelBtn.textContent = '✕ إلغاء';
      cancelBtn.style.cssText = 'position:absolute;top:6px;right:6px;padding:2px 10px;background:rgba(0,0,0,.6);color:#fff;border-radius:6px;cursor:pointer;font-size:12px;z-index:5;';
      cancelBtn.onclick = stopPosScan;

      const box = document.createElement('div');
      box.style.cssText = 'position:relative;width:100%;max-width:320px;margin:0 auto;';
      box.appendChild(video);
      box.appendChild(cancelBtn);
      wrap.innerHTML = '';
      wrap.appendChild(box);

      let done = false;
      const finish = (code) => { if (done) return; done = true; handlePosCode(code); };

      if ('BarcodeDetector' in window) {
        const det = new BarcodeDetector({ formats: ['ean_13','ean_8','code_128','upc_a','upc_e','qr_code','code_39','itf','codabar'] });
        const tick = async () => {
          if (done) return;
          try {
            const codes = await det.detect(video);
            if (codes && codes.length) { finish(codes[0].rawValue); return; }
          } catch (_) {}
          setTimeout(tick, 180);
        };
        tick();
      } else if (window.jsQR) {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const tick = () => {
          if (done) return;
          try {
            if (video.readyState >= 2 && video.videoWidth > 0) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
              if (code && code.data) { finish(code.data); return; }
            }
          } catch (_) {}
          setTimeout(tick, 200);
        };
        tick();
      } else {
        stopPosScan();
        toast('تعذر تحميل مكتبة المسح — أعد فتح الصفحة.', 'error');
      }
    }

    function changeQty(id, delta) {
      const item = cart.find(i => i.product.id === id);
      if (!item) return;
      item.qty = Math.max(0, item.qty + delta);
      if (item.qty === 0) cart = cart.filter(i => i.product.id !== id);
      renderCart();
    }

    function setQty(id, val) {
      const item = cart.find(i => i.product.id === id);
      if (!item) return;
      const q = parseFloat(val) || 0;
      if (q <= 0) { cart = cart.filter(i => i.product.id !== id); }
      else { item.qty = Math.min(q, Number(item.product.stock)); }
      renderCart();
    }

    function setUnitPrice(id, val) {
      const item = cart.find(i => i.product.id === id);
      if (!item) return;
      const p = parseFloat(val) || 0;
      item.unit_price = Math.max(0, p);
      renderCart();
    }

    function removeFromCart(id) {
      cart = cart.filter(i => i.product.id !== id);
      renderCart();
    }

    function clearCart() {
      cart = [];
      document.getElementById('discountAmt').value = '';
      document.getElementById('discountPct').value = '';
      document.getElementById('cartCustomer').value = '1';
      document.getElementById('deliveryName').value = '';
      document.getElementById('deliveryPhone').value = '';
      document.getElementById('deliveryAddress').value = '';
      setOrderType('local');
      renderCart();
    }

    function renderCart() {
      const empty = document.getElementById('cartEmpty');
      const list = document.getElementById('cartList');
      if (!cart.length) {
        empty.style.display = 'flex';
        list.innerHTML = '';
        calcTotals();
        return;
      }
      empty.style.display = 'none';
      list.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-top">
        <div class="cart-item-name" title="${item.product.name}">${item.product.name}</div>
        <i class="bi bi-x-circle cart-item-del" onclick="removeFromCart(${item.product.id})"></i>
      </div>
      <div class="cart-item-fields">
        <div class="cart-field">
          <label>الكمية</label>
          <div class="qty-wrap">
            <button class="qty-btn" onclick="changeQty(${item.product.id},-1)">−</button>
            <input type="number" value="${item.qty}" min="0.001" step="any"
                   onchange="setQty(${item.product.id}, this.value)" onclick="this.select()">
            <button class="qty-btn" onclick="changeQty(${item.product.id},1)">+</button>
          </div>
        </div>
        <div class="cart-field">
          <label>سعر الوحدة</label>
          <input type="number" value="${item.unit_price}" min="0" step="any"
                 onchange="setUnitPrice(${item.product.id}, this.value)" onclick="this.select()">
        </div>
        <div class="cart-total-field">${fmt(item.unit_price * item.qty)}</div>
      </div>
    </div>`).join('');
      calcTotals();
    }

    function calcTotals() {
      const subtotal = cart.reduce((s, i) => s + i.unit_price * i.qty, 0);
      const discount = parseFloat(document.getElementById('discountAmt').value) || 0;
      const grand = Math.max(0, subtotal - discount);

      document.getElementById('subtotalDisp').textContent = fmt(subtotal);
      document.getElementById('discountDisp').textContent = '-' + fmt(discount);
      document.getElementById('grandTotal').textContent = fmt(grand);
      document.getElementById('checkoutBtn').disabled = cart.length === 0;

    }

    function pctToAmt() {
      const pct = parseFloat(document.getElementById('discountPct').value) || 0;
      const subtotal = cart.reduce((s, i) => s + i.unit_price * i.qty, 0);
      document.getElementById('discountAmt').value = (subtotal * pct / 100).toFixed(2);
      calcTotals();
    }

    function setPayMethod(m) {
      payMethod = m;
      document.querySelectorAll('.pay-btn').forEach(b => b.classList.remove('active'));
      document.getElementById(`pay-${m}`).classList.add('active');
      document.getElementById('partialPaymentFields').style.display = m === 'credit' ? '' : 'none';
    }

    // ── Checkout ──
    async function checkout() {
      if (!cart.length) return;
      const btn = document.getElementById('checkoutBtn');
      btn.disabled = true;
      btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>جاري الحفظ...';

      const subtotal = cart.reduce((s, i) => s + i.unit_price * i.qty, 0);
      const discount = parseFloat(document.getElementById('discountAmt').value) || 0;
      const total = Math.max(0, subtotal - discount);
      const customerId = parseInt(document.getElementById('cartCustomer').value) || 1;
      const customerEl = document.getElementById('cartCustomer');
      const customerName = customerEl.options[customerEl.selectedIndex]?.text || 'عميل نقدي';
      const customer = allCustomers.find(c => c.id === customerId) || {};
      const isDelivery = orderType === 'delivery';
      const deliveryName = document.getElementById('deliveryName').value.trim();
      const deliveryPhone = document.getElementById('deliveryPhone').value.trim();
      const deliveryAddress = document.getElementById('deliveryAddress').value.trim();

      if (isDelivery && (!deliveryName || !deliveryPhone || !deliveryAddress)) {
        toast('أدخل اسم المستلم ورقم الهاتف وعنوان التوصيل', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-check-circle me-2"></i>إتمام البيع';
        return;
      }

      const body = {
        customer_id: customerId,
        customer_name: isDelivery ? deliveryName : customerName,
        customer_type: customer.customer_type || 'cash',
        customer_phone: isDelivery ? deliveryPhone : (customer.phone || ''),
        customer_address: isDelivery ? deliveryAddress : (customer.address || ''),
        notes: isDelivery ? 'طلب دليفري' : '',
        order_type: orderType,
        items: cart.map(i => ({ product_id: i.product.id, quantity: i.qty, unit_price: i.unit_price, product_name: i.product.name })),
        discount: discount,
        total,
        paid_amount: payMethod === 'credit' ? (parseFloat(document.getElementById('paidNow').value) || 0) : total,
        payment_method: payMethod === 'credit' ? document.getElementById('paidMethod').value : ({ cash:'cash', visa:'card', instapay:'other' }[payMethod] || 'cash')
      };

      if (payMethod === 'credit' && customerId <= 1) {
        toast('اختر عميلًا مسجلًا لتسجيل المبلغ المتبقي عليه', 'error');
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-check-circle me-2"></i>إتمام البيع';
        return;
      }

      try {
        const r = await api('POST', '/api/invoices', body);
        if (!r.success) { toast(r.message, 'error'); return; }

        showReceipt(r.invoice, body, subtotal, discount);
      } catch (e) {
        toast('خطأ في الاتصال', 'error');
      } finally {
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-check-circle me-2"></i>إتمام البيع';
      }
    }

    function showReceipt(invoice, body, subtotal, discount) {
      invoice = invoice || {};
      const date = new Date().toLocaleString('ar-EG');
      const netTotal = Number(invoice.net_total ?? Math.max(0, subtotal - discount));
      const change = Number(invoice.change_amount || 0);
      const paidNow = Number(body.paid_amount ?? netTotal);
      const customerDue = Math.max(0, netTotal - paidNow);
      const payLabel = { cash:'نقدي', visa:'فيزا / بطاقة', instapay:'انستاباي', credit:'سداد جزئي / آجل' }[payMethod] || 'نقدي';
      const custTypeLabel = { cash:'نقدي', credit:'رصيد مستحق' }[body.customer_type] || payLabel;
      const custPhone = (body.customer_phone || '').trim();
      const custAddress = (body.customer_address || '').trim();
      const invNumber = invoice.invoice_number || ('#' + (invoice.id ?? ''));

      document.getElementById('receiptBody').innerHTML = `
    <div class="receipt">

      <div class="receipt-inv-header">
        <div class="ri-label">رقم الفاتورة</div>
        <div class="ri-number">${invNumber}</div>
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-info">
        <div class="ri-full"><span>نوع الطلب</span><b>${body.order_type === 'delivery' ? 'دليفري' : 'داخل المحل'}</b></div>
        <div class="ri-cell"><span>نوع العميل</span><b>${custTypeLabel}</b></div>
        <div class="ri-cell"><span>المستخدم</span><b>${cashierName || '-'}</b></div>
        <div class="ri-full"><span>التاريخ</span><b>${date}</b></div>
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-cust">
        <div class="rc-line"><span>العميل</span><b>${body.customer_name}</b></div>
        ${custAddress ? `<div class="rc-line"><span>العنوان</span><b>${custAddress}</b></div>` : ''}
        ${custPhone ? `<div class="rc-line"><span>التليفون</span><b>${custPhone}</b></div>` : ''}
      </div>

      <div class="receipt-divider"></div>

      <table class="receipt-items">
        <thead>
          <tr><th>الصنف</th><th>كمية</th><th>سعر</th><th>إجمالي</th></tr>
        </thead>
        <tbody>
          ${body.items.map(it => `
          <tr>
            <td class="it-name">${it.product_name}</td>
            <td>${it.quantity}</td>
            <td>${fmt(it.unit_price)}</td>
            <td>${fmt(it.quantity * it.unit_price)}</td>
          </tr>`).join('')}
        </tbody>
      </table>

      <div class="receipt-divider"></div>

      <div class="receipt-row"><span>المجموع</span><span>${fmt(subtotal)}</span></div>
      ${discount > 0 ? `<div class="receipt-row"><span>خصم</span><span style="color:#dc2626">-${fmt(discount)}</span></div>` : ''}
      <div class="receipt-row receipt-total">
        <span>الإجمالي</span>
        <span style="color:var(--primary)">${fmt(netTotal)}</span>
      </div>
      ${change > 0 ? `
      <div class="receipt-row"><span>المدفوع</span><span>${fmt(netTotal + change)}</span></div>
      <div class="receipt-row"><span>الباقي</span><span style="color:#2563eb;font-weight:700">${fmt(change)}</span></div>` : ''}
      ${customerDue > 0 ? `<div class="receipt-row"><span>المدفوع الآن</span><span>${fmt(paidNow)}</span></div><div class="receipt-row"><span>رصيد العميل المستحق</span><span style="color:#dc2626;font-weight:700">${fmt(customerDue)}</span></div>` : ''}

      <div class="receipt-divider"></div>

      <div class="receipt-shopinfo">
        <div class="rs-name">${shopInfo.shop_name || 'المحل'}</div>
        ${shopInfo.address ? `<div class="rs-line">${shopInfo.address}</div>` : ''}
        ${shopInfo.phone ? `<div class="rs-line">📞 ${shopInfo.phone}</div>` : ''}
        ${shopInfo.phone2 ? `<div class="rs-line">📞 ${shopInfo.phone2}</div>` : ''}
      </div>

      <div class="receipt-divider"></div>

      <div class="receipt-footer">${shopInfo.invoice_note || 'شكراً لتعاملكم معنا'}</div>
    </div>`;

      getReceiptModal().show();
    }

    /* استخراج نص الفاتورة من الإيصال المعروض */
    function buildReceiptText() {
      const rec = document.querySelector('#receiptBody .receipt');
      if (!rec) return '';
      const lines = [];
      lines.push('──────────────────');
      /* رقم الفاتورة في الوسط */
      const invNum = rec.querySelector('.receipt-inv-header .ri-number')?.textContent?.trim();
      lines.push('رقم الفاتورة: ' + (invNum || '-'));
      /* نوع العميل / المستخدم / التاريخ */
      rec.querySelectorAll('.receipt-info .ri-cell, .receipt-info .ri-full').forEach(d => {
        const labelEl = d.querySelector('span');
        if (!labelEl) return;
        const label = labelEl.textContent.trim();
        const val = Array.from(d.childNodes)
          .filter(n => n !== labelEl)
          .map(n => (n.textContent || '').trim())
          .join(' ')
          .trim();
        if (label && val) lines.push(label + ': ' + val);
      });
      /* بيانات العميل: الاسم والعنوان والتليفون */
      rec.querySelectorAll('.receipt-cust .rc-line').forEach(d => {
        const labelEl = d.querySelector('span');
        if (!labelEl) return;
        const label = labelEl.textContent.trim();
        const val = Array.from(d.childNodes)
          .filter(n => n !== labelEl)
          .map(n => (n.textContent || '').trim())
          .join(' ')
          .trim();
        if (label && val) lines.push(label + ': ' + val);
      });
      lines.push('──────────────────');
      rec.querySelectorAll('.receipt-items tbody tr').forEach(tr => {
        const c = [...tr.children].map(td => td.textContent.trim());
        if (c.length) lines.push(c.join('    '));
      });
      lines.push('──────────────────');
      /* صفوف الحسابات: المجموع/الخصم/الإجمالي/المدفوع/الباقي */
      rec.querySelectorAll('.receipt-row, .receipt-total').forEach(r => {
        const spans = r.querySelectorAll('span');
        const label = spans[0]?.textContent?.trim();
        const val = spans[1]?.textContent?.trim();
        if (label !== undefined && val !== undefined) lines.push(label + ': ' + val);
        else if (r.textContent.trim()) lines.push(r.textContent.trim());
      });
      lines.push('──────────────────');
      /* بيانات المحل أسفل الأصناف */
      const shopName = rec.querySelector('.receipt-shopinfo .rs-name')?.textContent?.trim();
      if (shopName) lines.push(shopName);
      rec.querySelectorAll('.receipt-shopinfo .rs-line').forEach(e => {
        const t = e.textContent.trim().replace(/^📞\s*/, 'تليفون: ');
        if (t) lines.push(t);
      });
      lines.push('──────────────────');
      const footer = rec.querySelector('.receipt-footer')?.textContent?.trim();
      if (footer) lines.push(footer);
      return lines.join('\n');
    }

    /* نسخ نص للحافظة مع fallback لكل المتصفحات (حتى بدون HTTPS) */
    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).then(() => true);
      }
      /* fallback للموبايل القديم / بدون HTTPS */
      return new Promise(resolve => {
        try {
          const ta = document.createElement('textarea');
          ta.value = text;
          ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
          document.body.appendChild(ta);
          ta.focus(); ta.select(); ta.setSelectionRange(0, ta.value.length);
          const ok = document.execCommand('copy');
          ta.remove();
          resolve(ok);
        } catch (_) { resolve(false); }
      });
    }

    /* نسخ الفاتورة نصًا (زر منفصل) */
    async function copyReceipt() {
      const text = buildReceiptText();
      if (!text) { toast('لا توجد فاتورة للمشاركة', 'error'); return; }
      const ok = await copyText(text);
      toast(ok ? 'تم نسخ الفاتورة' : 'تعذر النسخ', ok ? 'success' : 'error');
    }

    /* مشاركة الفاتورة على الموبايل أو الكمبيوتر */
    async function shareReceipt() {
      const text = buildReceiptText();
      if (!text) { toast('لا توجد فاتورة للمشاركة', 'error'); return; }
      const shareData = { title: 'فاتورة - ' + (document.querySelector('.receipt-shop')?.textContent?.trim() || 'نظام الكاشير'), text: text };

      /* 1) نفصل محاولة المشاركة الحقيقية */
      try {
        if (navigator.share) {
          await navigator.share(shareData);
          return; /* المستخدم أكمل من التطبيق */
        }
        throw new Error('no-share');
      } catch (e) {
        if (e && e.name === 'AbortError') return; /* المستخدم ألغى بدون اختيار */

        /* 2) المتصفح مش بيدعم share أو فشل → نسخ تلقائي */
        const copied = await copyText(text);
        if (copied) {
          /* على الموبايل: نطلّع رسالة أقوى بوضوح إن المفروض الشغل بالشارة والـ HTTPS */
          const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
          if (isMobile && navigator.share) {
            toast('تعذرت المشاركة (محتاج HTTPS) — تم نسخ الفاتورة', 'info');
          } else {
            toast('تم نسخ الفاتورة — الصقها في أي تطبيق', 'success');
          }
          return;
        }

        /* 3) لو النسخ فشل → نصيحة */
        toast('تعذر النسخ — افتح الصفحة في تطبيق آمن (HTTPS) للمشاركة', 'error');
      }
    }

    /* قياس ارتفاع الإيصال بعرض ورق 80mm فعلي */
    function measureReceiptHeightMM(receiptEl) {
      const measurer = document.createElement('div');
      measurer.style.cssText = 'position:absolute;left:-10000px;top:0;width:80mm;visibility:hidden;box-sizing:border-box;';
      const clone = receiptEl.cloneNode(true);
      clone.style.maxWidth = 'none';
      clone.style.width = '80mm';
      clone.style.padding = '4mm 2mm';
      clone.style.margin = '0';
      clone.style.boxSizing = 'border-box';
      measurer.appendChild(clone);
      document.body.appendChild(measurer);
      const hMM = Math.max(5, Math.round(measurer.getBoundingClientRect().height * 25.4 / 96 * 10) / 10);
      measurer.remove();
      return hMM;
    }

    /*
     * الطباعة الحرارية أولًا: بنبعت الفاتورة لبرنامج الطباعة المستقل على الكمبيوتر
     * (printer-service.js) اللي بيطبع ESC/POS مباشرة على طابعة البلوتوث —
     * كده مفيش مشكلة مقاس/ارتفاع/ورق أبيض خالص.
     * لو البرنامج غير شغال ← نقع على الطباعة من المتصفح (iframe).
     */
    function thermalPrintUrl() {
      const base = location.protocol === 'https:' ? 'https://' + location.hostname + ':9112' : 'http://' + location.hostname + ':9111';
      return base + '/print';
    }

    function printToThermal() {
      const src = document.querySelector('#receiptBody .receipt');
      if (!src) return Promise.reject(new Error('لا يوجد إيصال'));
      /* نرسل HTML الإيصال + نفس الستايلات — الخدمة برسمه زي ما هو بالظبط */
      const css = document.getElementById('receiptPrintStyles')?.textContent || '';
      const payload = { html: src.outerHTML, css: css };
      return fetch(thermalPrintUrl(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      }).then(r => {
        if (!r.ok) return r.json().then(j => { throw new Error(j.error || 'فشلت الطباعة'); });
        return r.json();
      });
    }

    function printReceipt() {
      /* 1) نحاول البرنامج المستقل للطباعة الحرارية أولًا */
      printToThermal().then(() => {
        toast('تم إرسال الفاتورة إلى الطابعة', 'success', 2500);
      }).catch(err => {
        /* 2) الخدمة غير متاحة — نطبع من المتصفح كاحتياطي */
        console.warn('Thermal service unavailable:', err && err.message);
        browserPrintReceipt();
      });
    }

    function browserPrintReceipt() {
      const src = document.querySelector('#receiptBody .receipt');
      if (!src) return;
      const receiptCss = document.getElementById('receiptPrintStyles').textContent;
      const html = '<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8">' +
        '<meta name="viewport" content="width=device-width,initial-scale=1">' +
        '<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;700;800&display=swap" rel="stylesheet">' +
        '<style>' + receiptCss +
        'html, body { margin: 0; padding: 0; background: #fff; }' +
        'body { width: 80mm; }' +
        '.receipt { max-width: none; width: 80mm; padding: 4mm 2mm; margin: 0; box-sizing: border-box; }' +
        '</style>' +
        '<style id="pageSz">@page { size: 80mm auto; margin: 0; }</style>' +
        '<style>@media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } html, body { width: 80mm; } }</style>' +
        '</head><body>' + src.outerHTML + '</body></html>';

      const frame = document.createElement('iframe');
      frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:80mm;height:400px;border:0;';
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      doc.open();
      doc.write(html);
      doc.close();

      let printed = false;
      const win = frame.contentWindow;

      const finalize = () => {
        if (printed) return;
        printed = true;
        try {
          const d = win.document;
          /* نضبط حجم الصفحة = طول وعرض الفاتورة بالظبط (80mm × طول المحتوى) */
          const frameBody = d.body;
          const measured = frameBody.scrollHeight;
          const hMM = Math.max(5, Math.round(measured * 25.4 / 96 * 10) / 10);
          d.getElementById('pageSz').textContent = '@page { size: 80mm ' + hMM + 'mm; margin: 0; }';
          if (typeof win.print === 'function') {
            win.focus();
            win.print();
          } else {
            /* fallback للموبايل القديم: نفتح الإيصال في تاب جديد يدويًا */
            window.open('about:blank', '_blank')?.document.write(html);
          }
        } catch (_) {}
        setTimeout(() => frame.remove(), 8000);
      };

      /* نستنى الخطوط + RAF عشان القياس يطلع بعد ما كل حاجة اترسمت */
      const waitForFonts = () => {
        if (win.document && win.document.fonts && win.document.fonts.ready) {
          return win.document.fonts.ready;
        }
        return Promise.resolve();
      };
      waitForFonts()
        .then(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))))
        .then(() => setTimeout(finalize, 80))
        .catch(() => setTimeout(finalize, 1500));
      /* شبكة أمان أخيرة */
      setTimeout(finalize, 3500);
    }

    /* احتياطي لـ Ctrl+P: نفس فكرة الطول الديناميكي جوه الصفحة نفسها */
    window.addEventListener('beforeprint', () => {
      document.body.classList.add('printing-receipt');
      try {
        const src = document.querySelector('#receiptBody .receipt');
        if (!src) return;
        let styleEl = document.getElementById('dynamicPageStyle');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'dynamicPageStyle';
          document.head.appendChild(styleEl);
        }
        styleEl.textContent = '@page { size: 80mm ' + measureReceiptHeightMM(src) + 'mm; margin: 0; }';
      } catch (_) {}
    });
    window.addEventListener('afterprint', () => document.body.classList.remove('printing-receipt'));

    function newSale() {
      clearCart();
      getReceiptModal().hide();
      // Refresh product stock
      init();
    }

    function openQuickCustomer() { getQuickCustModal().show(); }

    async function saveQuickCustomer() {
      const name = document.getElementById('qcName').value.trim();
      const phone = document.getElementById('qcPhone').value.trim();
      const type = document.getElementById('qcType').value;
      if (!name) return toast('الاسم مطلوب', 'error');

      const r = await api('POST', '/api/customers', { name, phone, customer_type: type });
      if (r.success) {
        const sel = document.getElementById('cartCustomer');
        const opt = document.createElement('option');
        opt.value = r.id; opt.textContent = name; opt.selected = true;
        sel.appendChild(opt);
        toast('تم إضافة العميل');
        getQuickCustModal().hide();
      } else toast(r.message, 'error');
    }

    // Barcode scanner (Enter key in search = direct add if one result)
    document.getElementById('prodSearch').addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const q = e.target.value.trim();
        const found = allProducts.filter(p => (p.barcode || '') === q || p.name.toLowerCase() === q.toLowerCase());
        if (found.length === 1) { addToCart(found[0].id); e.target.value = ''; filterProducts(); }
      }
    });

    function updateClock() {
      const now = new Date();
      const dateStr = now.toLocaleDateString('ar-EG');
      const timeStr = now.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
      document.getElementById('liveClock').textContent = dateStr + ' ' + timeStr;
    }

    function generateTempInvoiceNum() {
      const now = new Date();
      const d = String(now.getDate()).padStart(2,'0');
      const m = String(now.getMonth()+1).padStart(2,'0');
      const h = String(now.getHours()).padStart(2,'0');
      const min = String(now.getMinutes()).padStart(2,'0');
      const s = String(now.getSeconds()).padStart(2,'0');
      return `INV-${d}${m}${h}${min}${s}`;
    }

    // Update temp invoice number on cart change
    const origRenderCart = renderCart;
    renderCart = function() {
      document.getElementById('liveInvoiceNum').textContent = cart.length ? generateTempInvoiceNum() : '—';
      origRenderCart();
    };

    setInterval(updateClock, 1000);
    updateClock();
    init();

const retModal = new bootstrap.Modal(document.getElementById('posReturnModal'));
let retInvoiceData = null;

async function openReturnModal() {
  // Load recent invoices into select
  const r = await fetch('/api/invoices?limit=50');
  const res = await r.json();
  const invoices = res.data || [];
  const sel = document.getElementById('retInvoiceSelect');
  sel.innerHTML = '<option value="">-- اختر فاتورة --</option>' +
    invoices.map(inv => `<option value="${inv.id}">#${inv.invoice_number} — ${fmt(inv.net_total)} (${new Date(inv.created_at).toLocaleDateString('ar-EG')})</option>`).join('');
  document.getElementById('retItemsArea').classList.add('d-none');
  document.getElementById('retInvoiceInfo').classList.add('d-none');
  document.getElementById('retConfirmBtn').style.display = 'none';
  document.getElementById('retTotal').textContent = '0.00 ج';
  retModal.show();
}

async function loadReturnItems() {
  const id = document.getElementById('retInvoiceSelect').value;
  if (!id) return toast('اختر فاتورة', 'error');
  const r = await fetch(`/api/returns/invoice/${id}`);
  const res = await r.json();
  if (!res.success) return toast(res.message, 'error');
  retInvoiceData = res.data;
  const { invoice, items } = res.data;

  document.getElementById('retInvoiceInfo').classList.remove('d-none');
  document.getElementById('retInvoiceInfo').innerHTML = `<strong>فاتورة رقم:</strong> ${invoice.invoice_number} | <strong>العميل:</strong> ${invoice.customer_name || 'نقدي'} | <strong>الإجمالي:</strong> ${fmt(invoice.net_total)}`;

  const tbody = document.getElementById('retItemsBody');
  const hasAvail = items.some(it => it.available_to_return > 0);
  tbody.innerHTML = items.map(it => `
    <tr>
      <td><input type="checkbox" class="form-check-input" onchange="toggleRetItem(this)" ${it.available_to_return <= 0 ? 'disabled' : ''}></td>
      <td>${it.product_name || '—'}</td>
      <td>${fmt(it.unit_price)}</td>
      <td>${it.quantity}</td>
      <td>${it.already_returned || 0}</td>
      <td>${it.available_to_return}</td>
      <td><input type="number" class="form-control form-control-sm ret-qty" data-id="${it.product_id}" data-price="${it.unit_price}" data-name="${it.product_name || '—'}" min="0" max="${it.available_to_return}" step="0.001" style="width:80px" disabled oninput="calcRetTotal()"></td>
    </tr>`).join('');

  document.getElementById('retItemsArea').classList.remove('d-none');
  document.getElementById('retConfirmBtn').style.display = hasAvail ? '' : 'none';
  calcRetTotal();
}

function toggleRetItem(cb) {
  const row = cb.closest('tr');
  const qtyInput = row.querySelector('.ret-qty');
  qtyInput.disabled = !cb.checked;
  if (!cb.checked) qtyInput.value = '';
  calcRetTotal();
}

function calcRetTotal() {
  let total = 0;
  document.querySelectorAll('.ret-qty:not(:disabled)').forEach(inp => {
    const qty = parseFloat(inp.value) || 0;
    const price = parseFloat(inp.dataset.price) || 0;
    if (qty > 0) total += qty * price;
  });
  document.getElementById('retTotal').textContent = fmt(total);
}

async function confirmReturn() {
  const invoiceId = document.getElementById('retInvoiceSelect').value;
  const items = [];
  document.querySelectorAll('.ret-qty:not(:disabled)').forEach(inp => {
    const qty = parseFloat(inp.value) || 0;
    if (qty > 0) items.push({ product_id: parseInt(inp.dataset.id), product_name: inp.dataset.name, quantity: qty, unit_price: parseFloat(inp.dataset.price) });
  });
  if (!items.length) return toast('اختر أصناف وأدخل كميات', 'error');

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

  const r = await fetch('/api/returns', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ original_invoice_id: parseInt(invoiceId), items, reason: document.getElementById('retReason').value.trim(), pin })
  });
  const res = await r.json();
  if (res.success) { toast(res.message); retModal.hide(); loadProducts(); }
  else toast(res.message, 'error');
}