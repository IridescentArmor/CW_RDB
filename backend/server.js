const express = require('express');
const session = require('express-session');
const crypto = require('crypto');

const { allowRoles } = require('./middleware/auth.js');

const authRoutes = require('./routes/auth');
const passwordRoutes = require('./routes/password');
const customerSecureRoutes = require('./routes/customerSecure');

const customerRoutes = require('./routes/customers');
const airportRoutes = require('./routes/airports');

const crewRoutes = require('./routes/crews');
const crewMemberRoutes = require('./routes/crewMembers');

const flightRoutes = require('./routes/flights');
const flightLogRoutes = require('./routes/flightLog');
const flightPlanningRoutes = require('./routes/flightPlanning');


const flightDistance = require('./routes/flightDistance');

const aircraftRoutes = require('./routes/aircraft');
const aircraftTypeRoutes = require('./routes/aircraftTypes');
const maintenanceRoutes = require('./routes/maintenance');

const cargoCategoryRoutes = require('./routes/cargoCategories');
const transportRequestRoutes = require('./routes/transportRequests');
const cargoRoutes = require('./routes/cargo');
const cargoItineraryRoutes = require('./routes/cargoRoutes');

const dashboardRoutes = require('./routes/dashboard');
const mapRoutes = require('./routes/map');
const flightCargoRoutes = require('./routes/flightCargo');

const app = express();

const editors = ['admin', 'operator'];

app.use(express.json());

app.use(session({
    secret: crypto.randomBytes(32).toString('hex'),
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 1000
    }
}));


app.use('/api', authRoutes);
app.use('/api/password', passwordRoutes);
app.use('/api/customer-secure', customerSecureRoutes);


app.use('/api/customers', customerRoutes);
app.use('/api/airports', airportRoutes);

app.use('/api/crews', crewRoutes);
app.use('/api/crew-members', crewMemberRoutes);

app.use('/api/flight-distance', flightDistance.router);

app.post(
    '/api/flights',
    allowRoles(editors),
    flightDistance.applyDistance
);

app.put(
    '/api/flight-planning/:id',
    allowRoles(editors),
    flightDistance.applyDistance
);


app.use('/api/flights', flightRoutes);
app.use('/api/flight-log', flightLogRoutes);
app.use('/api/flight-planning', flightPlanningRoutes);
app.use('/api/flight-cargo', flightCargoRoutes);


app.use('/api/aircraft', aircraftRoutes);
app.use('/api/aircraft-types', aircraftTypeRoutes);
app.use('/api/maintenance', maintenanceRoutes);


app.use('/api/cargo-categories', cargoCategoryRoutes);
app.use('/api/transport-requests', transportRequestRoutes);
app.use('/api/cargo', cargoRoutes);
app.use('/api/cargo-routes', cargoItineraryRoutes);

app.use('/api/dashboard', dashboardRoutes);
app.use('/api/map', mapRoutes);

app.get('/api/health', (req, res) => {
    res.json({
        message: 'Backend is working'
    });
});

app.use('/api', (req, res) => {
    res.status(404).json({
        message: 'Маршрут API не знайдено',
        method: req.method,
        url: req.originalUrl
    });
});


app.use((error, req, res, next) => {

    console.error('Method:', req.method);
    console.error('URL:', req.originalUrl);
    console.error('Code:', error.code);
    console.error('Message:', error.message);

    if (error.httpStatus) {
        return res.status(error.httpStatus).json({
            message: error.message
        });
    }

    if (error.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(409).json({
            message: 'Запис використовується в інших таблицях'
        });
    }

    if (error.code === 'ER_NO_REFERENCED_ROW_2') {
        return res.status(400).json({
            message: 'Пов’язаний запис не знайдено'
        });
    }

    if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            message: 'Такий запис вже існує'
        });
    }

    if (error.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
        return res.status(400).json({
            message: 'Порушено обмеження бази даних'
        });
    }

    if (error.sqlState === '45000') {
        return res.status(409).json({
            message: error.sqlMessage || error.message
        });
    }

    if ([
        'ER_TABLEACCESS_DENIED_ERROR',
        'ER_COLUMNACCESS_DENIED_ERROR',
        'ER_PROCACCESS_DENIED_ERROR'
    ].includes(error.code)) {

        return res.status(403).json({
            message: 'Недостатньо прав доступу'
        });
    }

    if ([
        'ER_LOCK_DEADLOCK',
        'ER_LOCK_WAIT_TIMEOUT'
    ].includes(error.code)) {

        return res.status(409).json({
            message: 'Дані змінюються іншим користувачем. Повторіть спробу.'
        });
    }

    if ([
        'ER_DATA_TOO_LONG',
        'ER_TRUNCATED_WRONG_VALUE',
        'ER_WARN_DATA_OUT_OF_RANGE'
    ].includes(error.code)) {

        return res.status(400).json({
            message: 'Некоректне значення поля'
        });
    }

    res.status(500).json({
        message: 'Помилка бази даних'
    });
});

const server = app.listen(3001, '127.0.0.1');

server.on('listening', () => {

    console.log('Server started on http://127.0.0.1:3001');
    console.log('Server file:', __filename);
    console.log('Process ID:', process.pid);
    console.log('Flight distance routes registered');

});

server.on('error', error => {

    console.error('SERVER START ERROR:', error);

    if (error.code === 'EADDRINUSE') {
        console.error('Порт 3001 уже занят!');
    }

    process.exit(1);
});