const asyncHandler = require('express-async-handler');
const Statement = require('../models/Statement');

function normalizeDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return value;
}

function todayString() {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, '0');
  const day = String(today.getDate()).padStart(2, '0');
  return `${today.getFullYear()}-${month}-${day}`;
}

function normalizeRange(query = {}) {
  let from = normalizeDate(query.from);
  let to = normalizeDate(query.to) || todayString();

  if (from && to && from > to) {
    [from, to] = [to, from];
  }

  return { from, to };
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// @desc    render a customer account statement
// @route   GET /customers/:id/statement
// @access  private
exports.renderCustomerStatementPage = asyncHandler(async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).send('العميل غير موجود');

  const { from, to } = normalizeRange(req.query);
  const statement = await Statement.customerStatement(id, { from, to });

  if (!statement) return res.status(404).send('العميل غير موجود');

  return res.status(200).render('statement', {
    user: req.session.user,
    page: 'customers',
    title: 'كشف حساب عميل',
    statement
  });
});

// @desc    render a supplier account statement
// @route   GET /suppliers/:id/statement
// @access  private
exports.renderSupplierStatementPage = asyncHandler(async (req, res, next) => {
  const id = parseId(req.params.id);
  if (!id) return res.status(404).send('المورد غير موجود');

  const { from, to } = normalizeRange(req.query);
  const statement = await Statement.supplierStatement(id, { from, to });

  if (!statement) return res.status(404).send('المورد غير موجود');

  return res.status(200).render('statement', {
    user: req.session.user,
    page: 'suppliers',
    title: 'كشف حساب مورد',
    statement
  });
});
