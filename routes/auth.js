const express = require('express');
const controller = require('../controllers/authController');
const { loginRules, changePasswordRules } = require('../middleware/validators/auth.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();
router.post('/login', loginRules, handleValidationErrors(), controller.login);
router.post('/logout', controller.logout);
router.get('/me', controller.currentUser);
router.post('/change-password', changePasswordRules, handleValidationErrors(), controller.changePassword);
module.exports = router;
