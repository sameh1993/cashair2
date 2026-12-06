const fs = require('fs');
const os = require('os');
const path = require('path');
const mysql = require('mysql2/promise');
const db = require('../config/db');

// على Vercel/بيئات serverless يكون ملف المشروع للقراءة فقط،
// لذلك نستخدم مجلدًا مؤقتًا قابلًا للكتابة بدل مجلد backups داخل المشروع.
function resolveBackupDir() {
  if (process.env.BACKUP_DIR && process.env.BACKUP_DIR.trim()) {
    return path.resolve(process.env.BACKUP_DIR.trim());
  }
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), 'cashier-backups');
  }
  return path.join(__dirname, '..', 'backups');
}

const BACKUP_DIR = resolveBackupDir();
// جدول الجلسات لا يُنسخ حتى لا يفقد المستخدمون دخولهم بعد الاستعادة.
const SKIPPED_TABLES = new Set(['sessions']);
const MAX_RESTORE_BYTES = 50 * 1024 * 1024;

function pad(value) {
  return String(value).padStart(2, '0');
}

function timestamp(date = new Date()) {
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-`
    + `${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`
    + `${String(date.getMilliseconds()).padStart(3, '0')}`;
}

function sqlValue(value) {
  if (value === null || value === undefined) return 'NULL';
  if (value instanceof Date) {
    return `'${value.getFullYear()}-${pad(value.getMonth() + 1)}-${pad(value.getDate())} `
      + `${pad(value.getHours())}:${pad(value.getMinutes())}:${pad(value.getSeconds())}'`;
  }
  if (typeof value === 'number') return String(value);
  if (typeof value === 'bigint') return value.toString();
  if (Buffer.isBuffer(value)) return `X'${value.toString('hex')}'`;

  return `'${String(value)
    .replace(/\\/g, '\\\\')
    .replace(/'/g, "\\'")
    .replace(/\0/g, '\\0')
    .replace(/\n/g, '\\n')
    .replace(/\r/g, '\\r')
    .replace(/\x1a/g, '\\Z')}'`;
}

