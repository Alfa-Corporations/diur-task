const { CalendarEvent } = require('../models');
const services = require('../services/CalendarEventServices');
module.exports = require('./Crud.controller')(CalendarEvent, 'event', services);
