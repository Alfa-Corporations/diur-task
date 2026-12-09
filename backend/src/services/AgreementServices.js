const CrudServices = require('./CrudServices');
const { Agreement } = require('../models');
class AgreementServices extends CrudServices { constructor() { super(Agreement); } }
module.exports = new AgreementServices();
