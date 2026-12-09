const CrudServices = require('./CrudServices');
const { Activity } = require('../models');
class ActivityServices extends CrudServices { constructor() { super(Activity); } }
module.exports = new ActivityServices();
