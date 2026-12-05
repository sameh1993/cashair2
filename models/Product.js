const db = require('../config/db');

class Product {
  static SELECT_SQL = `SELECT p.id, p.name, p.barcode, p.category, p.price, p.stock, p.cost_price,
    p.unit, p.min_quantity, p.description, p.active, COALESCE(s.total_sold,0) AS total_sold
    FROM products p LEFT JOIN (
      SELECT product_id, SUM(quantity) AS total_sold FROM invoice_items
      WHERE product_id IS NOT NULL GROUP BY product_id
    ) s ON s.product_id=p.id`;

  static normalizeArabic(value) {
    return String(value || '').replace(/[أإآ]/g,'ا').replace(/ي/g,'ى').replace(/ة/g,'ه').trim();
  }
  static normalizeColumn(column) {
    return `REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(${column}, 'أ', 'ا'), 'إ', 'ا'), 'آ', 'ا'), 'ي', 'ى'), 'ة', 'ه')`;
  }
  static async findAll({ onlyActive = true, q = '', category = '', orderBy = 'total_sold DESC, p.name ASC' } = {}) {
    const where = [], params = [];
    if (onlyActive) where.push('p.active=1');
    if (String(q || '').trim()) {
      const term = `%${this.normalizeArabic(q)}%`;
      where.push(`(${this.normalizeColumn('p.name')} LIKE ? OR ${this.normalizeColumn('p.barcode')} LIKE ? OR ${this.normalizeColumn('COALESCE(p.description, "")')} LIKE ?)`);
      params.push(term, term, term);
    }
    if (String(category || '').trim()) { where.push(`${this.normalizeColumn('p.category')}=?`); params.push(this.normalizeArabic(category)); }
    const [rows] = await db.query(`${this.SELECT_SQL} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${orderBy}`, params);
    return rows;
  }
  static async findCategories() {
    const [rows] = await db.query('SELECT id, name FROM product_categories ORDER BY name ASC');
    return rows;
  }
  static async createCategory(name) {
    const [result] = await db.query('INSERT INTO product_categories (name) VALUES (?)', [name]);
    return result.insertId;
  }
  static async updateCategory(id, name) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [[category]] = await connection.query('SELECT id, name FROM product_categories WHERE id = ? FOR UPDATE', [id]);
      if (!category) {
        const error = new Error('التصنيف غير موجود');
        error.status = 404;
        throw error;
      }
      if (category.name === 'عام') {
        const error = new Error('لا يمكن تعديل التصنيف العام');
        error.status = 400;
        throw error;
      }
      await connection.query('UPDATE product_categories SET name = ? WHERE id = ?', [name, id]);
      await connection.query('UPDATE products SET category = ? WHERE category = ?', [name, category.name]);
      await connection.commit();
      return { id: Number(id), name };
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  static async deleteCategory(id) {
    const connection = await db.getConnection();
    try {
      await connection.beginTransaction();
      const [[category]] = await connection.query('SELECT id, name FROM product_categories WHERE id = ? FOR UPDATE', [id]);
      if (!category) {
        const error = new Error('التصنيف غير موجود');
        error.status = 404;
        throw error;
      }
      if (category.name === 'عام') {
        const error = new Error('لا يمكن حذف التصنيف العام');
        error.status = 400;
        throw error;
      }
      await connection.query("INSERT IGNORE INTO product_categories (name) VALUES ('عام')");
      await connection.query('UPDATE products SET category = ? WHERE category = ?', ['عام', category.name]);
      await connection.query('DELETE FROM product_categories WHERE id = ?', [id]);
      await connection.commit();
      return category.name;
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  }
  static async findLowStock(limit) {
    const [rows] = await db.query(`${this.SELECT_SQL} WHERE p.active=1 AND p.stock<=? ORDER BY p.stock ASC,total_sold DESC,p.name ASC`, [limit]);
    return rows;
  }
  static async findByBarcode(code) {
    const [rows] = await db.query(`${this.SELECT_SQL} WHERE p.barcode=? AND p.active=1 LIMIT 1`, [code]); return rows[0];
  }
  static async findById(id, onlyActive = true) {
    const [[row]] = await db.query(`SELECT * FROM products WHERE id=? ${onlyActive ? 'AND active=1' : ''}`, [id]); return row;
  }
  static async create(data) {
    const [result] = await db.query(`INSERT INTO products (name,barcode,category,price,stock,cost_price,unit,min_quantity,description,active) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [data.name,data.barcode,data.category,data.price,data.stock,data.cost_price,data.unit,data.min_quantity,data.description,data.active]);
    await db.query('INSERT IGNORE INTO product_categories (name) VALUES (?)', [data.category]);
    return result.insertId;
  }
  static async update(id, data) {
    const result = await db.query(`UPDATE products SET name=?,barcode=?,category=?,price=?,stock=?,cost_price=?,unit=?,min_quantity=?,description=?,active=? WHERE id=?`,
      [data.name,data.barcode,data.category,data.price,data.stock,data.cost_price,data.unit,data.min_quantity,data.description,data.active,id]);
    await db.query('INSERT IGNORE INTO product_categories (name) VALUES (?)', [data.category]);
    return result;
  }
  static async setStock(id, stock) { return db.query('UPDATE products SET stock=? WHERE id=?', [stock,id]); }
  static async restore(id) { return db.query('UPDATE products SET active=1 WHERE id=? AND active=0', [id]); }
  static async softDelete(id) { return db.query('UPDATE products SET active=0 WHERE id=?', [id]); }
  static summarize(rows = []) {
    return { total: rows.length, available: rows.filter(p => Number(p.stock)>0).length, out: rows.filter(p => Number(p.stock)<=0).length,
      value: rows.reduce((sum,p) => sum+Number(p.cost_price||0)*Number(p.stock||0),0) };
  }
}

module.exports = Product;
