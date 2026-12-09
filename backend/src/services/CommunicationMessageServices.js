const CrudServices = require('./CrudServices');
const { CommunicationMessage } = require('../models');
class CommunicationMessageServices extends CrudServices { constructor() { super(CommunicationMessage); } }
module.exports = new CommunicationMessageServices();
