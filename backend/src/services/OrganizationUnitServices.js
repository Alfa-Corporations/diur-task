const { Op } = require('sequelize');
const { OrganizationUnit, User } = require('../models');

/** Gestiona el catálogo de estacas, distritos, barrios y ramas. */
class OrganizationUnitServices {
  /** Lista unidades para registro o administración sin exponer información de miembros. */
  async list(activeOnly = false) {
    const where = activeOnly ? { isActive: true } : {};
    const units = await OrganizationUnit.findAll({ where, order: [['type', 'ASC'], ['name', 'ASC']] });
    if (!activeOnly) return units;
    const activeIds = new Set(units.map(unit => unit.id));
    return units.filter(unit => !unit.parentId || activeIds.has(unit.parentId));
  }

  /** Crea una unidad y valida que barrios y ramas cuelguen de una unidad superior. */
  async create(input) {
    const name = input.name?.trim();
    const type = input.type;
    if (!name || !['STAKE', 'DISTRICT', 'WARD', 'BRANCH'].includes(type)) {
      throw Object.assign(new Error('Nombre y tipo de unidad válidos son obligatorios'), { status: 400 });
    }
    let parentId = null;
    if (type === 'WARD' || type === 'BRANCH') {
      if (!input.parentId) throw Object.assign(new Error('Selecciona la estaca o distrito superior'), { status: 400 });
      const parent = await OrganizationUnit.findOne({
        where: { id: input.parentId, type: { [Op.in]: ['STAKE', 'DISTRICT'] }, isActive: true },
      });
      if (!parent) throw Object.assign(new Error('La unidad superior no es válida'), { status: 400 });
      parentId = parent.id;
    } else if (input.parentId) {
      throw Object.assign(new Error('Estacas y distritos no admiten una unidad superior'), { status: 400 });
    }
    const duplicate = await OrganizationUnit.findOne({ where: { name, parentId } });
    if (duplicate) throw Object.assign(new Error('Ya existe una unidad con ese nombre'), { status: 409 });
    return OrganizationUnit.create({ name, type, parentId });
  }

  /** Edita nombre/estado y protege la jerarquía que determina el ámbito de compartición. */
  async update(id, input) {
    const unit = await OrganizationUnit.findByPk(id);
    if (!unit) throw Object.assign(new Error('Unidad no encontrada'), { status: 404 });
    const changes = {};
    if (typeof input.name === 'string' && input.name.trim()) changes.name = input.name.trim();
    if (typeof input.isActive === 'boolean') changes.isActive = input.isActive;
    await unit.update(changes);
    return unit;
  }

  /** Evita eliminar unidades todavía asignadas a personas o con unidades dependientes. */
  async delete(id) {
    const unit = await OrganizationUnit.findByPk(id);
    if (!unit) throw Object.assign(new Error('Unidad no encontrada'), { status: 404 });
    const [members, children] = await Promise.all([
      User.count({ where: { unitId: id } }),
      OrganizationUnit.count({ where: { parentId: id } }),
    ]);
    if (members || children) {
      throw Object.assign(new Error('No se puede eliminar una unidad asignada o con unidades dependientes; desactívala'), { status: 409 });
    }
    await unit.destroy();
  }
}

module.exports = new OrganizationUnitServices();
