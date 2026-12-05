const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const controller = require('../controllers/pagesController');
const { drawerRules } = require('../middleware/validators/dashboard.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.get('/', requireAuth, controller.dashboardData);
router.post('/drawer', requireAdmin, drawerRules, handleValidationErrors(), controller.saveDrawer);

module.exports = router;
