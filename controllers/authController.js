const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');
const User = require('../models/User');

function sendValidationError(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}
function isBcryptHash(hash) { return /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(String(hash || '').trim()); }
function dbMessage(error) {
  const messages = {
    ENOTFOUND: 'تعذر الاتصال بقاعدة البيانات. تأكد من إعدادات DB_HOST و DB_PORT على Vercel.',
    ECONNREFUSED: 'تعذر الاتصال بقاعدة البيانات. تأكد من إعدادات DB_HOST و DB_PORT على Vercel.',
    ETIMEDOUT: 'تعذر الاتصال بقاعدة البيانات. تأكد من إعدادات DB_HOST و DB_PORT على Vercel.',
    ER_ACCESS_DENIED_ERROR: 'بيانات مستخدم قاعدة البيانات غير صحيحة على Vercel.',
    ER_BAD_DB_ERROR: 'اسم قاعدة البيانات غير صحيح أو غير موجود على Vercel.',
    ER_NO_SUCH_TABLE: 'جداول قاعدة البيانات غير موجودة. استورد ملف قاعدة البيانات أو اسمح للتطبيق بإنشائها.'
  };
  return messages[error?.code] || 'خطأ في الخادم';
}

// @desc    authenticate a user and start a session
// @route   POST /api/auth/login
// @access  public
exports.login = asyncHandler(async (req, res, next) => {
  if (sendValidationError(req, res)) return;
  let rows;
  try { rows = await User.findByUsername(String(req.body.username).trim()); }
  catch (error) { error.publicMessage = dbMessage(error); throw error; }
  if (!rows.length) return res.status(401).json({ success: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  const user = rows[0];
  if (!isBcryptHash(user.password)) return res.status(500).json({ success: false, message: 'كلمة مرور هذا المستخدم غير مهيأة بشكل صحيح. أعد ضبط كلمة المرور من قاعدة البيانات.' });
  if (!await bcrypt.compare(req.body.password, user.password)) return res.status(401).json({ success: false, message: 'اسم المستخدم أو كلمة المرور غير صحيحة' });
  req.session.user = { id: user.id, username: user.username, full_name: user.full_name, role: user.role };
  await new Promise((resolve, reject) => req.session.save(error => error ? reject(error) : resolve()));
  return res.json({ success: true, user: req.session.user });
});

// @desc    destroy the current user session
// @route   POST /api/auth/logout
// @access  public
exports.logout = asyncHandler(async (req, res, next) => {
  if (!req.session) return res.json({ success: true });
  await new Promise((resolve, reject) => req.session.destroy(error => error ? reject(error) : resolve()));
  return res.json({ success: true });
});

// @desc    return the current session user
// @route   GET /api/auth/me
// @access  public
exports.currentUser = asyncHandler(async (req, res, next) => {
  if (!req.session?.user) return res.json({ success: false });
  return res.json({ success: true, user: req.session.user });
});

// @desc    change the current user's password
// @route   POST /api/auth/change-password
// @access  private
exports.changePassword = asyncHandler(async (req, res, next) => {
  if (!req.session?.user) return res.status(401).json({ success: false });
  if (sendValidationError(req, res)) return;
  let rows;
  try { rows = await User.findById(req.session.user.id); }
  catch (error) { error.publicMessage = dbMessage(error); throw error; }
  const passwordHash = String(rows[0]?.password || '').trim();
  if (!isBcryptHash(passwordHash)) return res.status(500).json({ success: false, message: 'كلمة مرور هذا المستخدم غير مهيأة بشكل صحيح. أعد ضبط كلمة المرور من قاعدة البيانات.' });
  if (!await bcrypt.compare(req.body.old_password, passwordHash)) return res.status(400).json({ success: false, message: 'كلمة المرور الحالية غير صحيحة' });
  try { await User.updatePassword(req.session.user.id, await bcrypt.hash(req.body.new_password, 10)); }
  catch (error) { error.publicMessage = dbMessage(error); throw error; }
  return res.json({ success: true, message: 'تم تغيير كلمة المرور بنجاح' });
});
