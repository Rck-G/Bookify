const API = '/api';
let token = localStorage.getItem('bd_token') || '';
let currentUser = null;
let books = [];
let page = 1;
let pages = 1;

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

/* ==================== CLIENTE HTTP (API) ==================== */
const headers = () => ({
  'Content-Type': 'application/json',
  ...(token ? { Authorization: `Bearer ${token}` } : {}),
});

async function api(path, options = {}) {
  const r = await fetch(API + path, {
    ...options,
    headers: { ...headers(), ...(options.headers || {}) },
  });
  const data = await r.json().catch(() => ({ message: 'Respuesta inválida' }));
  if (!r.ok) throw new Error(data.message || 'Ocurrió un error');
  return data;
}

/* ==================== UTILIDADES UI ==================== */
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2800);
}

function isStaffUser() {
  return currentUser && ['admin', 'librarian'].includes(currentUser.role);
}

function coverClass(i) {
  return `c${i % 5}`;
}

function getCoverUrl(isbn) {
  const cleanIsbn = String(isbn || '').replace(/[^0-9X]/gi, '');
  return cleanIsbn
    ? `https://covers.openlibrary.org/b/isbn/${cleanIsbn}-M.jpg?default=false`
    : '';
}

function createFallbackCoverDataUrl(book, index) {
  const palettes = [
    ['#3c388a', '#7c76e8', '#f5d08a'],
    ['#6e3b4b', '#c46d52', '#fde2c4'],
    ['#2b4c59', '#67a39c', '#e6f4f1'],
    ['#5c3d2e', '#c98a4b', '#fff0d6'],
    ['#262e54', '#5c6fb8', '#dce3ff'],
  ];
  const [bg1, bg2, accent] = palettes[Math.abs(index) % palettes.length];
  const title = String(book.title || 'Libro').slice(0, 42);
  const author = String(book.author || '').slice(0, 32);
  const category = String(book.category || '').toUpperCase().slice(0, 20);

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="560" viewBox="0 0 400 560">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${bg1}"/>
          <stop offset="100%" stop-color="${bg2}"/>
        </linearGradient>
      </defs>
      <rect width="400" height="560" rx="16" fill="url(#g)"/>
      <circle cx="330" cy="95" r="78" fill="${accent}" fill-opacity="0.18"/>
      <rect x="28" y="28" width="344" height="504" rx="12" fill="none" stroke="#ffffff" stroke-opacity="0.16"/>
      <text x="36" y="72" fill="${accent}" font-family="DM Sans, Arial, sans-serif" font-size="14" font-weight="700" letter-spacing="2">${escapeHtml(category)}</text>
      <foreignObject x="36" y="130" width="328" height="270">
        <div xmlns="http://www.w3.org/1999/xhtml" style="color:#ffffff;font-family:Manrope,DM Sans,Arial,sans-serif;font-size:28px;font-weight:800;line-height:1.2;word-break:break-word;">
          ${escapeHtml(title)}
        </div>
      </foreignObject>
      <line x1="36" y1="455" x2="364" y2="455" stroke="#ffffff" stroke-opacity="0.22"/>
      <text x="36" y="492" fill="#ffffff" fill-opacity="0.9" font-family="DM Sans, Arial, sans-serif" font-size="16" font-weight="600">${escapeHtml(author)}</text>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderCoverBox(book, index, extraClass = '') {
  const boxClass = extraClass || 'cover';
  const colorClass = coverClass(index);
  const fallbackSrc = createFallbackCoverDataUrl(book, index);
  const primarySrc = getCoverUrl(book.isbn) || fallbackSrc;

  return `
    <div class="${boxClass} ${colorClass} has-photo">
      <img
        src="${primarySrc}"
        data-fallback="${fallbackSrc}"
        alt="Portada de ${escapeHtml(book.title)}"
        loading="lazy"
        onerror="if (!this.dataset.triedFallback) { this.dataset.triedFallback = '1'; this.src = this.dataset.fallback; }"
      >
    </div>
  `;
}

function escapeHtml(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

function table(head, rows) {
  return `
    <table class="data-table">
      <thead>
        <tr>${head.map((x) => `<th>${x}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${
          rows.length
            ? rows.map((row) => `<tr>${row.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')
            : `<tr><td colspan="${head.length}">Sin registros para mostrar.</td></tr>`
        }
      </tbody>
    </table>
  `;
}

/* ==================== NAVEGACIÓN, TEMA Y MODALES ==================== */
function showView(view) {
  ['catalog', 'loans', 'dashboard', 'users'].forEach((v) => {
    $('#' + v + 'View').classList.toggle('hidden', v !== view);
  });

  $$('.nav-item').forEach((b) => {
    b.classList.toggle('active', b.dataset.view === view);
  });

  $('#hero').classList.toggle('hidden', view !== 'catalog');
  $('#pageTitle').textContent = {
    catalog: 'Explora nuestra biblioteca',
    loans: 'Mis préstamos',
    dashboard: 'Panel de gestión',
    users: 'Gestión de usuarios',
  }[view];

  if (view === 'loans') loadLoans();
  if (view === 'dashboard') loadDashboard();
  if (view === 'users') loadUsers();

  $('#sidebar').classList.remove('open');
}

$$('.nav-item').forEach((b) => {
  b.addEventListener('click', () => showView(b.dataset.view));
});

$('#mobileMenu').onclick = () => $('#sidebar').classList.toggle('open');
$('#exploreBtn').onclick = () => $('#catalogView').scrollIntoView({ behavior: 'smooth' });

$('#themeToggle').onclick = () => {
  document.body.classList.toggle('dark');
  localStorage.setItem('bd_theme', document.body.classList.contains('dark') ? 'dark' : 'light');
};

if (localStorage.getItem('bd_theme') === 'dark') {
  document.body.classList.add('dark');
}

let modalReturnFocus = null;
function openModal(id) {
  const modal = $('#' + id);
  if (!modal) return;
  modalReturnFocus = document.activeElement;
  modal.classList.remove('hidden');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-hidden', 'false');
  const firstControl = modal.querySelector('input:not([type="hidden"]), select, textarea, button');
  if (firstControl) firstControl.focus();
}

function closeModal(el) {
  if (!el || el.classList.contains('hidden')) return;
  el.classList.add('hidden');
  el.setAttribute('aria-hidden', 'true');
  if (modalReturnFocus && typeof modalReturnFocus.focus === 'function') modalReturnFocus.focus();
}


$$('[data-close]').forEach((b) => {
  b.onclick = () => closeModal(b.closest('.modal-backdrop'));
});

$$('.modal-backdrop').forEach((m) => {
  m.addEventListener('click', (e) => {
    if (e.target === m) closeModal(m);
  });
});

function bindLoginTriggers() {
  const loginOpen = $('#loginOpen');
  const topLogin = $('#topLogin');
  if (loginOpen) loginOpen.onclick = () => openModal('loginModal');
  if (topLogin) topLogin.onclick = () => openModal('loginModal');
}
bindLoginTriggers();

/* ==================== AUTENTICACIÓN Y PERFIL ==================== */
async function loadMe() {
  if (!token) return;
  try {
    const r = await api('/auth/me');
    currentUser = r.data;
    renderProfile();
    $$('.staff-only').forEach((x) => {
      x.classList.toggle('hidden', !isStaffUser());
    });
  } catch {
    logout(false);
  }
}

function renderProfile() {
  const p = $('#profile');
  p.querySelector('.avatar').textContent = currentUser.full_name[0].toUpperCase();
  p.querySelector('b').textContent = currentUser.full_name;
  p.querySelector('small').textContent =
    currentUser.role === 'admin'
      ? 'Administrador'
      : currentUser.role === 'librarian'
      ? 'Bibliotecario'
      : 'Miembro';

  const loginBtn = $('#loginOpen');
  loginBtn.textContent = 'Salir';
  loginBtn.onclick = () => logout();
  const topLogin = $('#topLogin');
  topLogin.textContent = '↪';
  topLogin.setAttribute('aria-label', 'Cerrar sesión');
  topLogin.title = 'Cerrar sesión';
  topLogin.onclick = () => logout();
}

function logout(show = true) {
  token = '';
  currentUser = null;
  localStorage.removeItem('bd_token');
  $$('.staff-only').forEach((x) => x.classList.add('hidden'));

  $('#profile').innerHTML = `
    <div class="avatar">L</div>
    <div><b>Visitante</b><small>Explorador</small></div>
    <button id="loginOpen" class="login-small">Ingresar</button>
  `;
  bindLoginTriggers();
  const topLogin = $('#topLogin');
  topLogin.textContent = '♙';
  topLogin.setAttribute('aria-label', 'Iniciar sesión');
  topLogin.title = 'Iniciar sesión';

  showView('catalog');
  if (show) toast('Sesión cerrada');
}

$('#loginForm').onsubmit = async (e) => {
  e.preventDefault();
  $('#loginError').textContent = '';
  const form = Object.fromEntries(new FormData(e.target));

  try {
    const r = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    token = r.data.token;
    localStorage.setItem('bd_token', token);
    await loadMe();
    closeModal($('#loginModal'));
    e.target.reset();
    toast('¡Bienvenido a Bookify Digital Hub!');
  } catch (err) {
    $('#loginError').textContent = err.message;
  }
};


$('#openRegister').onclick = () => {
  closeModal($('#loginModal'));
  $('#registerError').textContent = '';
  openModal('registerModal');
};
$('#backToLogin').onclick = () => {
  closeModal($('#registerModal'));
  openModal('loginModal');
};

$('#registerForm').onsubmit = async (e) => {
  e.preventDefault();
  const form = Object.fromEntries(new FormData(e.target));
  $('#registerError').textContent = '';
  if (form.password !== form.password_confirm) {
    $('#registerError').textContent = 'Las contraseñas no coinciden.';
    return;
  }
  delete form.password_confirm;
  try {
    const result = await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    token = result.data.token;
    localStorage.setItem('bd_token', token);
    await loadMe();
    closeModal($('#registerModal'));
    e.target.reset();
    toast('¡Tu cuenta de miembro está lista! Bienvenido a Bookify.');
  } catch (err) {
    $('#registerError').textContent = err.message;
  }
};

/* ==================== CATÁLOGO DE LIBROS Y CRUD STAFF ==================== */
async function loadCategories() {
  try {
    const r = await api('/books/categories');
    const select = $('#categoryFilter');
    const old = select.value;
    select.innerHTML =
      '<option value="">Todas las categorías</option>' +
      r.data.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
    select.value = old;
  } catch {}
}

async function loadBooks() {
  const q = new URLSearchParams({
    page,
    limit: 12,
    q: $('#searchInput').value,
    category: $('#categoryFilter').value,
    available: $('#availableFilter').checked ? 'true' : 'false',
  });

  try {
    const r = await api('/books?' + q);
    books = r.data;
    pages = r.pagination.pages;
    $('#resultCount').textContent = `${r.pagination.total} títulos encontrados`;

    renderBooks();
    renderPagination();
  } catch (e) {
    $('#bookGrid').innerHTML = `
      <div class="loading">${escapeHtml(e.message)}. Verifica que el servidor esté iniciado.</div>
    `;
  }
}

function renderBooks() {
  const grid = $('#bookGrid');
  if (!books.length) {
    grid.innerHTML = '<div class="loading">No encontramos libros con esos filtros. Prueba otra búsqueda.</div>';
    return;
  }

  grid.innerHTML = books
    .map(
      (b, i) => `
      <article class="book-card" data-id="${b.id}" tabindex="0" role="button" aria-label="Ver ${escapeHtml(b.title)}">
        ${renderCoverBox(b, i, 'cover')}
        <h3>${escapeHtml(b.title)}</h3>
        <p class="author">${escapeHtml(b.author)}</p>
        <div class="book-meta">
          <span>${escapeHtml(b.category)}</span>
          <span class="availability ${b.available_copies ? '' : 'out'}">
            ${b.available_copies ? `${b.available_copies} disponibles` : 'Agotado'}
          </span>
        </div>
      </article>
    `
    )
    .join('');

  $$('.book-card').forEach((c) => {
    c.onclick = () => openBook(Number(c.dataset.id));
    c.onkeydown = (e) => {
      if (e.key === 'Enter') openBook(Number(c.dataset.id));
    };
  });
}

function renderPagination() {
  $('#pagination').innerHTML = Array.from(
    { length: pages },
    (_, i) => `<button class="${page === i + 1 ? 'active' : ''}" data-page="${i + 1}">${i + 1}</button>`
  ).join('');

  $$('#pagination button').forEach((b) => {
    b.onclick = () => {
      page = Number(b.dataset.page);
      loadBooks();
    };
  });
}

function openBookForm(book = null) {
  const form = $('#bookForm');
  form.reset();
  $('#bookFormTitle').textContent = book ? 'Editar libro' : 'Registrar libro';
  form.elements.id.value = book ? book.id : '';
  form.elements.title.value = book ? book.title : '';
  form.elements.author.value = book ? book.author : '';
  form.elements.isbn.value = book ? book.isbn : '';
  form.elements.category.value = book ? book.category : '';
  form.elements.total_copies.value = book ? book.total_copies : 1;
  form.elements.description.value = book ? book.description : '';
  openModal('bookFormModal');
}

$('#newBookBtn').onclick = () => openBookForm();

$('#bookForm').onsubmit = async (e) => {
  e.preventDefault();
  const raw = Object.fromEntries(new FormData(e.target));
  const payload = {
    title: raw.title,
    author: raw.author,
    isbn: raw.isbn,
    category: raw.category,
    total_copies: Number(raw.total_copies),
    description: raw.description,
  };

  try {
    if (raw.id) {
      await api(`/books/${raw.id}`, { method: 'PUT', body: JSON.stringify(payload) });
      toast('Libro actualizado');
    } else {
      await api('/books', { method: 'POST', body: JSON.stringify(payload) });
      toast('Libro registrado en el catálogo');
    }
    closeModal($('#bookFormModal'));
    await loadCategories();
    await loadBooks();
  } catch (err) {
    toast(err.message);
  }
};

async function openBook(id) {
  try {
    const r = await api('/books/' + id);
    const b = r.data;
    const isAvailable = Number(b.available_copies) > 0;
    const actionLabel = !currentUser
      ? 'Inicia sesión para solicitar →'
      : isAvailable
      ? 'Solicitar préstamo →'
      : 'Reservar por 7 días →';

    const staffControls = isStaffUser()
      ? `
        <button type="button" class="secondary-btn" id="editBookBtn">Editar</button>
        <button type="button" class="danger-btn" id="deleteBookBtn">Eliminar</button>
      `
      : '';

    $('#bookDetailContent').innerHTML = `
      <div class="detail-layout">
        ${renderCoverBox(b, id, 'detail-cover')}
        <div class="detail-body">
          <span class="eyebrow">${escapeHtml(b.category)}</span>
          <h2>${escapeHtml(b.title)}</h2>
          <p class="detail-author">Por <b>${escapeHtml(b.author)}</b></p>
          <p class="detail-desc">${escapeHtml(b.description || 'Una lectura que espera ser descubierta.')}</p>
          <div class="detail-meta">
            <span><b>ISBN:</b> ${escapeHtml(b.isbn || 'No registrado')}</span>
            <span class="availability ${isAvailable ? '' : 'out'}">
              ${isAvailable ? `${b.available_copies} de ${b.total_copies} disponibles` : 'Sin stock (reservar)'}
            </span>
          </div>
          <div class="detail-actions">
            <button class="primary-btn full" id="borrowBtn">${actionLabel}</button>
            ${staffControls}
          </div>
        </div>
      </div>
    `;

    $('#borrowBtn').onclick = () => {
      if (!currentUser) {
        openModal('loginModal');
        return;
      }
      if (isAvailable) borrowBook(id);
      else reserveBook(id);
    };

    if (isStaffUser()) {
      $('#editBookBtn').onclick = () => {
        closeModal($('#bookModal'));
        openBookForm(b);
      };
      $('#deleteBookBtn').onclick = async () => {
        if (!confirm(`¿Eliminar "${b.title}" del catálogo?`)) return;
        try {
          await api(`/books/${id}`, { method: 'DELETE' });
          closeModal($('#bookModal'));
          toast('Libro eliminado');
          await loadCategories();
          await loadBooks();
        } catch (err) {
          toast(err.message);
        }
      };
    }

    openModal('bookModal');
  } catch (e) {
    toast(e.message);
  }
}

async function borrowBook(id) {
  try {
    await api('/loans', {
      method: 'POST',
      body: JSON.stringify({ book_id: id }),
    });
    closeModal($('#bookModal'));
    toast('Préstamo registrado. Tienes 14 días para devolverlo.');
    loadBooks();
  } catch (e) {
    toast(e.message);
  }
}

async function reserveBook(id) {
  try {
    await api('/reservations', {
      method: 'POST',
      body: JSON.stringify({ book_id: id }),
    });
    closeModal($('#bookModal'));
    toast('Reserva registrada por 7 días.');
    loadLoans();
  } catch (e) {
    toast(e.message);
  }
}

/* ==================== FILTROS Y ATAJOS DE TECLADO ==================== */
let searchTimer;
$('#searchInput').oninput = () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    page = 1;
    loadBooks();
  }, 250);
};

$('#categoryFilter').onchange = $('#availableFilter').onchange = () => {
  page = 1;
  loadBooks();
};

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('#searchInput').focus();
  }
  const activeModal = [...$$('.modal-backdrop')].find((modal) => !modal.classList.contains('hidden'));
  if (e.key === 'Escape' && activeModal) closeModal(activeModal);
  if (e.key === 'Tab' && activeModal) {
    const focusable = [...activeModal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')];
    if (focusable.length) {
      const first = focusable[0]; const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  }
});

