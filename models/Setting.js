const db = require('../config/db');

class Setting {
  static async findValue(key) {
    const [[row]] = await db.query('SELECT `value` FROM settings WHERE `key`=? LIMIT 1', [key]);
    return row?.value;
  }
  static async findAll() {
    const [rows] = await db.query('SELECT `key`,`value` FROM settings');
    return Object.fromEntries(rows.map(row => [row.key,row.value]));
  }
  static async saveMany(entries, conn = db) {
    for (const [key,value] of entries) await conn.query('INSERT INTO settings (`key`,`value`) VALUES (?,?) ON DUPLICATE KEY UPDATE `value`=VALUES(`value`)', [key,String(value ?? '')]);
  }
  static async saveAll(entries) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      await this.saveMany(entries, conn);
      await conn.commit();
    } catch (error) { await conn.rollback(); throw error; }
    finally { conn.release(); }
  }
  static async findShop() {
    const [[row]] = await db.query('SELECT * FROM shop_settings WHERE id=1'); return row || {};
  }
  static async updateShop(data) {
    return db.query(`UPDATE shop_settings SET shop_name=?,address=?,phone=?,phone2=?,tax_number=?,logo_url=?,invoice_note=? WHERE id=1`,
      [data.shop_name,data.address || '',data.phone || '',data.phone2 || '',data.tax_number || '',data.logo_url || '',data.invoice_note || '']);
  }
}

module.exports = Setting;
