const Usuario = require('./Usuario');
const Cita = require('./Cita');
const Rutina = require('./Rutina');
const Ejercicio = require('./Ejercicio');
const EjercicioBiblioteca = require('./EjercicioBiblioteca');
const Categoria = require('./Categoria');
const Resultado = require('./Resultado');
const Disponibilidad = require('./Disponibilidad');
const PacienteFisio = require('./PacienteFisio');
const BloqueoAgenda = require('./BloqueoAgenda');
const NotaClinica = require('./NotaClinica');
const RefreshToken = require('./RefreshToken');
const AuditLog = require('./AuditLog');

// Relaciones de Cita
Usuario.hasMany(Cita, { foreignKey: 'pacienteId', as: 'citasPaciente' });
Cita.belongsTo(Usuario, { foreignKey: 'pacienteId', as: 'paciente' });

Usuario.hasMany(Cita, { foreignKey: 'fisioterapeutaId', as: 'citasFisio' });
Cita.belongsTo(Usuario, { foreignKey: 'fisioterapeutaId', as: 'fisioterapeuta' });

// Relaciones de Nota Clínica (SOAP)
Cita.hasOne(NotaClinica, { foreignKey: 'citaId', as: 'notaClinica', onDelete: 'SET NULL' });
NotaClinica.belongsTo(Cita, { foreignKey: 'citaId', as: 'cita' });
Usuario.hasMany(NotaClinica, { foreignKey: 'pacienteId', as: 'notasRecibidas' });
NotaClinica.belongsTo(Usuario, { foreignKey: 'pacienteId', as: 'paciente' });
Usuario.hasMany(NotaClinica, { foreignKey: 'fisioterapeutaId', as: 'notasEscritas' });
NotaClinica.belongsTo(Usuario, { foreignKey: 'fisioterapeutaId', as: 'fisioterapeuta' });

// Relaciones Cartera Clínica (Paciente <-> Fisioterapeuta)
Usuario.hasMany(PacienteFisio, { foreignKey: 'pacienteId', as: 'vinculosFisio' });
PacienteFisio.belongsTo(Usuario, { foreignKey: 'pacienteId', as: 'paciente' });
Usuario.hasMany(PacienteFisio, { foreignKey: 'fisioterapeutaId', as: 'carteraPacientes' });
PacienteFisio.belongsTo(Usuario, { foreignKey: 'fisioterapeutaId', as: 'fisioterapeuta' });

// Relaciones de Rutina y Ejercicios
Usuario.hasMany(Rutina, { foreignKey: 'pacienteAsignadoId', as: 'rutinasPaciente' });
Rutina.belongsTo(Usuario, { foreignKey: 'pacienteAsignadoId', as: 'pacienteAsignado' });

Usuario.hasMany(Rutina, { foreignKey: 'fisioterapeutaCreadorId', as: 'rutinasCreadas' });
Rutina.belongsTo(Usuario, { foreignKey: 'fisioterapeutaCreadorId', as: 'fisioterapeutaCreador' });

Rutina.hasMany(Ejercicio, { foreignKey: 'rutinaId', onDelete: 'CASCADE', as: 'ejercicios' });
Ejercicio.belongsTo(Rutina, { foreignKey: 'rutinaId', as: 'rutina' });

// Biblioteca de Ejercicios y Categorías
Usuario.hasMany(EjercicioBiblioteca, { foreignKey: 'fisioterapeutaId', as: 'ejerciciosBiblioteca' });
EjercicioBiblioteca.belongsTo(Usuario, { foreignKey: 'fisioterapeutaId', as: 'autor' });

Categoria.hasMany(EjercicioBiblioteca, { foreignKey: 'categoriaId' });
EjercicioBiblioteca.belongsTo(Categoria, { as: 'categoria', foreignKey: 'categoriaId' });

// Resultados y Telemetría IA
Usuario.hasMany(Resultado, { foreignKey: 'pacienteId', as: 'resultados' });
Resultado.belongsTo(Usuario, { foreignKey: 'pacienteId', as: 'paciente' });

Ejercicio.hasMany(Resultado, { foreignKey: 'ejercicioId', onDelete: 'CASCADE' });
Resultado.belongsTo(Ejercicio, { foreignKey: 'ejercicioId' });

// Disponibilidad y Bloqueos de Agenda
Usuario.hasMany(Disponibilidad, { foreignKey: 'fisioterapeutaId', as: 'disponibilidades' });
Disponibilidad.belongsTo(Usuario, { foreignKey: 'fisioterapeutaId', as: 'fisioterapeuta' });

Usuario.hasMany(BloqueoAgenda, { foreignKey: 'fisioterapeutaId', as: 'bloqueosAgenda' });
BloqueoAgenda.belongsTo(Usuario, { foreignKey: 'fisioterapeutaId', as: 'fisioterapeuta' });

// Seguridad y Auditoría RGPD
Usuario.hasMany(RefreshToken, { foreignKey: 'usuarioId', as: 'refreshTokens', onDelete: 'CASCADE' });
RefreshToken.belongsTo(Usuario, { foreignKey: 'usuarioId', as: 'usuario' });

Usuario.hasMany(AuditLog, { foreignKey: 'actorId', as: 'accionesAuditadas' });
AuditLog.belongsTo(Usuario, { foreignKey: 'actorId', as: 'actor' });

module.exports = {
  Usuario,
  Cita,
  Rutina,
  Ejercicio,
  EjercicioBiblioteca,
  Categoria,
  Resultado,
  Disponibilidad,
  PacienteFisio,
  BloqueoAgenda,
  NotaClinica,
  RefreshToken,
  AuditLog
};
