const fs = require('fs');
const path = require('path');

const logPath = path.join(__dirname, '../../auditoria.log');

// 1. Método SÍNCRONO: Crítico al iniciar el servidor para asegurar que el archivo de auditoría existe
function inicializarAuditoriaSync() {
  if (!fs.existsSync(logPath)) {
    fs.writeFileSync(logPath, `=== INICIO DE AUDITORÍA: ${new Date().toISOString()} ===\n`, 'utf8');
  }
}

// 2. Método ASÍNCRONO (Promesas): Registra movimientos sin bloquear el Event Loop
async function registrarEventoAsync(accion, detalle) {
  const linea = `[${new Date().toISOString()}] ${accion}: ${detalle}\n`;
  await fs.promises.appendFile(logPath, linea, 'utf8');
}

module.exports = { inicializarAuditoriaSync, registrarEventoAsync };