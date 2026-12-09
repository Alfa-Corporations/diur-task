const { Goal } = require('../models');
module.exports = require('./Crud.controller')(Goal, 'goal');
