const { Activity } = require('../models');
module.exports = require('./Crud.controller')(Activity, 'activity');
