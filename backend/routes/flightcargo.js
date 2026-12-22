const express = require('express');
const { query } = require('../db');
const { allowRoles } = require('../middleware/auth.js');

const {
    fail,
    positiveId,
    transaction,
    route
} = require('./cargoHelpers');

const router = express.Router();

const readers = ['admin', 'reader', 'operator'];
const editors = ['admin', 'operator'];

router.get('/', allowRoles(readers), route(
    async (req, res) => {

        const requests = await query(req, `
            SELECT
                r.Id,
                r.RequestNumber,
                r.Status,
                customer.Name AS CustomerName
            FROM TransportRequest r
            JOIN Customer customer
                ON customer.Id = r.CustomerId
            ORDER BY r.Id DESC
        `);

        const cargo = await query(req, `
            SELECT
                c.*,
                r.RequestNumber,
                r.Status AS RequestStatus,
                customer.Name AS CustomerName,

                COALESCE(
                    dep.IataCode, dep.IcaoCode
                ) AS Departure,

                COALESCE(
                    arr.IataCode, arr.IcaoCode
                ) AS Arrival

            FROM Cargo c

            JOIN TransportRequest r
                ON r.Id = c.RequestId

            JOIN Customer customer
                ON customer.Id = r.CustomerId

            JOIN Airport dep
                ON dep.Id = c.DepartureAirportId

            JOIN Airport arr
                ON arr.Id = c.ArrivalAirportId

            ORDER BY c.Id DESC
        `);

        const flights = await query(req, `
            SELECT
                f.*,
                a.RegistrationNumber,
                a.PayloadTonnes,
                a.CargoVolumeM3,
                t.Name AS AircraftType,

                COALESCE(
                    dep.IataCode, dep.IcaoCode
                ) AS Departure,

                COALESCE(
                    arr.IataCode, arr.IcaoCode
                ) AS Arrival

            FROM Flight f

            JOIN Aircraft a
                ON a.Id = f.AircraftId

            JOIN AircraftType t
                ON t.Id = a.TypeId

            JOIN Airport dep
                ON dep.Id = f.DepartureAirportId

            JOIN Airport arr
                ON arr.Id = f.ArrivalAirportId

            ORDER BY f.ScheduledDeparture DESC, f.Id DESC
        `);

        const links = await query(req, `
            SELECT FlightId, CargoId, LegOrder
            FROM FlightCargo
            ORDER BY CargoId, LegOrder
        `);

        res.json({
            requests,
            cargo,
            flights,
            links
        });

    }
));


async function lockFlight(db, flightId) {

    const [initial] = await db.execute(`
        SELECT AircraftId
        FROM Flight
        WHERE Id = ?
    `, [flightId]);

    if (!initial.length) {
        fail(404, 'Рейс не знайдено');
    }

    const [aircraft] = await db.execute(`
        SELECT *
        FROM Aircraft
        WHERE Id = ?
        FOR UPDATE
    `, [initial[0].AircraftId]);

    const [flights] = await db.execute(`
        SELECT *
        FROM Flight
        WHERE Id = ?
        FOR UPDATE
    `, [flightId]);

    if (!flights.length || !aircraft.length) {
        fail(404, 'Рейс або літак не знайдено');
    }

    const flight = flights[0];

    if (
        Number(flight.AircraftId) !==
        Number(aircraft[0].Id)
    ) {
        fail(409, 'Дані рейсу змінилися. Оновіть сторінку');
    }

    if (flight.Status !== 'PLANNED') {

        fail(
            409,
            'Змінювати вантажі можна лише у запланованому рейсі'
        );
    }

    return {
        flight,
        aircraft: aircraft[0]
    };
}

async function lockCargo(db, cargoId) {

    const [records] = await db.execute(`
        SELECT *
        FROM Cargo
        WHERE Id = ?
        FOR UPDATE
    `, [cargoId]);

    if (!records.length) {
        fail(404, 'Вантаж не знайдено');
    }

    return records[0];
}


