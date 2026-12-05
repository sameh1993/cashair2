const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');
const Setting = require('../models/Setting');
const User = require('../models/User');
const Backup = require('../models/Backup');
const { validationResult } = require('express-validator');

function validationFailed(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}
// @desc    list system settings
// @route   GET /api/settings
// @access  private [ admin ]
exports.listSettings = asyncHandler(async (req, res, next) => res.json({ success: true, data: await Setting.findAll() }));

// @desc    save system settings
// @route   PUT /api/settings
// @access  private [ admin ]
exports.saveSettings = asyncHandler(async (req, res, next) => {
  const entries = Object.entries(req.body || {});
  if (!entries.length) return res.status(400).json({ success: false, message: 'لا توجد إعدادات للحفظ' });
  await Setting.saveAll(entries);
  return res.json({ success: true, message: 'تم حفظ الإعدادات' });
});

// @desc    list application users
// @route   GET /api/settings/users
// @access  private [ admin ]
exports.listUsers = asyncHandler(async (req, res, next) => res.json({ success: true, data: await User.list() }));

// @desc    show a public user profile
// @route   GET /api/settings/users/:id
// @access  private [ admin ]
exports.userDetails = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const user = await User.findPublicById(Number(req.params.id));
  if (!user) return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
  return res.json({ success: true, data: user });
});

// @desc    create an application user
// @route   POST /api/settings/users
// @access  private [ admin ]
exports.createUser = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  try {
    const role = req.body.role === 'admin' ? 'admin' : 'cashier';
    await User.create({ username: req.body.username.trim(), passwordHash: await bcrypt.hash(req.body.password, 10), fullName: String(req.body.full_name || '').trim(), role });
    return res.status(201).json({ success: true, message: 'تمت إضافة المستخدم' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'اسم المستخدم موجود بالفعل' });
    throw error;
  }
});

// @desc    update an application user
// @route   PUT /api/settings/users/:id
// @access  private [ admin ]
exports.updateUser = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  try {
    const { username, full_name, password } = req.body;
    const userData = { username: username.trim(), fullName: full_name.trim(), role: req.body.role === 'admin' ? 'admin' : 'cashier' };
    if (password) userData.passwordHash = await bcrypt.hash(password, 10);
    const [result] = await User.update(Number(req.params.id), userData);
    if (!result?.affectedRows) return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
    return res.json({ success: true, message: 'تم تحديث المستخدم' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ success: false, message: 'اسم المستخدم موجود بالفعل' });
    throw error;
  }
});

// @desc    delete an application user
// @route   DELETE /api/settings/users/:id
// @access  private [ admin ]
exports.removeUser = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const userId = Number(req.params.id);
  if (userId === req.session.user.id) return res.status(400).json({ success: false, message: 'لا يمكنك حذف حسابك الحالي' });
  const [result] = await User.delete(userId);
  if (!result.affectedRows) return res.status(404).json({ success: false, message: 'المستخدم غير موجود' });
  return res.json({ success: true, message: 'تم حذف المستخدم' });
});

// @desc    show shop details
// @route   GET /api/settings/shop
// @access  private
exports.shopDetails = asyncHandler(async (req, res, next) => res.json({ success: true, data: await Setting.findShop() || {} }));

// @desc    update shop details
// @route   PUT /api/settings/shop
// @access  private [ admin ]
exports.updateShop = asyncHandler(async (req, res, next) => {
  const { shop_name, address, phone, phone2, tax_number, logo_url, invoice_note } = req.body;
  await Setting.updateShop({ shop_name, address, phone, phone2, tax_number, logo_url, invoice_note });
  return res.json({ success: true, message: 'تم حفظ بيانات المحل' });
});

// @desc    list database backup files
// @route   GET /api/settings/backups
// @access  private [ admin ]
exports.listBackups = asyncHandler(async (req, res, next) => {
  return res.json({ success: true, data: await Backup.list() });
});

// @desc    create a database backup file
// @route   POST /api/settings/backups
// @access  private [ admin ]
exports.createBackup = asyncHandler(async (req, res, next) => {
  const backup = await Backup.create();
  return res.status(201).json({ success: true, message: 'تم إنشاء النسخة الاحتياطية', data: backup });
});

// @desc    download a database backup file
// @route   GET /api/settings/backups/:file/download
// @access  private [ admin ]
exports.downloadBackup = asyncHandler(async (req, res, next) => {
  const fullPath = Backup.resolveFile(req.params.file);
  if (!fullPath) return res.status(400).json({ success: false, message: 'اسم ملف غير صالح' });
  if (!fs.existsSync(fullPath)) return res.status(404).json({ success: false, message: 'النسخة الاحتياطية غير موجودة' });
  return res.download(fullPath, path.basename(fullPath));
});

// @desc    delete a database backup file
// @route   DELETE /api/settings/backups/:file
// @access  private [ admin ]
exports.removeBackup = asyncHandler(async (req, res, next) => {
  const fullPath = Backup.resolveFile(req.params.file);
  if (!fullPath) return res.status(400).json({ success: false, message: 'اسم ملف غير صالح' });
  if (!fs.existsSync(fullPath)) return res.status(404).json({ success: false, message: 'النسخة الاحتياطية غير موجودة' });
  await Backup.remove(fullPath);
  return res.json({ success: true, message: 'تم حذف النسخة الاحتياطية' });
});

// @desc    restore the database from an uploaded .sql backup
// @route   POST /api/settings/backups/restore
// @access  private [ admin ]
exports.restoreBackup = asyncHandler(async (req, res, next) => {
  const buffer = Buffer.isBuffer(req.body) ? req.body : null;
  if (!buffer || !buffer.length) {
    return res.status(400).json({ success: false, message: 'لم يتم إرسال ملف النسخة الاحتياطية' });
  }
  if (buffer.length > Backup.maxRestoreBytes) {
    return res.status(413).json({ success: false, message: 'حجم الملف أكبر من الحد المسموح (50 ميجابايت)' });
  }

  const saved = await Backup.saveUpload(buffer);

  // التحقق من الملف قبل إنشاء نسخة الأمان حتى لا نُنشئ نسخًا عند رفع ملف غير صالح.
  try {
    await Backup.readSql(saved.fullPath);
  } catch (error) {
    await Backup.remove(saved.fullPath).catch(() => {});
    return res.status(400).json({ success: false, message: `فشلت الاستعادة: ${error.message}` });
  }

  // نسخة أمان من الوضع الحالي قبل الاستبدال (لا تُفشل العملية لو تعذر إنشاؤها).
  try {
    await Backup.create();
  } catch (error) {
    console.warn('⚠️ تعذر إنشاء نسخة أمان قبل الاستعادة:', error.message);
  }

  try {
    await Backup.restore(saved.fullPath);
  } catch (error) {
    await Backup.remove(saved.fullPath).catch(() => {});
    return res.status(400).json({ success: false, message: `فشلت الاستعادة: ${error.message}` });
  }

  await Backup.remove(saved.fullPath).catch(() => {});
  return res.json({ success: true, message: 'تمت استعادة النسخة الاحتياطية بنجاح' });
});
