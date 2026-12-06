/**
 * Utilidades deterministas de fecha y hora para horario clínico en España (Europe/Madrid).
 * Evita desfases entre servidores Linux/Docker en UTC y navegadores locales en CET/CEST.
 */
const MADRID_TZ = 'Europe/Madrid';

const dtfParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: MADRID_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23'
});

function getMadridParts(date) {
  const parts = dtfParts.formatToParts(date);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
    fechaStr: `${map.year}-${map.month}-${map.day}`,
    horaStr: `${map.hour}:${map.minute}`
  };
}

/**
 * Convierte una fecha "YYYY-MM-DD" y hora "HH:mm" de Europe/Madrid en un objeto Date (instante UTC exacto).
 */
function madridDateTimeToUtc(fechaStr, horaStr = '00:00') {
  const [y, m, d] = fechaStr.split('-').map(Number);
  const [hh, mm] = horaStr.split(':').map(Number);

  // Aproximación inicial en UTC y ajuste por diferencia real en Europe/Madrid (soporta cambio de hora CET/CEST)
  const guessUtcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0);
  const guessParts = getMadridParts(new Date(guessUtcMs));
  const renderedAsUtcMs = Date.UTC(
    guessParts.year,
    guessParts.month - 1,
    guessParts.day,
    guessParts.hour,
    guessParts.minute,
    0,
    0
  );
  const offsetMs = renderedAsUtcMs - guessUtcMs;
  return new Date(guessUtcMs - offsetMs);
}

/**
 * Devuelve inicio del día (00:00:00), fin del día (23:59:59) en UTC y día de la semana (0=Dom..6=Sáb) en Madrid.
 */
function getMadridDayBounds(fechaStr) {
  const startOfDayUtc = madridDateTimeToUtc(fechaStr, '00:00');
  const nextDayNoon = new Date(madridDateTimeToUtc(fechaStr, '12:00').getTime() + 24 * 60 * 60 * 1000);
  const nextFechaStr = getMadridParts(nextDayNoon).fechaStr;
  const endOfDayUtc = new Date(madridDateTimeToUtc(nextFechaStr, '00:00').getTime() - 1);

  const [y, m, d] = fechaStr.split('-').map(Number);
  const diaSemana = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay();

  return { startOfDayUtc, endOfDayUtc, diaSemana };
}

function timeToMinutes(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function minutesToTime(totalMins) {
  const h = Math.floor(totalMins / 60)
    .toString()
    .padStart(2, '0');
  const m = (totalMins % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

module.exports = {
  MADRID_TZ,
  getMadridParts,
  madridDateTimeToUtc,
  getMadridDayBounds,
  timeToMinutes,
  minutesToTime
};
