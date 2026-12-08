const BaseModel = require('./BaseModel');
const { getDB } = require('../config/db');

class BookModel extends BaseModel {
  constructor() {
    super('books', 'id');
  }

  async buscarPaginado({ page = 1, limit = 12, q = '', category = '', available = false }) {
    const db = await getDB();
    const offset = (page - 1) * limit;
    const conditions = [];
    const params = [];

    if (q) {
      const term = `%${q.trim()}%`;
      conditions.push('(title LIKE ? OR author LIKE ? OR isbn LIKE ?)');
      params.push(term, term, term);
    }
    if (category) {
      conditions.push('category = ?');
      params.push(category);
    }
    if (available) {
      conditions.push('available_copies > 0');
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const total = (await db.get(`SELECT COUNT(*) AS count FROM ${this.tabla} ${whereClause}`, params)).count;
    const pages = Math.max(1, Math.ceil(total / limit));
    const data = await db.all(
      `SELECT * FROM ${this.tabla} ${whereClause} ORDER BY id DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    return { data, pagination: { total, page, limit, pages } };
  }

  async obtenerCategorias() {
    const db = await getDB();
    const rows = await db.all(`SELECT DISTINCT category FROM ${this.tabla} ORDER BY category ASC`);
    return rows.map((r) => r.category);
  }

  async crear({ title, author, isbn, category, description = '', total_copies = 1 }) {
    const db = await getDB();
    return db.run(
      `INSERT INTO ${this.tabla} (title, author, isbn, category, description, total_copies, available_copies)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [title.trim(), author.trim(), isbn.trim(), category.trim(), description.trim(), total_copies, total_copies]
    );
  }

  async actualizar(id, { title, author, isbn, category, description, total_copies, available_copies }) {
    const db = await getDB();
    return db.run(
      `UPDATE ${this.tabla}
       SET title = ?, author = ?, isbn = ?, category = ?, description = ?, total_copies = ?, available_copies = ?
       WHERE id = ?`,
      [title.trim(), author.trim(), isbn.trim(), category.trim(), description.trim(), total_copies, available_copies, id]
    );
  }
}

module.exports = new BookModel();