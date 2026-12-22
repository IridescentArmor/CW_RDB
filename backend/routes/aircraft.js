const createCrudRouter = require('./crud');

const router = createCrudRouter('Aircraft', [
    'TypeId',
    'BaseAirportId',
    'RegistrationNumber',
    'PayloadTonnes',
    'CargoVolumeM3',
    'FlightRangeKm',
    'CostPerTonneKm',
    'EntryIntoServiceDate',
    'Status'
]);

module.exports = router;