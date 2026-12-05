const db = require('../config/db');

class Warehouse {
  static async findAll() {
    const [rows] = await db.query('SELECT id, name, code, location, is_primary, active, created_at FROM warehouses WHERE active=1 ORDER BY is_primary DESC,id ASC');
    return rows;
  }
  static async findById(id) {
    const [[row]] = await db.query('SELECT * FROM warehouses WHERE id=? AND active=1', [id]);
    return row;
  }
}

module.exports = Warehouse;
