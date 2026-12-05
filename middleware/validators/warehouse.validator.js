const { param } = require('express-validator');

exports.warehouseIdRules = [param('id').isInt({ min: 1 }).withMessage('معرف المخزن غير صالح')];
