const createCrudRouter = require('./crud');

const router = createCrudRouter('CargoCategory', [
    'Name',
    'Description',
    'ParentCategoryId'
]);

module.exports = router;