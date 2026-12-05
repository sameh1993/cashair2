/* ============================================================
   settings.ejs — page script (extracted)
   ============================================================ */

const isAdmin = (() => {
  try { return Boolean(JSON.parse(document.getElementById('settingsPageConfig').textContent).isAdmin); }
  catch { return false; }
})();
const userModalEl = document.getElementById('userModal');
const userModal = userModalEl ? new bootstrap.Modal(userModalEl) : null;

function switchTab(name, el) {
  document.querySelectorAll('.nav-tabs .nav-link').forEach(a=>a.classList.remove('active'));
  el.classList.add('active');
  ['shop','users','backup','password'].forEach(t=>{
    const tab = document.getElementById(`tab-${t}`);
    if (tab) tab.style.display = t===name?'':'none';
  });
  if (history.replaceState) history.replaceState(null, '', `#${name}`);
  if (name==='users') loadUsers();
  return false;
}

// ── Shop ──
async function loadShop() {
  const r = await fetch('/api/settings/shop');
  const { data } = await r.json();
  if (!data) return;
  document.getElementById('shopName').value    = data.shop_name||'';
  document.getElementById('shopAddress').value = data.address||'';
  document.getElementById('shopPhone').value   = data.phone||'';
  document.getElementById('shopPhone2').value  = data.phone2||'';
  document.getElementById('shopTax').value     = data.tax_number||'';
  document.getElementById('shopNote').value    = data.invoice_note||'';
  updatePreview(data);

  // Load return PIN
  const sr = await fetch('/api/settings');
  const sd = await sr.json();
  if (sd.success) document.getElementById('returnPin').value = sd.data.return_pin||'';
}

function updatePreview(data) {
  document.getElementById('receiptPreview').innerHTML = `
    <div style="font-weight:800;font-size:1rem">${data.shop_name||'اسم المحل'}</div>
    ${data.address?`<div style="font-size:.75rem;color:#666">${data.address}</div>`:''}
    ${data.phone?`<div style="font-size:.75rem;color:#666">📞 ${data.phone}</div>`:''}
    ${data.tax_number?`<div style="font-size:.72rem;color:#888">ضريبي: ${data.tax_number}</div>`:''}
    <hr style="border-top:1px dashed #ccc;margin:6px 0">
    <div style="font-size:.75rem;color:#888">${data.invoice_note||'شكراً لتعاملكم معنا'}</div>`;
}

// Live preview
['shopName','shopAddress','shopPhone','shopPhone2','shopTax','shopNote'].forEach(id=>{
  document.getElementById(id).addEventListener('input', ()=>{
    updatePreview({
      shop_name:    document.getElementById('shopName').value,
      address:      document.getElementById('shopAddress').value,
      phone:        document.getElementById('shopPhone').value,
      tax_number:   document.getElementById('shopTax').value,
      invoice_note: document.getElementById('shopNote').value
    });
  });
});

async function saveShop() {
  const body = {
    shop_name:    document.getElementById('shopName').value.trim(),
    address:      document.getElementById('shopAddress').value.trim(),
    phone:        document.getElementById('shopPhone').value.trim(),
    phone2:       document.getElementById('shopPhone2').value.trim(),
    tax_number:   document.getElementById('shopTax').value.trim(),
    invoice_note: document.getElementById('shopNote').value.trim()
  };
  if (!body.shop_name) return toast('اسم المحل مطلوب','error');

  const r = await api('PUT', '/api/settings/shop', body);
  if (r.success) toast(r.message);
  else toast(r.message,'error');
}

async function saveReturnPin() {
  const pin = document.getElementById('returnPin').value.trim();
  const r = await api('PUT', '/api/settings', { return_pin: pin });
  if (r.success) toast(r.message);
  else toast(r.message, 'error');
}

// ── Users ──
async function loadUsers() {
  const r = await fetch('/api/settings/users');
  const res = await r.json();
  const data = res.data || res.users || [];

  const roleLabels = { admin:'مدير', cashier:'كاشير' };
  const roleColors = { admin:'badge-overdue', cashier:'badge-cash' };

  const tb = document.getElementById('usersBody');
  if (!data.length) {
    tb.innerHTML = '<tr><td colspan="5" class="text-center text-muted py-3">لا يوجد مستخدمون</td></tr>';
    return;
  }
  tb.innerHTML = data.map(u=>`
    <tr>
      <td>${u.id}</td>
      <td><strong>${u.full_name}</strong></td>
      <td class="text-muted">${u.username}</td>
      <td><span class="badge ${roleColors[u.role]||'badge-cash'} px-2">${roleLabels[u.role]||u.role}</span></td>
      <td>
        <button class="btn btn-sm btn-outline-primary" onclick="editUser(${u.id})">
          <i class="bi bi-pencil"></i>
        </button>
        ${u.username!=='admin'?`
        <button class="btn btn-sm btn-outline-danger ms-1" onclick="delUser(${u.id},'${u.full_name}')">
          <i class="bi bi-trash"></i>
        </button>`:''}
      </td>
    </tr>`).join('');
}

