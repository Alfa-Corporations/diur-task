const CrudServices = require('./CrudServices');
const { DiaryEntry } = require('../models');
class DiaryEntryServices extends CrudServices { constructor() { super(DiaryEntry); } }
module.exports = new DiaryEntryServices();
