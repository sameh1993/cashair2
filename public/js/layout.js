/* ============================================================
   Layout behaviors — Sidebar / Toast / Shop name / PIN prompt
   ============================================================ */

// ── Toast helper
function toast(msg, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `toast-msg toast-${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

// ── Sidebar toggle (mobile)
function closeSidebar() {
  const sb = document.getElementById('sidebar');
  if (sb) sb.classList.remove('open');
  const bd = document.getElementById('sidebarBackdrop');
  if (bd) bd.remove();
}

function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  if (!sb) return;
  if (sb.classList.contains('open')) { closeSidebar(); return; }
  sb.classList.add('open');
  if (!document.getElementById('sidebarBackdrop')) {
    const bd = document.createElement('div');
    bd.id = 'sidebarBackdrop';
    bd.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.35);z-index:1039;';
    bd.addEventListener('click', closeSidebar);
    document.body.appendChild(bd);
  }
}

// ── Load shop name into sidebar
(async () => {
  try {
    const r = await fetch('/api/settings/shop', { credentials: 'same-origin' });
    const { data } = await r.json();
    if (data?.shop_name) {
      const shopEl = document.getElementById('sidebarShopName');
      if (shopEl) shopEl.textContent = data.shop_name;
      document.title = data.shop_name;
    }
  } catch {}
})();

// ── Reusable PIN prompt — returns a promise<string|false>
let _pinResolve = null;
let pinModal = null;
function getPinModal() {
  if (pinModal) return pinModal;
  const el = document.getElementById('pinModal');
  if (!el || !window.bootstrap) return null;
  pinModal = new bootstrap.Modal(el);
  document.getElementById('pinInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') resolvePin();
  });
  el.addEventListener('hidden.bs.modal', () => {
    if (_pinResolve) { _pinResolve(false); _pinResolve = null; }
  });
  return pinModal;
}

async function promptPin() {
  const modal = getPinModal();
  if (!modal) return false;
  document.getElementById('pinInput').value = '';
  document.getElementById('pinError').classList.add('d-none');
  modal.show();
  return new Promise((resolve) => { _pinResolve = resolve; });
}

function resolvePin() {
  const pin = document.getElementById('pinInput').value.trim();
  if (!pin) {
    document.getElementById('pinError').textContent = 'أدخل الرقم السري';
    document.getElementById('pinError').classList.remove('d-none');
    return;
  }
  const modal = getPinModal();
  if (modal) modal.hide();
  if (_pinResolve) { _pinResolve(pin); _pinResolve = null; }
}
