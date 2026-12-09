const CrudServices = require('./CrudServices');
const { ScriptureStudy } = require('../models');
class ScriptureStudyServices extends CrudServices { constructor() { super(ScriptureStudy); } }
module.exports = new ScriptureStudyServices();
