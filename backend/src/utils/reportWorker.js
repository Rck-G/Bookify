const { parentPort, workerData } = require('worker_threads');

const { books, usersCount, loans } = workerData;
const today = new Date().toISOString().slice(0, 10);

const totalBooks = books.length;
const totalCopies = books.reduce((s, b) => s + Number(b.total_copies || 0), 0);
const availableCopies = books.reduce((s, b) => s + Number(b.available_copies || 0), 0);
const activeLoans = loans.filter((l) => l.status === 'active').length;
const overdueLoans = loans.filter((l) => l.status === 'active' && l.due_date < today).length;

parentPort.postMessage({
  books: { total: totalBooks, copies: totalCopies, available: availableCopies },
  users: { total: usersCount },
  loans: { active: activeLoans, overdue: overdueLoans }
});