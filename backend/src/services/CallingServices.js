const crypto = require('crypto');
const { Op } = require('sequelize');
const db = require('../utils/database');
const { Calling, User, CallingContentHistory } = require('../models');

const LEVELS = ['GENERAL', 'AREA', 'STAKE', 'DISTRICT', 'WARD', 'BRANCH', 'MISSION', 'TEMPLE'];

/** Gestiona el catálogo de llamamientos precargado y administrable. */
class CallingServices {
  /** Lista todos los llamamientos o solo los activos para el registro público. */
  async list(activeOnly = false) {
    const where = activeOnly ? { isActive: true } : {};
    return Calling.findAll({
      where,
      attributes: ['id', 'name', 'level', 'isActive'],
      order: [['level', 'ASC'], ['name', 'ASC']],
    });
  }

  /** Crea un llamamiento con nivel válido y nombre único, ignorando mayúsculas. */
  async create(input, userId) {
    const name = input.name?.trim();
    const level = input.level;
    if (!name || name.length > 120 || !LEVELS.includes(level)) {
      throw Object.assign(new Error('Nombre y nivel de llamamiento válidos son obligatorios'), { status: 400 });
    }
    if (await this.findByName(name)) {
      throw Object.assign(new Error('Ya existe un llamamiento con ese nombre'), { status: 409 });
    }
    return db.transaction(async transaction => {
      const calling = await Calling.create({
        key: `custom-${crypto.randomUUID()}`,
        name,
        level,
        isActive: true,
      }, { transaction });
      await CallingContentHistory.create({
        callingId: calling.id,
        userId,
        entityType: 'CALLING',
        entityId: calling.id,
        action: 'CREATE',
        changes: { name, level, isActive: true },
      }, { transaction });
      return calling;
    });
  }

  /** Actualiza el nombre, nivel o estado activo de un llamamiento existente. */
  async update(id, input, userId) {
    const calling = await Calling.findByPk(id);
    if (!calling) throw Object.assign(new Error('Llamamiento no encontrado'), { status: 404 });
    const changes = {};
    if (typeof input.name === 'string') {
      const name = input.name.trim();
      if (!name || name.length > 120) {
        throw Object.assign(new Error('El nombre del llamamiento debe contener entre 1 y 120 caracteres'), { status: 400 });
      }
      if (name.toLocaleLowerCase() !== calling.name.toLocaleLowerCase() && await this.findByName(name)) {
        throw Object.assign(new Error('Ya existe un llamamiento con ese nombre'), { status: 409 });
      }
      changes.name = name;
    }
    if (typeof input.level === 'string') {
      if (!LEVELS.includes(input.level)) {
        throw Object.assign(new Error('Nivel de llamamiento inválido'), { status: 400 });
      }
      changes.level = input.level;
    }
    if (typeof input.isActive === 'boolean') changes.isActive = input.isActive;
    if (!Object.keys(changes).length) {
      throw Object.assign(new Error('Indica al menos un campo para actualizar'), { status: 400 });
    }
    const previous = { name: calling.name, level: calling.level, isActive: calling.isActive };
    await db.transaction(async transaction => {
      await calling.update(changes, { transaction });
      if (changes.name && changes.name !== previous.name) {
        await User.update(
          { calling: changes.name },
          { where: { calling: { [Op.iLike]: previous.name } }, transaction },
        );
      }
      await CallingContentHistory.create({
        callingId: calling.id,
        userId,
        entityType: 'CALLING',
        entityId: calling.id,
        action: 'UPDATE',
        changes: { before: previous, after: changes },
      }, { transaction });
    });
    return calling;
  }

  /** Desactiva un llamamiento conservando su historial en los perfiles existentes. */
  async deactivate(id, userId) {
    const calling = await Calling.findByPk(id);
    if (!calling) throw Object.assign(new Error('Llamamiento no encontrado'), { status: 404 });
    if (calling.isActive) {
      await db.transaction(async transaction => {
        await calling.update({ isActive: false }, { transaction });
        await CallingContentHistory.create({
          callingId: calling.id,
          userId,
          entityType: 'CALLING',
          entityId: calling.id,
          action: 'DEACTIVATE',
          changes: { isActive: true, nextIsActive: false },
        }, { transaction });
      });
    }
    return calling;
  }

  /** Busca un nombre exacto de manera insensible a mayúsculas. */
  findByName(name, where = {}) {
    return Calling.findOne({
      where: {
        ...where,
        name: { [Op.iLike]: name },
      },
    });
  }
}

module.exports = new CallingServices();
