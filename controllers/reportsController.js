const asyncHandler = require('express-async-handler');
const Report = require('../models/Report');
const { validationResult } = require('express-validator');

function validationFailed(req, res) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return false;
  res.status(400).json({ success: false, message: errors.array()[0].msg });
  return true;
}
function today() { return new Date().toISOString().split('T')[0]; }
// @desc    build the profit and loss report
// @route   GET /api/reports/profit-loss
// @access  private
exports.profitLoss = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const from = req.query.from || new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().split('T')[0];
  const to = req.query.to || today();
  const { sales, cogs, returns, expenses } = await Report.profitLoss(from, to);
  const totalExpenses = expenses.reduce((sum, expense) => sum + Number.parseFloat(expense.total || 0), 0);
  const netSales = Number.parseFloat(sales.total_sales) - Number.parseFloat(returns.total_returns);
  const grossProfit = netSales - Number.parseFloat(cogs.total_cogs);
  const netProfit = grossProfit - totalExpenses;
  return res.json({ success: true, data: {
    period: { from, to },
    revenue: { total_sales: Number.parseFloat(sales.total_sales), total_discounts: Number.parseFloat(sales.total_discounts), total_returns: Number.parseFloat(returns.total_returns), net_sales: netSales, invoice_count: sales.invoice_count },
    cost: { total_cogs: Number.parseFloat(cogs.total_cogs) }, gross_profit: grossProfit,
    gross_margin: netSales > 0 ? Number((grossProfit / netSales * 100).toFixed(1)) : 0,
    expenses: { by_category: expenses, total: totalExpenses }, net_profit: netProfit,
    net_margin: netSales > 0 ? Number((netProfit / netSales * 100).toFixed(1)) : 0
  } });
});

// @desc    list top-selling and dormant products
// @route   GET /api/reports/products
// @access  private
exports.products = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const from = req.query.from || new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const to = req.query.to || today();
  const rows = await Report.productSales(from, to, Number(req.query.limit) || 100);
  const top_sellers = rows.filter(row => row.qty_sold > 0), dormant = rows.filter(row => row.qty_sold === 0);
  return res.json({ success: true, data: { period: { from, to }, top_sellers, dormant, summary: { total_products: rows.length, active_products: top_sellers.length, dormant_products: dormant.length } } });
});

// @desc    list expenses in a date range
// @route   GET /api/reports/expenses
// @access  private
exports.expenses = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const from = req.query.from || `${new Date().getFullYear()}-01-01`, to = req.query.to || today();
  const { rows, total } = await Report.expenses(from, to);
  return res.json({ success: true, data: rows, total });
});

// @desc    create an expense
// @route   POST /api/reports/expenses
// @access  private
exports.addExpense = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  const { category, amount, expense_date, description } = req.body;
  await Report.addExpense({ category, amount: Number(amount), expenseDate: expense_date, description, userId: req.session.user.id });
  return res.status(201).json({ success: true, message: 'تم إضافة المصروف' });
});

// @desc    delete an expense
// @route   DELETE /api/reports/expenses/:id
// @access  private
exports.deleteExpense = asyncHandler(async (req, res, next) => {
  if (validationFailed(req, res)) return;
  await Report.deleteExpense(Number(req.params.id));
  return res.json({ success: true, message: 'تم الحذف' });
});
