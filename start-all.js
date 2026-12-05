/*
 * start-all.js — يشغّل سيرفر النظام وخادم الطابعة معًا في نافذة واحدة.
 * اختياريًا يعيد تشغيل خادم الطابعة تلقائيًا لو وقع.
 *
 * الاستخدام:
 *   node start-all.js
 * أو اختصار:
 *   npm run start:all
 */
const { spawn } = require("child_process");
const path = require("path");

const cwd = __dirname;

const services = [
  {
    name: "SERVER",
    file: "server.js",
    restart: false,
  },
  {
    name: "PRINTER",
    file: "printer-service.js",
    restart: true,
  },
];

const children = new Map();
let shuttingDown = false;

function start(svc) {
  const child = spawn("node", [svc.file], {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true,
  });
  children.set(svc.file, child);

  const tag = `[${svc.name}]`;
  child.stdout.on("data", (d) => process.stdout.write(tag + " " + d));
  child.stderr.on("data", (d) => process.stderr.write(tag + " " + d));

  child.on("exit", (code, signal) => {
    children.delete(svc.file);
    if (shuttingDown) return;
    console.log(`\n${tag} توقف (code=${code}, signal=${signal || "-"})`);
    if (svc.restart) {
      console.log(`${tag} إعادة تشغيل خلال 3 ثوانٍ...`);
      setTimeout(() => start(svc), 3000);
    } else {
      console.log(`${tag} لن يعاد تشغيله. أغلق النافذة للخروج.`);
    }
  });
}

function stopAll() {
  shuttingDown = true;
  console.log("\nإيقاف الجميع...");
  for (const child of children.values()) {
    try {
      child.kill();
    } catch (_) {}
  }
  process.exit(0);
}

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);

console.log("══════════════════════════════════════════");
console.log("  نظام الكاشير — تشغيل السيرفر والطابعة");
console.log("  السيرفر:  http://localhost:3000  (HTTPS :3443)");
console.log("  الطابعة:  http://localhost:9111  (HTTPS :9112)");
console.log("══════════════════════════════════════════\n");

services.forEach(start);
