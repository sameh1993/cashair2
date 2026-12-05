/* ============================================================
   low-stock.ejs — page script (extracted)
   ============================================================ */

async function load() {
  const r = await fetch('/api/products?low_stock=1');
  const res = await r.json();
  const data = (res.data||res.products||[]).filter(p=>p.stock<=(p.min_quantity||5));

  const zero = data.filter(p=>p.stock<=0).length;
  const low  = data.filter(p=>p.stock>0 && p.stock<=(p.min_quantity||5)).length;
  document.getElementById('kpiZero').textContent = zero;
  document.getElementById('kpiLow').textContent  = low;

  const tb = document.getElementById('tableBody');
  if (!data.length) {
    tb.innerHTML = '<tr><td colspan="5" class="text-center text-success py-4">✓ المخزون بحالة جيدة</td></tr>';
    return;
  }
  const sorted = data.sort((a,b)=>a.stock-b.stock);
  tb.innerHTML = sorted.map(p=>`
    <tr class="${p.stock<=0?'table-danger':'table-warning'}">
      <td><strong>${p.name}</strong></td>
      <td>${p.category?`<span class="badge badge-cash px-2">${p.category}</span>`:'—'}</td>
      <td class="fw-800 ${p.stock<=0?'text-danger':'text-warning'}">${p.stock} ${p.unit||'قطعة'}</td>
      <td class="text-muted">${p.min_quantity||5}</td>
      <td>${p.stock<=0
        ?'<span class="badge bg-danger px-2">نفذ تماماً</span>'
        :'<span class="badge bg-warning text-dark px-2">تحت الحد الأدنى</span>'}</td>
    </tr>`).join('');
}
load();