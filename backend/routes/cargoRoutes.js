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

        const cargo = await query(req, `
            SELECT
                c.*,
                r.RequestNumber,
                r.Status AS RequestStatus
            FROM Cargo c
            JOIN TransportRequest r
                ON r.Id = c.RequestId
            ORDER BY c.Id
        `);

        const flights = await query(req, `
            SELECT
                f.*,
                a.RegistrationNumber,
                a.PayloadTonnes,
                a.CargoVolumeM3,
                t.Name AS AircraftType
            FROM Flight f
            JOIN Aircraft a
                ON a.Id = f.AircraftId
            JOIN AircraftType t
                ON t.Id = a.TypeId
            ORDER BY f.ScheduledDeparture, f.Id
        `);

        const legs = await query(req, `
            SELECT *
            FROM FlightCargo
            ORDER BY CargoId, LegOrder
        `);

        const airports = await query(req, `
            SELECT *
            FROM Airport
            ORDER BY City
        `);

        res.json({
            cargo,
            flights,
            legs,
            airports
        });
    }
));


async function lockFlights(db, ids) {

    const placeholders = ids.map(() => '?').join(', ');

    const [flights] = await db.execute(`
        SELECT
            f.*,
            a.PayloadTonnes,
            a.CargoVolumeM3
        FROM Flight f
        JOIN Aircraft a
            ON a.Id = f.AircraftId
        WHERE f.Id IN (${placeholders})
        ORDER BY f.Id
        FOR UPDATE
    `, ids);

    return flights;
}


router.post('/', allowRoles(editors), route(
    async (req, res) => {

        const {
            CargoId,
            FlightIds
        } = req.body || {};

        if (
            !positiveId(CargoId) ||
            !Array.isArray(FlightIds) ||
            FlightIds.length < 2 ||
            !FlightIds.every(positiveId)
        ) {
            fail(
                400,
                'Оберіть вантаж та щонайменше два рейси'
            );
        }

        const ids = FlightIds.map(Number);

        if (new Set(ids).size !== ids.length) {
            fail(400, 'Рейси не повинні повторюватися');
        }

        await transaction(req, async db => {


            const flights = await lockFlights(db, ids);

            if (flights.length !== ids.length) {
                fail(404, 'Один із рейсів не знайдено');
            }


            const [cargoRecords] = await db.execute(`
                SELECT *
                FROM Cargo
                WHERE Id = ?
                FOR UPDATE
            `, [CargoId]);

            if (!cargoRecords.length) {
                fail(404, 'Вантаж не знайдено');
            }

            const cargo = cargoRecords[0];

            if (cargo.Status !== 'WAITING_LOADING') {
                fail(409, 'Вантаж вже перевозиться');
            }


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


            const [existing] = await db.execute(`
                SELECT FlightId
                FROM FlightCargo
                WHERE CargoId = ?
            `, [CargoId]);

            if (existing.length) {
                fail(409, 'Вантаж вже має маршрут');
            }


            const ordered = ids.map(id =>
                flights.find(f =>
                    Number(f.Id) === id
                )
            );

            const first = ordered[0];

            if (
                Number(first.DepartureAirportId) !==
                Number(cargo.DepartureAirportId)
            ) {
                fail(
                    409,
                    'Перший рейс повинен починатися в аеропорту відправлення вантажу'
                );
            }

            const last = ordered[ordered.length - 1];

            if (
                Number(last.ArrivalAirportId) !==
                Number(cargo.ArrivalAirportId)
            ) {
                fail(
                    409,
                    'Останній рейс повинен завершуватися в аеропорту призначення'
                );
            }


            if (
                last.ScheduledArrival >
                cargo.DeliveryDeadline
            ) {
                fail(409, 'Порушено термін доставки вантажу');
            }


            for (let i = 0; i < ordered.length; i++) {

                const flight = ordered[i];

                if (flight.Status !== 'PLANNED') {
                    fail(
                        409,
                        'Рейс ' + flight.FlightNumber +
                        ' не є запланованим'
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
                        Number(flight.PayloadTonnes) * 1000
                    )
                ) {
                    fail(
                        409,
                        'Недостатня вантажопідйомність рейсу ' +
                        flight.FlightNumber
                    );
                }

                if (
                    volume >
                    Math.round(
                        Number(flight.CargoVolumeM3) * 1000
                    )
                ) {
                    fail(
                        409,
                        'Недостатня місткість рейсу ' +
                        flight.FlightNumber
                    );
                }


                if (i > 0) {

                    const previous = ordered[i - 1];

                    if (
                        Number(previous.ArrivalAirportId) !==
                        Number(flight.DepartureAirportId)
                    ) {
                        fail(
                            409,
                            'Аеропорти сусідніх рейсів не збігаються'
                        );
                    }

                    if (
                        previous.ScheduledArrival >
                        flight.ScheduledDeparture
                    ) {
                        fail(
                            409,
                            'Час наступного рейсу некоректний'
                        );
                    }
                }
            }


            for (let i = 0; i < ordered.length; i++) {

                await db.execute(`
                    INSERT INTO FlightCargo (
                        FlightId,
                        CargoId,
                        LegOrder
                    )
                    VALUES (?, ?, ?)
                `, [
                    ordered[i].Id,
                    CargoId,
                    i + 1
                ]);
            }

        });

        res.status(201).json({
            message: 'Маршрут вантажу успішно сформовано'
        });
    }
));

router.delete('/:cargoId', allowRoles(editors), route(
    async (req, res) => {

        const cargoId = req.params.cargoId;

        if (!positiveId(cargoId)) {
            fail(400, 'Некоректний ID вантажу');
        }

        await transaction(req, async db => {

            const [initial] = await db.execute(`
                SELECT FlightId
                FROM FlightCargo
                WHERE CargoId = ?
                ORDER BY FlightId
            `, [cargoId]);

            if (initial.length < 2) {
                fail(
                    404,
                    'Багатоетапний маршрут не знайдено'
                );
            }

            const ids = initial.map(f =>
                Number(f.FlightId)
            );

            const flights = await lockFlights(db, ids);

            const [cargo] = await db.execute(`
                SELECT *
                FROM Cargo
                WHERE Id = ?
                FOR UPDATE
            `, [cargoId]);

            if (
                !cargo.length ||
                cargo[0].Status !== 'WAITING_LOADING'
            ) {
                fail(409, 'Перевезення вже розпочато');
            }

            const [current] = await db.execute(`
                SELECT FlightId
                FROM FlightCargo
                WHERE CargoId = ?
                ORDER BY FlightId
                FOR UPDATE
            `, [cargoId]);

            if (
                current.length !== ids.length ||
                current.some((f, index) =>
                    Number(f.FlightId) !== ids[index]
                )
            ) {
                fail(409, 'Маршрут вантажу змінився');
            }

            if (
                flights.length !== ids.length ||
                flights.some(f => f.Status !== 'PLANNED')
            ) {
                fail(
                    409,
                    'Неможливо видалити маршрут після початку перевезення'
                );
            }

            for (const id of ids) {

                await db.execute(`
                    DELETE FROM FlightCargo
                    WHERE FlightId = ?
                    AND CargoId = ?
                `, [id, cargoId]);
            }

        });

        res.json({
            message: 'Маршрут вантажу видалено'
        });
    }
));

module.exports = router;