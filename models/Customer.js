const db = require('../config/db');

class Customer {
  static async findAll({ q, type } = {}) {
    let sql = 'SELECT * FROM customers WHERE 1=1';
    const params = [];
    if (q) { sql += ' AND (name LIKE ? OR phone LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    if (type) { sql += ' AND customer_type = ?'; params.push(type); }
    sql += ' ORDER BY id = 1 DESC, name ASC';
    const [rows] = await db.query(sql, params); return rows;
  }
  static async findAllWithBalances({ q, type } = {}) {
    let sql = `
      SELECT c.*,
        GREATEST(
          COALESCE((SELECT SUM(GREATEST(i.net_total - i.paid_amount, 0)) FROM invoices i WHERE i.customer_id = c.id), 0)
          - COALESCE((SELECT SUM(ap.amount) FROM account_payments ap WHERE ap.party_type = 'customer' AND ap.party_id = c.id), 0)
        , 0) AS outstanding
      FROM customers c
      WHERE 1=1`;
    const params = [];
    if (q) { sql += ' AND (c.name LIKE ? OR c.phone LIKE ?)'; params.push(`%${q}%`, `%${q}%`); }
    if (type) { sql += ' AND c.customer_type = ?'; params.push(type); }
    sql += ' ORDER BY c.id = 1 DESC, c.name ASC';
    const [rows] = await db.query(sql, params); return rows;
  }
  static async findById(id) {
    const [[row]] = await db.query('SELECT * FROM customers WHERE id = ?', [id]); return row;
  }
  static async getRecentInvoices(id) {
    const [rows] = await db.query('SELECT id, total, net_total, paid_amount, payment_method, created_at FROM invoices WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20', [id]); return rows;
  }
  static async getOutstanding(id) {
    const [[row]] = await db.query(`SELECT GREATEST(COALESCE((SELECT SUM(GREATEST(net_total - paid_amount, 0)) FROM invoices WHERE customer_id = ?), 0)
      - COALESCE((SELECT SUM(amount) FROM account_payments WHERE party_type = 'customer' AND party_id = ?), 0), 0) AS outstanding`, [id, id]);
    return Math.max(0, Number(row.outstanding));
  }
  static async create(data) {
    const [result] = await db.query('INSERT INTO customers (name, phone, address, customer_type, notes) VALUES (?, ?, ?, ?, ?)',
      [data.name, data.phone || '', data.address || '', data.customer_type || 'cash', data.notes || '']);
    return result.insertId;
  }
  static async update(id, data) {
    return db.query('UPDATE customers SET name=?, phone=?, address=?, customer_type=?, notes=? WHERE id=?',
      [data.name, data.phone || '', data.address || '', data.customer_type || 'cash', data.notes || '', id]);
  }
  static async delete(id) { return db.query('DELETE FROM customers WHERE id = ?', [id]); }
}

module.exports = Customer;
