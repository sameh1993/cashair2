const asyncHandler = require('express-async-handler');
const { validationResult } = require('express-validator');
const Dashboard = require('../models/Dashboard');
const Backup = require('../models/Backup');

// @desc    render the login page or redirect an authenticated user
// @route   GET /
// @access  public
exports.renderLoginPage = asyncHandler(async (req, res, next) => {
  if (req.session?.user) return res.redirect('/dashboard');
  return res.status(200).render('login');
});

// @desc    render the dashboard page
// @route   GET /dashboard
// @access  private
exports.renderDashboardPage = asyncHandler(async (req, res, next) => {
  const user = req.session.user;
  const dashboard = await Dashboard.buildData({ isAdmin: user.role === 'admin', userId: user.id });
  return res.status(200).render('dashboard', { user, dashboard });
});

// @desc    render the cashier POS page
// @route   GET /pos
// @access  private
exports.renderPosPage = asyncHandler(async (req, res, next) => res.status(200).render('pos', { user: req.session.user }));

// @desc    render the low stock page
// @route   GET /low-stock
// @access  private
exports.renderLowStockPage = asyncHandler(async (req, res, next) => res.status(200).render('low-stock', { user: req.session.user }));

// @desc    render the invoices page
// @route   GET /invoices
// @access  private
exports.renderInvoicesPage = asyncHandler(async (req, res, next) => res.status(200).render('invoices', { user: req.session.user }));

// @desc    render the settings page
// @route   GET /settings
// @access  private
exports.renderSettingsPage = asyncHandler(async (req, res, next) => {
  const user = req.session.user;
  let backups = [];
  if (user?.role === 'admin') {
    try {
      backups = await Backup.list();
    } catch (error) {
      console.warn('⚠️ تعذر تحميل النسخ الاحتياطية:', error.message);
    }
  }
  return res.status(200).render('settings', {
    user,
    backups,
    isServerless: Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME)
  });
});

// @desc    render the returns page
// @route   GET /returns
// @access  private
exports.renderReturnsPage = asyncHandler(async (req, res, next) => res.status(200).render('returns', { user: req.session.user }));

// @desc    render the reports page
// @route   GET /reports
// @access  private
exports.renderReportsPage = asyncHandler(async (req, res, next) => res.status(200).render('reports', { user: req.session.user }));

// @desc    render the expenses page
// @route   GET /expenses
// @access  private
exports.renderExpensesPage = asyncHandler(async (req, res, next) => res.status(200).render('expenses', { user: req.session.user }));

// @desc    render the stock movements page
// @route   GET /stock-movements
// @access  private
exports.renderStockMovementsPage = asyncHandler(async (req, res, next) => res.status(200).render('stock-movements', { user: req.session.user }));

// @desc    render the stock count page for administrators
// @route   GET /stock-count
// @access  private [ admin ]
exports.renderStockCountPage = asyncHandler(async (req, res, next) => {
  if (req.session.user.role !== 'admin') return res.status(403).send('اعتماد الجرد متاح لمدير النظام فقط');
  return res.status(200).render('stock-count', { user: req.session.user });
});

// @desc    render the stock report page
// @route   GET /stock-report
// @access  private
exports.renderStockReportPage = asyncHandler(async (req, res, next) => res.status(200).render('stock-report', { user: req.session.user }));

// @desc    return dashboard data for the current user
// @route   GET /api/dashboard
// @access  private
exports.dashboardData = asyncHandler(async (req, res, next) => {
  const user = req.session.user;
  const data = await Dashboard.buildData({ isAdmin: user.role === 'admin', userId: user.id });
  return res.status(200).json({ success: true, data });
});

// @desc    save a cash drawer operation
// @route   POST /api/dashboard/drawer
// @access  private [ admin ]
exports.saveDrawer = asyncHandler(async (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ success: false, message: errors.array()[0].msg });
  const opening = Number(req.body.opening_balance || 0);
  const cashIn = Number(req.body.cash_in || 0);
  const cashOut = Number(req.body.cash_out || 0);
  const notes = String(req.body.notes || '').trim().slice(0, 255);
  if ([opening, cashIn, cashOut].some(value => !Number.isFinite(value) || value < 0)) return res.status(400).json({ success: false, message: 'قيمة حركة الدرج غير صالحة' });
  await Dashboard.saveDrawer({ opening, cashIn, cashOut, notes, userId: req.session.user.id });
  return res.status(200).json({ success: true, message: 'تم تسجيل حركة الدرج' });
});
