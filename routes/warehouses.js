const express = require('express');
const { requireAuth } = require('../middleware/auth');
const controller = require('../controllers/warehousesController');
const { warehouseIdRules } = require('../middleware/validators/warehouse.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.get('/', requireAuth, controller.list);
router.get('/:id', requireAuth, warehouseIdRules, handleValidationErrors(), controller.details);
module.exports = router;
