/* ============================================================
   dashboard.ejs — page script (extracted)
   ============================================================ */

const drawerModal = new bootstrap.Modal(document.getElementById('drawerModal'));
let monthlyChart = null;
let productsChart = null;
let drawerState = null;

const AR_MONTHS = ['يناير','فبراير','مارس','إبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

function destroyChart(ch) { if (ch) { ch.destroy(); } }

function money(n) { return fmt(n); }

// ── بيانات السيرفر ──
const dashboardData = JSON.parse(document.getElementById('dashboardData').textContent);

function refreshDashboard() {
  window.location.reload();
}

// ── مخطط مبيعات الأشهر ──
function renderMonthly(monthly) {
  destroyChart(monthlyChart);
  const ctx = document.getElementById('monthlyChart').getContext('2d');
  const labels = monthly.map(m => m.label);
  const values = monthly.map(m => m.total);

  monthlyChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'صافي المبيعات',
        data: values,
        backgroundColor: 'rgba(38,150,87,.75)',
        hoverBackgroundColor: '#1a6b3c',
        borderRadius: 6,
        maxBarThickness: 34
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => money(c.parsed.y) } }
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: { callback: v => v.toLocaleString('ar-EG') }
        },
        x: { grid: { display: false } }
      }
    }
  });
}

// ── المنتجات الأكثر مبيعاً ──
function renderTopProducts(products) {
  destroyChart(productsChart);

  if (!products || !products.length) {
    productsChart = new Chart(document.getElementById('productsChart').getContext('2d'), {
      type: 'bar',
      data: { labels: [], datasets: [] },
      options: { responsive: true, maintainAspectRatio: false,
        plugins: { title: { display: true, text: 'لا توجد مبيعات في آخر 30 يوم' } } }
    });
    return;
  }

  const ctx = document.getElementById('productsChart').getContext('2d');
  productsChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: products.map(p => p.product_name),
      datasets: [{
        label: 'الكمية',
        data: products.map(p => p.qty),
        backgroundColor: 'rgba(245,158,11,.75)',
        hoverBackgroundColor: '#d97706',
        borderRadius: 6,
        maxBarThickness: 22
      }]
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: c => `${fmt(c.parsed.x)} قطعة • ${money(products[c.dataIndex].revenue)}` } }
      },
      scales: {
        x: { beginAtZero: true, ticks: { callback: v => v.toLocaleString('ar-EG') } },
        y: { grid: { display: false }, ticks: { font: { size: 11 } } }
      }
    }
  });
}

// ── نقدية الدرج ──
function openDrawerModal() {
  document.getElementById('dOpening').value = '';
  document.getElementById('dIn').value = '';
  document.getElementById('dOut').value = '';
  document.getElementById('dNotes').value = '';

  // التفاصيل معروضة من السيرفر (SSR) — لا حاجة لجلبها مرة أخرى
  drawerState = dashboardData.drawer;
  drawerModal.show();
}

async function saveDrawer() {
  const body = {
    opening_balance: parseFloat(document.getElementById('dOpening').value) || 0,
    cash_in:         parseFloat(document.getElementById('dIn').value) || 0,
    cash_out:        parseFloat(document.getElementById('dOut').value) || 0,
    notes:           document.getElementById('dNotes').value
  };
  if (!body.opening_balance && !body.cash_in && !body.cash_out)
    return toast('أدخل قيمة واحدة على الأقل', 'error');

  const r = await api('POST', '/api/dashboard/drawer', body);
  if (r.success) { toast(r.message); window.location.reload(); }
  else toast(r.message, 'error');
}

// ── تهيئة الصفحة ──
document.getElementById('dashDate').textContent =
  'ملخص اليوم — ' + new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

document.querySelector('[data-action="refresh"]')?.addEventListener('click', refreshDashboard);

renderMonthly(dashboardData.monthly);
renderTopProducts(dashboardData.top_products);