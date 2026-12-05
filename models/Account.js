const db = require('../config/db');

class Account {
  static async getCustomerBalance(conn, id) {
    const [[row]] = await conn.query(`
      SELECT COALESCE((SELECT SUM(GREATEST(net_total - paid_amount, 0)) FROM invoices WHERE customer_id = ?), 0)
        - COALESCE((SELECT SUM(amount) FROM account_payments WHERE party_type = 'customer' AND party_id = ?), 0) AS balance`, [id, id, id]);
    return Math.max(0, Number(row.balance));
  }

  static async getSupplierBalance(conn, id) {
    const [[row]] = await conn.query(`
      SELECT GREATEST(
        COALESCE((SELECT SUM(smi.total) FROM stock_movements sm JOIN stock_movement_items smi ON smi.movement_id = sm.id JOIN suppliers s ON s.name = sm.supplier_name WHERE s.id = ? AND sm.type = 'purchase'), 0)
        - COALESCE((SELECT SUM(smi.total) FROM stock_movements sm JOIN stock_movement_items smi ON smi.movement_id = sm.id JOIN suppliers s ON s.name = sm.supplier_name WHERE s.id = ? AND sm.type = 'return_to_supplier'), 0)
        - COALESCE((SELECT SUM(sm.paid_amount) FROM stock_movements sm JOIN suppliers s ON s.name = sm.supplier_name WHERE s.id = ? AND sm.type = 'purchase'), 0)
        - COALESCE((SELECT SUM(amount) FROM account_payments WHERE party_type = 'supplier' AND party_id = ?), 0), 0) AS balance`, [id, id, id, id]);
    return Number(row.balance);
  }

  static async listBalances(type) {
    const table = type === 'supplier' ? 'suppliers' : 'customers';
    const [rows] = await db.query(`SELECT id, name, phone FROM ${table} WHERE active = 1 ${type === 'customer' ? 'AND id <> 1' : ''} ORDER BY name`);
    for (const row of rows) row.balance = type === 'supplier'
      ? await this.getSupplierBalance(db, row.id)
      : await this.getCustomerBalance(db, row.id);
    return rows;
  }

  static async listPayments(type, id) {
    const sql = type === 'customer' ? `
      SELECT * FROM (
        SELECT ap.id, ap.amount, ap.payment_method, ap.notes, ap.created_at, u.full_name AS created_by_name
        FROM account_payments ap LEFT JOIN users u ON u.id = ap.created_by
        WHERE ap.party_type = 'customer' AND ap.party_id = ?
        UNION ALL
        SELECT i.id, i.paid_amount AS amount, i.payment_method, CONCAT('دفعة عند الفاتورة ', i.invoice_number) AS notes, i.created_at, u.full_name AS created_by_name
        FROM invoices i LEFT JOIN users u ON u.id = i.cashier_id
        WHERE i.customer_id = ? AND i.paid_amount > 0
      ) AS payments ORDER BY created_at DESC LIMIT 100`
      : `
      SELECT * FROM (
        SELECT ap.id, ap.amount, ap.payment_method, ap.notes, ap.created_at, u.full_name AS created_by_name
        FROM account_payments ap LEFT JOIN users u ON u.id = ap.created_by
        WHERE ap.party_type = 'supplier' AND ap.party_id = ?
        UNION ALL
        SELECT sm.id, sm.paid_amount AS amount, 'cash' AS payment_method, CONCAT('دفعة عند إذن ', sm.document_number) AS notes, sm.created_at, u.full_name AS created_by_name
        FROM stock_movements sm JOIN suppliers s ON s.name = sm.supplier_name LEFT JOIN users u ON u.id = sm.created_by
        WHERE s.id = ? AND sm.type = 'purchase' AND sm.paid_amount > 0
      ) AS payments ORDER BY created_at DESC LIMIT 100`;
    const [rows] = await db.query(sql, [id, id]);
    return rows;
  }

  static async recordPayment({ type, id, amount, method, notes, userId }) {
    const conn = await db.getConnection();
    try {
      await conn.beginTransaction();
      const table = type === 'customer' ? 'customers' : 'suppliers';
      const [[party]] = await conn.query(`SELECT id FROM ${table} WHERE id = ? AND active = 1 FOR UPDATE`, [id]);
      if (!party || (type === 'customer' && id === 1)) {
        const error = new Error('الحساب غير موجود'); error.status = 404; throw error;
      }
      const balance = type === 'supplier' ? await this.getSupplierBalance(conn, id) : await this.getCustomerBalance(conn, id);
      if (amount > balance + 0.005) {
        const error = new Error(`المبلغ أكبر من الرصيد المستحق (${balance.toFixed(2)} ج.م)`); error.status = 400; throw error;
      }
      await conn.query(`INSERT INTO account_payments (party_type, party_id, amount, payment_method, notes, created_by) VALUES (?, ?, ?, ?, ?, ?)`,
        [type, id, amount, method, notes || null, userId]);
      await conn.commit();
      return Math.max(0, balance - amount);
    } catch (error) {
      await conn.rollback();
      throw error;
    } finally { conn.release(); }
  }
}

module.exports = Account;