function quoteIdentifier(name) {
  return '`' + String(name).replace(/`/g, '``') + '`';
}

function connectionOptions() {
  const config = db.config || {};
  return {
    host: config.host || process.env.DB_HOST || 'localhost',
    port: Number(config.port || process.env.DB_PORT || 3306),
    user: config.user || process.env.DB_USER || 'root',
    password: config.password ?? process.env.DB_PASSWORD ?? '',
    database: config.database || process.env.DB_NAME || 'cashier_db',
    charset: 'utf8mb4',
    ssl: config.ssl,
    multipleStatements: true
  };
}

class Backup {
  static get directory() {
    return BACKUP_DIR;
  }

  static get maxRestoreBytes() {
    return MAX_RESTORE_BYTES;
  }

  static async ensureDirectory() {
    await fs.promises.mkdir(BACKUP_DIR, { recursive: true });
  }

  static resolveFile(name) {
    const base = path.basename(String(name || ''));
    if (base !== String(name) || !/^[A-Za-z0-9._-]+\.sql$/.test(base)) return null;
    const full = path.join(BACKUP_DIR, base);
    if (!full.startsWith(BACKUP_DIR + path.sep)) return null;
    return full;
  }

  static async list() {
    try {
      await this.ensureDirectory();
      const entries = await fs.promises.readdir(BACKUP_DIR, { withFileTypes: true });
      const files = [];

      for (const entry of entries) {
        if (!entry.isFile() || !entry.name.endsWith('.sql')) continue;
        const full = path.join(BACKUP_DIR, entry.name);
        const stat = await fs.promises.stat(full);
        files.push({ file: entry.name, size: stat.size, created_at: stat.mtime });
      }

      return files.sort((left, right) => right.file.localeCompare(left.file));
    } catch (error) {
      // لا نُفشل صفحة الإعدادات إذا تعذر الوصول لمجلد النسخ الاحتياطية.
      console.warn('⚠️ تعذر قراءة مجلد النسخ الاحتياطية:', error.message);
      return [];
    }
  }

  static async create() {
    await this.ensureDirectory();

    const database = connectionOptions().database;
    const fileName = `cashier_db-${timestamp()}.sql`;
    const fullPath = path.join(BACKUP_DIR, fileName);
    const connection = await db.getConnection();

    const chunks = [
      '-- Cashier database backup',
      `-- Database: ${database}`,
      `-- Created at: ${new Date().toISOString()}`,
      'SET NAMES utf8mb4;',
      'SET FOREIGN_KEY_CHECKS=0;',
      ''
    ];

    try {
      // قراءة كل الجداول من نفس اللحظة الزمنية لتجنب نسخة غير متسقة.
      await connection.query('SET SESSION TRANSACTION ISOLATION LEVEL REPEATABLE READ');
      await connection.beginTransaction();

      const [tableRows] = await connection.query(
        `SELECT TABLE_NAME AS name FROM information_schema.TABLES
         WHERE TABLE_SCHEMA=? AND TABLE_TYPE='BASE TABLE' ORDER BY TABLE_NAME`,
        [database]
      );
      const tables = tableRows
        .map((row) => row.name)
        .filter((table) => !SKIPPED_TABLES.has(table));

      for (const table of tables) {
        const identifier = quoteIdentifier(table);
        const [[createRow]] = await connection.query(`SHOW CREATE TABLE ${identifier}`);
        const createSql = createRow['Create Table'];
        if (!createSql) continue;

        chunks.push(`-- Table: ${table}`);
        chunks.push(`DROP TABLE IF EXISTS ${identifier};`);
        chunks.push(`${createSql};`);

        const [rows] = await connection.query(`SELECT * FROM ${identifier}`);
        for (let index = 0; index < rows.length; index += 100) {
          const batch = rows.slice(index, index + 100);
          if (!batch.length) continue;
          const columns = Object.keys(batch[0]);
          const columnList = columns.map(quoteIdentifier).join(', ');
          const values = batch
            .map((row) => `(${columns.map((column) => sqlValue(row[column])).join(', ')})`)
            .join(',\n');
          chunks.push(`INSERT INTO ${identifier} (${columnList}) VALUES\n${values};`);
        }

        chunks.push('');
      }

      await connection.commit();
    } catch (error) {
      await connection.rollback().catch(() => {});
      throw error;
    } finally {
      connection.release();
    }

    chunks.push('SET FOREIGN_KEY_CHECKS=1;');
    await fs.promises.writeFile(fullPath, chunks.join('\n'), 'utf8');

    const stat = await fs.promises.stat(fullPath);
    return { file: fileName, size: stat.size, created_at: stat.mtime };
  }

  static async readSql(fullPath) {
    const sql = await fs.promises.readFile(fullPath, 'utf8');
    if (!sql.trim()) throw new Error('ملف النسخة الاحتياطية فارغ');
    if (/(^|;)\s*(DROP|CREATE)\s+DATABASE\b/i.test(sql)) {
      throw new Error('ملف النسخة يحتوي على أوامر إنشاء/حذف قاعدة بيانات وغير مسموح باستعادته');
    }
    return sql;
  }

  static async restore(fullPath) {
    const sql = await this.readSql(fullPath);

    const connection = await mysql.createConnection(connectionOptions());

    try {
      await connection.query('SET FOREIGN_KEY_CHECKS=0');
      await connection.query(sql);
      await connection.query('SET FOREIGN_KEY_CHECKS=1');
    } finally {
      await connection.end();
    }
  }

  static async saveUpload(buffer) {
    await this.ensureDirectory();
    const fileName = `uploaded-${timestamp()}.sql`;
    const fullPath = path.join(BACKUP_DIR, fileName);
    await fs.promises.writeFile(fullPath, buffer);
    return { file: fileName, fullPath };
  }

  static async remove(fullPath) {
    await fs.promises.unlink(fullPath);
  }
}

module.exports = Backup;
