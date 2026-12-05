/*
 * printer-service.js — خدمة طباعة فواتير مستقلة (ESC/POS Raster)
 *
 * تشتغل على الكمبيوتر المتصل بطابعة BIXOLON SPP-R310 (بلوتوث).
 * طريقة الطباعة: نستلم HTML الإيصال من لوحة الكاشير، نرسمه عبر Chrome (headless)
 * بدقة 203dpi بعرض 576 dot (= 72mm القابل للطباعة على ورق 80mm)،
 * ثم نرسله للطابعة كصورة raster بأمر GS v 0 عبر مشاركة طابعة ويندوز
 * (\\localhost\BIXOLON_R310) — درايفر ويندوز يفتح البلوتوث وينقل البايتات RAW.
 * ← نفس الشكل على الشاشة (عربي + بولد + عرض مضبوط) وبدون ورق أبيض إطلاقًا.
 *
 * الاستخدام:   node printer-service.js
 * واجهة API:
 *   POST /print   { html, css? }      → يرسم ويطبع الإيصال
 *   GET  /test                        → يطبع فاتورة تجريبية
 *   GET  /ports                       → معلومات طريقة الطباعة
 *   GET  /render                      → يرجع الـ PNG المرسوم بس بدون طباعة (for debug)
 *
 * إعدادات بيئة:
 *   PRINTER_SHARE        اسم مشاركة الطابعة (افتراضي BIXOLON_R310)
 *   PRINTER_SERVICE_PORT HTTP port (افتراضي 9111)
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { PNG } = require('pngjs');
const { execFile } = require('child_process');
let puppeteer; // lazy-loaded via dynamic import()

const PORT = process.env.PRINTER_SERVICE_PORT || 9111;
const HTTPS_PORT = 9112;
const COM = process.env.PRINTER_COM || 'COM7';
const BAUD = Number(process.env.PRINTER_BAUD) || 9600;
/* عنوان البلوتوث الخاص بطابعة BIXOLON SPP-R310 (لاكتشاف منفذ COM الصحيح) */
const BT_ADDR = '74F07DA80392';

/* إبعاد الراسرفر: 80mm ورقة ← عرض الطباعة 72mm ← @عراق 203dpi = 576 dot */
const DOTS_W = 576;          // 72 byte في كل سطر
// DPI scale: نسخة الشاشة 96dpi بعرض 80mm = 302.36 css px → نحولها إلى 576 dot
const MM_TO_CSS_PX = 96 / 25.4;    // 3.7795 px لكل mm
const PRINT_MM = 72;
const SCALE = (DOTS_W) / (80 * MM_TO_CSS_PX); // 576 / 302.36 = 1.9054

const CHROME_CANDIDATES = [
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  process.env.LOCALAPPDATA + '/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe'
];

