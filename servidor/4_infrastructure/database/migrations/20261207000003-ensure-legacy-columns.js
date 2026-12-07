'use strict';

/**
 * Migración de nivelación para bases de datos creadas en versiones tempranas del proyecto
 * (por ejemplo, portátiles donde nunca se ejecutó seedExercises.js con `alter: true`).
 * Asegura que todas las columnas añadidas a lo largo de la historia de los 8 modelos base existan.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const rawTables = await queryInterface.showAllTables();
    const resolveTableName = (preferred) => {
      const found = rawTables
        .map((t) => (typeof t === 'string' ? t : Object.values(t)[0]))
        .find((name) => name.toLowerCase() === preferred.toLowerCase());
      return found || null;
    };

    const ensureColumn = async (preferredTable, columnName, definition) => {
      const realTable = resolveTableName(preferredTable);
      if (!realTable) return;
      const desc = await queryInterface.describeTable(realTable);
      if (!desc[columnName]) {
        await queryInterface.addColumn(realTable, columnName, definition);
      }
    };

    // 1. Ejercicios (incluye categoriaId añadido en commit 582e786)
    await ensureColumn('Ejercicios', 'descripcion', { type: Sequelize.TEXT, allowNull: true });
    await ensureColumn('Ejercicios', 'videoUrl', { type: Sequelize.STRING, allowNull: true });
    await ensureColumn('Ejercicios', 'series', { type: Sequelize.INTEGER, allowNull: true, defaultValue: 3 });
    await ensureColumn('Ejercicios', 'repeticiones', { type: Sequelize.INTEGER, allowNull: true, defaultValue: 10 });
    await ensureColumn('Ejercicios', 'reglasPostura', { type: Sequelize.JSON, allowNull: true });
    await ensureColumn('Ejercicios', 'categoriaId', { type: Sequelize.INTEGER, allowNull: true });
    await ensureColumn('Ejercicios', 'descansoSegundos', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 45 });
    await ensureColumn('Ejercicios', 'ejercicioBibliotecaId', { type: Sequelize.INTEGER, allowNull: true });

    // 2. EjercicioBibliotecas
    await ensureColumn('EjercicioBibliotecas', 'descripcion', { type: Sequelize.TEXT, allowNull: true });
    await ensureColumn('EjercicioBibliotecas', 'videoUrl', { type: Sequelize.STRING, allowNull: true });
    await ensureColumn('EjercicioBibliotecas', 'reglasPostura', { type: Sequelize.JSON, allowNull: true });
    await ensureColumn('EjercicioBibliotecas', 'categoriaId', { type: Sequelize.INTEGER, allowNull: true });
    await ensureColumn('EjercicioBibliotecas', 'fisioterapeutaId', { type: Sequelize.INTEGER, allowNull: true });
    await ensureColumn('EjercicioBibliotecas', 'origenBibliotecaId', { type: Sequelize.INTEGER, allowNull: true });

    // 3. Disponibilidads
    await ensureColumn('Disponibilidads', 'tieneDescanso', { type: Sequelize.BOOLEAN, defaultValue: false });
    await ensureColumn('Disponibilidads', 'horaInicioDescanso', { type: Sequelize.STRING, allowNull: true });
    await ensureColumn('Disponibilidads', 'horaFinDescanso', { type: Sequelize.STRING, allowNull: true });
    await ensureColumn('Disponibilidads', 'activo', { type: Sequelize.BOOLEAN, defaultValue: true });
    await ensureColumn('Disponibilidads', 'fisioterapeutaId', { type: Sequelize.INTEGER, allowNull: true });

    // 4. Cita
    await ensureColumn('Cita', 'motivo', { type: Sequelize.TEXT, allowNull: true });
    await ensureColumn('Cita', 'tipo', {
      type: Sequelize.ENUM(
        'Valoración Inicial',
        'Masaje Deportivo',
        'Masaje Relajante',
        'Rehabilitación',
        'Punción Seca'
      ),
      allowNull: false,
      defaultValue: 'Rehabilitación'
    });
    await ensureColumn('Cita', 'canceladaPorId', { type: Sequelize.INTEGER, allowNull: true });
    await ensureColumn('Cita', 'motivoCancelacion', { type: Sequelize.STRING, allowNull: true });
  },

  async down() {
    // No destructivo
  }
};
