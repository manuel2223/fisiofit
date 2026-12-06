'use strict';

/**
 * Vincula automáticamente en paciente_fisios las relaciones preexistentes
 * que ya tuvieran citas o rutinas creadas antes de FisioFit 2.0.
 */
module.exports = {
  async up(queryInterface) {
    const [rutinas] = await queryInterface.sequelize.query(`
      SELECT DISTINCT pacienteAsignadoId AS pacienteId, fisioterapeutaCreadorId AS fisioterapeutaId
      FROM Rutinas
      WHERE pacienteAsignadoId IS NOT NULL AND fisioterapeutaCreadorId IS NOT NULL;
    `);

    const [citas] = await queryInterface.sequelize.query(`
      SELECT DISTINCT pacienteId, fisioterapeutaId
      FROM Cita
      WHERE pacienteId IS NOT NULL AND fisioterapeutaId IS NOT NULL;
    `);

    const pares = [...rutinas, ...citas];
    for (const par of pares) {
      await queryInterface.sequelize.query(
        `
        INSERT IGNORE INTO paciente_fisios (pacienteId, fisioterapeutaId, origen, activo, createdAt, updatedAt)
        VALUES (?, ?, 'reserva', 1, NOW(), NOW());
        `,
        { replacements: [par.pacienteId, par.fisioterapeutaId] }
      );
    }
  },

  async down() {
    // No destructivo
  }
};
