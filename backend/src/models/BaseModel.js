const { getDB } = require('../config/db');

class BaseModel {
  #tabla;
  #pk;

  constructor(tabla, pk = 'id') {
    if (new.target === BaseModel) {
      throw new Error('BaseModel es una clase abstracta y no debe instanciarse directamente');
    }
    this.#tabla = tabla;
    this.#pk = pk;
  }

  get tabla() {
    return this.#tabla;
  }

  get pk() {
    return this.#pk;
  }

  async obtenerTodos(orderBy = `${this.#pk} DESC`) {
    const db = await getDB();
    return db.all(`SELECT * FROM ${this.#tabla} ORDER BY ${orderBy}`);
  }

  async obtenerPorId(id) {
    const db = await getDB();
    return db.get(`SELECT * FROM ${this.#tabla} WHERE ${this.#pk} = ?`, [id]);
  }

  async eliminarPorId(id) {
    const db = await getDB();
    return db.run(`DELETE FROM ${this.#tabla} WHERE ${this.#pk} = ?`, [id]);
  }
}

module.exports = BaseModel;