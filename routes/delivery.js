const express = require('express');
const { requireAuth } = require('../middleware/auth');
const controller = require('../controllers/deliveryController');

const router = express.Router();

router.post('/', requireAuth, controller.create);
router.get('/:id', requireAuth, controller.details);
router.post('/:id/items', requireAuth, controller.addItems);
router.post('/:id/returns', requireAuth, controller.returnItems);
router.post('/:id/payments', requireAuth, controller.collectPayment);
router.patch('/:id/status', requireAuth, controller.updateStatus);
router.delete('/:id', requireAuth, controller.remove);

module.exports = router;
