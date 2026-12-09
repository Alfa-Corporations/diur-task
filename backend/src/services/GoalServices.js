const CrudServices = require('./CrudServices');
const { Goal } = require('../models');
class GoalServices extends CrudServices { constructor() { super(Goal); } }
module.exports = new GoalServices();
