const { CommunicationMessage } = require('../models');
module.exports = require('./Crud.controller')(CommunicationMessage, 'message');
