const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const controller = require('../controllers/settingsController');
const { systemSettingsRules, userIdRules, createUserRules, updateUserRules, shopRules } = require('../middleware/validators/settings.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.get('/', requireAdmin, controller.listSettings);
router.put('/', requireAdmin, systemSettingsRules, handleValidationErrors(), controller.saveSettings);
router.get('/users', requireAdmin, controller.listUsers);
router.get('/users/:id', requireAdmin, userIdRules, handleValidationErrors(), controller.userDetails);
router.post('/users', requireAdmin, createUserRules, handleValidationErrors(), controller.createUser);
router.put('/users/:id', requireAdmin, userIdRules, updateUserRules, handleValidationErrors(), controller.updateUser);
router.delete('/users/:id', requireAdmin, userIdRules, handleValidationErrors(), controller.removeUser);
router.get('/shop', requireAuth, controller.shopDetails);
router.put('/shop', requireAdmin, shopRules, handleValidationErrors(), controller.updateShop);
module.exports = router;
