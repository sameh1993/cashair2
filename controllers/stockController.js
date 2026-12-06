const asyncHandler = require('express-async-handler');
const Supplier = require('../models/Supplier');
const Stock=require('../models/Stock');
const {validationResult}=require('express-validator');
function validationFailed(req,res){const errors=validationResult(req);if(errors.isEmpty())return false;res.status(400).json({success:false,message:errors.array()[0].msg});return true;}

// @desc    save an inventory count adjustment
// @route   POST /api/stock/count
// @access  private [ admin ]
exports.applyCount = asyncHandler(async (req, res, next)=>{if(validationFailed(req,res))return;const doc=await Stock.applyCount({notes:req.body.notes,items:req.body.items,userId:req.session.user.id});return res.status(201).json({success:true,message:'تم حفظ الجرد وتسوية الأرصدة',document_number:doc});});

// @desc    save a stock purchase and supplier partial payment
// @route   POST /api/stock/purchase
// @access  private
exports.purchase = asyncHandler(async (req, res, next)=>{if(validationFailed(req,res))return;const {supplier_name,notes,items}=req.body;const paidAmount=Number(req.body.paid_amount||0);const total=items.reduce((s,item)=>s+Math.max(0,Number(item.quantity)||0)*Math.max(0,Number(item.unit_price)||0),0);if(paidAmount>total)return res.status(400).json({success:false,message:'المبلغ المدفوع أكبر من إجمالي الفاتورة'});if(paidAmount>0&&!String(supplier_name||'').trim())return res.status(400).json({success:false,message:'اختر المورد لتسجيل مبلغ السداد على حسابه'});const doc=await Stock.createPurchase({supplierName:supplier_name,paidAmount,notes,items,userId:req.session.user.id});return res.status(201).json({success:true,message:'تمت إضافة الأصناف إلى المخزن',document_number:doc});});

// @desc    return purchased stock to a supplier
// @route   POST /api/stock/return
// @access  private
exports.supplierReturn = asyncHandler(async (req, res, next)=>{if(validationFailed(req,res))return;const doc=await Stock.createSupplierReturn({supplierName:req.body.supplier_name,notes:req.body.notes,items:req.body.items,userId:req.session.user.id});return res.status(201).json({success:true,message:'تم إرجاع الأصناف للمورد',document_number:doc});});

// @desc    show movements for a product
// @route   GET /api/stock/movements/:productId
// @access  private
exports.movements = asyncHandler(async (req, res, next)=>{if(validationFailed(req,res))return;const data=await Stock.getMovements(Number(req.params.productId));if(!data)return res.status(404).json({success:false,message:'المنتج غير موجود'});return res.status(200).json({success:true,data});});

// @desc    show stock totals and alerts
// @route   GET /api/stock/report
// @access  private
exports.report = asyncHandler(async (req, res, next)=>res.status(200).json({success:true,data:await Stock.getReport()}));

// @desc    list stock documents
// @route   GET /api/stock/documents
// @access  private
exports.documents = asyncHandler(async (req, res, next)=>res.status(200).json({success:true,data:await Stock.listDocuments()}));

// @desc    show one stock document with its items
// @route   GET /api/stock/documents/:id
// @access  private
exports.document = asyncHandler(async (req, res, next)=>{
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) return res.status(400).json({success:false,message:'رقم المستند غير صالح'});
  const data = await Stock.findDocument(id);
  if (!data) return res.status(404).json({success:false,message:'المستند غير موجود'});
  return res.status(200).json({success:true,data});
});

// @desc    render the stock purchase page
// @route   GET /stock-add
// @access  private
exports.renderStockAddPage = asyncHandler(async (req, res, next)=>{
  const suppliers=await Supplier.listActive();
  return res.status(200).render('stock-add',{user:req.session.user,suppliers});
});

// @desc    render the supplier return page
// @route   GET /stock-return
// @access  private
exports.renderStockReturnPage = asyncHandler(async (req, res, next)=>{
  const suppliers=await Supplier.listActive();
  return res.status(200).render('stock-return',{user:req.session.user,suppliers});
});
