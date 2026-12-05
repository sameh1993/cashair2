const { body } = require('express-validator');

exports.loginRules = [
  body('username').trim().notEmpty().withMessage('اسم المستخدم مطلوب'),
  body('password').notEmpty().withMessage('كلمة المرور مطلوبة')
];

exports.changePasswordRules = [
  body('old_password').notEmpty().withMessage('كلمة المرور الحالية مطلوبة'),
  body('new_password').isLength({ min: 4 }).withMessage('كلمة المرور الجديدة يجب أن تكون 4 أحرف على الأقل')
];
