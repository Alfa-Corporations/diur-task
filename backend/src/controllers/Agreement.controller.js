const { Agreement } = require('../models');
module.exports = require('./Crud.controller')(Agreement, 'agreement');