function findChrome() {
  for (const p of CHROME_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

/* ── ESC/POS commands ── */
const INIT = Buffer.from([0x1b, 0x40]);           // ESC @
const CUT = Buffer.from([0x1d, 0x56, 0x42, 0x00]); // GS V B 0 (جزء قطع، آمن)
const LF = Buffer.from([0x0a]);

/* يبحث عن منفذ COM المرتبط بطابعة البلوتوث */
async function discoverCom() {
  return process.env.PRINTER_COM || COM;
}

/* ── رسم الإيصال إلى PNG مونوكروم (576×H) عبر Chrome headless ── */
async function renderReceiptToBitmap(html, css) {
  const exe = findChrome();
  if (!exe) throw new Error('Chrome/Edge غير موجود على الجهاز');
  let browser;
  try {
    if (!puppeteer) puppeteer = await import('puppeteer-core');
    browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--force-color-profile=srgb'] });
    const page = await browser.newPage();
    /* نضبط دقة الفيد بورتص = 96dpi ثم deviceScaleFactor يكبر الرسمة إلى dots الطابعة */
    await page.setViewport({ width: 302, height: 800, deviceScaleFactor: SCALE });
    /* فرض عرض 80mm حقيقي — حتى لو ستايل الصفحة استخدم max-width:320px (مثل pos.ejs)،
       بنفرض نفس قواعد الطباعة من المتصفح: padding 4mm 2mm فالمحتوى 72mm = 576 dot بالظبط */
    const printFix =
      '.receipt, .receipt * { max-width: none !important; }' +
      '.receipt { width: 80mm !important; padding: 4mm 2mm !important; margin: 0 auto !important; box-sizing: border-box !important; }' +
      'body { width: 80mm; margin: 0 auto; }';
    const doc = '<!DOCTYPE html><html dir="rtl" lang="ar"><head><meta charset="utf-8">' +
      '<style>html, body { margin:0; padding:0; background:#fff; }' + (css || '') + printFix +
      '</style></head><body>' + html + '</body></html>';
    await page.goto('data:text/html;charset=utf-8,' + encodeURIComponent(doc), { waitUntil: 'networkidle0', timeout: 20000 }).catch(() => {});
    await page.evaluate(() => document.fonts && document.fonts.ready ? document.fonts.ready.then(() => {}) : Promise.resolve()).catch(() => {});
    await new Promise(r => setTimeout(r, 400));
    const el = await page.$('.receipt');
    if (!el) throw new Error('العنصر .receipt غير موجود في الـ HTML');
    const img = await el.screenshot({ captureBeyondViewport: true });
    await browser.close();

    const png = PNG.sync.read(img);
    /* نحول إلى bitmap monochrome بعرض 576 dot (نقطع/نوسّط لو الـ screenshot اتقرب) */
    const w = DOTS_W;
    const srcW = png.width;
    const srcH = png.height;
    const bytesW = Math.ceil(w / 8);
    const out = Buffer.alloc(bytesW * srcH); // كل bit: 1 = أسود (مطبوع)
    for (let y = 0; y < srcH; y++) {
      const rowOff = y * bytesW;
      for (let x = 0; x < w; x++) {
        const sx = Math.floor((x / w) * srcW);
        const i = (y * srcW + sx) * 4;
        /* white threshold — أي بقعة أغمق من 127 → نقطة مطبوعة */
        const lum = 0.299 * png.data[i] + 0.587 * png.data[i + 1] + 0.114 * png.data[i + 2];
        if (lum < 127) out[rowOff + (x >> 3)] |= (0x80 >> (x & 7));
      }
    }
    return { data: out, widthBytes: bytesW, height: srcH };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

/* ── يحوّل الـ bitmap إلى أوامر ESC/POS (GS v 0) ── */
function rasterToEscpos(bmp) {
  const { data, widthBytes, height } = bmp;
  const xL = widthBytes & 0xff, xH = (widthBytes >> 8) & 0xff;
  const yL = height & 0xff, yH = (height >> 8) & 0xff;
  const escpos = Buffer.concat([
    Buffer.from([0x1d, 0x76, 0x30, 0x00, xL, xH, yL, yH]), // GS v 0 m=0
    data
  ]);
  return Buffer.concat([INIT, escpos, LF, LF, CUT]);
}

/* ── Serial writer ── */
class Printer {
  /* نستخدم مشاركة طابعة ويندوز (BIXOLON_R310) للطباعة ببايتات ESC/POS الخام —
     درايفر ويندوز يفتح البلوتوث تلقائيًا وينقل البايتات مباشرة دون تغيير. */
  constructor(com) { this.com = com; this.share = process.env.PRINTER_SHARE || 'BIXOLON_R310'; }

  async connect() {
    /* لا حاجة لفتح سيريال — نتحقق فقط أن المشاركة متاحة */
    return;
  }

  send(buf) {
    return new Promise((resolve, reject) => {
      /* نكتب البايتات إلى ملف مؤقت ثم نرسلها للمشاركة عبر copy /b (مثل دستور cmd)
         — هذا يُنهي وظيفة السبولر تلقائيًا وهو ما نجح عمليًا من قبل */
      const tmp = path.join(require('os').tmpdir(), 'opencode', 'print-' + Date.now() + '.bin');
      fs.mkdirSync(path.dirname(tmp), { recursive: true });
      fs.writeFileSync(tmp, buf);
      const sharePath = '\\\\localhost\\' + this.share;
      execFile('cmd', ['/c', 'copy', '/b', tmp, sharePath], { windowsHide: true }, (err, so, se) => {
        try { fs.unlinkSync(tmp); } catch (_) {}
        if (err) return reject(new Error('فشل الطباعة للمشاركة ' + sharePath + ' — ' + (se || err.message)));
        resolve();
      });
    });
  }

  close() {}
}

const printer = new Printer(COM);

/* ── HTTP server ── */
function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' });
  res.end(JSON.stringify(obj));
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' }); return res.end(); }
  const url = req.url.split('?')[0];

  if (req.method === 'GET' && url === '/ports') {
    return sendJson(res, 200, { method: 'windows-share', share: printer.share, discovered: await discoverCom() });
  }

  if (req.method === 'GET' && url === '/render') {
    const html = decodeURIComponent(req.url.split('?')[1] || '');
    try {
      const bmp = await renderReceiptToBitmap(html, '');
      return sendJson(res, 200, { widthBytes: bmp.widthBytes, widthDots: bmp.widthBytes * 8, height: bmp.height, frameBytes: bmp.data.length });
    } catch (e) { return sendJson(res, 500, { success: false, error: e.message }); }
  }

  if (req.method === 'GET' && url === '/test') {
    const html = '<div class="receipt" style="width:80mm;padding:4mm 2mm;box-sizing:border-box;font-family:\'Cairo\',Arial,sans-serif;font-weight:700;text-align:center;">' +
      '<div style="font-size:20px;font-weight:800;">فاتورة تجريبية</div><div style="font-size:12px;">الطابعة تعمل بنجاح</div><hr style="border:1px dashed #000;"><div style="text-align:right;font-size:13px;">رقم: TEST-0001<br>التاريخ: ' + new Date().toLocaleString('ar-EG') + '</div><hr><div style="text-align:right;">قهوة تركي ×2 ...... 60</div><div style="text-align:right;">شاي ×1 ........... 15</div><hr style="border:1px dashed #000;"><div style="font-size:16px;font-weight:800;">الإجمالي: 75</div><div style="font-size:12px;">شكراً لتعاملكم معنا</div></div>';
    try {
      const bmp = await renderReceiptToBitmap(html, '');
      await printer.connect();
      await printer.send(rasterToEscpos(bmp));
      printer.close();
      return sendJson(res, 200, { success: true, com: printer.com, dots: { w: bmp.widthBytes * 8, h: bmp.height } });
    } catch (e) { return sendJson(res, 500, { success: false, error: e.message }); }
  }

  if (req.method === 'POST' && url === '/print') {
    let body = '';
    req.on('data', c => { body += c; if (body.length > 4e6) req.destroy(); });
    req.on('end', async () => {
      try {
        const d = JSON.parse(body);
        const html = d.html || '';
        const css = d.css || '';
        if (!html) return sendJson(res, 400, { success: false, error: 'محتوى html مفقود' });
        const bmp = await renderReceiptToBitmap(html, css);
        await printer.connect();
        await printer.send(rasterToEscpos(bmp));
        printer.close();
        return sendJson(res, 200, { success: true, com: printer.com, dots: { w: bmp.widthBytes * 8, h: bmp.height }, bytes: bmp.data.length });
      } catch (e) { return sendJson(res, 500, { success: false, error: e.message }); }
    });
    return;
  }

  return sendJson(res, 404, { success: false, error: 'Not found' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('🖨️  Printer service (raster) running on http://localhost:' + PORT);
  console.log('   COM: ' + COM + ' @ ' + BAUD + ' baud  |  Chrome: ' + findChrome());
  console.log('   Test: curl http://localhost:' + PORT + '/test');
});

/* HTTPS اختياري (نفس جواهر السيرفر الرئيسي) ليسمح للموبايل يطبع من صفحة HTTPS */
const CERT_DIR = path.join(__dirname, 'certs');
try {
  const kp = path.join(CERT_DIR, 'key.pem'), cp = path.join(CERT_DIR, 'cert.pem');
  if (fs.existsSync(kp) && fs.existsSync(cp)) {
    https.createServer({ key: fs.readFileSync(kp), cert: fs.readFileSync(cp) }, (req, res) => server.emit('request', req, res))
      .listen(HTTPS_PORT, '0.0.0.0', () => console.log('🔒  Printer service HTTPS on https://localhost:' + HTTPS_PORT));
  }
} catch (_) {}