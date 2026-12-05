const db = require('../config/db');

class User {
  static async findByUsername(username) {
    const [rows] = await db.query('SELECT * FROM users WHERE username=?', [username]); return rows;
  }
  static async findById(id) {
    const [rows] = await db.query('SELECT * FROM users WHERE id=?', [id]); return rows;
  }
  static async list() {
    const [rows] = await db.query('SELECT id,username,full_name,role,created_at FROM users ORDER BY created_at DESC'); return rows;
  }
  static async findPublicById(id) {
    const [[row]] = await db.query('SELECT id,username,full_name,role FROM users WHERE id=? LIMIT 1', [id]); return row;
  }
  static async create({ username, passwordHash, fullName, role }) {
    return db.query('INSERT INTO users (username,password,full_name,role) VALUES (?,?,?,?)', [username,passwordHash,fullName,role]);
  }
  static async update(id, { username, fullName, role, passwordHash }) {
    if (passwordHash) return db.query('UPDATE users SET full_name=?,username=?,password=?,role=? WHERE id=?', [fullName,username,passwordHash,role,id]);
    return db.query('UPDATE users SET full_name=?,username=?,role=? WHERE id=?', [fullName,username,role,id]);
  }
  static async delete(id) { return db.query('DELETE FROM users WHERE id=?', [id]); }
  static async updatePassword(id, hash) { return db.query('UPDATE users SET password=? WHERE id=?', [hash,id]); }
}

module.exports = User;
