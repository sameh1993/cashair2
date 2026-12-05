const { validationResult } = require('express-validator');

// @desc    return validation errors or re-render a server-rendered form
exports.handleValidationErrors = (view, getViewData = () => ({})) => (req, res, next) => {
  const result = validationResult(req);
  if (result.isEmpty()) return next();

  const errors = {};
  result.array().forEach(error => {
    const field = error.path || error.param;
    if (field && !errors[field]) errors[field] = error.msg;
  });

  if (req.originalUrl.startsWith('/api/')) {
    return res.status(422).json({ success: false, message: Object.values(errors)[0], errors });
  }

  if (!view) return res.status(422).send(Object.values(errors)[0] || 'بيانات غير صالحة');
  const { password, old_password, new_password, confirmPassword, ...old } = req.body || {};
  return res.status(422).render(view, { ...getViewData(req), errors, old });
};