/* ==================== PRÉSTAMOS, PANEL Y USUARIOS ==================== */
async function loadLoans() {
  if (!currentUser) {
    $('#loansList').textContent = 'Inicia sesión para consultar tus préstamos.';
    $('#reservationsList').textContent = 'Inicia sesión para consultar tus reservas.';
    return;
  }
  try {
    const r = await api('/loans');
    $('#loansList').innerHTML = table(
      ['Libro', 'Usuario', 'Fecha límite', 'Estado', 'Acción'],
      r.data.map((l) => [
        escapeHtml(l.book_title),
        escapeHtml(l.user_name),
        escapeHtml(l.due_date),
        l.status === 'active' ? 'Activo' : 'Devuelto',
        l.status === 'active'
          ? `<button class="return-btn" data-id="${l.id}">Registrar devolución</button>`
          : '—',
      ])
    );

    $$('.return-btn').forEach((b) => {
      b.onclick = async () => {
        try {
          await api(`/loans/${b.dataset.id}/return`, { method: 'PUT' });
          toast('Devolución registrada');
          loadLoans();
          loadBooks();
        } catch (e) {
          toast(e.message);
        }
      };
    });

    const reservations = await api('/reservations');
    $('#reservationsList').innerHTML = table(
      ['Libro', 'Usuario', 'Vence', 'Estado', 'Acción'],
      reservations.data.map((resItem) => [
        escapeHtml(resItem.book_title),
        escapeHtml(resItem.user_name),
        escapeHtml(resItem.expires_at),
        escapeHtml(resItem.status === 'active' ? 'Activa' : resItem.status === 'cancelled' ? 'Cancelada' : 'Atendida'),
        resItem.status === 'active'
          ? `<button class="return-btn cancel-reservation" data-id="${resItem.id}">Cancelar reserva</button>`
          : '—',
      ])
    );
    $$('.cancel-reservation').forEach((b) => {
      b.onclick = async () => {
        try {
          await api(`/reservations/${b.dataset.id}`, { method: 'DELETE' });
          toast('Reserva cancelada');
          loadLoans();
        } catch (e) {
          toast(e.message);
        }
      };
    });
  } catch (e) {
    toast(e.message);
  }
}

