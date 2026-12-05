/* login.ejs — page script (extracted) */

function togglePass() {
  const inp  = document.getElementById('password');
  const icon = document.getElementById('passIcon');
  if (inp.type==='password') { inp.type='text'; icon.className='bi bi-eye-slash'; }
  else { inp.type='password'; icon.className='bi bi-eye'; }
}

document.addEventListener('keydown', e => { if(e.key==='Enter') doLogin(); });

async function doLogin() {
  const username = document.getElementById('username').value.trim();
  const password = document.getElementById('password').value;
  const errEl    = document.getElementById('errorMsg');
  const btn      = document.getElementById('loginBtn');

  if (!username || !password) {
    errEl.textContent = 'يرجى إدخال اسم المستخدم وكلمة المرور';
    errEl.style.display = '';
    return;
  }
  errEl.style.display = 'none';
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2"></span>جاري الدخول...';

  try {
    const r = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    const res = await r.json();
    if (res.success) {
      window.location.href = '/pos';
    } else {
      errEl.textContent = res.message || 'اسم المستخدم أو كلمة المرور غلط';
      errEl.style.display = '';
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>دخول';
    }
  } catch {
    errEl.textContent = 'خطأ في الاتصال بالخادم';
    errEl.style.display = '';
    btn.disabled = false;
    btn.innerHTML = '<i class="bi bi-box-arrow-in-right me-2"></i>دخول';
  }
}
