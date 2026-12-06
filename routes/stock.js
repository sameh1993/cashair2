const express = require("express");
const { requireAuth, requireAdmin } = require("../middleware/auth");
const controller = require("../controllers/stockController");
const {
  stockCountRules,
  purchaseRules,
  supplierReturnRules,
  stockMovementRules,
} = require("../middleware/validators/stock.validator");
const { handleValidationErrors } = require("../middleware/validators/validate");
const router = express.Router();

router.post(
  "/count",
  requireAdmin,
  stockCountRules,
  handleValidationErrors(),
  controller.applyCount,
);
router.post(
  "/purchase",
  requireAuth,
  purchaseRules,
  handleValidationErrors(),
  controller.purchase,
);
router.post(
  "/return",
  requireAuth,
  supplierReturnRules,
  handleValidationErrors(),
  controller.supplierReturn,
);
router.get(
  "/movements/:productId",
  requireAuth,
  stockMovementRules,
  handleValidationErrors(),
  controller.movements,
);
router.get("/report", requireAuth, controller.report);
router.get("/documents", requireAuth, controller.documents);
router.get("/documents/:id", requireAuth, controller.document);
module.exports = router;
