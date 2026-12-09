const { ScriptureStudy } = require('../models');
module.exports = require('./Crud.controller')(ScriptureStudy, 'entry');
