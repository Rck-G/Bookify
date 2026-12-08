const BaseModel = require('./BaseModel');
const { getDB } = require('../config/db');

class UserModel extends BaseModel {
  constructor() {
    super('users', 'id');
  }

  async listarSeguros() {
    const db = await getDB();
    return db.all(`SELECT id, full_name, email, role, status, created_at FROM ${this.tabla} ORDER BY id DESC`);
  }

  async buscarPorEmail(email) {
    const db = await getDB();
    return db.get(`SELECT * FROM ${this.tabla} WHERE email = ?`, [String(email).trim().toLowerCase()]);
  }

  async crear({ full_name, email, phone = '', password_hash, role = 'member' }) {
    const db = await getDB();
    return db.run(
      `INSERT INTO ${this.tabla} (full_name, email, phone, password_hash, role) VALUES (?, ?, ?, ?, ?)`,
      [full_name.trim(), email.trim().toLowerCase(), phone.trim(), password_hash, role]
    );
  }

  async desactivar(id) {
    const db = await getDB();
    return db.run(`UPDATE ${this.tabla} SET status = 'inactive' WHERE id = ?`, [id]);
  }
}

module.exports = new UserModel();