function openUserModal() {
  document.getElementById('uEditId').value   = '';
  document.getElementById('uFullName').value = '';
  document.getElementById('uUsername').value = '';
  document.getElementById('uPassword').value = '';
  document.getElementById('uRole').value     = 'cashier';
  document.getElementById('pwdField').style.display = '';
  document.getElementById('userModalTitle').textContent = 'مستخدم جديد';
  userModal.show();
}

async function editUser(id) {
  const r = await fetch(`/api/settings/users/${id}`);
  const res = await r.json();
  const u = res.data || res.user || res;
  document.getElementById('uEditId').value   = id;
  document.getElementById('uFullName').value = u.full_name;
  document.getElementById('uUsername').value = u.username;
  document.getElementById('uPassword').value = '';
  document.getElementById('uRole').value     = u.role;
  document.getElementById('pwdField').style.display = '';
  document.getElementById('userModalTitle').textContent = 'تعديل المستخدم';
  userModal.show();
}

async function saveUser() {
  const id   = document.getElementById('uEditId').value;
  const body = {
    full_name: document.getElementById('uFullName').value.trim(),
    username:  document.getElementById('uUsername').value.trim(),
    password:  document.getElementById('uPassword').value,
    role:      document.getElementById('uRole').value
  };
  if (!body.full_name||!body.username) return toast('الاسم واسم المستخدم مطلوبان','error');
  if (!id && !body.password) return toast('كلمة المرور مطلوبة','error');

  const r = await api(id?'PUT':'POST', id?`/api/settings/users/${id}`:'/api/settings/users', body);
  if (r.success) { toast(r.message); userModal.hide(); loadUsers(); }
  else toast(r.message,'error');
}

async function delUser(id, name) {
  if (!confirm(`حذف المستخدم "${name}"؟`)) return;
  const r = await api('DELETE', `/api/settings/users/${id}`);
  if (r.success) { toast(r.message); loadUsers(); }
  else toast(r.message,'error');
}

// ── Backup ──
async function createBackup() {
  const btn = document.getElementById('createBackupBtn');
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>جاري الإنشاء...';

  const r = await api('POST', '/api/settings/backups');
  if (r?.success) {
    toast(r.message);
    setTimeout(() => window.location.reload(), 700);
  } else {
    toast(r?.message || 'تعذر إنشاء النسخة الاحتياطية', 'error');
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

async function deleteBackup(file) {
  if (!confirm(`حذف النسخة الاحتياطية "${file}"؟`)) return;
  const r = await api('DELETE', `/api/settings/backups/${encodeURIComponent(file)}`);
  if (r?.success) { toast(r.message); window.location.reload(); }
  else toast(r?.message || 'تعذر حذف النسخة', 'error');
}

async function restoreBackup() {
  const input = document.getElementById('restoreFile');
  const file = input.files && input.files[0];
  if (!file) return toast('اختر ملف نسخة احتياطية بصيغة .sql', 'error');
  if (!file.name.toLowerCase().endsWith('.sql')) return toast('الملف يجب أن يكون بصيغة .sql', 'error');

  if (!confirm(`سيتم استبدال كل البيانات الحالية ببيانات الملف "${file.name}". هل أنت متأكد؟`)) return;
  if (!confirm('تأكيد أخير: لا يمكن التراجع عن الاستعادة. متابعة؟')) return;

  const btn = document.getElementById('restoreBtn');
  const original = btn.innerHTML;
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span>جاري الاستعادة...';

  try {
    const res = await fetch('/api/settings/backups/restore', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      credentials: 'same-origin',
      body: file
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.success) {
      toast(data.message);
      setTimeout(() => window.location.reload(), 900);
    } else {
      toast(data.message || 'تعذرت استعادة النسخة', 'error');
      btn.disabled = false;
      btn.innerHTML = original;
    }
  } catch (error) {
    toast('تعذر رفع ملف النسخة الاحتياطية', 'error');
    btn.disabled = false;
    btn.innerHTML = original;
  }
}

// ── Password ──
async function changePassword() {
  const current = document.getElementById('pwdCurrent').value;
  const newPwd  = document.getElementById('pwdNew').value;
  const confirm = document.getElementById('pwdConfirm').value;
  if (!current||!newPwd) return toast('يرجى ملء كل الحقول','error');
  if (newPwd !== confirm) return toast('كلمة المرور الجديدة غير متطابقة','error');

  const r = await api('POST', '/api/auth/change-password', { old_password: current, new_password: newPwd });
  if (r.success) {
    toast(r.message);
    ['pwdCurrent','pwdNew','pwdConfirm'].forEach(id=>document.getElementById(id).value='');
  } else toast(r.message,'error');
}

// استعادة التبويب المفتوح بعد إعادة تحميل الصفحة (مثلاً بعد إنشاء نسخة احتياطية).
const initialTab = (location.hash || '').replace('#', '');
if (initialTab) {
  const initialLink = Array.from(document.querySelectorAll('.nav-tabs .nav-link'))
    .find(link => (link.getAttribute('onclick') || '').includes(`'${initialTab}'`));
  if (initialLink) switchTab(initialTab, initialLink);
}

if (isAdmin) loadShop();