const { DiaryEntry } = require('../models');
module.exports = require('./Crud.controller')(DiaryEntry, 'entry');
