const { CalendarEvent } = require('../models');
module.exports = require('./Crud.controller')(CalendarEvent, 'event');
