const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const path = require('path');
const { seedBooks } = require('./seedBooks');

let dbInstance = null;

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(String(password), salt, 64);
  return `${salt.toString('hex')}:${derived.toString('hex')}`;
}

function verifyPassword(password, stored) {
  if (!stored) return false;
  // Compatibilidad con versiones previas que almacenaban SHA-256 sin sal.
  if (!stored.includes(':')) {
    const legacy = crypto.createHash('sha256').update(String(password)).digest('hex');
    const a = Buffer.from(stored, 'hex'); const b = Buffer.from(legacy, 'hex');
    return a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
  }
  const [saltHex, hashHex] = stored.split(':');
  try {
    const expected = Buffer.from(hashHex, 'hex');
    const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length);
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch { return false; }
}

function getDB() {
  if (dbInstance) return dbInstance;

  const dbPath = path.resolve(process.env.DB_PATH || path.join(__dirname, '../../database.sqlite'));
  require('node:fs').mkdirSync(path.dirname(dbPath), { recursive: true });
  const rawDb = new DatabaseSync(dbPath);

  rawDb.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;');

  rawDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('admin', 'librarian', 'member')) DEFAULT 'member',
      status TEXT CHECK(status IN ('active', 'inactive')) DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT UNIQUE NOT NULL,
      category TEXT NOT NULL,
      description TEXT DEFAULT '',
      total_copies INTEGER NOT NULL DEFAULT 1 CHECK(total_copies >= 1),
      available_copies INTEGER NOT NULL DEFAULT 1 CHECK(available_copies >= 0 AND available_copies <= total_copies),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      status TEXT CHECK(status IN ('active', 'returned')) DEFAULT 'active',
      due_date TEXT NOT NULL,
      returned_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS reservations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      status TEXT CHECK(status IN ('active', 'fulfilled', 'cancelled')) DEFAULT 'active',
      expires_at TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (book_id) REFERENCES books(id) ON DELETE CASCADE
    );
  `);

  // Migración compatible con bases existentes: añade teléfono sin perder registros.
  const userColumns = rawDb.prepare('PRAGMA table_info(users)').all().map((column) => column.name);
  if (!userColumns.includes('phone')) rawDb.exec("ALTER TABLE users ADD COLUMN phone TEXT DEFAULT ''");

  rawDb.exec(`
    CREATE INDEX IF NOT EXISTS idx_books_title ON books(title);
    CREATE INDEX IF NOT EXISTS idx_books_author ON books(author);
    CREATE INDEX IF NOT EXISTS idx_loans_user_status ON loans(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_loans_book_status ON loans(book_id, status);
    CREATE INDEX IF NOT EXISTS idx_reservations_user_status ON reservations(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_reservations_book_status ON reservations(book_id, status);
  `);

  // Las cuentas demo solo se crean fuera de producción. En producción el
  // primer administrador se provisiona mediante variables de entorno privadas.
  const adminCount = rawDb.prepare("SELECT COUNT(*) AS total FROM users WHERE role = 'admin' AND status = 'active'").get().total;
  if (process.env.NODE_ENV === 'production') {
    if (adminCount === 0) {
      const adminEmail = String(process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
      const adminPassword = String(process.env.BOOTSTRAP_ADMIN_PASSWORD || '');
      if (!adminEmail || adminPassword.length < 12) {
        throw new Error('Configura BOOTSTRAP_ADMIN_EMAIL y BOOTSTRAP_ADMIN_PASSWORD (mínimo 12 caracteres) para crear el primer administrador');
      }
      rawDb.prepare(`INSERT INTO users (full_name, email, password_hash, role)
        VALUES (?, ?, ?, 'admin')`).run(
        'Administrador General', adminEmail, hashPassword(adminPassword)
      );
    }
  } else {
    if (!rawDb.prepare('SELECT id FROM users WHERE email = ?').get('admin@bookify.pe')) {
      rawDb.prepare(`INSERT INTO users (full_name, email, password_hash, role)
        VALUES (?, ?, ?, 'admin')`).run(
        'Administrador General', 'admin@bookify.pe', hashPassword('Admin1234!')
      );
    }
    if (!rawDb.prepare('SELECT id FROM users WHERE email = ?').get('lector@bookify.pe')) {
      rawDb.prepare(`INSERT INTO users (full_name, email, password_hash, role)
        VALUES (?, ?, ?, 'member')`).run(
        'Lector Demo', 'lector@bookify.pe', hashPassword('Lector1234!')
      );
    }
  }

  seedBooks(rawDb);

  const execute = (sql, params = []) => rawDb.prepare(sql).run(...params);
  const queryOne = (sql, params = []) => rawDb.prepare(sql).get(...params);
  const queryAll = (sql, params = []) => rawDb.prepare(sql).all(...params);

  dbInstance = {
    // Ejecuta una unidad de trabajo síncrona dentro de BEGIN IMMEDIATE.
    // Así ninguna otra petición puede intercalar consultas dentro de la transacción.
    transaction(work) {
      rawDb.exec('BEGIN IMMEDIATE');
      const tx = {
        get: queryOne,
        all: queryAll,
        run(sql, params = []) {
          const info = execute(sql, params);
          return { lastID: Number(info.lastInsertRowid), changes: info.changes };
        },
        exec(sql) { return rawDb.exec(sql); }
      };
      try {
        const result = work(tx);
        if (result && typeof result.then === 'function') {
          throw new TypeError('La función de transacción debe ser síncrona para evitar intercalados');
        }
        rawDb.exec('COMMIT');
        return result;
      } catch (error) {
        try { rawDb.exec('ROLLBACK'); } catch {}
        throw error;
      }
    },
    async all(sql, params = []) {
      return rawDb.prepare(sql).all(...params);
    },
    async get(sql, params = []) {
      return rawDb.prepare(sql).get(...params);
    },
    async run(sql, params = []) {
      const info = rawDb.prepare(sql).run(...params);
      return {
        lastID: Number(info.lastInsertRowid),
        changes: info.changes
      };
    },
    async exec(sql) {
      return rawDb.exec(sql);
    }
  };

  return dbInstance;
}

module.exports = { getDB, hashPassword, verifyPassword };