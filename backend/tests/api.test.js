const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const os = require('node:os');
const fs = require('node:fs');
process.env.DB_PATH = path.join(os.tmpdir(), `bookify-test-${process.pid}.sqlite`);
process.env.JWT_SECRET = 'test-secret-bookify-should-not-be-used-in-production';
const app = require('../src/app');

let server;
let baseUrl;
let token;
let bookId;
let userId;
let loanId;
let memberToken;
let memberUserId;
let memberEmail;

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {})
    }
  });
  const text = await response.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch {}
  return { response, data };
}

test.before(async () => {
  server = app.listen(0);
  baseUrl = `http://localhost:${server.address().port}/api`;
  const login = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: 'admin@bookify.pe', password: 'Admin1234!' })
  });
  assert.equal(login.response.status, 200, 'Debe iniciar sesión con el administrador semilla');
  token = login.data.data.token;
});

test.after(() => { server.close(); for (const suffix of ['', '-shm', '-wal']) { try { fs.unlinkSync(process.env.DB_PATH + suffix); } catch {} } });

test('0. GET /api/health - informa estado de la API', async () => {
  const { response, data } = await request('/health');
  assert.equal(response.status, 200);
  assert.equal(data.status, 'ok');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(response.headers.get('x-frame-options'), 'DENY');
});

test('1. GET /books - lista el catálogo', async () => {
  const { response, data } = await request('/books');
  assert.equal(response.status, 200);
  assert.ok(Array.isArray(data.data));
  assert.ok(data.pagination);
});

test('2. POST /books - valida campos obligatorios', async () => {
  const { response } = await request('/books', {
    method: 'POST', body: JSON.stringify({ title: 'Libro incompleto' })
  });
  assert.equal(response.status, 400);
});

test('3. POST /books - crea un libro', async () => {
  const { response, data } = await request('/books', {
    method: 'POST',
    body: JSON.stringify({
      title: 'Libro de prueba Bookify', author: 'Equipo QA',
      isbn: `QA-${Date.now()}`, category: 'Pruebas', total_copies: 2
    })
  });
  assert.equal(response.status, 201);
  bookId = data.id;
});

test('4. PUT /books/:id - actualiza un libro', async () => {
  const { response } = await request(`/books/${bookId}`, {
    method: 'PUT', body: JSON.stringify({ title: 'Libro Bookify actualizado' })
  });
  assert.equal(response.status, 200);
});


