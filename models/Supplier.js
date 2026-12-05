const db = require('../config/db');

class Supplier {
  static async getBalance(name, conn = db) {
    const [[purchased]] = await conn.query(`SELECT COALESCE(SUM(smi.total),0) AS total FROM stock_movement_items smi JOIN stock_movements sm ON sm.id=smi.movement_id WHERE sm.supplier_name=? AND sm.type='purchase'`, [name]);
    const [[returned]] = await conn.query(`SELECT COALESCE(SUM(smi.total),0) AS total FROM stock_movement_items smi JOIN stock_movements sm ON sm.id=smi.movement_id WHERE sm.supplier_name=? AND sm.type='return_to_supplier'`, [name]);
    const [[purchasePaid]] = await conn.query(`SELECT COALESCE(SUM(paid_amount),0) AS total FROM stock_movements WHERE supplier_name=? AND type='purchase'`, [name]);
    const [[payments]] = await conn.query(`SELECT COALESCE(SUM(ap.amount),0) AS total FROM account_payments ap JOIN suppliers s ON s.id=ap.party_id WHERE ap.party_type='supplier' AND s.name=?`, [name]);
    const purchasedAmount = Number(purchased.total);
    const returnedAmount = Number(returned.total);
    const paid = Number(purchasePaid.total) + Number(payments.total);
    return { purchased: purchasedAmount, returned: returnedAmount, paid, balance: Math.max(0, purchasedAmount - returnedAmount - paid) };
  }
  static async findAll(q) {
    const [rows] = await db.query(`SELECT * FROM suppliers ${q ? 'WHERE name LIKE ? OR phone LIKE ?' : ''} ORDER BY name ASC`, q ? [`%${q}%`, `%${q}%`] : []);
    return Promise.all(rows.map(async row => ({ ...row, ...await this.getBalance(row.name) })));
  }
  static async getPageData() {
    const suppliers=await this.findAll();
    const purchases=suppliers.reduce((sum,item)=>sum+Number(item.purchased||0),0);
    const dues=suppliers.reduce((sum,item)=>sum+Number(item.balance||0),0);
    return {suppliers,stats:{total:suppliers.length,active:suppliers.filter(item=>Number(item.active)!==0).length,purchases:Math.round((purchases+Number.EPSILON)*100)/100,dues:Math.round((dues+Number.EPSILON)*100)/100}};
  }
  static async listActive() {
    const [rows] = await db.query('SELECT id, name FROM suppliers WHERE active = 1 ORDER BY name ASC');
    return rows;
  }
  static async findById(id) {
    const [[supplier]] = await db.query('SELECT * FROM suppliers WHERE id = ?', [id]);
    if (!supplier) return null;
    const balance = await this.getBalance(supplier.name);
    const [documents] = await db.query(`SELECT sm.id, sm.type, sm.document_number, sm.notes, sm.created_at, u.full_name AS created_by_name,
      (SELECT COUNT(*) FROM stock_movement_items smi WHERE smi.movement_id=sm.id) AS items_count
      FROM stock_movements sm LEFT JOIN users u ON u.id=sm.created_by WHERE sm.supplier_name=? ORDER BY sm.created_at DESC LIMIT 20`, [supplier.name]);
    return { ...supplier, ...balance, documents };
  }
  static async create(data) {
    const [result] = await db.query('INSERT INTO suppliers (name, phone, phone2, address, tax_number, notes) VALUES (?, ?, ?, ?, ?, ?)',
      [data.name, data.phone || '', data.phone2 || '', data.address || '', data.tax_number || '', data.notes || '']);
    return result.insertId;
  }
  static async update(id, data) {
    return db.query('UPDATE suppliers SET name=?, phone=?, phone2=?, address=?, tax_number=?, notes=? WHERE id=?',
      [data.name, data.phone || '', data.phone2 || '', data.address || '', data.tax_number || '', data.notes || '', id]);
  }
  static async delete(id) { return db.query('DELETE FROM suppliers WHERE id=?', [id]); }
}

module.exports = Supplier;
