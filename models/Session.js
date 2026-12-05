const db = require('../config/db');

class Session {
  static async ensureTable() {
    await db.query(`CREATE TABLE IF NOT EXISTS sessions (sid VARCHAR(128) PRIMARY KEY,sess LONGTEXT NOT NULL,expires BIGINT NOT NULL,INDEX idx_sessions_expires (expires))`);
  }
  static async findById(id) {
    const [rows] = await db.query('SELECT sess,expires FROM sessions WHERE sid=? LIMIT 1', [id]); return rows[0];
  }
  static async save(id, value, expires) {
    return db.query(`INSERT INTO sessions (sid,sess,expires) VALUES (?,?,?) ON DUPLICATE KEY UPDATE sess=VALUES(sess),expires=VALUES(expires)`, [id,value,expires]);
  }
  static async delete(id) { return db.query('DELETE FROM sessions WHERE sid=?', [id]); }
  static async touch(id, expires) { return db.query('UPDATE sessions SET expires=? WHERE sid=?', [expires,id]); }
}

module.exports = Session;
