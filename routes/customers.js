// routes/customers.js
const express = require('express');
const router = express.Router();
const {requireAuth}=require('../middleware/auth');
const controller=require('../controllers/customersController');
const { customerIdRules, customerTypeQueryRules, customerRules } = require('../middleware/validators/customer.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

// ── GET /api/customers  (بحث + قائمة)
router.get('/', requireAuth, customerTypeQueryRules, handleValidationErrors(), controller.list);

// ── GET /api/customers/:id
router.get('/:id', requireAuth, customerIdRules, handleValidationErrors(), controller.details);

// ── POST /api/customers
router.post('/', requireAuth, customerRules, handleValidationErrors(), controller.create);

// ── PUT /api/customers/:id
router.put('/:id', requireAuth, customerIdRules, customerRules, handleValidationErrors(), controller.update);

// ── DELETE /api/customers/:id
router.delete('/:id', requireAuth, customerIdRules, handleValidationErrors(), controller.remove);

module.exports = router;
