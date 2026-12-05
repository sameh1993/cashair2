require('dotenv').config();
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const productsController = require('./controllers/productsController');
const stockController = require('./controllers/stockController');
const customersController = require('./controllers/customersController');
const suppliersController = require('./controllers/suppliersController');
const accountsController = require('./controllers/accountsController');
const deliveryController = require('./controllers/deliveryController');
const pagesController = require('./controllers/pagesController');
const { requirePageSession } = require('./middleware/auth');

const MySqlSessionStore = require('./config/sessionStore');

const app = express();
const PORT = process.env.PORT || 3000;
const HTTPS_PORT = process.env.HTTPS_PORT || (Number(PORT) + 443); /* e.g. 3443 */
const DB_NAME = process.env.DB_NAME || 'cashier_db';
const DB_HOST = process.env.DB_HOST || 'localhost';
/* HTTPS: نقرأ الشهادة من مجلد certs/ لو موجودة — وإلا يشتغل HTTP عادي */
const CERT_DIR = path.join(__dirname, 'certs');
const KEY_FILE  = path.join(CERT_DIR, 'key.pem');
const CERT_FILE = path.join(CERT_DIR, 'cert.pem');


function hasHttpsCerts() {
  try { return fs.existsSync(KEY_FILE) && fs.existsSync(CERT_FILE); } catch (_) { return false; }
}

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));



// ==================== Middleware ====================
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

/* في بيئة الإنتاج: منع استخدام سر الجلسة الافتراضي/الثابت */
const isProduction = process.env.NODE_ENV === 'production';
const SESSION_SECRET = String(process.env.SESSION_SECRET || '').trim();
if (isProduction && !SESSION_SECRET) {
  throw new Error('SESSION_SECRET مطلوب في بيئة الإنتاج. عيّن متغير البيئة SESSION_SECRET بقيمة طويلة وعشوائية.');
}

app.use(session({
  store: new MySqlSessionStore(),
  secret: SESSION_SECRET || 'cashier_secret_dev_only',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 8 * 60 * 60 * 1000
  }
}));

app.use(express.static(path.join(__dirname, 'public')));

app.use(async (req, res, next) => {
  await ensureSchemaOnce();
  next();
});

// ==================== API Routes ====================
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/invoices', require('./routes/invoices'));
app.use('/api/settings', require('./routes/settings'));      // يشمل /api/settings/shop

// ── الـ Routes الجديدة
app.use('/api/customers', require('./routes/customers'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/accounts', require('./routes/accounts'));
app.use('/api/returns', require('./routes/returns'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/stock', require('./routes/stock'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/warehouses', require('./routes/warehouses'));
app.use('/api/delivery', require('./routes/delivery'));

// ==================== Page Routes ====================
app.get('/', pagesController.renderLoginPage);

app.get('/dashboard', requirePageSession, pagesController.renderDashboardPage);
app.get('/pos', requirePageSession, pagesController.renderPosPage);
app.get('/delivery', requirePageSession, deliveryController.renderDeliveryPage);
app.get('/products', requirePageSession, productsController.renderProductsPage);
app.get('/low-stock', requirePageSession, pagesController.renderLowStockPage);
app.get('/invoices', requirePageSession, pagesController.renderInvoicesPage);
app.get('/settings', requirePageSession, pagesController.renderSettingsPage);

// ── الصفحات الجديدة
app.get('/customers', requirePageSession, customersController.renderCustomersPage);
app.get('/suppliers', requirePageSession, suppliersController.renderSuppliersPage);
app.use('/', require('./routes/statements'));
app.get('/accounts', requirePageSession, accountsController.renderAccountsPage);
app.get('/returns', requirePageSession, pagesController.renderReturnsPage);
app.get('/reports', requirePageSession, pagesController.renderReportsPage);
app.get('/expenses', requirePageSession, pagesController.renderExpensesPage);
app.get('/stock-add', requirePageSession, stockController.renderStockAddPage);
app.get('/stock-return', requirePageSession, stockController.renderStockReturnPage);
app.get('/stock-movements', requirePageSession, pagesController.renderStockMovementsPage);
app.get('/stock-count', requirePageSession, pagesController.renderStockCountPage);
app.get('/stock-report', requirePageSession, pagesController.renderStockReportPage);

// ==================== 404 ====================
app.use((req, res) => res.status(404).send('الصفحة غير موجودة'));

// ==================== Error Handling ====================
app.use((err, req, res, next) => {
  console.error('خطأ غير متوقع:', err);

  if (res.headersSent) return next(err);

  const status = Number(err.status) >= 400 ? Number(err.status) : 500;
  const message = status >= 500
    ? (err.publicMessage || 'حدث خطأ غير متوقع في السيرفر')
    : (err.message || 'تعذر تنفيذ الطلب');

  if (req.originalUrl.startsWith('/api/')) {
    return res.status(status).json({ success: false, message });
  }

  res.status(status).send(message);
});

const Schema = require('./models/Schema.js');

// ==================== Start start server ====================
let schemaReady;

function ensureSchemaOnce() {
  if (!schemaReady) {
    schemaReady = Schema.ensureSchema().catch((error) => {
      console.error('⚠️ تعذر تنفيذ ترقية قاعدة البيانات تلقائيًا:', error.message);
    });
  }
  return schemaReady;
}

let startServer = async () => {
  await ensureSchemaOnce();

  /* تشغيل HTTP (دائمًا يعمل — للتوافق القديم وlocalhost) */
  http.createServer(app).listen(PORT, '0.0.0.0', () => {
    console.log(`\n🚀 Cashier POS running on http://localhost:${PORT}
                      database: ${DB_NAME}
                      host name: ${DB_HOST}`);
    console.log(`   المستخدم الافتراضي: admin / 1234`);
  });

  /* HTTPS فقط لو لقينا شهادة في certs/ — عشان الموبايل يستخدم الكاميرا */
  if (hasHttpsCerts()) {
    const options = {
      key: fs.readFileSync(KEY_FILE),
      cert: fs.readFileSync(CERT_FILE)
    };
    https.createServer(options, app).listen(HTTPS_PORT, '0.0.0.0', () => {
      console.log(`🔒 HTTPS running on https://localhost:${HTTPS_PORT}`);
      console.log(`   الكاميرا (الماسح) تعمل عبر HTTPS فقط`);
    });
  } else {
    console.log(`\nℹ️  HTTPS غير مفعّل: لم نجد شهادة في certs/ (key.pem + cert.pem).`);
    console.log(`   لتشغيل الكاميرا على الموبايل، ولّد شهادة وانقلها لمجلد certs/`);
    console.log(`   ثم أعد تشغيل السيرفر. (تفاصيل في docs/HTTPS.md)`);
  }
}



if (require.main === module) {
  startServer();
}

module.exports = app;