router.post('/', allowRoles(editors), route(
    async (req, res) => {

        const { FlightId, CargoId } = req.body || {};

        if (
            !positiveId(FlightId) ||
            !positiveId(CargoId)
        ) {
            fail(400, 'Оберіть рейс та вантаж');
        }

        await transaction(req, async db => {

            const { flight, aircraft } =
                await lockFlight(db, FlightId);

            const cargo = await lockCargo(db, CargoId);

            const [requests] = await db.execute(`
                SELECT Status
                FROM TransportRequest
                WHERE Id = ?
                FOR UPDATE
            `, [cargo.RequestId]);

            if (
                !requests.length ||
                !['CONFIRMED', 'IN_PROGRESS']
                    .includes(requests[0].Status)
            ) {
                fail(409, 'Заявку не підтверджено');
            }

            if (cargo.Status !== 'WAITING_LOADING') {
                fail(409, 'Вантаж недоступний для завантаження');
            }


            const [assigned] = await db.execute(`
                SELECT FlightId
                FROM FlightCargo
                WHERE CargoId = ?
                FOR UPDATE
            `, [CargoId]);

            if (assigned.length) {
                fail(409, 'Вантаж вже має призначений маршрут');
            }


            if (
                Number(cargo.DepartureAirportId) !==
                    Number(flight.DepartureAirportId) ||

                Number(cargo.ArrivalAirportId) !==
                    Number(flight.ArrivalAirportId)
            ) {
                fail(
                    409,
                    'Маршрут вантажу не відповідає маршруту рейсу'
                );
            }


            if (
                flight.ScheduledArrival >
                cargo.DeliveryDeadline
            ) {
                fail(
                    409,
                    'Рейс прибуде пізніше терміну доставки вантажу'
                );
            }


            const weight =
                Math.round(
                    Number(flight.TotalWeightTonnes) * 1000
                ) +
                Math.round(
                    Number(cargo.WeightTonnes) * 1000
                );

            const volume =
                Math.round(
                    Number(flight.TotalVolumeM3) * 1000
                ) +
                Math.round(
                    Number(cargo.VolumeM3) * 1000
                );

            if (
                weight >
                Math.round(
                    Number(aircraft.PayloadTonnes) * 1000
                )
            ) {
                fail(
                    409,
                    'Перевищено вантажопідйомність літака'
                );
            }

            if (
                volume >
                Math.round(
                    Number(aircraft.CargoVolumeM3) * 1000
                )
            ) {
                fail(
                    409,
                    'Перевищено місткість літака'
                );
            }


            await db.execute(`
                INSERT INTO FlightCargo (
                    FlightId,
                    CargoId,
                    LegOrder
                )
                VALUES (?, ?, 1)
            `, [
                FlightId,
                CargoId
            ]);

        });

        res.status(201).json({
            message: 'Вантаж успішно додано до рейсу'
        });

    }
));


router.delete(
    '/:flightId/:cargoId',
    allowRoles(editors),
    route(async (req, res) => {

        const { flightId, cargoId } = req.params;

        if (
            !positiveId(flightId) ||
            !positiveId(cargoId)
        ) {
            fail(400, 'Некоректні дані');
        }

        await transaction(req, async db => {

            await lockFlight(db, flightId);

            const cargo = await lockCargo(db, cargoId);

            if (cargo.Status !== 'WAITING_LOADING') {
                fail(409, 'Перевезення вже розпочато');
            }

            const [links] = await db.execute(`
                SELECT FlightId, LegOrder
                FROM FlightCargo
                WHERE CargoId = ?
                FOR UPDATE
            `, [cargoId]);

            if (links.length > 1) {
                fail(
                    409,
                    'Використовуйте розділ «Маршрути вантажів»'
                );
            }

            if (
                !links.length ||
                Number(links[0].FlightId) !== Number(flightId) ||
                Number(links[0].LegOrder) !== 1
            ) {
                fail(404, 'Вантаж не призначено на цей рейс');
            }

            await db.execute(`
                DELETE FROM FlightCargo
                WHERE FlightId = ?
                AND CargoId = ?
            `, [
                flightId,
                cargoId
            ]);

        });

        res.json({
            message: 'Вантаж знято з рейсу'
        });

    })
);

module.exports = router;