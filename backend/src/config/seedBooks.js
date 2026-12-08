const baseBooks = [
  ['Clean Code', 'Robert C. Martin', '978-0132350884', 'Programación', 'Guía práctica para escribir código limpio, legible y mantenible.', 4],
  ['Diseño de Sistemas', 'Alex Xu', '978-1736049112', 'Arquitectura', 'Patrones de escalabilidad, caché, bases de datos y sistemas distribuidos.', 3],
  ['El Príncipe', 'Nicolás Maquiavelo', '978-8491051234', 'Filosofía', 'Clásico de teoría política y estrategia de poder.', 2],
  ['Cien Años de Soledad', 'Gabriel García Márquez', '978-0307474728', 'Literatura', 'La historia de la familia Buendía en Macondo.', 5],
  ['JavaScript: The Good Parts', 'Douglas Crockford', '978-0596517748', 'Programación', 'Fundamentos sólidos y buenas prácticas del lenguaje.', 3],
  ['The Pragmatic Programmer', 'Andrew Hunt', '978-0135957059', 'Programación', 'Hábitos y técnicas esenciales para desarrolladores profesionales.', 4],
  ['Refactoring', 'Martin Fowler', '978-0134757599', 'Programación', 'Cómo mejorar el diseño del código existente sin alterar su comportamiento.', 3],
  ['Design Patterns', 'Erich Gamma', '978-0201633610', 'Arquitectura', 'Catálogo clásico de patrones de diseño orientados a objetos.', 2],
  ['Designing Data-Intensive Applications', 'Martin Kleppmann', '978-1449373320', 'Bases de Datos', 'Fundamentos de almacenamiento, replicación, particionamiento y flujo de datos.', 4],
  ['Database Internals', 'Alex Petrov', '978-1492040347', 'Bases de Datos', 'Arquitectura interna de motores de almacenamiento y sistemas distribuidos.', 2],
  ['Don Quijote de la Mancha', 'Miguel de Cervantes', '978-8420412146', 'Literatura', 'La obra cumbre de la literatura en lengua española.', 4],
  ['1984', 'George Orwell', '978-0451524935', 'Literatura', 'Novela distópica sobre vigilancia, control y libertad.', 5],
  ['Crónica de una Muerte Anunciada', 'Gabriel García Márquez', '978-1400034956', 'Literatura', 'Relato breve de tensión y memoria colectiva.', 3],
  ['La Ciudad y los Perros', 'Mario Vargas Llosa', '978-8420471839', 'Literatura', 'Retrato de formación y disciplina en el colegio militar Leoncio Prado.', 4],
  ['Meditaciones', 'Marco Aurelio', '978-8424936257', 'Filosofía', 'Reflexiones estoicas sobre el deber, la templanza y la mente.', 3],
  ['Ética a Nicómaco', 'Aristóteles', '978-8424921857', 'Filosofía', 'Tratado clásico sobre la virtud y la vida buena.', 2],
  ['Sapiens', 'Yuval Noah Harari', '978-0062316097', 'Historia', 'Breve historia de la humanidad desde la revolución cognitiva.', 5],
  ['Armas, Gérmenes y Acero', 'Jared Diamond', '978-0393354324', 'Historia', 'Factores geográficos y ambientales en el desarrollo de las civilizaciones.', 3],
  ['Don’t Make Me Think', 'Steve Krug', '978-0321965516', 'Diseño UX/UI', 'Principios claros de usabilidad web y navegación intuitiva.', 4],
  ['The Design of Everyday Things', 'Don Norman', '978-0465050659', 'Diseño UX/UI', 'Psicología aplicada al diseño de interfaces y objetos cotidianos.', 3],
  ['Atomic Habits', 'James Clear', '978-0735211292', 'Ciencia', 'Pequeños cambios diarios que generan resultados compuestos.', 6],
  ['Breves Respuestas a las Grandes Preguntas', 'Stephen Hawking', '978-1984819192', 'Ciencia', 'Reflexiones sobre el universo, agujeros negros y el futuro científico.', 3],
  ['Cosmos', 'Carl Sagan', '978-0345539434', 'Ciencia', 'Un recorrido fascinante por la astronomía y la evolución cósmica.', 4],
  ['You Don’t Know JS Yet', 'Kyle Simpson', '979-8602477729', 'Programación', 'Exploración profunda de ámbitos, cierres, prototipos y asincronía.', 3],
  ['Eloquent JavaScript', 'Marijn Haverbeke', '978-1593279509', 'Programación', 'Introducción moderna a la programación con JavaScript y el navegador.', 4]
];

const booksSeed = [
  ...baseBooks,
  ...baseBooks.map((b, idx) => [
    `${b[0]} — Edición Práctica`,
    b[1],
    `978-99900-${String(idx + 1).padStart(4, '0')}`,
    b[3],
    `${b[4]} Incluye ejercicios y casos aplicados.`,
    (idx % 4) + 2
  ])
];

function seedBooks(rawDb) {
  const stmt = rawDb.prepare(`
    INSERT OR IGNORE INTO books (title, author, isbn, category, description, total_copies, available_copies)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  for (const [title, author, isbn, category, description, copies] of booksSeed) {
    stmt.run(title, author, isbn, category, description, copies, copies);
  }
}

module.exports = { booksSeed, seedBooks };