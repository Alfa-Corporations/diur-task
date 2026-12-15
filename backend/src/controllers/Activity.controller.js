const { Activity } = require('../models');
const services = require('../services/ActivityServices');
module.exports = require('./Crud.controller')(Activity, 'activity', services);