test('4.5 POST /auth/register - registra un miembro público y crea sesión', async () => {
  const email = `registro_${Date.now()}@bookify.test`;
  const { response, data } = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ full_name: 'Miembro Registrado', email, phone: '999888777', password: 'Registro123!', role: 'admin' })
  });
  assert.equal(response.status, 201);
  assert.equal(data.data.user.role, 'member');
  assert.equal(data.data.user.email, email);
  assert.ok(data.data.token);
  const profile = await fetch(`${baseUrl}/auth/me`, { headers: { Authorization: `Bearer ${data.data.token}` } });
  const profileData = await profile.json();
  assert.equal(profile.status, 200);
  assert.equal(profileData.data.role, 'member');
  assert.equal(profileData.data.phone, '999888777');
  const updated = await fetch(`${baseUrl}/auth/me`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${data.data.token}` },
    body: JSON.stringify({ full_name: 'Miembro Actualizado', phone: '900111222' })
  });
  const updatedData = await updated.json();
  assert.equal(updated.status, 200);
  assert.equal(updatedData.data.full_name, 'Miembro Actualizado');
  assert.equal(updatedData.data.phone, '900111222');
});

test('4.6 POST /auth/register - impide correos duplicados y contraseñas débiles', async () => {
  const email = `duplicado_${Date.now()}@bookify.test`;
  const payload = { full_name: 'Miembro Duplicado', email, password: 'Registro123!' };
  const first = await request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
  assert.equal(first.response.status, 201);
  const duplicate = await request('/auth/register', { method: 'POST', body: JSON.stringify(payload) });
  assert.equal(duplicate.response.status, 409);
  const weak = await request('/auth/register', { method: 'POST', body: JSON.stringify({ ...payload, email: `weak_${Date.now()}@bookify.test`, password: '123' }) });
  assert.equal(weak.response.status, 400);
});

test('5. POST /users - crea un usuario', async () => {
  const { response, data } = await request('/users', {
    method: 'POST',
    body: JSON.stringify({
      full_name: 'Usuario de Prueba', email: (memberEmail = `qa_${Date.now()}@bookify.test`),
      password: 'Temporal123!', role: 'member'
    })
  });
  assert.equal(response.status, 201);
  userId = data.id;
  memberUserId = data.id;
  const memberLogin = await request('/auth/login', { method: 'POST', body: JSON.stringify({ email: memberEmail, password: 'Temporal123!' }) });
  assert.equal(memberLogin.response.status, 200);
  memberToken = memberLogin.data.data.token;
});

test('5.5 Autorización - un miembro no puede administrar usuarios ni libros', async () => {
  const memberRequest = async (url, options = {}) => {
    const response = await fetch(`${baseUrl}${url}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}`, ...(options.headers || {}) }
    });
    return { response, data: await response.json() };
  };
  const users = await memberRequest('/users');
  assert.equal(users.response.status, 403);
  const books = await memberRequest('/books', {
    method: 'POST', body: JSON.stringify({ title: 'No autorizado', author: 'QA', isbn: `DENY-${Date.now()}`, category: 'Pruebas' })
  });
  assert.equal(books.response.status, 403);
});

test('6. PUT /users/:id - actualiza un usuario', async () => {
  const { response } = await request(`/users/${userId}`, {
    method: 'PUT', body: JSON.stringify({ full_name: 'Usuario QA actualizado' })
  });
  assert.equal(response.status, 200);
});

test('7. POST /loans y PUT /loans/:id/return - registra y devuelve un préstamo', async () => {
  const created = await request('/loans', {
    method: 'POST', body: JSON.stringify({ book_id: bookId, user_id: userId })
  });
  assert.equal(created.response.status, 201);
  loanId = created.data.id;

  const memberRequest = async (url, options = {}) => {
    const response = await fetch(`${baseUrl}${url}`, { ...options, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${memberToken}`, ...(options.headers || {}) } });
    return { response, data: await response.json() };
  };
  const returnedByOwner = await memberRequest(`/loans/${loanId}/return`, { method: 'PUT' });
  assert.equal(returnedByOwner.response.status, 200);
  const returned = await request(`/loans/${loanId}/return`, { method: 'PUT' });
  assert.equal(returned.response.status, 404);
});

test('7.5 POST /loans - evita sobreasignar inventario en solicitudes simultáneas', async () => {
  const createdBook = await request('/books', {
    method: 'POST',
    body: JSON.stringify({ title: 'Libro de concurrencia', author: 'QA', isbn: `RACE-${Date.now()}`, category: 'Pruebas', total_copies: 1 })
  });
  assert.equal(createdBook.response.status, 201);
  const attempts = await Promise.all([
    request('/loans', { method: 'POST', body: JSON.stringify({ book_id: createdBook.data.id, user_id: userId }) }),
    request('/loans', { method: 'POST', body: JSON.stringify({ book_id: createdBook.data.id, user_id: userId }) })
  ]);
  const statuses = attempts.map((item) => item.response.status).sort();
  assert.deepEqual(statuses, [201, 409]);
  const book = await request(`/books/${createdBook.data.id}`);
  assert.equal(book.data.data.available_copies, 0);
});

test('7.8 Usuarios - protege la última cuenta administradora', async () => {
  const me = await request('/auth/me');
  const result = await request(`/users/${me.data.data.id}`, {
    method: 'PUT', body: JSON.stringify({ status: 'inactive' })
  });
  assert.equal(result.response.status, 400);
});

test('8. GET /dashboard - calcula métricas con Worker Thread', async () => {
  const { response, data } = await request('/dashboard');
  assert.equal(response.status, 200);
  assert.ok(data.data.books);
  assert.ok(data.data.loans);
});

test('9. DELETE /users/:id - desactiva usuario', async () => {
  const { response } = await request(`/users/${userId}`, { method: 'DELETE' });
  assert.equal(response.status, 200);
});

test('10. DELETE /books/:id - protege historial y elimina libro sin relaciones', async () => {
  const blocked = await request(`/books/${bookId}`, { method: 'DELETE' });
  assert.equal(blocked.response.status, 409);
  const created = await request('/books', { method: 'POST', body: JSON.stringify({ title: 'Libro temporal eliminable', author: 'QA', isbn: `DEL-${Date.now()}`, category: 'Pruebas' }) });
  assert.equal(created.response.status, 201);
  const deleted = await request(`/books/${created.data.id}`, { method: 'DELETE' });
  assert.equal(deleted.response.status, 200);
});
