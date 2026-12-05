const asyncHandler = require('express-async-handler');
const bcrypt = require('bcryptjs');
const Setting = require('../models/Setting');
const User = require('../models/User');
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
