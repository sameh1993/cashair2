// Compatibility export; schema management lives in the Schema model.
const Schema = require('../models/Schema');

module.exports = { ensureSchema: () => Schema.ensureSchema() };
