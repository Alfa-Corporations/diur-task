const CrudServices = require('./CrudServices');
const { Task } = require('../models');

class TaskServices extends CrudServices {
  /** Ejecuta la operacion local de constructor y documenta su uso en el proyecto. */
  constructor() { super(Task); }
}

module.exports = new TaskServices();
