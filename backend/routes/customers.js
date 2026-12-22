const createCrudRouter = require('./crud');

const router = createCrudRouter('Customer', [
    'Name',
    'Address',
    'Phone',
    'Email'
]);

module.exports = router;