const CrudServices = require('./CrudServices');
const { LibraryItem } = require('../models');
class LibraryItemServices extends CrudServices { constructor() { super(LibraryItem); } }
module.exports = new LibraryItemServices();
