const db = require('../config/db');

class Report {
  static async profitLoss(from,to) {
    const [[sales]] = await db.query('SELECT COALESCE(SUM(total),0) AS total_sales,COALESCE(SUM(discount),0) AS total_discounts,COUNT(*) AS invoice_count FROM invoices WHERE DATE(created_at) BETWEEN ? AND ?', [from,to]);
    const [[cogs]] = await db.query('SELECT COALESCE(SUM(ii.quantity*COALESCE(p.cost_price,0)),0) AS total_cogs FROM invoice_items ii JOIN invoices inv ON inv.id=ii.invoice_id LEFT JOIN products p ON p.id=ii.product_id WHERE DATE(inv.created_at) BETWEEN ? AND ?', [from,to]);
    const [[returns]] = await db.query('SELECT COALESCE(SUM(total_refund),0) AS total_returns FROM return_invoices WHERE DATE(created_at) BETWEEN ? AND ?', [from,to]);
    const [expenses] = await db.query('SELECT category,SUM(amount) AS total,COUNT(*) AS count FROM expenses WHERE expense_date BETWEEN ? AND ? GROUP BY category ORDER BY total DESC', [from,to]);
    return { sales,cogs,returns,expenses };
  }
  static async productSales(from,to,limit) {
    const [rows] = await db.query(`SELECT p.id,p.name,p.barcode,p.stock,p.price AS sell_price,COALESCE(s.qty_sold,0) AS qty_sold,COALESCE(s.revenue,0) AS revenue,COALESCE(s.times_sold,0) AS times_sold
      FROM products p LEFT JOIN (SELECT ii.product_id,SUM(ii.quantity) AS qty_sold,SUM(ii.quantity*ii.unit_price) AS revenue,COUNT(DISTINCT ii.invoice_id) AS times_sold
      FROM invoice_items ii JOIN invoices inv ON inv.id=ii.invoice_id WHERE DATE(inv.created_at) BETWEEN ? AND ? GROUP BY ii.product_id) s ON s.product_id=p.id
      WHERE p.active=1 OR p.active IS NULL ORDER BY qty_sold DESC LIMIT ?`, [from,to,limit]);
    return rows;
  }
  static async expenses(from,to) {
    const [rows] = await db.query('SELECT * FROM expenses WHERE expense_date BETWEEN ? AND ? ORDER BY expense_date DESC', [from,to]);
    const [[total]] = await db.query('SELECT COALESCE(SUM(amount),0) AS total FROM expenses WHERE expense_date BETWEEN ? AND ?', [from,to]);
    return { rows,total:Number(total.total) };
  }
  static async addExpense({category,amount,expenseDate,description,userId}) {
    return db.query('INSERT INTO expenses (category,amount,expense_date,description,created_by) VALUES (?,?,?,?,?)', [category,amount,expenseDate,description || '',userId]);
  }
  static async deleteExpense(id) { return db.query('DELETE FROM expenses WHERE id=?', [id]); }
}

module.exports = Report;
