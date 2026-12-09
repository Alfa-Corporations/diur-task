const CrudServices = require('./CrudServices');
const { CalendarEvent } = require('../models');
class CalendarEventServices extends CrudServices { constructor() { super(CalendarEvent); } }
module.exports = new CalendarEventServices();
