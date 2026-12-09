const CrudServices = require('./CrudServices');
const { Habit } = require('../models');
class HabitServices extends CrudServices { constructor() { super(Habit); } }
module.exports = new HabitServices();
