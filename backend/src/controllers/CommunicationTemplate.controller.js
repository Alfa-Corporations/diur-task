const { CommunicationTemplate } = require('../models');
module.exports = require('./Crud.controller')(CommunicationTemplate, 'template');
