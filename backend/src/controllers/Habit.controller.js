const { Habit } = require('../models');
module.exports = require('./Crud.controller')(Habit, 'habit');
