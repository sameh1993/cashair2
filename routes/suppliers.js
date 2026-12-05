const express=require('express');
const {requireAuth}=require('../middleware/auth');
const controller=require('../controllers/suppliersController');
const { supplierIdRules, supplierQueryRules, supplierRules } = require('../middleware/validators/supplier.validator');
const { handleValidationErrors } = require('../middleware/validators/validate');

const router=express.Router();
router.get('/',requireAuth,supplierQueryRules,handleValidationErrors(),controller.list);
router.get('/:id',requireAuth,supplierIdRules,handleValidationErrors(),controller.details);
router.post('/',requireAuth,supplierRules,handleValidationErrors(),controller.create);
router.put('/:id',requireAuth,supplierIdRules,supplierRules,handleValidationErrors(),controller.update);
router.delete('/:id',requireAuth,supplierIdRules,handleValidationErrors(),controller.remove);
module.exports=router;
