const db = require('../utils/database');
const { DataTypes } = require('sequelize');

/** Ejecuta la operacion local de common y documenta su uso en el proyecto. */
const common = (name) => ({
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false },
  title: { type: DataTypes.STRING(160), allowNull: true },
  name: { type: DataTypes.STRING(160), allowNull: true },
  content: { type: DataTypes.TEXT, allowNull: true },
  notes: { type: DataTypes.TEXT, allowNull: true },
  description: { type: DataTypes.TEXT, allowNull: true },
  category: { type: DataTypes.STRING(80), allowNull: true },
  tags: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  reference: { type: DataTypes.STRING(240), allowNull: true },
  theme: { type: DataTypes.STRING(240), allowNull: true },
  favorite: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  dueAt: { type: DataTypes.DATE, allowNull: true },
  startsAt: { type: DataTypes.DATE, allowNull: true },
  entryDate: { type: DataTypes.DATE, allowNull: true },
  studiedAt: { type: DataTypes.DATE, allowNull: true },
  targetCount: { type: DataTypes.INTEGER, allowNull: true },
  repeatRule: { type: DataTypes.STRING(120), allowNull: true },
  targetValue: { type: DataTypes.FLOAT, allowNull: true },
  currentValue: { type: DataTypes.FLOAT, allowNull: false, defaultValue: 0 },
  status: { type: DataTypes.STRING(40), allowNull: true },
  url: { type: DataTypes.TEXT, allowNull: true },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  deletedAt: { type: DataTypes.DATE, allowNull: true },
});

const Goal = db.define('goals', common());
const Habit = db.define('habits', common());
const DiaryEntry = db.define('diary_entries', common());
const ScriptureStudy = db.define('scripture_studies', common());
const LibraryItem = db.define('library_items', common());

module.exports = { Goal, Habit, DiaryEntry, ScriptureStudy, LibraryItem };
