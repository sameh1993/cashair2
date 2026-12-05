const { body, param } = require('express-validator');

exports.systemSettingsRules = [
  body().isObject().withMessage('بيانات الإعدادات غير صالحة'),
  body().custom(value => Object.keys(value || {}).length > 0).withMessage('أرسل إعدادًا واحدًا على الأقل للحفظ')
];
exports.userIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف المستخدم غير صالح')];
exports.createUserRules = [
  body('username').trim().notEmpty().withMessage('اسم المستخدم مطلوب'),
  body('password').isLength({ min: 4 }).withMessage('كلمة المرور يجب أن تكون 4 أحرف على الأقل'),
  body('full_name').optional().isString().withMessage('اسم المستخدم الكامل غير صالح'),
  body('role').optional().isIn(['admin', 'cashier']).withMessage('صلاحية المستخدم غير صالحة')
];
exports.updateUserRules = [
  body('username').trim().notEmpty().withMessage('اسم المستخدم مطلوب'),
  body('full_name').trim().notEmpty().withMessage('الاسم الكامل مطلوب'),
  body('password').optional({ values: 'falsy' }).isLength({ min: 4 }).withMessage('كلمة المرور يجب أن تكون 4 أحرف على الأقل'),
  body('role').optional().isIn(['admin', 'cashier']).withMessage('صلاحية المستخدم غير صالحة')
];
exports.shopRules = [
  body('shop_name').optional().isString().withMessage('اسم المحل غير صالح'),
  body('address').optional().isString().withMessage('العنوان غير صالح'),
  body('phone').optional().isString().withMessage('رقم الهاتف غير صالح'),
  body('phone2').optional().isString().withMessage('رقم الهاتف الإضافي غير صالح'),
  body('tax_number').optional().isString().withMessage('الرقم الضريبي غير صالح'),
  body('logo_url').optional().isString().withMessage('رابط الشعار غير صالح'),
  body('invoice_note').optional().isString().withMessage('ملاحظة الفاتورة غير صالحة')
];
