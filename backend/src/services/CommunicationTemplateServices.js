const CrudServices = require('./CrudServices');
const { CommunicationTemplate } = require('../models');
class CommunicationTemplateServices extends CrudServices { constructor() { super(CommunicationTemplate); } }
module.exports = new CommunicationTemplateServices();
