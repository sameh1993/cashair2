const express = require('express');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const controller = require('../controllers/productsController');
const { productIdRules, categoryRules, barcodeRules, productQueryRules, productRules, stockAdjustmentRules } = require('../middleware/validators/product.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router = express.Router();

router.get('/categories', requireAuth, controller.listCategories);
router.post('/categories', requireAdmin, categoryRules, handleValidationErrors(), controller.createCategory);
router.put('/categories/:id', requireAdmin, productIdRules, categoryRules, handleValidationErrors(), controller.updateCategory);
router.delete('/categories/:id', requireAdmin, productIdRules, handleValidationErrors(), controller.deleteCategory);
router.get('/low-stock', requireAuth, controller.listLowStock);
router.get('/all', requireAdmin, controller.listAll);
router.get('/deleted', requireAdmin, controller.listDeleted);
router.put('/:id/restore', requireAdmin, productIdRules, handleValidationErrors(), controller.restore);
router.get('/barcode/:code', requireAuth, barcodeRules, handleValidationErrors(), controller.findByBarcode);
router.get('/', requireAuth, productQueryRules, handleValidationErrors(), controller.list);
router.post('/', requireAdmin, productRules, handleValidationErrors(), controller.create);
router.put('/:id', requireAdmin, productIdRules, productRules, handleValidationErrors(), controller.update);
router.get('/:id', requireAuth, productIdRules, handleValidationErrors(), controller.details);
router.put('/:id/stock', requireAdmin, productIdRules, stockAdjustmentRules, handleValidationErrors(), controller.updateStock);
router.delete('/:id', requireAdmin, productIdRules, handleValidationErrors(), controller.remove);

module.exports = router;
