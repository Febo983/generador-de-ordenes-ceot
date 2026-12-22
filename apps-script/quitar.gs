/**
 * Apps Script de la planilla de CEOT: guarda en la planilla los pacientes
 * que se quitan del panel "Trámites pendientes" del generador de órdenes,
 * para que valga para todos los que usan la página.
 *
 * Se instala UNA vez, desde la planilla:
 *   Extensiones → Apps Script → pegar este archivo → Implementar →
 *   Nueva implementación → tipo "Aplicación web",
 *   Ejecutar como: "Yo", Quién tiene acceso: "Cualquier usuario".
 * La URL que termina en /exec va en QUITAR_URL de index.html.
 *
 * Qué hace: al tocar "✕ Quitar" escribe "QUITADO dd/mm/aaaa hh:mm" en la
 * columna "QUITADO DE PENDIENTES" (la crea al final si no existe) en la fila
 * del paciente; "↺ Restaurar" la borra. Antes de escribir comprueba que el
 * nombre de la columna B de esa fila coincida con el paciente, para no marcar
 * a otro si las filas se movieron. No toca ninguna otra celda.
 */
const GID = 231824126;                      // pestaña de respuestas del formulario
const TITULO = 'QUITADO DE PENDIENTES';
const TZ = 'America/Argentina/Buenos_Aires';

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return salida({ ok: false, error: 'json' }); }
  if (d.accion !== 'quitar' && d.accion !== 'restaurar') return salida({ ok: false, error: 'accion' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const hoja = SpreadsheetApp.getActive().getSheets().find(function (s) { return s.getSheetId() === GID; });
    if (!hoja) return salida({ ok: false, error: 'hoja' });
    const fila = Number(d.fila);
    if (!(fila >= 2 && fila <= hoja.getLastRow())) return salida({ ok: false, error: 'fila' });
    const nombre = hoja.getRange(fila, 2).getDisplayValue();
    if (norm(nombre) !== norm(d.nombre)) return salida({ ok: false, error: 'el nombre no coincide' });

    const col = columnaQuitado(hoja);
    const valor = d.accion === 'quitar'
      ? 'QUITADO ' + Utilities.formatDate(new Date(), TZ, 'dd/MM/yyyy HH:mm')
      : '';
    hoja.getRange(fila, col).setValue(valor);
    return salida({ ok: true });
  } finally {
    lock.releaseLock();
  }
}

// Para probar que la implementación responde: abrir la URL /exec en el navegador.
function doGet() {
  return salida({ ok: true, info: 'Quitar pendientes CEOT activo' });
}

function columnaQuitado(hoja) {
  const ultima = hoja.getLastColumn();
  const titulos = hoja.getRange(1, 1, 1, ultima).getDisplayValues()[0];
  const i = titulos.findIndex(function (t) { return norm(t) === norm(TITULO); });
  if (i >= 0) return i + 1;
  if (ultima >= hoja.getMaxColumns()) hoja.insertColumnAfter(ultima);
  hoja.getRange(1, ultima + 1).setValue(TITULO);
  return ultima + 1;
}

function norm(s) {
  return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ').trim();
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
