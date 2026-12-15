const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { Op } = require('sequelize');
const db = require('../utils/database');
const { User, RefreshSession, OrganizationUnit, Calling, MemberCalling } = require('../models');
const getJwtSecret = require('../utils/jwtSecret');

class Services {
    /** Crea o registra el recurso gestionado por create. */
    static async create(body) {
        try {
            if (!body.email || typeof body.password !== 'string' || body.password.length < 12 ||
                typeof body.calling !== 'string' || !body.calling.trim() || !body.unitId) {
                throw Object.assign(new Error('Correo, contraseña, llamamiento y unidad son obligatorios'), { status: 400 });
            }
            const unit = await OrganizationUnit.findOne({ where: { id: body.unitId, isActive: true } });
            if (!unit) throw Object.assign(new Error('La unidad seleccionada no está disponible'), { status: 400 });
            const calling = await Calling.findOne({
                where: { name: { [Op.iLike]: body.calling.trim() }, isActive: true },
            });
            if (!calling) throw Object.assign(new Error('Selecciona un llamamiento activo del catálogo'), { status: 400 });
            const existing = await User.scope('withPassword').findOne({ where: { email: body.email.toLowerCase().trim() } });
            if (existing) throw Object.assign(new Error('El correo ya está registrado'), { status: 409 });
            const user = await User.scope('withPassword').create({
                email: body.email.toLowerCase().trim(),
                passwordHash: body.password,
                displayName: body.displayName || null,
                calling: calling.name,
                unitId: unit.id,
                membershipStatus: 'PENDING',
            });
            return user.toSafeJSON();
        } catch (error) {
            throw error;
        }
    }
    /** Obtiene o calcula el valor asociado a get. */
    static async get(id) {
        try {
            return await User.findByPk(id);
        } catch (error) {
            throw error;
        }
    }
    /** Obtiene o calcula el valor asociado a getAll. */
    static async getAll() {
        try {
            return await User.findAll();
        } catch (error) {
            throw error;
        }
    }
    /** Actualiza o modifica el estado gestionado por update. */
    static async update(id, body, actingAdminId) {
        try {
            const user = await User.findByPk(id);
            if (!user) throw Object.assign(new Error('Usuario no encontrado'), { status: 404 });
            const changes = { ...body };
            if (body.calling !== undefined) {
                if (typeof body.calling !== 'string' || !body.calling.trim()) {
                    throw Object.assign(new Error('Selecciona un llamamiento activo del catálogo'), { status: 400 });
                }
                const calling = await Calling.findOne({
                    where: { name: { [Op.iLike]: body.calling.trim() }, isActive: true },
                });
                if (!calling) throw Object.assign(new Error('Selecciona un llamamiento activo del catálogo'), { status: 400 });
                changes.calling = calling.name;
            }
            const effectiveCallingName = changes.calling || user.calling;
            const effectiveCalling = user.membershipStatus === 'APPROVED' &&
                (changes.calling !== undefined || changes.unitId !== undefined) &&
                effectiveCallingName
                ? await Calling.findOne({
                    where: { name: { [Op.iLike]: effectiveCallingName.trim() }, isActive: true },
                })
                : null;
            const effectiveUnitId = changes.unitId || user.unitId || null;
            await db.transaction(async transaction => {
                await user.update(changes, { transaction });
                if (!effectiveCalling) return;
                const primary = await MemberCalling.findOne({
                    where: { userId: user.id, assignmentType: 'FORMAL_ASSIGNMENT', isPrimary: true },
                    transaction,
                });
                const sameCalling = await MemberCalling.findOne({
                    where: {
                        userId: user.id,
                        callingId: effectiveCalling.id,
                        assignmentType: 'FORMAL_ASSIGNMENT',
                    },
                    transaction,
                });
                if (sameCalling) {
                    if (primary && primary.id !== sameCalling.id) {
                        await primary.update({ isPrimary: false }, { transaction });
                    }
                    await sameCalling.update({
                        isPrimary: true,
                        organizationUnitId: effectiveUnitId,
                        assignedBy: actingAdminId || null,
                    }, { transaction });
                } else if (primary) {
                    await primary.update({
                        callingId: effectiveCalling.id,
                        organizationUnitId: effectiveUnitId,
                        assignedBy: actingAdminId || null,
                    }, { transaction });
                } else {
                    await MemberCalling.create({
                        userId: user.id,
                        callingId: effectiveCalling.id,
                        assignmentType: 'FORMAL_ASSIGNMENT',
                        isPrimary: true,
                        startedAt: null,
                        assignedBy: actingAdminId || null,
                        organizationUnitId: effectiveUnitId,
                    }, { transaction });
                }
            });
            return user.toSafeJSON();
        } catch (error) {
            throw error;
        }
    }
    /** Elimina o limpia el recurso gestionado por delete. */
    static async delete(id) {
        try {
            const user = await User.findByPk(id);
            if (!user) throw Object.assign(new Error('Usuario no encontrado'), { status: 404 });
            await user.destroy();
            return { id };
        } catch (error) {
            throw error;
        }
    }
    /** Ejecuta la operacion de sesion asociada a login. */
    static async login(body, userAgent) {
        const user = await User.scope('withPassword').findOne({ where: { email: body.email?.toLowerCase().trim() } });
        if (!user || !(await user.validatePassword(body.password))) {
            throw Object.assign(new Error('Credenciales incorrectas'), { status: 401 });
        }
        if (user.membershipStatus === 'PENDING') {
            throw Object.assign(new Error('Tu registro está pendiente de aprobación por el administrador.'), { status: 403 });
        }
        if (user.membershipStatus === 'REJECTED') {
            throw Object.assign(new Error('El administrador no aprobó tu registro. Contacta al administrador de plataforma.'), { status: 403 });
        }
        if (!user.isActive) throw Object.assign(new Error('El acceso a esta cuenta fue revocado.'), { status: 403 });
        const secret = getJwtSecret();
        const access = jwt.sign({ sub: user.id, sv: user.sessionVersion }, secret, { expiresIn: '15m' });
        const refresh = jwt.sign({ sub: user.id, sv: user.sessionVersion, jti: crypto.randomUUID() }, secret, { expiresIn: '30d' });
        const decoded = jwt.decode(refresh);
        await RefreshSession.create({
            userId: user.id,
            tokenHash: crypto.createHash('sha256').update(refresh).digest('hex'),
            expiresAt: new Date(decoded.exp * 1000),
            userAgent: userAgent || null,
        });
        return { user: user.toSafeJSON(), access, refresh };
    }
    /** Ejecuta la operacion local de refresh y documenta su uso en el proyecto. */
    static async refresh(refresh) {
        const secret = getJwtSecret();
        const payload = jwt.verify(refresh, secret);
        const hash = crypto.createHash('sha256').update(refresh).digest('hex');
        const session = await RefreshSession.findOne({
            where: { tokenHash: hash, userId: payload.sub, revokedAt: null, expiresAt: { [Op.gt]: new Date() } },
        });
        if (!session) throw Object.assign(new Error('Sesión expirada'), { status: 401 });
        const user = await User.findByPk(payload.sub);
        if (!user?.isActive || user.membershipStatus !== 'APPROVED' || user.sessionVersion !== payload.sv) {
            throw Object.assign(new Error('Sesión revocada'), { status: 401 });
        }
        return jwt.sign({ sub: user.id, sv: user.sessionVersion }, secret, { expiresIn: '15m' });
    }
    /** Ejecuta la operacion local de changePassword y documenta su uso en el proyecto. */
    static async changePassword(userId, body) {
        const user = await User.scope('withPassword').findByPk(userId);
        if (!user || !(await user.validatePassword(body.currentPassword))) {
            throw Object.assign(new Error('Contraseña actual incorrecta'), { status: 400 });
        }
        user.passwordHash = body.newPassword;
        await user.save();
        await RefreshSession.update({ revokedAt: new Date() }, { where: { userId } });
    }
    /** Actualiza o modifica el estado gestionado por resetPassword. */
    static async resetPassword(token, password) {
        const secret = getJwtSecret();
        const payload = jwt.verify(token, secret);
        const user = await User.scope('withPassword').findByPk(payload.sub);
        if (!user) throw Object.assign(new Error('Usuario no encontrado'), { status: 404 });
        user.passwordHash = password;
        await user.save();
        await RefreshSession.update({ revokedAt: new Date() }, { where: { userId: user.id } });
    }
}

module.exports = Services;