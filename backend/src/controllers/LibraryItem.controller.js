const { LibraryItem } = require('../models');
module.exports = require('./Crud.controller')(LibraryItem, 'item');
