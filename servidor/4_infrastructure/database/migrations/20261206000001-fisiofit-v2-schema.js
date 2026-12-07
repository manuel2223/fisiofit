'use strict';

/**
 * Migración idempotente de FisioFit 2.0:
 * - Si la BD está vacía (Docker nuevo o BD de tests), crea las 13 tablas completas.
 * - Si la BD ya tiene datos previos (ej. los 110 ejercicios de ExerciseDB), preserva
 *   todos los registros existentes y añade las columnas, ENUMs y tablas nuevas.
 */
module.exports = {
  async up(queryInterface, Sequelize) {
    const rawTables = await queryInterface.showAllTables();
    const existingTables = new Set(
      rawTables.map((t) => (typeof t === 'string' ? t.toLowerCase() : Object.values(t)[0].toLowerCase()))
    );

    const resolveTableName = (preferred) => {
      const found = rawTables
        .map((t) => (typeof t === 'string' ? t : Object.values(t)[0]))
        .find((name) => name.toLowerCase() === preferred.toLowerCase());
      return found || preferred;
    };

    const ensureColumn = async (tableName, columnName, definition) => {
      const realTable = resolveTableName(tableName);
      const desc = await queryInterface.describeTable(realTable);
      if (!desc[columnName]) {
        await queryInterface.addColumn(realTable, columnName, definition);
      }
    };

    // 1. USUARIOS
    if (!existingTables.has('usuarios')) {
      await queryInterface.createTable('Usuarios', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        nombre: { type: Sequelize.STRING, allowNull: false },
        email: { type: Sequelize.STRING, allowNull: false, unique: true },
        password: { type: Sequelize.STRING, allowNull: false },
        rol: { type: Sequelize.ENUM('admin', 'paciente', 'fisioterapeuta'), allowNull: false },
        numColegiado: { type: Sequelize.STRING, allowNull: true },
        especialidad: { type: Sequelize.STRING, allowNull: true },
        activo: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        consentimientoRgpdAt: { type: Sequelize.DATE, allowNull: true },
        resetPasswordTokenHash: { type: Sequelize.STRING, allowNull: true },
        resetPasswordExpiresAt: { type: Sequelize.DATE, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    } else {
      const usuariosTable = resolveTableName('Usuarios');
      await queryInterface.changeColumn(usuariosTable, 'rol', {
        type: Sequelize.ENUM('admin', 'paciente', 'fisioterapeuta'),
        allowNull: false
      });
      await ensureColumn(usuariosTable, 'numColegiado', { type: Sequelize.STRING, allowNull: true });
      await ensureColumn(usuariosTable, 'especialidad', { type: Sequelize.STRING, allowNull: true });
      await ensureColumn(usuariosTable, 'activo', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true });
      await ensureColumn(usuariosTable, 'consentimientoRgpdAt', { type: Sequelize.DATE, allowNull: true });
      await ensureColumn(usuariosTable, 'resetPasswordTokenHash', { type: Sequelize.STRING, allowNull: true });
      await ensureColumn(usuariosTable, 'resetPasswordExpiresAt', { type: Sequelize.DATE, allowNull: true });
    }

    // 2. CATEGORIAS
    if (!existingTables.has('categoria')) {
      await queryInterface.createTable('Categoria', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        nombre: { type: Sequelize.STRING, allowNull: false, unique: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    }

    // 3. EJERCICIO BIBLIOTECA
    if (!existingTables.has('ejerciciobibliotecas')) {
      await queryInterface.createTable('EjercicioBibliotecas', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        nombre: { type: Sequelize.STRING, allowNull: false },
        descripcion: { type: Sequelize.TEXT, allowNull: true },
        videoUrl: { type: Sequelize.STRING, allowNull: true },
        reglasPostura: { type: Sequelize.JSON, allowNull: true },
        origenBibliotecaId: { type: Sequelize.INTEGER, allowNull: true },
        fisioterapeutaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'SET NULL'
        },
        categoriaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Categoria'), key: 'id' },
          onDelete: 'SET NULL'
        },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    } else {
      await ensureColumn('EjercicioBibliotecas', 'origenBibliotecaId', {
        type: Sequelize.INTEGER,
        allowNull: true
      });
    }

    // 4. RUTINAS
    if (!existingTables.has('rutinas')) {
      await queryInterface.createTable('Rutinas', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        nombre: { type: Sequelize.STRING, allowNull: false, defaultValue: 'Rutina de seguimiento' },
        descripcion: { type: Sequelize.TEXT, allowNull: true },
        frecuenciaSemanal: { type: Sequelize.STRING, allowNull: true, defaultValue: '3 sesiones / semana' },
        activa: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        pacienteAsignadoId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        fisioterapeutaCreadorId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'SET NULL'
        },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    } else {
      await ensureColumn('Rutinas', 'descripcion', { type: Sequelize.TEXT, allowNull: true });
      await ensureColumn('Rutinas', 'frecuenciaSemanal', {
        type: Sequelize.STRING,
        allowNull: true,
        defaultValue: '3 sesiones / semana'
      });
      await ensureColumn('Rutinas', 'activa', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true });
    }

    // 5. EJERCICIOS
    if (!existingTables.has('ejercicios')) {
      await queryInterface.createTable('Ejercicios', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        nombreEjercicio: { type: Sequelize.STRING, allowNull: false },
        descripcion: { type: Sequelize.TEXT, allowNull: true },
        videoUrl: { type: Sequelize.STRING, allowNull: true },
        series: { type: Sequelize.INTEGER, allowNull: true, defaultValue: 3 },
        repeticiones: { type: Sequelize.INTEGER, allowNull: true, defaultValue: 10 },
        descansoSegundos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 45 },
        reglasPostura: { type: Sequelize.JSON, allowNull: true },
        categoriaId: { type: Sequelize.INTEGER, allowNull: true },
        ejercicioBibliotecaId: { type: Sequelize.INTEGER, allowNull: true },
        rutinaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Rutinas'), key: 'id' },
          onDelete: 'CASCADE'
        },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    } else {
      await ensureColumn('Ejercicios', 'categoriaId', {
        type: Sequelize.INTEGER,
        allowNull: true
      });
      await ensureColumn('Ejercicios', 'reglasPostura', {
        type: Sequelize.JSON,
        allowNull: true
      });
      await ensureColumn('Ejercicios', 'descansoSegundos', {
        type: Sequelize.INTEGER,
        allowNull: false,
        defaultValue: 45
      });
      await ensureColumn('Ejercicios', 'ejercicioBibliotecaId', {
        type: Sequelize.INTEGER,
        allowNull: true
      });
    }

    // 6. RESULTADOS (Telemetría IA + EVA)
    if (!existingTables.has('resultados')) {
      await queryInterface.createTable('Resultados', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        dificultad: {
          type: Sequelize.ENUM('Muy Fácil', 'Fácil', 'Normal', 'Difícil', 'Imposible'),
          allowNull: false
        },
        dolor: { type: Sequelize.BOOLEAN, defaultValue: false },
        dolorEva: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        modoFuente: { type: Sequelize.ENUM('webcam', 'video_subido', 'manual'), allowNull: false, defaultValue: 'webcam' },
        seriesCompletadas: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        repeticionesValidas: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        repeticionesIncorrectas: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        anguloMinAlcanzado: { type: Sequelize.FLOAT, allowNull: true },
        anguloMaxAlcanzado: { type: Sequelize.FLOAT, allowNull: true },
        precisionPosturalPct: { type: Sequelize.FLOAT, allowNull: true },
        duracionSegundos: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
        alertaRevisada: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
        comentarios: { type: Sequelize.TEXT, allowNull: true },
        fecha: { type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') },
        pacienteId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        ejercicioId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Ejercicios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    } else {
      await ensureColumn('Resultados', 'dolorEva', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 });
      await ensureColumn('Resultados', 'modoFuente', {
        type: Sequelize.ENUM('webcam', 'video_subido', 'manual'),
        allowNull: false,
        defaultValue: 'webcam'
      });
      await ensureColumn('Resultados', 'seriesCompletadas', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 });
      await ensureColumn('Resultados', 'repeticionesValidas', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 });
      await ensureColumn('Resultados', 'repeticionesIncorrectas', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 });
      await ensureColumn('Resultados', 'anguloMinAlcanzado', { type: Sequelize.FLOAT, allowNull: true });
      await ensureColumn('Resultados', 'anguloMaxAlcanzado', { type: Sequelize.FLOAT, allowNull: true });
      await ensureColumn('Resultados', 'precisionPosturalPct', { type: Sequelize.FLOAT, allowNull: true });
      await ensureColumn('Resultados', 'duracionSegundos', { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 });
      await ensureColumn('Resultados', 'alertaRevisada', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
    }

    // 7. DISPONIBILIDADES
    if (!existingTables.has('disponibilidads')) {
      await queryInterface.createTable('Disponibilidads', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        diaSemana: { type: Sequelize.INTEGER, allowNull: false },
        horaInicio: { type: Sequelize.STRING, allowNull: false },
        horaFin: { type: Sequelize.STRING, allowNull: false },
        tieneDescanso: { type: Sequelize.BOOLEAN, defaultValue: false },
        horaInicioDescanso: { type: Sequelize.STRING, allowNull: true },
        horaFinDescanso: { type: Sequelize.STRING, allowNull: true },
        activo: { type: Sequelize.BOOLEAN, defaultValue: true },
        fisioterapeutaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        }
      });
    }

    // 8. CITAS
    if (!existingTables.has('cita')) {
      await queryInterface.createTable('Cita', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        fechaHoraInicio: { type: Sequelize.DATE, allowNull: false },
        fechaHoraFin: { type: Sequelize.DATE, allowNull: false },
        estado: {
          type: Sequelize.ENUM('pendiente', 'confirmada', 'completada', 'no_asistio', 'cancelada'),
          allowNull: false,
          defaultValue: 'confirmada'
        },
        motivo: { type: Sequelize.TEXT, allowNull: true },
        tipo: {
          type: Sequelize.ENUM(
            'Valoración Inicial',
            'Masaje Deportivo',
            'Masaje Relajante',
            'Rehabilitación',
            'Punción Seca'
          ),
          allowNull: false,
          defaultValue: 'Rehabilitación'
        },
        canceladaPorId: { type: Sequelize.INTEGER, allowNull: true },
        motivoCancelacion: { type: Sequelize.STRING, allowNull: true },
        pacienteId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        fisioterapeutaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    } else {
      const citaTable = resolveTableName('Cita');
      await queryInterface.changeColumn(citaTable, 'estado', {
        type: Sequelize.ENUM('pendiente', 'confirmada', 'completada', 'no_asistio', 'cancelada'),
        allowNull: false,
        defaultValue: 'confirmada'
      });
      await ensureColumn(citaTable, 'canceladaPorId', { type: Sequelize.INTEGER, allowNull: true });
      await ensureColumn(citaTable, 'motivoCancelacion', { type: Sequelize.STRING, allowNull: true });
    }

    // 9. PACIENTE_FISIOS
    if (!existingTables.has('paciente_fisios')) {
      await queryInterface.createTable('paciente_fisios', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        pacienteId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        fisioterapeutaId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        origen: {
          type: Sequelize.ENUM('reserva', 'manual_admin', 'manual_fisio'),
          allowNull: false,
          defaultValue: 'reserva'
        },
        activo: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
      await queryInterface.addIndex('paciente_fisios', ['pacienteId', 'fisioterapeutaId'], {
        unique: true,
        name: 'uq_paciente_fisio'
      });
    }

    // 10. BLOQUEO_AGENDAS
    if (!existingTables.has('bloqueo_agendas')) {
      await queryInterface.createTable('bloqueo_agendas', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        fisioterapeutaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        fechaInicio: { type: Sequelize.DATE, allowNull: false },
        fechaFin: { type: Sequelize.DATE, allowNull: false },
        motivo: { type: Sequelize.STRING, allowNull: false, defaultValue: 'Ausencia programada' },
        todoElDia: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    }

    // 11. NOTA_CLINICAS (SOAP)
    if (!existingTables.has('nota_clinicas')) {
      await queryInterface.createTable('nota_clinicas', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        citaId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          unique: true,
          references: { model: resolveTableName('Cita'), key: 'id' },
          onDelete: 'SET NULL'
        },
        pacienteId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        fisioterapeutaId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        subjetivo: { type: Sequelize.TEXT, allowNull: true },
        objetivo: { type: Sequelize.TEXT, allowNull: true },
        analisis: { type: Sequelize.TEXT, allowNull: true },
        plan: { type: Sequelize.TEXT, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    }

    // 12. REFRESH_TOKENS
    if (!existingTables.has('refresh_tokens')) {
      await queryInterface.createTable('refresh_tokens', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        usuarioId: {
          type: Sequelize.INTEGER,
          allowNull: false,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'CASCADE'
        },
        tokenHash: { type: Sequelize.STRING, allowNull: false, unique: true },
        expiresAt: { type: Sequelize.DATE, allowNull: false },
        revokedAt: { type: Sequelize.DATE, allowNull: true },
        replacedByTokenHash: { type: Sequelize.STRING, allowNull: true },
        ip: { type: Sequelize.STRING, allowNull: true },
        userAgent: { type: Sequelize.STRING, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
        updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    }

    // 13. AUDIT_LOGS
    if (!existingTables.has('audit_logs')) {
      await queryInterface.createTable('audit_logs', {
        id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
        actorId: {
          type: Sequelize.INTEGER,
          allowNull: true,
          references: { model: resolveTableName('Usuarios'), key: 'id' },
          onDelete: 'SET NULL'
        },
        actorRol: { type: Sequelize.STRING, allowNull: true },
        accion: { type: Sequelize.STRING, allowNull: false },
        entidad: { type: Sequelize.STRING, allowNull: false },
        entidadId: { type: Sequelize.INTEGER, allowNull: true },
        detalles: { type: Sequelize.JSON, allowNull: true },
        ip: { type: Sequelize.STRING, allowNull: true },
        createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') }
      });
    }
  },

  async down(queryInterface) {
    await queryInterface.dropTable('audit_logs');
    await queryInterface.dropTable('refresh_tokens');
    await queryInterface.dropTable('nota_clinicas');
    await queryInterface.dropTable('bloqueo_agendas');
    await queryInterface.dropTable('paciente_fisios');
  }
};
