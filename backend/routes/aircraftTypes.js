const createCrudRouter = require('./crud');

const router = createCrudRouter('AircraftType', [
    'Name',
    'Description',
    'ParentTypeId'
]);

module.exports = router;