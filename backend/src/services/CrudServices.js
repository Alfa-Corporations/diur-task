class CrudServices {
  /** Ejecuta la operacion local de constructor y documenta su uso en el proyecto. */
  constructor(Model) {
    this.Model = Model;
  }
  /** Crea o registra el recurso gestionado por create. */
  async create(userId, body) {
    return this.Model.create({ ...body, userId });
  }
  /** Obtiene o calcula el valor asociado a get. */
  async get(userId, id) {
    const where = { id, userId };
    if (this.Model.rawAttributes.deletedAt) where.deletedAt = null;
    return this.Model.findOne({ where });
  }
  async getAll(userId, extraWhere = {}) {
    const where = { userId, ...extraWhere };
    if (this.Model.rawAttributes.deletedAt) where.deletedAt = null;
    return this.Model.findAll({ where, order: [['createdAt', 'DESC']] });
  }
  /** Actualiza o modifica el estado gestionado por update. */
  async update(userId, id, body) {
    const entity = await this.get(userId, id);
    if (!entity) throw Object.assign(new Error('Registro no encontrado'), { status: 404 });
    const changes = { ...body };
    if (entity.rawAttributes?.version) changes.version = (entity.version || 1) + 1;
    await entity.update(changes);
    return entity;
  }
  /** Elimina o limpia el recurso gestionado por delete. */
  async delete(userId, id) {
    const entity = await this.get(userId, id);
    if (!entity) throw Object.assign(new Error('Registro no encontrado'), { status: 404 });
    if (entity.rawAttributes.deletedAt) {
      await entity.update({ deletedAt: new Date(), version: (entity.version || 1) + 1 });
    } else {
      await entity.destroy();
    }
    return { id };
  }
}

module.exports = CrudServices;