async function loadDashboard() {
  try {
    const r = await api('/dashboard');
    const d = r.data;
    $('#statsGrid').innerHTML = [
      ['Títulos', d.books.total],
      ['Ejemplares', d.books.copies],
      ['Disponibles', d.books.available],
      ['Miembros', d.users.total],
      ['Préstamos activos', d.loans.active || 0],
      ['Vencidos', d.loans.overdue || 0],
    ]
      .map((x) => `<div class="stat-card"><span>${x[0]}</span><strong>${x[1] || 0}</strong></div>`)
      .join('');

    $('#recentLoans').innerHTML =
      '<h3>Actividad reciente</h3>' +
      table(
        ['Usuario', 'Libro', 'Fecha', 'Estado'],
        d.recent.map((x) => [
          escapeHtml(x.full_name),
          escapeHtml(x.title),
          new Date(x.created_at).toLocaleDateString('es-PE'),
          escapeHtml(x.status),
        ])
      );
  } catch (e) {
    toast(e.message);
  }
}

async function loadUsers() {
  try {
    const r = await api('/users');
    $('#usersList').innerHTML = table(
      ['Nombre', 'Correo', 'Rol', 'Estado', 'Acción'],
      r.data.map((u) => [
        escapeHtml(u.full_name),
        escapeHtml(u.email),
        escapeHtml(u.role),
        escapeHtml(u.status),
        u.status === 'active'
          ? `<button class="deactivate-btn" data-id="${u.id}">Desactivar</button>`
          : 'Inactivo',
      ])
    );

    $$('.deactivate-btn').forEach((b) => {
      b.onclick = async () => {
        if (!confirm('¿Desactivar este usuario?')) return;
        try {
          await api('/users/' + b.dataset.id, { method: 'DELETE' });
          toast('Usuario desactivado');
          loadUsers();
        } catch (e) {
          toast(e.message);
        }
      };
    });
  } catch (e) {
    toast(e.message);
  }
}

$('#newUserBtn').onclick = () => openModal('userModal');
$('#userForm').onsubmit = async (e) => {
  e.preventDefault();
  try {
    await api('/users', {
      method: 'POST',
      body: JSON.stringify(Object.fromEntries(new FormData(e.target))),
    });
    closeModal($('#userModal'));
    e.target.reset();
    toast('Usuario creado');
    loadUsers();
  } catch (err) {
    toast(err.message);
  }
};

/* ==================== INICIALIZACIÓN ==================== */
(async () => {
  await loadMe();
  await loadCategories();
  await loadBooks();
})();